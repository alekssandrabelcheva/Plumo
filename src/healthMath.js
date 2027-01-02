// Pure helpers for Apple Health / Health Connect imports (no phone APIs, so they can be unit tested).
// Dates: local day keys built by hand; toISOString is never used for day keys.

const pad = (n, w = 2) => String(n).padStart(w, '0');
// An instant as an ISO string in UTC, for Health Connect's time filters.
export function utcStamp(date) {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}.${pad(date.getUTCMilliseconds(), 3)}Z`;
}
export function localKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function nextDay(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return localKey(new Date(y, m - 1, d + 1));
}
export function dayList(from, to) {
  const out = [];
  for (let d = from; d <= to; d = nextDay(d)) out.push(d);
  return out;
}

// Sleep: merge overlapping intervals (phone and watch both record a night), then give each
// night to the day you woke up on. Intervals are [startMs, endMs].
export function sleepByDay(intervals) {
  const sorted = intervals.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  const merged = [];
  for (const [a, b] of sorted) {
    const last = merged[merged.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else merged.push([a, b]);
  }
  const out = {};
  for (const [a, b] of merged) {
    const k = localKey(new Date(b));
    out[k] = (out[k] || 0) + (b - a) / 3600000;
  }
  return out;
}

// Minutes per local day from intervals (mindful sessions), split at midnight.
export function minutesByDay(intervals) {
  const out = {};
  for (const [a0, b] of intervals) {
    let a = a0;
    while (a < b) {
      const d = new Date(a);
      const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
      const end = Math.min(b, next);
      const k = localKey(d);
      out[k] = (out[k] || 0) + (end - a) / 60000;
      a = end;
    }
  }
  return out;
}

// ---------- Turning Health numbers into Plumo values ----------

// raw: { steps, water (litres), move (minutes), sleep (hours), mindful (minutes) } for one day.
export function toTrackerValues(raw, set) {
  const out = {};
  const tr = (id) => set.trackers.find((t) => t.id === id && t.on !== false);
  const put = (id, v) => { const t = tr(id); if (t && v > 0) out[id] = Math.min(t.max || Infinity, v); };
  if (raw.steps != null) put('steps', Math.round(raw.steps));
  if (raw.water != null && tr('water')) put('water', Math.round(raw.water / (tr('water').litresPer || 0.25)));
  if (raw.move != null) put('move', Math.round(raw.move));
  if (raw.sleep != null) put('sleep', Math.round(raw.sleep * 10) / 10);
  if (raw.mindful != null) put('mindful', Math.round(raw.mindful));
  return out;
}

// The numbers on show that came from Health: { date: { trackerId: value } }. Worked out after an
// import, when a day shows the Health number unless a higher one was typed.
export function healthFilled(byDay, set, days) {
  const out = {};
  for (const [d, raw] of Object.entries(byDay)) {
    const tr = (days[d] && days[d].tr) || {};
    for (const [id, v] of Object.entries(toTrackerValues(raw, set))) {
      if (v >= (tr[id] || 0)) (out[d] = out[d] || {})[id] = v;
    }
  }
  return out;
}

// For one day's numbers: 'all', 'some' or '' (none) of them came from Health.
export function healthShare(filledDay, tr, ids) {
  const shown = ids.filter((id) => (tr[id] || 0) > 0);
  const from = shown.filter((id) => filledDay && filledDay[id] === tr[id]);
  return !from.length ? '' : from.length === shown.length ? 'all' : 'some';
}

// How many days back to read: all of a gap since the last import, plus two for phones and watches that
// sync late. Never more than `first`, the first import's reach.
export function importDays(last, now, first) {
  if (!last) return first;
  return Math.min(first, Math.max(3, Math.ceil((now - last) / 86400000) + 2));
}

// Days whose marks (hf: which numbers Health filled in) are missing or old: { date: { trackerId: value } }.
export function healthMarks(filled, days) {
  const out = {};
  for (const [d, vals] of Object.entries(filled)) {
    const day = days[d] || {};
    for (const [id, v] of Object.entries(vals)) {
      if ((day.tr || {})[id] === v && (day.hf || {})[id] !== v) (out[d] = out[d] || {})[id] = v;
    }
  }
  return out;
}

// Which days change, and how: { date: { trackerId: newValue } }. Only raises numbers.
export function healthChanges(byDay, set, days) {
  const out = {};
  for (const [d, raw] of Object.entries(byDay)) {
    const vals = toTrackerValues(raw, set);
    const log = { tr: (days[d] && days[d].tr) || {} };
    for (const [id, v] of Object.entries(vals)) {
      if (v > (log.tr[id] || 0)) (out[d] = out[d] || {})[id] = v;
    }
  }
  return out;
}

