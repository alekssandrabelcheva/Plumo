import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Keyboard, Pressable, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from './theme';
import { baseFrom } from './merge';
import { readerOn } from './reader';
import { defaults, getDay, isValidIso, migrate, monday, today } from './utils';

// Data saved before accounts existed lived under this key. The first account that
// signs in on the device takes it over, so nothing is lost.
export const LEGACY_KEY = 'masterplan2027';
export const dataKey = (uid) => `plumo.data.${uid}`;
// Each year's days are saved under their own key, so no single entry grows past
// Android's per-entry limit after a few years of journaling.
export const daysKey = (uid, year) => `plumo.days.${uid}.${year}`;
// When the settings and each day last changed on this phone, used to merge with the backup.
// Kept apart from the planner itself, so the planner's saved shape is unchanged.
export const stampsKey = (uid) => `plumo.stamps.${uid}`;
// A planner that couldn't be read, set aside (never deleted) when the backup is brought back instead.
const damagedKey = (uid) => `plumo.damaged.${uid}.`;
export async function removeAccountData(uid) {
  const keys = await AsyncStorage.getAllKeys();
  const exact = [dataKey(uid), stampsKey(uid), `plumo.previewPremium.${uid}`, `plumo.vault.${uid}`, `plumo.sync.${uid}`, `plumo.previewCloud.${uid}`, `plumo.reminders.${uid}`, `plumo.health.${uid}`, `plumo.lock.${uid}`, `plumo.widget.${uid}`];
  const mine = keys.filter((k) => exact.includes(k) || k.startsWith(`plumo.days.${uid}.`) || k.startsWith(damagedKey(uid)));
  if (mine.length) await AsyncStorage.multiRemove(mine);
}

const StoreCtx = createContext(null);
const NavCtx = createContext(null);

const clone = (v) => JSON.parse(JSON.stringify(v));

export function StoreProvider({ children, uid, onSignOut }) {
  const STORAGE_KEY = dataKey(uid);
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(null);
  const timer = useRef(null);
  const dirty = useRef(false);
  const saving = useRef(false);
  // What each year's days looked like when last written, so unchanged years aren't rewritten.
  const written = useRef({});
  // base, gen: see merge.js (base is null while backup is off). replace: the next upload replaces the
  // backup instead of merging with it, because the planner was just restored from a file.
  const stamps = useRef({ setT: 0, dayT: {}, base: null, gen: 0, replace: false });
  const saveStamps = useCallback(() => AsyncStorage.setItem(stampsKey(uid), JSON.stringify(stamps.current)).catch(() => {}), [uid]);
  // True when this phone had no planner for this account (a new phone, or a fresh sign-up).
  const [fresh, setFresh] = useState(false);
  // Goes up after every save, so backup knows there is something new to upload.
  const [saves, setSaves] = useState(0);
  // The phone refused to save twice in a row (usually: its storage is full).
  const fails = useRef(0);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      let next = { set: defaults(), days: {} };
      try {
        let raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (!raw) {
          raw = await AsyncStorage.getItem(LEGACY_KEY);
          if (raw) {
            await AsyncStorage.setItem(STORAGE_KEY, raw);
            await AsyncStorage.removeItem(LEGACY_KEY);
          }
        }
        const rawStamps = await AsyncStorage.getItem(stampsKey(uid));
        if (rawStamps) {
          const st = JSON.parse(rawStamps);
          stamps.current = { setT: Number(st.setT) || 0, dayT: st.dayT && typeof st.dayT === 'object' ? st.dayT : {},
            base: st.base && typeof st.base === 'object' && st.base.days ? st.base : null, gen: Number(st.gen) || 0, replace: !!st.replace };
        } else if (raw) {
          // Saved before stamps existed: older than any change made from now on.
          stamps.current = { ...stamps.current, setT: 1 };
        }
        if (alive) setFresh(!raw);
        if (raw) {
          const parsed = JSON.parse(raw);
          const days = parsed && parsed.days && typeof parsed.days === 'object' ? { ...parsed.days } : {};
          const years = parsed && Array.isArray(parsed.years) ? parsed.years : [];
          if (years.length) {
            const pairs = await AsyncStorage.multiGet(years.map((y) => daysKey(uid, y)));
            pairs.forEach(([, v]) => {
              if (v) Object.assign(days, JSON.parse(v));
            });
          }
          // Drop entries whose key isn't a real date (they can't be shown anyway).
          Object.keys(days).forEach((k) => { if (!isValidIso(k)) delete days[k]; });
          next = { set: migrate(parsed && parsed.set), days };
          // Saved before days were split by year: write the new layout on the first save.
          if (!years.length && Object.keys(days).length) dirty.current = true;
        }
      } catch (e) {
        // Never start fresh over data we couldn't read: the first save would erase it.
        if (alive) setLoadError(true);
        return;
      }
      if (alive) {
        latest.current = next;
        setLoadError(false);
        setData(next);
        if (dirty.current) timer.current = setTimeout(() => flushRef.current(), 400);
      }
    })();
    return () => {
      alive = false;
    };
  }, [attempt]);

  // Keep the save function pointed at this account's key.
  const keyRef = useRef(STORAGE_KEY);
  keyRef.current = STORAGE_KEY;
  const flushRef = useRef(() => {});
  // Set when the account is being deleted: nothing more is written for it.
  const stopped = useRef(false);
  const stopSaving = useCallback(() => {
    stopped.current = true;
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const flush = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (stopped.current || !dirty.current || !latest.current) return;
    dirty.current = false;
    const { set, days } = latest.current;
    const byYear = {};
    Object.keys(days).forEach((d) => {
      const y = d.slice(0, 4);
      (byYear[y] = byYear[y] || {})[d] = days[d];
    });
    const years = Object.keys(byYear).sort();
    const pairs = [];
    const nextWritten = {};
    years.forEach((y) => {
      const json = JSON.stringify(byYear[y]);
      nextWritten[y] = json;
      if (written.current[y] !== json) pairs.push([daysKey(uid, y), json]);
    });
    pairs.push([keyRef.current, JSON.stringify({ v: 2, set, years })]);
    pairs.push([stampsKey(uid), JSON.stringify(stamps.current)]);
    saving.current = true;
    AsyncStorage.multiSet(pairs)
      .then(() => {
        saving.current = false;
        // A year the planner no longer has (a file was restored, or that was undone) doesn't stay behind.
        // Checked against the planner as it is now, in case the year came back while this was saving.
        const gone = Object.keys(written.current).filter((y) => !nextWritten[y] && !Object.keys(latest.current.days).some((d) => d.startsWith(y)));
        if (gone.length) AsyncStorage.multiRemove(gone.map((y) => daysKey(uid, y))).catch(() => {});
        written.current = nextWritten;
        fails.current = 0;
        setSaveFailed(false);
        setSaves((n) => n + 1);
      })
      .catch(() => {
        saving.current = false;
        // Try again shortly; nothing is lost while the app stays open.
        dirty.current = true;
        fails.current += 1;
        if (fails.current === 2) {
          setSaveFailed(true);
          setSaves((n) => n + 1); // the backup can still take it
        }
        if (!timer.current) timer.current = setTimeout(() => flushRef.current(), 3000);
      });
  }, []);
  flushRef.current = flush;

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') flush();
    });
    return () => {
      sub.remove();
      flush();
    };
  }, [flush]);

  const commit = useCallback(
    (fn, stamp) => {
      const st = stamps.current;
      // Always later than the change before, even if the phone's clock was ahead for a while.
      const later = (t) => Math.max(Date.now(), (t || 0) + 1);
      if (stamp === 'set') st.setT = later(st.setT);
      else if (stamp) st.dayT = { ...st.dayT, [stamp]: later(st.dayT[stamp]) };
      const prev = latest.current;
      const next = fn(prev);
      // Remember what the backup last had for the part being changed.
      if (st.base && stamp === 'set' && st.base.set === undefined) st.base.set = prev.set;
      else if (st.base && stamp && stamp !== 'set' && !(stamp in st.base.days)) st.base.days[stamp] = prev.days[stamp] || {};
      latest.current = next;
      setData(next);
      if (stamp) setFresh(false); // there's a planner here now
      dirty.current = true;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, 400);
    },
    [flush]
  );

  // The last removal, kept for a few seconds so it can be undone with one tap.
  const [undo, setUndo] = useState(null);
  const undoTimer = useRef(null);
  // True while restoring a file can still be undone: nothing is uploaded until then (see sync.js).
  const held = useRef(false);
  const clearUndo = useCallback(() => {
    held.current = false;
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = null;
    setUndo(null);
  }, []);
  useEffect(() => () => undoTimer.current && clearTimeout(undoTimer.current), []);

  const applySet = useCallback(
    (fn) =>
      commit((prev) => {
        const s = clone(prev.set);
        fn(s);
        return { ...prev, set: s };
      }, 'set'),
    [commit]
  );

  // Any other change ends the chance to undo, so Undo never throws away newer edits.
  const updateSet = useCallback(
    (fn) => {
      if (undoTimer.current) clearUndo();
      applySet(fn);
    },
    [applySet, clearUndo]
  );

  // Remove straight away and offer Undo for 5 seconds.
  const remove = useCallback(
    (label, fn) => {
      if (undoTimer.current) clearTimeout(undoTimer.current);
      held.current = false;
      let before = null;
      commit((prev) => {
        before = prev.set;
        const s = clone(prev.set);
        fn(s);
        return { ...prev, set: s };
      }, 'set');
      setUndo({ label, restore: () => commit((prev) => ({ ...prev, set: before }), 'set') });
      // Longer when a screen reader is on, so there's time to reach the Undo button.
      undoTimer.current = setTimeout(clearUndo, readerOn() ? 20000 : 6000);
    },
    [commit, clearUndo]
  );

  const undoRemove = useCallback(() => {
    if (undo) undo.restore();
    clearUndo();
  }, [undo, clearUndo]);

  const updateDay = useCallback(
    (date, fn) =>
      commit((prev) => {
        const d = clone(getDay(prev.days, date));
        fn(d);
        return { ...prev, days: { ...prev.days, [date]: d } };
      }, date),
    [commit]
  );

  // For backup: the planner plus when each part last changed.
  const snapshot = useCallback(() => {
    const cur = latest.current;
    return { set: cur.set, days: cur.days, ...stamps.current, dayT: { ...stamps.current.dayT }, held: held.current };
  }, []);

  // The stamps say what the saved planner means, so they never reach the phone ahead of it:
  // otherwise an older copy read back later would look like a deliberate change.
  const saveAgreed = useCallback(() => {
    if (!dirty.current && !saving.current) { saveStamps(); return; }
    dirty.current = true;
    flush();
  }, [saveStamps, flush]);
  // What this phone and the backup now agree on. null: backup is off, nothing to remember.
  const setAgreed = useCallback((agreed) => {
    const st = stamps.current;
    // An upload that began before a file was restored says nothing about the restored planner.
    if (agreed && st.replace && (agreed.gen || 0) < st.gen) return;
    const next = agreed ? baseFrom(latest.current, agreed) : null;
    const gen = agreed ? agreed.gen || 0 : st.gen;
    const changed = JSON.stringify(next) !== JSON.stringify(st.base) || gen !== st.gen;
    st.base = next;
    st.gen = gen;
    if (changed) saveAgreed();
  }, [saveAgreed]);
  // The backup now holds the restored planner.
  const replaceDone = useCallback(() => {
    if (!stamps.current.replace) return;
    stamps.current.replace = false;
    saveAgreed();
  }, [saveAgreed]);

  // Takes in what came from the backup (already merged), keeping its stamps.
  const applyMerged = useCallback(
    (m) => {
      if (undoTimer.current) clearUndo();
      stamps.current = { ...stamps.current, setT: m.setT || 0, dayT: { ...(m.dayT || {}) } };
      commit(() => ({ set: migrate(m.set), days: m.days }));
      setFresh(false);
    },
    [commit, clearUndo]
  );

  // Replaces the whole planner (restoring a backup file), with Undo.
  const replaceAll = useCallback(
    (label, next) => {
      if (undoTimer.current) clearTimeout(undoTimer.current);
      const before = latest.current;
      const st = stamps.current;
      const was = clone(st);
      const now = Math.max(Date.now(), st.setT + 1, ...Object.values(st.dayT).map((t) => t + 1));
      held.current = true;
      stamps.current = { setT: now, dayT: Object.fromEntries(Object.keys(next.days).map((k) => [k, now])), base: st.base ? { days: {} } : null, gen: Math.max(now, st.gen + 1), replace: true };
      commit(() => ({ set: migrate(next.set), days: next.days }));
      setUndo({ label, restore: () => { stamps.current = was; commit(() => before); } });
      undoTimer.current = setTimeout(clearUndo, readerOn() ? 20000 : 6000);
    },
    [commit, clearUndo]
  );

  const value = useMemo(
    () =>
      data
        ? { uid, set: data.set, days: data.days, updateSet, updateDay, remove, undo, undoRemove, clearUndo, stopSaving, snapshot, applyMerged, setAgreed, replaceDone, replaceAll, fresh, saves, saveFailed, flush }
        : null,
    [data, updateSet, updateDay, remove, undo, undoRemove, clearUndo, stopSaving, snapshot, applyMerged, setAgreed, replaceDone, replaceAll, fresh, saves, saveFailed, flush, uid]
  );

  const retry = () => { setLoadError(false); setAttempt((n) => n + 1); };
  // Put the unreadable copy aside and start empty, so the backup fills the planner again.
  const fromBackup = async () => {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k === dataKey(uid) || k === stampsKey(uid) || k.startsWith(`plumo.days.${uid}.`));
    for (const k of keys) {
      const v = await AsyncStorage.getItem(k);
      if (v != null) await AsyncStorage.setItem(`${damagedKey(uid)}${Date.now()}.${k}`, v);
    }
    await AsyncStorage.multiRemove(keys);
    // This phone knows nothing now: whatever is set up before the backup arrives mustn't replace it.
    await AsyncStorage.removeItem(`plumo.sync.${uid}`);
    const key = await AsyncStorage.getItem(`plumo.vault.${uid}`);
    if (key) await AsyncStorage.setItem(`plumo.vault.${uid}`, JSON.stringify({ ...JSON.parse(key), adopt: true, join: undefined }));
    stamps.current = { setT: 0, dayT: {}, base: null, gen: 0, replace: false };
    retry();
  };
  if (loadError) return <LoadError uid={uid} onRetry={retry} onBackup={fromBackup} onSignOut={onSignOut} />;
  if (!value) return null;
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  return useContext(StoreCtx);
}

export const TABS = ['Today', 'Week', 'Goals', 'Journal'];

export function NavProvider({ children }) {
  const [tab, setTab] = useState('Today');
  const [day, setDay] = useState(today());
  const [week, setWeek] = useState(monday());
  const [journalDay, setJournalDay] = useState(today());
  const [coach, setCoach] = useState('goals');
  // The year view on the Week tab (session only, not saved).
  const [weekMode, setWeekMode] = useState('week');
  const [yearBy, setYearBy] = useState({ kind: 'habits' });
  const [yearView, setYearView] = useState('days');
  const [yearShown, setYearShown] = useState(null);
  // The + sheet: false, true, or 'forget' to open it on Don't forget.
  const [adding, setAdding] = useState(false);
  const stack = useRef([]);
  const [paywallReason, setPaywallReason] = useState('');
  const [welcomeAgain, setWelcomeAgain] = useState(false);
  const [welcomeNewYear, setWelcomeNewYear] = useState(false);
  const [promptSeen, setPromptSeen] = useState(false);
  // Half-written things (a new goal, a milestone), kept until the app closes: see useKept.
  const kept = useRef({});
  const [reviewYear, setReviewYear] = useState(null); // null: the plan year
  // A new day (app left open past midnight, or back from the background): every page moves to it.
  const shownToday = useRef(today());
  useEffect(() => {
    const check = () => {
      const now = today();
      if (now === shownToday.current) return;
      // Never while someone is writing: half a sentence would land on the next day.
      if (typing()) return;
      shownToday.current = now;
      setDay(now);
      setJournalDay(now);
      setWeek(monday(now));
    };
    let left = 0;
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') { left = left || Date.now(); return; }
      // Back after a while with the keyboard still up: that writing is finished.
      if (left && Date.now() - left > 30 * 60000 && today() !== shownToday.current) Keyboard.dismiss();
      left = 0;
      setTimeout(check, 50);
    });
    const iv = setInterval(check, 20000);
    return () => { sub.remove(); clearInterval(iv); };
  }, []);

  // Pages outside the tab row (Edit, Coaches, Account, Premium, Review) open on top of
  // where you were, and Close goes back there, one page at a time.
  const open = useCallback((t) => {
    setTab((cur) => {
      if (cur !== t) stack.current.push(cur);
      return t;
    });
  }, []);
  const switchTab = useCallback((t) => {
    stack.current = [];
    setTab(t);
  }, []);
  const openPaywall = useCallback((reason = '') => {
    setPaywallReason(reason);
    open('Premium');
  }, [open]);
  const back = useCallback(() => setTab(stack.current.pop() || 'Today'), []);
  const value = useMemo(
    () => ({ kept, reviewYear, setReviewYear, adding, setAdding, tab, setTab: switchTab, open, back, openPaywall, paywallReason, welcomeAgain, setWelcomeAgain, welcomeNewYear, setWelcomeNewYear, promptSeen, setPromptSeen, day, setDay, week, setWeek, journalDay, setJournalDay, coach, setCoach, weekMode, setWeekMode, yearBy, setYearBy, yearView, setYearView, yearShown, setYearShown }),
    [reviewYear, adding, tab, switchTab, open, back, openPaywall, paywallReason, welcomeAgain, welcomeNewYear, promptSeen, day, week, journalDay, coach, weekMode, yearBy, yearView, yearShown]
  );
  return <NavCtx.Provider value={value}>{children}</NavCtx.Provider>;
}

// Is a text box focused right now?
function typing() {
  const st = TextInput.State;
  const f = st && (st.currentlyFocusedInput ? st.currentlyFocusedInput() : st.currentlyFocusedField && st.currentlyFocusedField());
  return !!f;
}

// Like useState for text someone is still typing: it survives going to another page and back.
export function useKept(key, initial) {
  const { kept } = useContext(NavCtx);
  const [v, setV] = useState(key in kept.current ? kept.current[key] : initial);
  const set = useCallback((x) => { kept.current[key] = x; setV(x); }, [key]);
  return [v, set];
}

export function useNav() {
  return useContext(NavCtx);
}

// Shown when saved data exists but can't be read. Nothing is overwritten.
function LoadError({ uid, onRetry, onBackup, onSignOut }) {
  const th = useTheme();
  const [hasBackup, setHasBackup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    AsyncStorage.multiGet([`plumo.vault.${uid}`, `plumo.sync.${uid}`])
      .then(([[, v], [, m]]) => setHasBackup(!!v && !!m && JSON.parse(m).rev != null)).catch(() => {});
  }, [uid]);
  const link = (title, onPress) => (
    <Pressable accessibilityRole="button" disabled={busy} onPress={onPress} style={{ minHeight: 44, justifyContent: 'center' }}>
      <Text style={{ fontSize: 15, color: th.deep, textAlign: 'center' }}>{title}</Text>
    </Pressable>
  );
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16, backgroundColor: th.bg }}>
      <Text style={{ fontSize: 18, color: th.ink, textAlign: 'center' }}>Your planner couldn’t be opened just now.</Text>
      <Text style={{ fontSize: 14, color: th.mute, textAlign: 'center' }}>Nothing has been changed or lost. Try again, or restart the app.</Text>
      <Pressable accessibilityRole="button" onPress={onRetry} style={{ minHeight: 48, paddingHorizontal: 24, borderRadius: 24, backgroundColor: th.fill, justifyContent: 'center' }}>
        <Text style={{ color: th.onRose, fontSize: 15 }}>Try again</Text>
      </Pressable>
      {hasBackup ? link('Bring back my last backup', async () => {
        setBusy(true);
        try { await onBackup(); } catch (e) { setMsg('That didn’t work just now. Restart your phone and try again.'); setBusy(false); }
      }) : null}
      {onSignOut ? link('Sign out', onSignOut) : null}
      {msg ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: th.danger, textAlign: 'center' }}>{msg}</Text> : null}
    </View>
  );
}
