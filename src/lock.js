// App lock: Face ID, Touch ID or fingerprint (or the phone's own passcode) before the planner shows.
// A setting of this phone, not synced. It hides the planner; it doesn't encrypt it.
// The pages stay open underneath, so half-typed words are still there after unlocking.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, BackHandler, Keyboard, Platform, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { F, useTheme } from './theme';
import { Btn, Logo, MAX_GROW, T } from './components';
import { announce } from './reader';
import { cleanLock, locksAfter } from './lockRules';

const WEB = Platform.OS === 'web';
let LA = null;
if (!WEB) {
  try {
    LA = require('expo-local-authentication');
  } catch (e) {
    LA = null;
  }
}

export const lockKey = (uid) => `plumo.lock.${uid}`;

// What this phone unlocks with: { name } to use in a sentence, or null when it has no passcode at all.
async function phoneLock() {
  if (!LA) return WEB ? { name: 'Face ID' } : null;
  const level = await LA.getEnrolledLevelAsync();
  if (level === LA.SecurityLevel.NONE) return null;
  if (level === LA.SecurityLevel.SECRET) return { name: 'your phone’s passcode' };
  const types = await LA.supportedAuthenticationTypesAsync();
  const face = types.includes(LA.AuthenticationType.FACIAL_RECOGNITION);
  const finger = types.includes(LA.AuthenticationType.FINGERPRINT);
  if (Platform.OS === 'ios') return { name: face ? 'Face ID' : 'Touch ID' };
  return { name: finger ? 'your fingerprint' : face ? 'face unlock' : 'your phone’s lock' };
}

// 'ok', 'none' (the phone has no passcode), 'cancelled' or 'failed'.
async function check(why) {
  if (WEB) return 'ok';
  try {
    if (!(await phoneLock())) return 'none';
    const r = await LA.authenticateAsync({ promptMessage: why, cancelLabel: 'Cancel' });
    if (r.success) return 'ok';
    if (r.error === 'passcode_not_set') return 'none';
    return ['user_cancel', 'app_cancel', 'system_cancel'].includes(r.error) ? 'cancelled' : 'failed';
  } catch (e) {
    return 'failed';
  }
}

const Ctx = createContext(null);
export const useLock = () => useContext(Ctx);

// startLocked: false right after signing in with a password, which is proof enough.
export function LockProvider({ uid, startLocked, children }) {
  const th = useTheme();
  const [lock, setLock] = useState(null);
  const [locked, setLocked] = useState(false);
  const [covered, setCovered] = useState(false); // leaving the app: hide the page in the app switcher
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState(false); // the phone's own Face ID box is open
  const [name, setName] = useState('Face ID');
  const now = useRef({});
  now.current = { lock, locked };
  const left = useRef(0);
  const ask = useRef(false); // Face ID should start by itself, once
  const busy = useRef(false);

  const lookUp = useCallback(() => { phoneLock().then((p) => p && setName(p.name)).catch(() => {}); }, []);
  useEffect(() => {
    let live = true;
    lookUp();
    AsyncStorage.getItem(lockKey(uid)).then((raw) => cleanLock(raw ? JSON.parse(raw) : null)).catch(() => cleanLock(null)).then((l) => {
      if (!live) return;
      if (l.on && startLocked) { ask.current = true; setLocked(true); }
      setLock(l);
    });
    return () => { live = false; };
  }, [uid]);

  const unlock = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setFailed(false);
    setAsking(true);
    const r = await check('Unlock Plumo');
    busy.current = false;
    setAsking(false);
    // Without a passcode on the phone there's nothing to ask for: never shut someone out of their planner.
    if (r === 'ok' || r === 'none') { left.current = 0; setLocked(false); }
    else if (r === 'failed') { setFailed(true); announce('That didn’t work. Try again, or use your phone’s passcode.'); }
  }, []);

  const askNow = useCallback(() => {
    if (WEB || !ask.current || !now.current.locked || AppState.currentState !== 'active') return;
    ask.current = false;
    unlock();
  }, [unlock]);

  useEffect(() => {
    if (!locked) return undefined;
    Keyboard.dismiss();
    setFailed(false);
    askNow();
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { BackHandler.exitApp(); return true; });
    return () => sub.remove();
  }, [locked]);

  useEffect(() => {
    const onChange = (st) => {
      const { lock: l, locked: is } = now.current;
      if (st !== 'active') {
        setCovered(true);
        if (st !== 'background') return;
        left.current = left.current || Date.now();
        // Android's passcode page sends the app away itself: don't ask twice when that one was cancelled.
        if (!busy.current || Platform.OS === 'ios') ask.current = true;
        return;
      }
      if (l && !is && !busy.current && locksAfter(l, left.current, Date.now())) { ask.current = true; now.current.locked = true; setLocked(true); }
      if (!busy.current) left.current = 0;
      setCovered(false);
      lookUp();
      if (is) askNow();
    };
    const subs = [AppState.addEventListener('change', onChange)];
    // Android says nothing before its app switcher opens, except that the window lost focus.
    if (Platform.OS === 'android') subs.push(AppState.addEventListener('blur', () => setCovered(true)), AppState.addEventListener('focus', () => setCovered(false)));
    return () => subs.forEach((s) => s.remove());
  }, [askNow, lookUp]);

  const save = useCallback((next) => {
    setLock(next);
    AsyncStorage.setItem(lockKey(uid), JSON.stringify(next)).catch(() => {});
  }, [uid]);
  // Switching it on or off asks first. Returns 'ok', 'none', 'cancelled' or 'failed'.
  const turn = useCallback(async (on) => {
    if (busy.current) return 'cancelled';
    busy.current = true;
    const r = await check(on ? 'Turn on the lock' : 'Turn off the lock');
    busy.current = false;
    // Left Plumo with the question still open: that time away counts.
    if (r === 'ok' || AppState.currentState === 'active') left.current = 0;
    if (r === 'ok' || (r === 'none' && !on)) { save({ ...now.current.lock, on }); return 'ok'; }
    return r;
  }, [save]);
  const setAfter = useCallback((after) => save({ ...now.current.lock, after }), [save]);

  const value = useMemo(() => ({ lock, name, turn, setAfter, available: WEB || !!LA, pretend: WEB }), [lock, name, turn, setAfter]);
  if (!lock) return <View style={{ flex: 1, backgroundColor: th.bg }} />;
  const hide = locked || (covered && lock.on);
  return (
    <Ctx.Provider value={value}>
      <View style={{ flex: 1 }} aria-hidden={hide} accessibilityElementsHidden={hide} importantForAccessibility={hide ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {hide ? (
        <View accessibilityViewIsModal style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 10, backgroundColor: th.bg, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 }}>
          <Logo size={72} />
          {locked && !asking ? (
            <>
              <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_GROW} style={{ fontFamily: F.serif, fontSize: 28, color: th.ink, textAlign: 'center' }}>Plumo is locked</Text>
              {failed ? <T mute accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>That didn’t work. Try again, or use your phone’s passcode.</T> : null}
              <Btn kind="fill" title="Unlock" onPress={unlock} style={{ minWidth: 160 }} />
            </>
          ) : null}
        </View>
      ) : null}
    </Ctx.Provider>
  );
}
