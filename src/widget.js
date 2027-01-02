// Keeps the home screen widget in step with the planner, and brings its ticks back (iPhone only).
// What it shows is worked out in widgetPlan.js; how it looks is in widget/PlumoToday.ios.js.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useStore } from './store';
import { useLock } from './lock';
import { PALETTES, usePalette } from './theme';
import { today } from './utils';
import { latestOnly } from './reminderPlan';
import { chooseNames, cleanWidget, namesShown, planWidget, readTaps, tapDay, tapOnce, withTaps } from './widgetPlan';
import PlumoToday from './widget/PlumoToday';

export const widgetKey = (uid) => `plumo.widget.${uid}`;

const colours = (palette) => {
  const one = ({ bg, ink, mute, edge, fill }) => ({ bg, ink, mute, edge, fill });
  const p = PALETTES[palette] || PALETTES.forest;
  return { light: one(p.light), dark: one(p.dark) };
};

// For when nobody is signed in (see Gate in App.js): nobody's names stay on the home screen.
export function clearWidget(palette) {
  if (!PlumoToday) return;
  try {
    PlumoToday.updateSnapshot({ empty: 1, colours: colours(palette) });
  } catch (e) {}
}

const Ctx = createContext(null);
export const useWidget = () => useContext(Ctx);

export function WidgetProvider({ children }) {
  const { uid, set, days, updateSet, updateDay } = useStore();
  const { lock } = useLock();
  const palette = usePalette();
  const [settings, setSettings] = useState(null);
  const [day, setDay] = useState(today());
  const timer = useRef(null);
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; clearTimeout(timer.current); }; }, []);

  useEffect(() => {
    AsyncStorage.getItem(widgetKey(uid)).then((raw) => cleanWidget(raw ? JSON.parse(raw) : null)).catch(() => cleanWidget(null)).then((w) => live.current && setSettings(w));
  }, [uid]);
  const names = !!settings && namesShown(settings, lock.on);

  // Take the ticks first, then show the new list. One at a time, always with the newest planner.
  const step = useRef(null);
  step.current = async () => {
    if (!PlumoToday || !settings) return;
    const entries = await PlumoToday.getTimeline();
    if (!live.current) return;
    const now = latest.current;
    const taps = readTaps(entries, uid);
    const next = withTaps(now.set, now.days, taps);
    if (next.changedSet) updateSet((s) => { taps.forEach((x) => tapOnce(s, x)); });
    next.changedDays.forEach((d) => updateDay(d, (log) => { taps.filter((x) => x.day === d).forEach((x) => tapDay(now.set, log, x)); }));
    PlumoToday.updateTimeline(planWidget({ uid, set: next.set, days: next.days, colours: colours(palette), names }));
  };
  const latest = useRef({});
  latest.current = { set, days };
  const queue = useMemo(() => latestOnly(() => step.current()), []);
  const refresh = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = null;
    queue().catch(() => {});
  }, [queue]);

  // Opened or back from the home screen: ticks may be waiting. Leaving: don't wait, Plumo may be closed.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') { setDay(today()); refresh(); }
      else if (timer.current) refresh();
    });
    return () => sub.remove();
  }, [refresh]);
  useEffect(() => { if (settings) refresh(); }, [settings, names, palette]);
  // Only what the widget shows: typing in the journal shouldn't redraw it.
  const shown = useMemo(() => (PlumoToday ? JSON.stringify(planWidget({ uid, set, days, names: true })) : ''), [uid, set, days, day]);
  useEffect(() => {
    if (!settings) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(refresh, 800);
  }, [shown]);

  const setNames = useCallback((on) => {
    const next = chooseNames(on, lock.on);
    setSettings(next);
    AsyncStorage.setItem(widgetKey(uid), JSON.stringify(next)).catch(() => {});
  }, [lock.on, uid]);
  const value = useMemo(() => ({ available: !!PlumoToday && !!settings, names, setNames }), [settings, names, setNames]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
