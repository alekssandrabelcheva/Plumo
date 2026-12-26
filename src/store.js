import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { defaults, getDay, migrate, monday, today } from './utils';

// Data saved before accounts existed lived under this key. The first account that
// signs in on the device takes it over, so nothing is lost.
export const LEGACY_KEY = 'masterplan2027';
export const dataKey = (uid) => `plumo.data.${uid}`;

const StoreCtx = createContext(null);
const NavCtx = createContext(null);

const clone = (v) => JSON.parse(JSON.stringify(v));

export function StoreProvider({ children, uid }) {
  const STORAGE_KEY = dataKey(uid);
  const [data, setData] = useState(null);
  const latest = useRef(null);
  const timer = useRef(null);
  const dirty = useRef(false);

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
        if (raw) {
          const parsed = JSON.parse(raw);
          next = {
            set: migrate(parsed && parsed.set),
            days: parsed && parsed.days && typeof parsed.days === 'object' ? parsed.days : {},
          };
        }
      } catch (e) {
        // Broken blob: start fresh rather than crash.
      }
      if (alive) {
        latest.current = next;
        setData(next);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Keep the save function pointed at this account's key.
  const keyRef = useRef(STORAGE_KEY);
  keyRef.current = STORAGE_KEY;

  const flush = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (!dirty.current || !latest.current) return;
    dirty.current = false;
    AsyncStorage.setItem(keyRef.current, JSON.stringify(latest.current)).catch(() => {
      dirty.current = true;
    });
  }, []);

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
    (fn) => {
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
      }),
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
      });
      setUndo({ label, restore: () => commit((prev) => ({ ...prev, set: before })) });
      undoTimer.current = setTimeout(clearUndo, 5000);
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
      }),
    [commit]
  );

  const value = useMemo(
    () => (data ? { set: data.set, days: data.days, updateSet, updateDay, remove, undo, undoRemove, clearUndo } : null),
    [data, updateSet, updateDay, remove, undo, undoRemove, clearUndo]
  );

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
  const [prev, setPrev] = useState('Today');
  const [paywallReason, setPaywallReason] = useState('');
  const [welcomeAgain, setWelcomeAgain] = useState(false);
  const [welcomeNewYear, setWelcomeNewYear] = useState(false);
  const [promptSeen, setPromptSeen] = useState(false);
  // Screens outside the tab row (Coaches, Account, Premium) remember where you came from.
  const open = useCallback(
    (t) => {
      setTab((cur) => {
        if (TABS.includes(cur)) setPrev(cur);
        return t;
      });
    },
    []
  );
  const openPaywall = useCallback((reason = '') => {
    setPaywallReason(reason);
    open('Premium');
  }, [open]);
  const back = useCallback(() => setTab(prev), [prev]);
  const value = useMemo(
    () => ({ tab, setTab, open, back, openPaywall, paywallReason, welcomeAgain, setWelcomeAgain, welcomeNewYear, setWelcomeNewYear, promptSeen, setPromptSeen, day, setDay, week, setWeek, journalDay, setJournalDay, coach, setCoach }),
    [tab, open, back, openPaywall, paywallReason, welcomeAgain, welcomeNewYear, promptSeen, day, week, journalDay, coach]
  );
  return <NavCtx.Provider value={value}>{children}</NavCtx.Provider>;
}

export function useNav() {
  return useContext(NavCtx);
}
