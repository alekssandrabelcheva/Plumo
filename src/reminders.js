// Morning and evening reminders: local notifications scheduled on this phone (no server, no push tokens).
// Settings are per phone, not synced: each phone has its own reminders.
// The next 14 days are scheduled one by one, so the evening one can stay quiet on days that are
// already filled in, and the words can follow the plan. Re-scheduled whenever the app opens or the day changes.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNav, useStore } from './store';
import { getDay, today } from './utils';
import { cleanReminders, planReminders } from './reminderPlan';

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

async function schedule(list) {
  if (!N) return;
  await N.cancelAllScheduledNotificationsAsync();
  if (!list.length) return;
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync('reminders', { name: 'Reminders', importance: N.AndroidImportance ? N.AndroidImportance.DEFAULT : 3 });
  }
  for (const r of list) {
    await N.scheduleNotificationAsync({
      content: { title: r.title, body: r.body, data: { plumo: r.kind, date: r.date } },
      trigger: { type: N.SchedulableTriggerInputTypes ? N.SchedulableTriggerInputTypes.DATE : 'date', date: r.at, channelId: 'reminders' },
    });
  }
}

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

  // A new day, or back from the background: plan again.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => st === 'active' && setToday(today()));
    return () => sub.remove();
  }, []);

  // Today's evening words and "already done" follow what's ticked, so re-plan shortly after changes.
  const todayLog = JSON.stringify(getDay(days, day));
  useEffect(() => {
    if (!settings) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      schedule(planReminders(settings, set, days)).catch(() => {});
    }, 1500);
    return () => clearTimeout(timer.current);
  }, [settings, set.habits, set.trackers, set.today, todayLog, day]);

  // Signing out (this provider goes away): this account's reminders stop.
  useEffect(() => () => { if (N) N.cancelAllScheduledNotificationsAsync().catch(() => {}); }, []);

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
