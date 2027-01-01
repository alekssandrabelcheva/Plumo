// Pure planning for morning and evening reminders (no phone APIs, so it can be unit tested).
import { activeTrackers, addDays, getDay, keepFor, parse, today } from './utils';

const DAYS_AHEAD = 14;

export const REMINDER_DEFAULTS = {
  morning: { on: false, h: 8, m: 0 },
  evening: { on: false, h: 21, m: 0 },
};

export function cleanReminders(x) {
  const one = (v, d) => ({
    on: !!(v && v.on),
    h: v && Number.isInteger(v.h) && v.h >= 0 && v.h < 24 ? v.h : d.h,
    m: v && Number.isInteger(v.m) && v.m >= 0 && v.m < 60 ? v.m - (v.m % 5) : d.m,
  });
  const o = x && typeof x === 'object' ? x : {};
  return { morning: one(o.morning, REMINDER_DEFAULTS.morning), evening: one(o.evening, REMINDER_DEFAULTS.evening) };
}

// "8:00" / "21:30" in the phone's own style (12 or 24 hour).
export function timeLabel(h, m) {
  const d = new Date(2027, 0, 4, h, m);
  try {
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch (e) {
    return `${h}:${String(m).padStart(2, '0')}`;
  }
}

// Runs `apply` one call at a time. When calls pile up, only the newest waiting one runs, so an
// older plan can never land on top of a newer one.
export function latestOnly(apply) {
  let queue = Promise.resolve();
  let newest = 0;
  return (value) => {
    newest += 1;
    const mine = newest;
    queue = queue.catch(() => {}).then(() => (mine === newest ? apply(value) : undefined));
    return queue;
  };
}

// Move a time by whole minutes, wrapping round midnight.
export function shiftTime(h, m, by) {
  const t = (((h * 60 + m + by) % 1440) + 1440) % 1440;
  return { h: Math.floor(t / 60), m: t % 60 };
}

// Is a day filled in enough that the evening reminder isn't needed?
// All habits ticked; with no habits, anything logged. Daily "Don't forget" things must be ticked too;
// one-offs may wait for weeks, so they don't count here.
export function dayDone(set, days, d) {
  const log = getDay(days, d);
  if (keepFor(set, days, d).some((k) => k.every && !k.on)) return false;
  if (set.habits.length) return set.habits.every((h) => log.h[h.id]);
  return activeTrackers(set).some((t) => (log.tr[t.id] || 0) > 0) || !!log.en;
}

// The words for each reminder, ending with what's open on "Don't forget". Pure, so it can be tested.
export function reminderText(kind, set, days, d, t = today()) {
  const r = baseText(kind, set, days, d, t);
  // One-offs still open today are still open on the days ahead.
  const open = [...keepFor(set, days, d, t).filter((k) => k.every), ...keepFor(set, days, t, t).filter((k) => !k.every)].filter((k) => !k.on).map((k) => k.t);
  if (!open.length) return r;
  const line = `Don’t forget: ${open.slice(0, 3).join(', ')}${open.length > 3 ? '…' : '.'}`;
  const habitsDone = kind === 'evening' && d === t && set.habits.length && set.habits.every((h) => getDay(days, d).h[h.id]);
  return { ...r, body: habitsDone ? line : `${r.body} ${line}` };
}

function baseText(kind, set, days, d, t) {
  if (kind === 'morning') {
    const names = set.habits.slice(0, 3).map((h) => h.name).filter(Boolean);
    if (set.today && set.today.one) return { title: 'Good morning', body: names.length ? `What’s the one thing for today? Then: ${names.join(', ')}.` : 'What’s the one thing for today?' };
    return { title: 'Good morning', body: names.length ? `Today: ${names.join(', ')}.` : 'A quiet look at your day takes a minute.' };
  }
  if (d === t && set.habits.length) {
    const log = getDay(days, d);
    const left = set.habits.filter((h) => !log.h[h.id]).map((h) => h.name).filter(Boolean);
    if (left.length && left.length < set.habits.length) return { title: 'How did today go?', body: `Still open: ${left.slice(0, 3).join(', ')}${left.length > 3 ? '…' : ''}.` };
  }
  const bits = ['tick your habits'];
  const tr = activeTrackers(set).map((x) => x.name.toLowerCase());
  if (tr.length) bits.push(`add your ${tr.slice(0, 2).join(' and ')}`);
  return { title: 'How did today go?', body: `A minute before bed: ${bits.join(' and ')}.` };
}

// What would be scheduled: [{kind, at: Date, title, body, date}] for the next DAYS_AHEAD days.
export function planReminders(settings, set, days, now = new Date()) {
  const s = cleanReminders(settings);
  const t = today();
  const out = [];
  for (let i = 0; i < DAYS_AHEAD; i += 1) {
    const d = addDays(t, i);
    const base = parse(d);
    for (const kind of ['morning', 'evening']) {
      const r = s[kind];
      if (!r.on) continue;
      const at = new Date(base.getFullYear(), base.getMonth(), base.getDate(), r.h, r.m);
      if (at <= now) continue;
      if (kind === 'evening' && d === t && dayDone(set, days, d)) continue; // already filled in
      out.push({ kind, at, date: d, ...reminderText(kind, set, days, d, t) });
    }
  }
  return out;
}

