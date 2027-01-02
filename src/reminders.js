// Morning and evening reminders: local notifications scheduled on this phone (no server, no push tokens).
// Settings are per phone, not synced: each phone has its own reminders.
// The next 30 days are scheduled one by one, so the evening one can stay quiet on days that are
// already filled in, and the words can follow the plan. Re-scheduled whenever the app opens or the day changes.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNav, useStore } from './store';
import { getDay, monday, today, weekDates } from './utils';
import { cleanReminders, latestOnly, planReminders } from './reminderPlan';

let N = null;
if (Platform.OS !== 'web') {
  try {
    N = require('expo-notifications');
  } catch (e) {
    N = null;
  }
}

export const remindersKey = (uid) => `plumo.reminders.${uid}`;
export { cleanReminders, dayDone, planReminders, reminderText, REMINDER_DEFAULTS, shiftTime, timeLabel } from './reminderPlan';

export const remindersAvailable = !!N;

if (N) {
  try {
    // Inside the app a reminder would only repeat what's on screen.
    N.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    });
  } catch (e) {}
}

const schedule = latestOnly(async (list) => {
  if (!N) return;
  await N.cancelAllScheduledNotificationsAsync();
  if (!list.length) return;
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync('reminders', { name: 'Reminders', importance: N.AndroidImportance ? N.AndroidImportance.DEFAULT : 3 });
  }
  // All at once: one by one took over a second, and closing the app stopped it halfway.
  await Promise.all(list.map((r) =>
    N.scheduleNotificationAsync({
      content: { title: r.title, body: r.body, data: { plumo: r.kind, date: r.date } },
      trigger: { type: N.SchedulableTriggerInputTypes ? N.SchedulableTriggerInputTypes.DATE : 'date', date: r.at, channelId: 'reminders' },
    })
  ));
});

// For when nobody is signed in (see Gate in App.js).
export const cancelReminders = () => schedule([]).catch(() => {});

// Returns 'granted' | 'denied' | 'unavailable'.
async function askPermission() {
  if (!N) return 'unavailable';
  const cur = await N.getPermissionsAsync();
  if (cur.granted || (cur.ios && cur.ios.status === 3)) return 'granted';
  if (!cur.canAskAgain) return 'denied';
  const next = await N.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  return next.granted || (next.ios && next.ios.status === 3) ? 'granted' : 'denied';
}

const Ctx = createContext(null);

export function RemindersProvider({ children }) {
  const { uid, set, days } = useStore();
  const { setTab, setDay } = useNav();
  const [settings, setSettings] = useState(null);
  const [denied, setDenied] = useState(false);
  const [day, setToday] = useState(today());
  const timer = useRef(null);

  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(remindersKey(uid))
      .then((raw) => live && setSettings(cleanReminders(raw ? JSON.parse(raw) : null)))
      .catch(() => live && setSettings(cleanReminders(null)));
    return () => { live = false; };
  }, [uid]);

  // Hands the newest plan to the phone now, in place of any re-plan still waiting.
  const planNow = useRef(null);
  planNow.current = () => {
    clearTimeout(timer.current);
    timer.current = null;
    if (settings) schedule(planReminders(settings, set, days)).catch(() => {});
  };

  // Back from the background: check for a new day. Leaving the app: don't wait, it may be closed.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') setToday(today());
      else if (timer.current) planNow.current();
    });
    return () => sub.remove();
  }, []);

  // A reminder switched on or off, or moved: straight away.
  useEffect(() => { planNow.current(); }, [settings]);

  // Today's evening words and "already done" follow what's ticked today and this week, so re-plan shortly after changes.
  const todayLog = JSON.stringify(weekDates(monday(day)).map((d) => (d === day ? getDay(days, d) : getDay(days, d).h)));
  useEffect(() => {
    if (!settings) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => planNow.current(), 1500);
  }, [set.habits, set.trackers, set.today, set.keep, todayLog, day]);

  // Never cancel reminders here: iOS also takes this provider away when the app is swiped closed,
  // and they must still arrive then. Signing out cancels them in Gate (App.js).
  useEffect(() => () => clearTimeout(timer.current), []);

  // Tapping a reminder opens Today.
  useEffect(() => {
    if (!N) return undefined;
    const sub = N.addNotificationResponseReceivedListener(() => {
      setDay(today());
      setTab('Today');
    });
    return () => sub.remove();
  }, [setTab, setDay]);

  const update = useCallback(
    async (kind, patch) => {
      const next = cleanReminders({ ...settings, [kind]: { ...settings[kind], ...patch } });
      if (patch.on) {
        const p = await askPermission();
        if (p === 'denied') {
          setDenied(true);
          return false;
        }
        setDenied(false);
      }
      setSettings(next);
      AsyncStorage.setItem(remindersKey(uid), JSON.stringify(next)).catch(() => {});
      return true;
    },
    [settings, uid]
  );

  const value = useMemo(() => ({ settings, update, denied, available: !!N }), [settings, update, denied]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useReminders() {
  return useContext(Ctx);
}
