// Pure planning for morning and evening reminders (no phone APIs, so it can be unit tested).
import { active, addDays, getDay, habitsFor, keepFor, parse, today } from './utils';

// iPhone keeps at most 64 waiting notifications: two a day for 30 days fit.
const DAYS_AHEAD = 30;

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

// An evening reminder set for after midnight is still about the evening before.
const SMALL_HOURS = 4;

// The day a tapped reminder opens: today, or just after midnight the day it asked about.
export function tappedDay(data, now = new Date(), t = today()) {
  const d = data && data.date;
  return data && data.plumo === 'evening' && d === addDays(t, -1) && now.getHours() < SMALL_HOURS ? d : t;
}

// A moment as the clock shows it. iPhone then rings at that time wherever the person is.
export const clockTime = (at) => ({ year: at.getFullYear(), month: at.getMonth() + 1, day: at.getDate(), hour: at.getHours(), minute: at.getMinutes() });

// Is a day filled in enough that the evening reminder isn't needed?
// All of the day's habits ticked; with none planned, anything logged. Daily "Don't forget" things must be ticked too;
// one-offs may wait for weeks, so they don't count here.
export function dayDone(set, days, d) {
  const log = getDay(days, d);
  if (keepFor(set, days, d).some((k) => k.every && !k.on)) return false;
  const due = habitsFor(set, days, d);
  if (due.length) return due.every((h) => log.h[h.id]);
  return active(log);
}

// The words for each reminder, ending with what's open on "Don't forget". Pure, so it can be tested.
export function reminderText(kind, set, days, d, t = today()) {
  const r = baseText(kind, set, days, d, t);
  // One-offs still open today are still open on the days ahead.
  const open = [...keepFor(set, days, d, t).filter((k) => k.every), ...keepFor(set, days, t, t).filter((k) => !k.every)].filter((k) => !k.on).map((k) => k.t);
  if (!open.length) return r;
  const line = open.length === 1 ? `Don’t forget: ${open[0]}.` : `${count(open.length, 'thing', 'things')} not to forget.`;
  const due = habitsFor(set, days, d);
  const habitsDone = kind === 'evening' && d <= t && due.length && due.every((h) => getDay(days, d).h[h.id]);
  return { ...r, body: habitsDone ? line : `${r.body} ${line}` };
}

// Short and calm: one question or one count, never a list of names.
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
function baseText(kind, set, days, d, t) {
  if (kind === 'morning') {
    return { title: 'Good morning', body: set.today && set.today.one ? 'What’s the one thing for today?' : 'A minute to set up your day.' };
  }
  if (d <= t) {
    const log = getDay(days, d);
    const due = habitsFor(set, days, d);
    const left = due.filter((h) => !log.h[h.id]).length;
    if (left && left < due.length) return { title: 'How did today go?', body: `${count(left, 'habit', 'habits')} still open.` };
  }
  return { title: 'How did today go?', body: 'A minute to look back before bed.' };
}

// What would be scheduled: [{kind, at: Date, title, body, date}] for the next DAYS_AHEAD days.
export function planReminders(settings, set, days, now = new Date()) {
  const s = cleanReminders(settings);
  const t = today();
  const out = [];
  for (let i = 0; i < DAYS_AHEAD; i += 1) {
    for (const kind of ['morning', 'evening']) {
      const r = s[kind];
      if (!r.on) continue;
      const base = parse(addDays(t, i));
      const d = kind === 'evening' && r.h < SMALL_HOURS ? addDays(t, i - 1) : addDays(t, i);
      const at = new Date(base.getFullYear(), base.getMonth(), base.getDate(), r.h, r.m);
      if (at <= now) continue;
      if (kind === 'evening' && d <= t && dayDone(set, days, d)) continue; // already filled in
      out.push({ kind, at, date: d, ...reminderText(kind, set, days, d, t) });
    }
  }
  return out;
}

