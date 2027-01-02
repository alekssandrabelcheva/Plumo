// What the home screen widget shows, and what was ticked on it (no phone APIs, so it can be unit tested).
// The phone keeps one entry per day, made ahead, so the list is right each morning without opening Plumo.
// A tick on the widget is written into that day's entry as taps: { id: 1 or 0 }. Plumo puts taps into the
// planner the next time it opens. Next to them, when: { id: 'YYYY-MM-DD' } is the phone's own date at each tick, because the
// entries change at midnight where Plumo was last open, which is another moment after a flight. Numbers instead of true/false, and no nulls: the phone's storage is picky.
import { addDays, getDay, habitsFor, isValidIso, keepFor, parse, today } from './utils';

export const WIDGET_DAYS = 14;

// A day's list: habits first, then "Don't forget". One-offs still open today are still open on the days ahead.
export function widgetItems(set, days, d, t = today()) {
  const log = getDay(days, d);
  const keep = keepFor(set, days, d, t);
  const later = d > t ? keepFor(set, days, t, t).filter((k) => !k.every && !k.on) : [];
  return [
    ...habitsFor(set, days, d).map((h) => ({ id: h.id, kind: 'h', t: h.name, on: log.h[h.id] ? 1 : 0 })),
    ...[...keep, ...later].map((k) => ({ id: k.id, kind: 'k', t: k.t, on: k.on ? 1 : 0 })),
  ];
}

// [{ date, props }]: today, the days ahead, and then a last one asking to open Plumo.
// names false: only the number left. The names then don't leave Plumo at all.
export function planWidget({ uid, set, days, colours, names, t = today() }) {
  const at = (d) => { const x = parse(d); return new Date(x.getFullYear(), x.getMonth(), x.getDate()); };
  if (!set.onboarded) return [{ date: at(t), props: { empty: 1, colours } }];
  const out = [];
  for (let i = 0; i < WIDGET_DAYS; i += 1) {
    const d = addDays(t, i);
    const items = widgetItems(set, days, d, t);
    const left = items.filter((x) => !x.on).length;
    out.push({ date: at(d), props: { uid, day: d, colours, total: items.length, left, items: names ? items : [], taps: {} } });
  }
  out.push({ date: at(addDays(t, WIDGET_DAYS)), props: { empty: 1, colours } });
  return out;
}

// The ticks made on the widget, oldest day first: [{ day, id, on }].
export function readTaps(entries, uid, t = today()) {
  return (entries || [])
    .map((e) => (e && e.props) || {})
    .filter((p) => p.uid === uid && typeof p.day === 'string' && p.taps)
    .flatMap((p) => Object.keys(p.taps).map((id) => {
      const on = !!Number(p.taps[id]);
      const own = p.when && isValidIso(p.when[id]) ? p.when[id] : p.day;
      // A tick belongs to the day it was made, never a later one. Unticking is about the list that was shown.
      const day = on ? (own < t ? own : t) : p.day;
      return { day, id, on };
    }))
    .filter((x) => x.day <= t)
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

// One tick, put into a day's log or the list. Each returns false when there's nothing to change.
// Things removed in Plumo since then are left alone.
export function tapDay(set, log, { id, on }) {
  const where = set.habits.some((h) => h.id === id) ? log.h : set.keep.some((k) => k.id === id && k.every) ? log.k : null;
  if (!where || !!where[id] === on) return false;
  if (on) where[id] = true;
  else delete where[id];
  return true;
}
export function tapOnce(set, { day, id, on }) {
  const k = set.keep.find((x) => x.id === id && !x.every);
  // Ticked on two days before Plumo was opened: the first one counts.
  if (!k || (on ? !!k.done : k.done !== day)) return false;
  k.done = on ? day : null;
  return true;
}

// All ticks applied to copies, so the widget can be refreshed in the same breath.
export function withTaps(set, days, taps) {
  const s = { ...set, keep: set.keep.map((k) => ({ ...k })) };
  const out = { ...days };
  const changedDays = [];
  let changedSet = false;
  taps.forEach((tap) => {
    if (tapOnce(s, tap)) { changedSet = true; return; }
    const log = JSON.parse(JSON.stringify(getDay(out, tap.day)));
    if (tapDay(s, log, tap)) { out[tap.day] = log; if (!changedDays.includes(tap.day)) changedDays.push(tap.day); }
  });
  return { set: s, days: out, changedSet, changedDays };
}

// Names show unless the app lock is on. The switch in Account overrides that; null follows the lock.
export const cleanWidget = (x) => ({ names: x && typeof x.names === 'boolean' ? x.names : null });
export const namesShown = (w, locked) => (w.names == null ? !locked : w.names);
export const chooseNames = (on, locked) => ({ names: on === !locked ? null : on });
