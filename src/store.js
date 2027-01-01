import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, Platform, Pressable, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from './theme';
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
export async function removeAccountData(uid) {
  const keys = await AsyncStorage.getAllKeys();
  const exact = [dataKey(uid), stampsKey(uid), `plumo.previewPremium.${uid}`, `plumo.vault.${uid}`, `plumo.sync.${uid}`, `plumo.previewCloud.${uid}`, `plumo.reminders.${uid}`, `plumo.health.${uid}`];
  const mine = keys.filter((k) => exact.includes(k) || k.startsWith(`plumo.days.${uid}.`));
  if (mine.length) await AsyncStorage.multiRemove(mine);
}

const StoreCtx = createContext(null);
const NavCtx = createContext(null);

const clone = (v) => JSON.parse(JSON.stringify(v));

export function StoreProvider({ children, uid }) {
  const STORAGE_KEY = dataKey(uid);
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(null);
  const timer = useRef(null);
  const dirty = useRef(false);
  // What each year's days looked like when last written, so unchanged years aren't rewritten.
  const written = useRef({});
  const stamps = useRef({ setT: 0, dayT: {} });
  // True when this phone had no planner for this account (a new phone, or a fresh sign-up).
  const [fresh, setFresh] = useState(false);
  // Goes up after every save, so backup knows there is something new to upload.
  const [saves, setSaves] = useState(0);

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
          stamps.current = { setT: Number(st.setT) || 0, dayT: st.dayT && typeof st.dayT === 'object' ? st.dayT : {} };
        } else if (raw) {
          // Saved before stamps existed: older than any change made from now on.
          stamps.current = { setT: 1, dayT: {} };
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
    AsyncStorage.multiSet(pairs)
      .then(() => {
        written.current = nextWritten;
        setSaves((n) => n + 1);
      })
      .catch(() => {
        // Try again shortly; nothing is lost while the app stays open.
        dirty.current = true;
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
      const now = Date.now();
      if (stamp === 'set') stamps.current.setT = now;
      else if (stamp) stamps.current.dayT = { ...stamps.current.dayT, [stamp]: now };
      setData((prev) => {
        const next = fn(prev);
        latest.current = next;
        return next;
      });
      dirty.current = true;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, 400);
    },
    [flush]
  );

  // The last removal, kept for a few seconds so it can be undone with one tap.
  const [undo, setUndo] = useState(null);
  const undoTimer = useRef(null);
  const readerOn = useRef(false);
  useEffect(() => {
    // (React Native Web always answers yes here, so the web preview keeps the normal timing.)
    if (Platform.OS === 'web') return undefined;
    AccessibilityInfo.isScreenReaderEnabled().then((v) => (readerOn.current = !!v)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', (v) => (readerOn.current = !!v));
    return () => sub && sub.remove && sub.remove();
  }, []);
  const clearUndo = useCallback(() => {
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
      let before = null;
      commit((prev) => {
        before = prev.set;
        const s = clone(prev.set);
        fn(s);
        return { ...prev, set: s };
      }, 'set');
      setUndo({ label, restore: () => commit((prev) => ({ ...prev, set: before }), 'set') });
      // Longer when a screen reader is on, so there's time to reach the Undo button.
      undoTimer.current = setTimeout(clearUndo, readerOn.current ? 20000 : 6000);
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
    return { set: cur.set, days: cur.days, setT: stamps.current.setT, dayT: { ...stamps.current.dayT } };
  }, []);

  // Takes in what came from the backup (already merged), keeping its stamps.
  const applyMerged = useCallback(
    (m) => {
      if (undoTimer.current) clearUndo();
      stamps.current = { setT: m.setT || 0, dayT: { ...(m.dayT || {}) } };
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
      const now = Date.now();
      const stampAll = (d) => {
        stamps.current = { setT: now, dayT: Object.fromEntries(Object.keys(d.days).map((k) => [k, now])) };
      };
      stampAll(next);
      commit(() => ({ set: migrate(next.set), days: next.days }));
      setUndo({ label, restore: () => { stampAll(before); commit(() => before); } });
      undoTimer.current = setTimeout(clearUndo, readerOn.current ? 20000 : 6000);
    },
    [commit, clearUndo]
  );

  const value = useMemo(
    () =>
      data
        ? { uid, set: data.set, days: data.days, updateSet, updateDay, remove, undo, undoRemove, clearUndo, stopSaving, snapshot, applyMerged, replaceAll, fresh, saves, flush }
        : null,
    [data, updateSet, updateDay, remove, undo, undoRemove, clearUndo, stopSaving, snapshot, applyMerged, replaceAll, fresh, saves, flush, uid]
  );

  if (loadError) return <LoadError onRetry={() => { setLoadError(false); setAttempt((n) => n + 1); }} />;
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
  // After midnight (app left open, or back from the background), pages that were on
  // "today" move to the new today; a day picked on purpose stays put.
  const shownToday = useRef(today());
  useEffect(() => {
    const check = () => {
      const was = shownToday.current;
      const now = today();
      if (now === was) return;
      shownToday.current = now;
      setDay((d) => (d === was ? now : d));
      setJournalDay((d) => (d === was ? now : d));
      setWeek((w) => (w === monday(was) ? monday(now) : w));
    };
    const sub = AppState.addEventListener('change', (st) => st === 'active' && check());
    const iv = setInterval(check, 60000);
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
    () => ({ adding, setAdding, tab, setTab: switchTab, open, back, openPaywall, paywallReason, welcomeAgain, setWelcomeAgain, welcomeNewYear, setWelcomeNewYear, promptSeen, setPromptSeen, day, setDay, week, setWeek, journalDay, setJournalDay, coach, setCoach, weekMode, setWeekMode, yearBy, setYearBy, yearView, setYearView, yearShown, setYearShown }),
    [adding, tab, switchTab, open, back, openPaywall, paywallReason, welcomeAgain, welcomeNewYear, promptSeen, day, week, journalDay, coach, weekMode, yearBy, yearView, yearShown]
  );
  return <NavCtx.Provider value={value}>{children}</NavCtx.Provider>;
}

export function useNav() {
  return useContext(NavCtx);
}

// Shown when saved data exists but can't be read. Nothing is overwritten.
function LoadError({ onRetry }) {
  const th = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16, backgroundColor: th.bg }}>
      <Text style={{ fontSize: 18, color: th.ink, textAlign: 'center' }}>Your planner couldn’t be opened just now.</Text>
      <Text style={{ fontSize: 14, color: th.mute, textAlign: 'center' }}>Nothing has been changed or lost. Try again, or restart the app.</Text>
      <Pressable accessibilityRole="button" onPress={onRetry} style={{ minHeight: 48, paddingHorizontal: 24, borderRadius: 24, backgroundColor: th.fill, justifyContent: 'center' }}>
        <Text style={{ color: th.onRose, fontSize: 15 }}>Try again</Text>
      </Pressable>
    </View>
  );
}
