// Apple Health (iPhone) and Health Connect (Android): read-only daily totals that fill in
// Plumo's daily targets. Nothing is written to Health, and nothing read from it goes to the
// coach server unless the person allows it (Apple requires consent for third parties).
//
// How numbers combine: for each day, a target takes the Health number when it's higher than what's
// already there. So a number typed by hand that's higher stays; a lower one is topped up.
// Only targets that are turned on are filled in. Settings are per phone, not synced.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { useStore } from './store';
import { addDays, parse, today } from './utils';

export const healthKey = (uid) => `plumo.health.${uid}`;
export const HEALTH_TRACKERS = ['steps', 'water', 'move', 'sleep', 'mindful'];
export const HEALTH_NAME = Platform.OS === 'android' ? 'Health Connect' : 'Apple Health';
const FIRST_DAYS = 30; // how far back the first import goes
const MIN_GAP = 60 * 1000;

// Expo Go can't load HealthKit or Health Connect: that needs Plumo's own app build.
const inExpoGo = Constants.executionEnvironment === 'storeClient' || Constants.appOwnership === 'expo';

// ---------- Day boundaries (local time; never toISOString for day keys) ----------

const startOf = (iso) => { const d = parse(iso); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
import { dayList, healthChanges, healthFilled, healthMarks, importDays, localKey, minutesByDay, sleepByDay, toTrackerValues, utcStamp } from './healthMath';
export { healthChanges, toTrackerValues, sleepByDay, minutesByDay };

// ---------- Sources ----------

// Apple Health through @kingstinct/react-native-healthkit.
function appleSource() {
  let HK;
  try { HK = require('@kingstinct/react-native-healthkit'); } catch (e) { return null; }
  if (!HK || !HK.isHealthDataAvailable || !HK.isHealthDataAvailable()) return null;
  const Q = {
    steps: 'HKQuantityTypeIdentifierStepCount',
    water: 'HKQuantityTypeIdentifierDietaryWater',
    move: 'HKQuantityTypeIdentifierAppleExerciseTime',
  };
  const C = { sleep: 'HKCategoryTypeIdentifierSleepAnalysis', mindful: 'HKCategoryTypeIdentifierMindfulSession' };
  const UNITS = { steps: 'count', water: 'L', move: 'min' };
  return {
    async connect() {
      await HK.requestAuthorization({ toRead: [...Object.values(Q), ...Object.values(C)] });
      // HealthKit never says whether reading was allowed (privacy): an empty result just means no data.
      return true;
    },
    async read(from, to) {
      const start = startOf(from);
      const end = startOf(addDays(to, 1));
      const out = {};
      const add = (k, field, v) => { (out[k] = out[k] || {})[field] = (out[k][field] || 0) + v; };
      for (const [field, id] of Object.entries(Q)) {
        try {
          const rows = await HK.queryStatisticsCollectionForQuantity(id, ['cumulativeSum'], start, { day: 1 }, { filter: { date: { startDate: start, endDate: end } }, unit: UNITS[field] });
          for (const r of rows || []) {
            if (r.startDate && r.sumQuantity) add(localKey(new Date(r.startDate)), field, r.sumQuantity.quantity || 0);
          }
        } catch (e) {}
      }
      try {
        // Sleep stages that are actually asleep (not "in bed" or "awake"), from the evening before.
        const sleep = await HK.queryCategorySamples(C.sleep, { limit: -1, filter: { date: { startDate: new Date(start.getTime() - 18 * 3600000), endDate: end } } });
        const asleep = (sleep || []).filter((s) => [1, 3, 4, 5].includes(s.value)).map((s) => [new Date(s.startDate).getTime(), new Date(s.endDate).getTime()]);
        for (const [k, h] of Object.entries(sleepByDay(asleep))) if (k >= from && k <= to) add(k, 'sleep', h);
      } catch (e) {}
      try {
        const mind = await HK.queryCategorySamples(C.mindful, { limit: -1, filter: { date: { startDate: start, endDate: end } } });
        const iv = (mind || []).map((s) => [new Date(s.startDate).getTime(), new Date(s.endDate).getTime()]);
        for (const [k, m] of Object.entries(minutesByDay(iv))) if (k >= from && k <= to) add(k, 'mindful', m);
      } catch (e) {}
      return out;
    },
    openSettings() { Linking.openURL('x-apple-health://').catch(() => Linking.openSettings()); },
  };
}

// Android Health Connect through react-native-health-connect.
function androidSource() {
  let HC;
  try { HC = require('react-native-health-connect'); } catch (e) { return null; }
  if (!HC || !HC.initialize) return null;
  const PERMS = [
    { accessType: 'read', recordType: 'Steps' },
    { accessType: 'read', recordType: 'Hydration' },
    { accessType: 'read', recordType: 'ExerciseSession' },
    { accessType: 'read', recordType: 'SleepSession' },
    { accessType: 'read', recordType: 'MindfulnessSession' },
  ];
  let ready = false;
  const init = async () => {
    if (ready) return true;
    const status = await HC.getSdkStatus();
    if (status !== 3) return false; // 3 = available; otherwise Health Connect isn't installed or needs an update
    ready = await HC.initialize();
    return ready;
  };
  const granted = async () => {
    const g = await HC.getGrantedPermissions();
    return new Set((g || []).filter((p) => p.accessType === 'read').map((p) => p.recordType));
  };
  return {
    async connect() {
      if (!(await init())) return 'missing';
      let got;
      try { got = await HC.requestPermission(PERMS); } catch (e) { got = await HC.requestPermission(PERMS.slice(0, 4)); }
      return (got || []).length > 0;
    },
    async read(from, to) {
      if (!(await init())) return {};
      const ok = await granted();
      const out = {};
      const add = (k, field, v) => { (out[k] = out[k] || {})[field] = (out[k][field] || 0) + v; };
      for (const d of dayList(from, to)) {
        const range = { operator: 'between', startTime: utcStamp(startOf(d)), endTime: utcStamp(startOf(addDays(d, 1))) };
        const agg = async (recordType) => HC.aggregateRecord({ recordType, timeRangeFilter: range });
        try { if (ok.has('Steps')) add(d, 'steps', (await agg('Steps')).COUNT_TOTAL || 0); } catch (e) {}
        try { if (ok.has('Hydration')) add(d, 'water', ((await agg('Hydration')).VOLUME_TOTAL || {}).inLiters || 0); } catch (e) {}
        try { if (ok.has('ExerciseSession')) add(d, 'move', (((await agg('ExerciseSession')).EXERCISE_DURATION_TOTAL || {}).inSeconds || 0) / 60); } catch (e) {}
      }
      // Sleep: sessions ending on each day (from the evening before the first day).
      try {
        if (ok.has('SleepSession')) {
          const res = await HC.readRecords('SleepSession', { timeRangeFilter: { operator: 'between', startTime: utcStamp(new Date(startOf(from).getTime() - 18 * 3600000)), endTime: utcStamp(startOf(addDays(to, 1))) } });
          const iv = [];
          for (const r of res.records || []) {
            const stages = (r.stages || []).filter((s) => ![1, 3, 7].includes(s.stage)); // not awake, out of bed or awake-in-bed
            if (stages.length) stages.forEach((s) => iv.push([new Date(s.startTime).getTime(), new Date(s.endTime).getTime()]));
            else iv.push([new Date(r.startTime).getTime(), new Date(r.endTime).getTime()]);
          }
          for (const [k, h] of Object.entries(sleepByDay(iv))) if (k >= from && k <= to) add(k, 'sleep', h);
        }
      } catch (e) {}
      try {
        if (ok.has('MindfulnessSession')) {
          const res = await HC.readRecords('MindfulnessSession', { timeRangeFilter: { operator: 'between', startTime: utcStamp(startOf(from)), endTime: utcStamp(startOf(addDays(to, 1))) } });
          const iv = (res.records || []).map((r) => [new Date(r.startTime).getTime(), new Date(r.endTime).getTime()]);
          for (const [k, m] of Object.entries(minutesByDay(iv))) if (k >= from && k <= to) add(k, 'mindful', m);
        }
      } catch (e) {}
      return out;
    },
    openSettings() { try { HC.openHealthConnectSettings(); } catch (e) { Linking.openSettings(); } },
  };
}

// Web preview: made-up numbers so the flow can be tried. Clearly labelled in the UI.
export function previewSource() {
  const rnd = (d, salt) => {
    let x = 0;
    for (const c of d + salt) x = (x * 31 + c.charCodeAt(0)) % 100003;
    return (x % 1000) / 1000;
  };
  return {
    preview: true,
    async connect() { return true; },
    async read(from, to) {
      const out = {};
      for (const d of dayList(from, to)) {
        const part = d === today() ? Math.min(1, Math.max(0.2, (new Date().getHours() - 6) / 15)) : 1;
        out[d] = {
          steps: Math.round((3000 + rnd(d, 's') * 9000) * part),
          water: Math.round((0.5 + rnd(d, 'w') * 1.5) * part * 4) / 4,
          move: Math.round(rnd(d, 'm') * 60 * part),
          sleep: Math.round((6 + rnd(d, 'z') * 2.5) * 10) / 10,
          mindful: rnd(d, 'i') > 0.5 ? Math.round(5 + rnd(d, 'j') * 15) : 0,
        };
      }
      return out;
    },
    openSettings() {},
  };
}

function pickSource() {
  if (Platform.OS === 'web') return previewSource();
  if (inExpoGo) return null;
  return Platform.OS === 'ios' ? appleSource() : androidSource();
}

// ---------- Provider ----------

const Ctx = createContext(null);

export function HealthProvider({ children }) {
  const { uid, set, days, updateDay } = useStore();
  const [st, setSt] = useState(null); // { on, coach, last, filled }
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const source = useMemo(() => pickSource(), []);
  const latest = useRef({ set, days });
  latest.current = { set, days };
  const lastRun = useRef(0);
  // Always the newest settings: an import takes a while, and must not write back old ones.
  const now = useRef(null);

  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(healthKey(uid))
      .then((raw) => {
        const v = raw ? JSON.parse(raw) : {};
        // `filled` was added later: without it nothing is labelled until the next import.
        if (live) setSt(now.current = { on: !!v.on, coach: !!v.coach, asked: !!v.asked, last: typeof v.last === 'number' ? v.last : 0, filled: v.filled && typeof v.filled === 'object' ? v.filled : {} });
      })
      .catch(() => live && setSt(now.current = { on: false, coach: false, asked: false, last: 0, filled: {} }));
    return () => { live = false; };
  }, [uid]);

  const save = useCallback((next) => {
    now.current = next;
    setSt(next);
    AsyncStorage.setItem(healthKey(uid), JSON.stringify(next)).catch(() => {});
  }, [uid]);

  const importNow = useCallback(async (force) => {
    const cur = now.current;
    if (!source || !cur || !cur.on) return 0;
    if (!force && Date.now() - lastRun.current < MIN_GAP) return 0;
    lastRun.current = Date.now();
    const t = today();
    const from = addDays(t, 1 - importDays(cur.last, Date.now(), FIRST_DAYS));
    let byDay;
    try { byDay = await source.read(from, t); } catch (e) { return 0; }
    if (!now.current.on) return 0; // disconnected while reading
    const { set: s, days: ds } = latest.current;
    const changes = healthChanges(byDay, s, ds);
    Object.entries(changes).forEach(([d, vals]) => updateDay(d, (x) => { Object.assign(x.tr, vals); Object.assign(x.hf, vals); }));
    const filled = { ...now.current.filled, ...healthFilled(byDay, s, ds) };
    // Numbers filled in before they were marked on the day itself.
    Object.entries(healthMarks(filled, ds)).filter(([d]) => !changes[d]).forEach(([d, vals]) => updateDay(d, (x) => { Object.assign(x.hf, vals); }));
    save({ ...now.current, last: Date.now(), filled });
    return Object.keys(changes).length;
  }, [source, updateDay, save]);

  // Import when the app opens, comes back to the front, and every 10 minutes while open.
  useEffect(() => {
    if (!st || !st.on) return undefined;
    importNow();
    const sub = AppState.addEventListener('change', (a) => a === 'active' && importNow());
    const iv = setInterval(() => AppState.currentState === 'active' && importNow(), 10 * 60 * 1000);
    return () => { sub.remove(); clearInterval(iv); };
  }, [st && st.on]);

  const connect = useCallback(async () => {
    if (!source) return false;
    setBusy(true);
    setNote('');
    try {
      const r = await source.connect();
      if (r === 'missing') { setNote('Install or update Health Connect from Google Play, then try again.'); return false; }
      if (!r) { setNote(`Plumo wasn’t given access. You can allow it in ${HEALTH_NAME}.`); return false; }
      // Numbers from Health are asked about again, even if typed ones were already shared with coaches.
      save({ on: true, coach: false, asked: now.current ? now.current.asked : false, last: 0, filled: {} });
      const n = await importNow(true);
      setNote(n ? `Filled in ${n} ${n === 1 ? 'day' : 'days'} from ${HEALTH_NAME}.` : `Connected. Nothing new to fill in yet.`);
      return true;
    } catch (e) {
      setNote('Couldn’t connect right now. Try again.');
      return false;
    } finally {
      setBusy(false);
    }
  }, [source, save, importNow]);

  const disconnect = useCallback(() => { save({ on: false, coach: false, asked: now.current.asked, last: 0, filled: {} }); setNote(''); }, [save]);
  const setCoach = useCallback((v) => save({ ...now.current, coach: !!v }), [save]);
  // asked: this phone's person has said yes to sending their messages and plan to the coaches.
  const setAsked = useCallback((v) => save({ ...now.current, asked: !!v, coach: v ? now.current.coach : false }), [save]);
  const refresh = useCallback(async () => {
    setBusy(true);
    const n = await importNow(true);
    setBusy(false);
    setNote(n ? `New numbers for ${n} ${n === 1 ? 'day' : 'days'}.` : 'Up to date.');
  }, [importNow]);

  const value = useMemo(() => ({
    ready: !!st,
    on: !!(st && st.on),
    coach: !!(st && st.coach),
    asked: !!(st && st.asked),
    last: st ? st.last : 0,
    filled: st ? st.filled : {},
    available: !!source,
    preview: !!(source && source.preview),
    expoGo: inExpoGo,
    busy, note, connect, disconnect, setCoach, setAsked, refresh,
    openSettings: () => source && source.openSettings(),
  }), [st, source, busy, note, connect, disconnect, setCoach, setAsked, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useHealth() {
  return useContext(Ctx);
}
