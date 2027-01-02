// Dates are always LOCAL calendar dates ('YYYY-MM-DD'). Never use toISOString().

// The year being planned. In December people are already planning the next one.
export function planYearFor(t = today()) {
  const y = Number(t.slice(0, 4));
  return t.slice(5, 7) === '12' ? y + 1 : y;
}
const thisYear = (t) => Number(t.slice(0, 4));
// The year to plan after this one. Someone back after a long break plans the year they're in.
export function nextPlanYear(set, t = today()) {
  return Math.max(set.year + 1, thisYear(t));
}
// The due date a new goal starts with: the end of the plan year, or of this year if that one is over.
export function newGoalDue(set, t = today()) {
  return `${Math.max(set.year, thisYear(t))}-12-31`;
}

const pad = (n) => String(n).padStart(2, '0');

export function iso(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parse(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12); // noon avoids DST edge cases
}

export function today() {
  return iso(new Date());
}

export function addDays(s, n) {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
}

// Monday of the week containing the date (weeks run Monday → Sunday).
export function monday(s = today()) {
  const d = typeof s === 'string' ? parse(s) : new Date(s.getFullYear(), s.getMonth(), s.getDate(), 12);
  const dow = (d.getDay() + 6) % 7; // 0 = Monday
  d.setDate(d.getDate() - dow);
  return iso(d);
}

export function weekDates(mon) {
  return [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(mon, i));
}

export function diffDays(a, b) {
  // whole days from a to b
  return Math.round((parse(b) - parse(a)) / 86400000);
}

export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DAY_LETTER = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Adds the year when the date isn't in this year.
export function fmtDay(s) {
  const d = parse(s);
  const y = d.getFullYear() === parse(today()).getFullYear() ? '' : ` ${d.getFullYear()}`;
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}${y}`;
}

export function fmtDate(s) {
  const d = parse(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function fmtShort(s) {
  const d = parse(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function fmtWeek(mon) {
  const sun = addDays(mon, 6);
  const a = parse(mon);
  const b = parse(sun);
  const left = a.getMonth() === b.getMonth() ? `${a.getDate()}` : fmtShort(mon);
  return `${left} – ${fmtShort(sun)} ${b.getFullYear()}`;
}

export function isValidIso(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false;
  return iso(parse(s)) === s;
}

let counter = 0;
export function nid(prefix = 'x') {
  counter = (counter + 1) % 1000;
  return prefix + Date.now().toString(36) + counter.toString(36) + Math.random().toString(36).slice(2, 5);
}

// 12500 -> "12,500"; keeps up to two decimals (2.5 stays 2.5).
export function thousands(n) {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  const [i, f] = String(v).split('.');
  return i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (f ? `.${f}` : '');
}

// Reads a typed number: "5,000" and "5.000" are five thousand, "7,5" and "7.5" seven and a half. NaN if there is none.
export function readNumber(text) {
  const s = String(text == null ? '' : text).replace(/[\s\u00a0']/g, '');
  if (/^[1-9]\d{0,2}([.,]\d{3})+$/.test(s)) return Number(s.replace(/[.,]/g, ''));
  const last = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
  if (last < 0) return parseFloat(s);
  return parseFloat(`${s.slice(0, last).replace(/[.,]/g, '')}.${s.slice(last + 1)}`);
}

// A daily goal as it's saved: whole numbers, or one decimal where the target has them (sleep).
export function wholeGoal(t, v) {
  return Math.min(t.max || Infinity, Math.max(1, t.dec ? Math.round(v * 10) / 10 : Math.round(v)));
}

export function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

// ---------- Defaults & versioning ----------

export const DEFAULT_TRACKERS = [
  { id: 'water', name: 'Water', unit: 'glasses', goal: 6, step: 1, max: 40, big: 2, bigLabel: 'bottle 0.5 L', litresPer: 0.25 },
  { id: 'reading', name: 'Reading', unit: 'pages', goal: 20, step: 5, max: 2000 },
  { id: 'steps', name: 'Steps', unit: 'steps', goal: 8000, step: 1000, max: 150000 },
  // Added with Apple Health / Health Connect. Off until the person turns them on (start: false).
  { id: 'move', name: 'Exercise', unit: 'minutes', goal: 30, step: 5, max: 1440, start: false },
  { id: 'sleep', name: 'Sleep', unit: 'hours', goal: 8, step: 0.5, max: 24, dec: true, start: false },
  { id: 'mindful', name: 'Mindful minutes', unit: 'minutes', goal: 10, step: 5, max: 1440, start: false },
];

export const DEFAULT_CALM = [
  { id: 'c1', t: 'Five slow breaths' },
  { id: 'c2', t: '10 minutes outside' },
  { id: 'c3', t: 'Phone away for an hour' },
];

export const MAX_AREAS = 8;

// Ideas offered when choosing life areas; the first five are the starting set.
export const AREA_PRESETS = ['Career', 'Health & wellness', 'Love & family', 'Personal growth', 'Money', 'Friends', 'Home', 'Creativity', 'Rest & play', 'Learning', 'Faith & spirit', 'Travel'];

export function areaById(set, id) {
  return set.areas.find((a) => a.id === id) || null;
}

// The first colour no area uses yet.
export function nextAreaColor(areas) {
  for (let i = 0; i < MAX_AREAS; i += 1) if (!areas.some((a) => a.c === i)) return i;
  return areas.length % MAX_AREAS;
}

export const DEFAULT_AREAS = [
  { id: 'a1', name: 'Career', c: 0 },
  { id: 'a2', name: 'Health & wellness', c: 1 },
  { id: 'a3', name: 'Love & family', c: 2 },
  { id: 'a4', name: 'Personal growth', c: 3 },
  { id: 'a5', name: 'Money', c: 4 },
];

// Optional parts of the Today page. New accounts start light; each one is a switch on the Edit page.
export const TODAY_SECTIONS = [
  { id: 'one', name: 'The one thing', sub: 'At the end of the day: what mattered most', start: true },
  { id: 'energy', name: 'Energy', sub: 'Tap how much energy you had, 1 to 10', start: true },
  { id: 'areas', name: 'Life areas', sub: 'Rate how each part of life felt, 1 to 5', start: false },
  { id: 'calm', name: 'Calm mind', sub: 'A few small moments of calm to tick off', start: false },
  { id: 'people', name: 'People I love', sub: 'A nudge to call or text the people who matter', start: false },
];

export function defaults(year = planYearFor()) {
  return {
    year,
    today: Object.fromEntries(TODAY_SECTIONS.map((x) => [x.id, x.start])),
    reviews: {}, // year -> { answers, word, snooze, done, goals, planWord, habits }
    sample: true,
    onboarded: false, // false until the welcome setup is finished or skipped
    trackers: DEFAULT_TRACKERS.map((t) => ({ ...t, on: t.start !== false })),
    people: [],
    calm: DEFAULT_CALM.map((c) => ({ ...c })),
    keep: [], // "Don't forget": see keepFor()
    checkins: {},
    word: '',
    statement: '',
    vision: {},
    areasOn: true, // false: no life areas anywhere (the list is kept)
    areas: DEFAULT_AREAS.map((a) => ({ ...a })),
    habits: [
      { id: 'h1', name: 'Move for 30 minutes', area: 'a2' },
      { id: 'h2', name: 'Read 20 pages', area: 'a4' },
      { id: 'h3', name: 'Deep work block', area: 'a1' },
    ],
    goals: [
      {
        id: 'g1', title: 'Read 24 books', area: 'a4', cur: 0, target: 24, unit: 'books', due: `${year}-12-31`,
        ms: [
          { id: 'm1', t: 'Pick the first three books', d: false },
          { id: 'm2', t: '6 books by the end of March', d: false },
        ],
      },
      {
        id: 'g2', title: 'Run a 10K', area: 'a2', cur: 0, target: 10, unit: 'km', due: `${year}-09-30`,
        ms: [
          { id: 'm3', t: 'Run 3 km without stopping', d: false },
          { id: 'm4', t: 'Sign up for a race', d: false },
        ],
      },
    ],
  };
}

const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const arr = (v) => Array.isArray(v);
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
const str = (v, d = '') => (typeof v === 'string' ? v : d);

// ---------- When a habit is planned ----------
// A habit's `plan` holds its rules by the day each one began: { '2027-01-04': { kind, days, n, off } }.
// kind 'every': every day. 'days': the weekdays in `days` (0 = Monday). 'times': `n` times a week, any days.
// off: paused. No plan, or a day before the first rule: every day. Past days keep the rule they had.
export const EVERY_DAY = { kind: 'every', days: [0, 2, 4], n: 3, off: false };
export const MAX_TIMES = 6; // seven times a week is every day

function cleanPlan(p) {
  if (!obj(p)) return {};
  const plan = {};
  Object.keys(p).filter((d) => isValidIso(d) && obj(p[d])).forEach((d) => {
    const x = p[d];
    const days = arr(x.days) ? [0, 1, 2, 3, 4, 5, 6].filter((i) => x.days.includes(i)) : [];
    plan[d] = {
      kind: ['every', 'days', 'times'].includes(x.kind) ? x.kind : 'every',
      days: days.length ? days : [...EVERY_DAY.days],
      n: Number.isInteger(x.n) ? clamp(x.n, 1, MAX_TIMES) : EVERY_DAY.n,
      off: !!x.off,
    };
  });
  return Object.keys(plan).length ? { plan } : {};
}

// The rule in force on a day.
export function ruleOn(h, d) {
  let at = '';
  Object.keys(h.plan || {}).forEach((k) => { if (k <= d && k > at) at = k; });
  return at ? h.plan[at] : EVERY_DAY;
}

const sameRule = (a, b) =>
  a.off === b.off && a.kind === b.kind &&
  (a.kind !== 'days' || a.days.join() === b.days.join()) && (a.kind !== 'times' || a.n === b.n);

// Changes a habit's rule from today on. Going back to what it was leaves nothing behind.
export function setRule(h, change, t = today()) {
  const rule = { ...ruleOn(h, t), ...change };
  const plan = Object.fromEntries(Object.entries(h.plan || {}).filter(([d]) => d < t));
  if (!sameRule(rule, ruleOn({ plan }, t))) plan[t] = rule;
  if (Object.keys(plan).length) h.plan = plan;
  else delete h.plan;
}

const weekdayIndex = (d) => (parse(d).getDay() + 6) % 7; // 0 = Monday
const timesWord = (n) => (n === 1 ? 'Once a week' : n === 2 ? 'Twice a week' : `${n} times a week`);

// "Every day", "Mon, Wed, Fri", "3 times a week", "Paused".
export function ruleText(rule) {
  if (rule.off) return 'Paused';
  if (rule.kind === 'times') return timesWord(rule.n);
  if (rule.kind === 'days' && rule.days.length < 7) return rule.days.map((i) => DAY_SHORT[i]).join(', ');
  return 'Every day';
}

// Is this weekday one the habit may be done on? (Any day, for "times a week".)
export function plannedOn(h, d) {
  const rule = ruleOn(h, d);
  return !rule.off && (rule.kind !== 'days' || rule.days.includes(weekdayIndex(d)));
}

// The same, seen from its week. When a habit changed during the week, a day is only planned if both
// the rule it had then and the one the week ended with (or has now) say so.
export function plannedInWeek(h, d, t = today()) {
  const end = addDays(monday(d), 6);
  const now = ruleOn(h, end < t ? end : t);
  return plannedOn(h, d) && (now.kind !== 'days' || now.days.includes(weekdayIndex(d)));
}

// The habits to show for a day: the planned ones, and any that were ticked anyway.
// "3 times a week" leaves the list the day after the third.
export function habitsFor(set, days, d) {
  const log = getDay(days, d);
  const earlier = weekDates(monday(d)).filter((x) => x < d);
  return set.habits.filter((h) => {
    if (log.h[h.id]) return true;
    if (!plannedOn(h, d)) return false;
    const rule = ruleOn(h, d);
    return rule.kind !== 'times' || earlier.filter((x) => getDay(days, x).h[h.id]).length < rule.n;
  });
}

// One habit's week.
// done of `of`: what was done, out of what could have been by now. Doing it on another day makes up for
// a missed one, a pause never counts as a miss, and "times a week" only counts as missed once there
// aren't enough days left. ticks: all ticks. need: the number for "times a week", otherwise 0.
// counts(d): does this day count at all? starts: see habitStarts.
export function habitWeek(h, days, mon, { counts, starts, first = '', t = today() }) {
  const dates = weekDates(mon);
  const rule = ruleOn(h, dates[6] < t ? dates[6] : t);
  const ticked = (d) => !!getDay(days, d).h[h.id];
  const ticks = dates.filter((d) => d <= t && ticked(d)).length;
  const exists = (d) => ticked(d) || (h.from ? h.from <= d : !starts || !starts[h.id] || starts[h.id] <= d);
  const out = { done: 0, of: 0, ticks, need: 0, off: rule.off };
  const seen = dates.filter(counts);

  if (rule.kind === 'times') {
    const open = dates.filter((d) => !ruleOn(h, d).off && (ticked(d) || !h.from || h.from <= d));
    out.need = Math.min(rule.n, Math.max(open.length, 1));
    const got = seen.filter(ticked).length;
    out.done = Math.min(got, out.need);
    const left = open.filter((d) => d > t || (d === t && !ticked(d))).length;
    const could = Math.min(out.need, open.filter((d) => d >= first && exists(d)).length);
    out.of = rule.off || !seen.length ? out.done : Math.max(out.done, could - left);
    return out;
  }
  let missed = 0;
  let extra = 0;
  seen.forEach((d) => {
    const own = ruleOn(h, d);
    const planned = plannedInWeek(h, d, t);
    if (!ticked(d)) { if (planned && own.kind !== 'times' && exists(d)) missed += 1; }
    else if (rule.kind === 'days' && !planned && !own.off) extra += 1;
    else out.done += 1;
  });
  out.of = out.done + missed;
  out.done += Math.min(extra, missed);
  return out;
}

// "4 of 6 planned days", "2 of 3 this week", "Paused".
export function habitWeekText(w, thisWeek) {
  if (w.off && (thisWeek || !w.of)) return 'Paused';
  if (w.need) {
    if (w.ticks > w.need) return `${w.ticks} times ${thisWeek ? 'this' : 'that'} week`;
    return `${w.ticks} of ${w.need}${w.ticks === w.need ? ', done for the week' : ` ${thisWeek ? 'this' : 'that'} week`}`;
  }
  return w.of ? `${w.done} of ${w.of} planned ${w.of === 1 ? 'day' : 'days'}` : 'Nothing yet';
}

// Goes up with every change to the shape of Settings or DayLog. It is saved with the backup, so a phone with an
// older Plumo leaves a newer backup alone instead of dropping what it doesn't know (see sync.js).
// 2: a year keeps its statement, visions and milestones.
export const DATA_VERSION = 2;

// Fills in anything missing so data saved by older versions still opens.
// Extend this whenever the shape of Settings changes.
export function migrate(input) {
  const d = defaults();
  const s = obj(input) ? { ...input } : {};

  s.sample = typeof s.sample === 'boolean' ? s.sample : arr(s.goals) ? false : d.sample;
  // Data saved before the welcome setup existed belongs to someone already set up.
  s.onboarded = typeof s.onboarded === 'boolean' ? s.onboarded : !!(obj(input) && Object.keys(input).length > 0);
  // Data saved before plan years existed was all for 2027.
  s.year = Number.isInteger(s.year) && s.year > 2000 && s.year < 3000 ? s.year : obj(input) && Object.keys(input).length ? 2027 : d.year;
  s.reviews = obj(s.reviews) ? s.reviews : {};
  // Today page sections were added later; accounts without them get the light start.
  const savedToday = obj(s.today) ? s.today : {};
  s.today = Object.fromEntries(
    TODAY_SECTIONS.map((x) => [x.id, typeof savedToday[x.id] === 'boolean' ? savedToday[x.id] : x.start])
  );
  for (const k of Object.keys(s.reviews)) {
    const r = obj(s.reviews[k]) ? s.reviews[k] : {};
    const answers = obj(r.answers) ? r.answers : {};
    s.reviews[k] = {
      answers: Object.fromEntries(Object.entries(answers).filter(([, v]) => typeof v === 'string')),
      word: str(r.word),
      snooze: isValidIso(r.snooze) ? r.snooze : null,
      done: !!r.done,
      goals: arr(r.goals) ? r.goals.filter(obj) : [],
      planWord: str(r.planWord), // that year's word, kept with the review
      habits: arr(r.habits) ? r.habits.filter((h) => obj(h) && typeof h.id === 'string' && typeof h.name === 'string') : [], // and its habits
      // Its statement and visions came later: years kept before have none.
      statement: str(r.statement),
      vision: arr(r.vision) ? r.vision.filter((v) => obj(v) && typeof v.id === 'string' && str(v.t).trim()).map((v) => ({ id: v.id, name: str(v.name), t: v.t })) : [],
    };
  }
  s.word = str(s.word);
  s.statement = str(s.statement);
  s.vision = obj(s.vision) ? s.vision : {};
  // Check-ins: mood 0-5 and three short texts; anything else is dropped.
  const ck = obj(s.checkins) ? s.checkins : {};
  s.checkins = {};
  Object.keys(ck).forEach((k) => {
    const c = ck[k];
    if (!isValidIso(k) || !obj(c)) return;
    const m = Number.isInteger(c.mood) && c.mood >= 0 && c.mood <= 5 ? c.mood : 0;
    s.checkins[k] = { mood: m, good: str(c.good), hard: str(c.hard), next: str(c.next) };
  });
  s.areasOn = typeof s.areasOn === 'boolean' ? s.areasOn : true;

  // Areas: the person's own list, 0 to MAX_AREAS. Data with no list gets the five presets.
  // (Earlier versions always saved exactly five, so their lists open unchanged.)
  if (arr(s.areas)) {
    const seen = new Set();
    s.areas = s.areas
      .filter(obj)
      .map((m, i) => ({ id: str(m.id, nid('a')), name: str(m.name), c: num(m.c, i) }))
      .filter((a) => (seen.has(a.id) ? false : seen.add(a.id)))
      .slice(0, MAX_AREAS);
  } else s.areas = d.areas;
  const areaIds = s.areas.map((a) => a.id);
  // A habit or goal may have no area ('').
  const fixArea = (id) => (areaIds.includes(id) ? id : '');

  s.habits = arr(s.habits)
    // `from` (the day it was added) came later: habits saved before it have none and count from the start.
    // `plan` (some days, times a week, paused) came later still: without one a habit is for every day.
    ? s.habits.filter(obj).map((h) => ({ id: str(h.id, nid('h')), name: str(h.name), area: fixArea(h.area), ...(isValidIso(h.from) ? { from: h.from } : {}), ...cleanPlan(h.plan) }))
    : d.habits;

  s.goals = arr(s.goals)
    ? s.goals.filter(obj).map((g) => ({
        id: str(g.id, nid('g')),
        title: str(g.title),
        area: fixArea(g.area),
        cur: Math.max(0, num(g.cur, 0)),
        target: num(g.target, 1) > 0 ? num(g.target, 1) : 1,
        unit: str(g.unit),
        due: isValidIso(g.due) ? g.due : `${s.year}-12-31`,
        ms: arr(g.ms) ? g.ms.filter(obj).map((m) => ({ id: str(m.id, nid('m')), t: str(m.t), d: !!m.d })) : [],
        // `from` (the day it was added) came later: goals saved before it are paced from 1 January.
        ...(isValidIso(g.from) ? { from: g.from } : {}),
      }))
    : d.goals;

  // Trackers: keep saved goals and on/off, add any tracker that's missing, refresh fixed fields.
  // `on` was added later: trackers saved before it stay shown. Trackers added later still
  // (Exercise, Sleep, Mindful minutes, start: false) arrive switched off.
  const savedT = arr(s.trackers) ? s.trackers.filter(obj) : [];
  s.trackers = DEFAULT_TRACKERS.map((t) => {
    const m = savedT.find((x) => x.id === t.id);
    const on = m && typeof m.on === 'boolean' ? m.on : t.start !== false;
    return { ...t, goal: m && num(m.goal, 0) > 0 ? Math.min(t.max, m.goal) : t.goal, on };
  });

  s.people = arr(s.people)
    ? s.people.filter(obj).map((p) => ({
        id: str(p.id, nid('p')),
        name: str(p.name),
        every: [3, 7, 14, 30].includes(p.every) ? p.every : 7,
        last: isValidIso(p.last) ? (p.last <= today() ? p.last : today()) : null, // later than today: flew west
        prev: isValidIso(p.prev) ? p.prev : null, // the date before the last tap, so it can be undone
      }))
    : [];

  s.calm = arr(s.calm) ? s.calm.filter(obj).map((c) => ({ id: str(c.id, nid('c')), t: str(c.t) })) : d.calm;

  // "Don't forget" came later: older data starts with an empty list.
  s.keep = arr(s.keep)
    ? s.keep.filter((k) => obj(k) && str(k.t).trim()).map((k) => {
        const from = isValidIso(k.from) ? k.from : today();
        return {
          id: str(k.id, nid('k')), t: str(k.t), every: !!k.every, from,
          until: k.every && isValidIso(k.until) && k.until >= from ? k.until : null,
          done: !k.every && isValidIso(k.done) ? k.done : null,
        };
      })
    : [];

  return s;
}

export function blank(date) {
  return {
    date,
    h: {},
    top: [{ t: '', d: false }, { t: '', d: false }, { t: '', d: false }],
    en: null,
    ar: {},
    gr: '',
    jr: '',
    tr: {},
    calm: {},
    k: {}, // daily "Don't forget" things ticked on this day
    hf: {}, // tracker id -> the number Health filled in, so it isn't taken for something the person did
  };
}

// Normalises a stored day log. Extend this whenever the shape of DayLog changes.
export function norm(day, date) {
  const b = blank(date);
  if (!obj(day)) return b;
  const top = arr(day.top) ? day.top : [];
  return {
    date,
    h: obj(day.h) ? day.h : {},
    top: [0, 1, 2].map((i) => (obj(top[i]) ? { t: str(top[i].t), d: !!top[i].d } : { t: '', d: false })),
    en: Number.isInteger(day.en) && day.en >= 1 && day.en <= 10 ? day.en : null,
    ar: obj(day.ar) ? day.ar : {},
    gr: str(day.gr),
    jr: str(day.jr),
    tr: obj(day.tr) ? Object.fromEntries(Object.entries(day.tr).map(([k, v]) => [k, Math.max(0, Number(v) || 0)])) : {},
    calm: obj(day.calm) ? day.calm : {},
    k: obj(day.k) ? day.k : {},
    hf: obj(day.hf) ? day.hf : {},
  };
}

export function getDay(days, date) {
  return norm(days && days[date], date);
}

// ---------- Stats ----------

// The first day any habit was ticked, or '' before that. (Health can fill in earlier days, so
// numbers don't count as starting.)
export function firstTick(days) {
  return Object.values(habitStarts(days)).sort()[0] || '';
}

// Does a habit count on this day? Not before it was added, or when it wasn't planned, unless that day was
// ticked anyway. "Times a week" has no planned days, so it only counts where it was done.
// starts (see habitStarts): habits from before `from` was saved count from their first tick in the year view.
function habitCounts(h, d, log, starts) {
  if (log.h[h.id]) return true;
  if (!plannedOn(h, d) || ruleOn(h, d).kind === 'times') return false;
  if (h.from) return h.from <= d;
  return !starts || !starts[h.id] || starts[h.id] <= d;
}

export function weekStats(set, days, mon) {
  const t = today();
  const dates = weekDates(mon);
  const per = dates.map((d) => {
    const log = getDay(days, d);
    return set.habits.filter((h) => log.h[h.id]).length;
  });
  // Today only counts once something is ticked, so the evening doesn't look like a miss.
  // Days before the first tick ever don't count, so joining on a Friday isn't four missed days.
  const first = firstTick(days);
  const counts = (d, i) => !!first && d >= first && (d < t || (d === t && per[i] > 0));
  const elapsed = dates.filter(counts).length;
  const habits = {}; // habit id -> its week (see habitWeek)
  set.habits.forEach((h) => { habits[h.id] = habitWeek(h, days, mon, { counts: (d) => counts(d, dates.indexOf(d)), first, t }); });
  const total = Object.values(habits).reduce((a, w) => a + w.of, 0);
  const done = Object.values(habits).reduce((a, w) => a + w.done, 0);
  let best = -1;
  per.forEach((v, i) => {
    if (dates[i] <= t && v > 0 && (best === -1 || v > per[best])) best = i;
  });
  return { done, total, per, best, elapsed, habits };
}

export function rate(ws) {
  return ws.total ? ws.done / ws.total : 0;
}

export function mood(p) {
  if (p >= 0.8) return 'Beautiful momentum';
  if (p >= 0.55) return 'Steady rhythm';
  if (p > 0) return 'Finding your feet';
  return 'A fresh start';
}

export function pct(goal) {
  if (!goal || !(goal.target > 0)) return 0;
  return clamp(goal.cur / goal.target, 0, 1);
}

// Did the person enter this number themselves? (Health fills numbers in on days nobody opened Plumo.)
export function typedNumber(log, id) {
  return (log.tr[id] || 0) > 0 && log.hf[id] !== log.tr[id];
}

// Did the person log anything on this day?
export function active(log) {
  return (
    Object.values(log.h).some(Boolean) ||
    Object.keys(log.tr).some((id) => typedNumber(log, id)) ||
    Object.values(log.calm).some(Boolean) ||
    Object.values(log.k).some(Boolean) ||
    log.top.some((x) => x.d) ||
    log.top[0].t.trim() !== '' ||
    log.en != null ||
    Object.keys(log.ar).length > 0 ||
    log.gr.trim() !== '' ||
    log.jr.trim() !== ''
  );
}

// ---------- Don't forget ----------
// One short list, set.keep: { id, t, every, from, until, done }.
// every false: once. It waits until it's ticked; done is the day that happened, and it's gone the day after.
// every true: each day from `from` to `until` (null: no end), ticked in that day's log under k.

// What the list holds on day d, daily things first. One-offs belong to today only.
export function keepFor(set, days, d, t = today()) {
  const log = getDay(days, d);
  const all = set.keep
    .filter((k) => (k.every ? k.from <= d && (!k.until || d <= k.until) : d === t && (!k.done || k.done === t)))
    .map((k) => ({ ...k, on: k.every ? !!log.k[k.id] : !!k.done }));
  return [...all.filter((k) => k.every), ...all.filter((k) => !k.every)];
}

// "day 24 of 90" for a daily thing with an end, otherwise ''.
export function keepSub(k, d) {
  if (!k.every || !k.until) return '';
  const n = diffDays(k.from, d) + 1;
  const all = diffDays(k.from, k.until) + 1;
  return n === all ? 'last day' : `day ${n} of ${all}`;
}

// The last day of a stretch of whole months: 3 months from 1 January ends on 31 March.
export function monthsFrom(s, n) {
  const d = parse(s);
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0, 12).getDate();
  return addDays(iso(new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last), 12)), -1);
}

// How many of the last seven days have something logged: { n, of }. Today joins once it has something;
// days before the first one ever don't count.
export function lastDays(days, t = today()) {
  const end = active(getDay(days, t)) ? t : addDays(t, -1);
  const first = firstLoggedDay(days);
  const dates = [6, 5, 4, 3, 2, 1, 0].map((i) => addDays(end, -i)).filter((d) => first && d >= first);
  return { n: dates.filter((d) => active(getDay(days, d))).length, of: dates.length };
}

export function tracker(set, id) {
  return set.trackers.find((t) => t.id === id);
}

// The trackers shown on Today.
export function activeTrackers(set) {
  return set.trackers.filter((t) => t.on !== false);
}

// Does a habit or goal look like it's about reading? Used to offer the daily pages tracker.
export function isReading(text) {
  return /\b(read|reading|reader|books?|pages?|novels?)\b/i.test(text || '');
}

export const MOODS = ['Rough', 'Meh', 'Okay', 'Good', 'Great'];

// Medals are worked out from the data, never stored.
export function weekMedals(set, days, mon) {
  // Only days that have happened count (a future day can't earn a medal).
  const dates = weekDates(mon).filter((d) => d <= today());
  const logs = dates.map((d) => getDay(days, d));
  const metDays = (id) => {
    const t = tracker(set, id);
    return t ? logs.filter((l) => (l.tr[id] || 0) >= t.goal).length : 0;
  };
  const ws = weekStats(set, days, mon);
  const habitRate = rate(ws);
  const ci = set.checkins[mon];
  // Counts only a check-in with something in it (a mood or a few words).
  const checked = !!ci && (ci.mood > 0 || [ci.good, ci.hard, ci.next].some((x) => (x || '').trim()));

  const medals = [
    { id: 'water', name: 'Hydrated', icon: '💧', value: metDays('water'), need: 3, how: 'water goal on 3 days' },
    { id: 'reading', name: 'Bookworm', icon: '📖', value: metDays('reading'), need: 3, how: 'reading goal on 3 days' },
    { id: 'steps', name: 'Mover', icon: '👟', value: metDays('steps'), need: 3, how: 'steps goal on 3 days' },
    { id: 'habits', name: 'Habit hero', icon: '⭐', value: Math.round(habitRate * 100), need: 80, how: '80% of habits ticked' },
    { id: 'reflect', name: 'Reflective', icon: '🕯️', value: checked ? 1 : 0, need: 1, how: 'weekly check-in done' },
  ];
  // No medal for a tracker that's switched off.
  for (let i = medals.length - 1; i >= 0; i -= 1) {
    const t = tracker(set, medals[i].id);
    if (t && t.on === false) medals.splice(i, 1);
  }
  medals.forEach((m) => {
    m.earned = m.value >= m.need;
    m.progress =
      m.id === 'habits' ? `${m.value}% of 80%` : m.id === 'reflect' ? 'not yet' : `${Math.min(m.value, m.need)} of ${m.need} days`;
  });
  const left = medals.filter((m) => !m.earned);
  // Next up: the one closest to done.
  left.sort((a, b) => b.value / b.need - a.value / a.need);
  return { medals, earned: medals.filter((m) => m.earned).length, next: left[0] || null };
}

export function checkinInsights(set, days) {
  const keys = Object.keys(set.checkins)
    .filter((k) => set.checkins[k] && set.checkins[k].mood)
    .sort();
  if (keys.length < 2) return { count: keys.length, lines: [] };
  const lines = [];
  const last = keys[keys.length - 1];
  const prev = keys[keys.length - 2];
  const a = set.checkins[prev].mood;
  const b = set.checkins[last].mood;
  if (b > a) lines.push(`Your mood went up from ${MOODS[a - 1]} to ${MOODS[b - 1]} since your check-in before.`);
  else if (b < a) lines.push(`Your mood dipped from ${MOODS[a - 1]} to ${MOODS[b - 1]}. Be gentle with yourself this week.`);
  else lines.push(`Your mood held steady at ${MOODS[b - 1]}.`);

  const ra = Math.round(rate(weekStats(set, days, prev)) * 100);
  const rb = Math.round(rate(weekStats(set, days, last)) * 100);
  const diff = rb - ra;
  lines.push(
    diff === 0
      ? `Habits stayed at ${rb}%.`
      : `Habits went from ${ra}% to ${rb}% (${diff > 0 ? '+' : '−'}${Math.abs(diff)} points).`
  );

  const avg = keys.reduce((s, k) => s + set.checkins[k].mood, 0) / keys.length;
  lines.push(`Your average mood over ${keys.length} check-ins is ${MOODS[Math.round(avg) - 1]} (${avg.toFixed(1)} of 5).`);

  let best = keys[0];
  keys.forEach((k) => {
    if (set.checkins[k].mood >= set.checkins[best].mood) best = k;
  });
  const good = (set.checkins[best].good || '').trim();
  if (good) lines.push(`In your best week (${fmtShort(best)}) what went well was: “${good}”`);
  return { count: keys.length, lines };
}

export function daysSince(s, ref = today()) {
  if (!s) return null;
  return diffDays(s, ref);
}

export function isDue(person, ref = today()) {
  const n = daysSince(person.last, ref);
  return n == null || n >= person.every;
}

// How overdue (bigger = more overdue). Never contacted counts as most overdue.
export function overdue(person, ref = today()) {
  const n = daysSince(person.last, ref);
  return n == null ? 1e6 : n - person.every;
}

export function daysInYear(year) {
  return diffDays(`${year}-01-01`, `${year + 1}-01-01`);
}

export function yearInfo(year, t = today()) {
  const start = `${year}-01-01`;
  const len = daysInYear(year);
  if (t < start) return { before: true, until: diffDays(t, start), dayN: 0, len, behind: 0 };
  const dayN = Math.min(len, diffDays(start, t) + 1);
  return { before: false, until: 0, dayN, len, behind: t > `${year}-12-31` ? 1 : dayN / len };
}

// The weeks touching a year: from the Monday of the week with Jan 1 to the week with Dec 31.
export function yearWeeks(year) {
  const first = monday(`${year}-01-01`);
  const last = monday(`${year}-12-31`);
  const out = [];
  for (let m = first; m <= last; m = addDays(m, 7)) out.push(m);
  return out;
}

// ---------- Year in review ----------

// Everything logged in one calendar year, added up. Only dates up to today count.
export function yearStats(set, days, year, t = today()) {
  const out = {
    active: 0, ticks: 0, top3: 0, journal: 0, gratitude: 0, bestStreak: 0,
    water: 0, reading: 0, steps: 0, energySum: 0, energyN: 0,
    months: MONTHS.map(() => ({ active: 0, ticks: 0, energySum: 0, energyN: 0 })),
    habits: {}, checkins: 0, moods: [0, 0, 0, 0, 0],
  };
  const end = t < `${year}-12-31` ? t : `${year}-12-31`;
  let run = 0;
  for (let d = `${year}-01-01`; d <= end; d = addDays(d, 1)) {
    const raw = days[d];
    const log = getDay(days, d);
    const on = !!raw && active(log);
    run = on ? run + 1 : 0;
    out.bestStreak = Math.max(out.bestStreak, run);
    if (!raw) continue;
    const m = out.months[Number(d.slice(5, 7)) - 1];
    if (on) { out.active += 1; m.active += 1; }
    for (const [id, v] of Object.entries(log.h)) if (v) { out.ticks += 1; m.ticks += 1; out.habits[id] = (out.habits[id] || 0) + 1; }
    out.top3 += log.top.filter((x) => x.d).length;
    if (log.jr.trim()) out.journal += 1;
    if (log.gr.trim()) out.gratitude += 1;
    if (log.en != null) { out.energySum += log.en; out.energyN += 1; m.energySum += log.en; m.energyN += 1; }
    out.water += (log.tr.water || 0) * ((tracker(set, 'water') || {}).litresPer || 0);
    out.reading += log.tr.reading || 0;
    out.steps += log.tr.steps || 0;
  }
  for (const [mon, c] of Object.entries(set.checkins || {})) {
    if (mon.slice(0, 4) === String(year) && c && c.mood) { out.checkins += 1; out.moods[c.mood - 1] += 1; }
  }
  out.water = Math.round(out.water);
  out.energy = out.energyN ? out.energySum / out.energyN : null;
  const best = out.months.reduce((b, m, i) => (m.active > (b < 0 ? 0 : out.months[b].active) ? i : b), -1);
  out.bestMonth = best >= 0 ? MONTHS[best] : null;
  // A past year's goals are the ones kept with its review.
  const goals = year < set.year ? (set.reviews[year] || {}).goals || [] : set.goals;
  out.goalsDone = goals.filter((g) => g.target > 0 && g.cur >= g.target).length;
  out.goals = goals.length;
  out.milestones = goals.reduce((n, g) => n + (g.ms || []).filter((m) => m.d).length, 0);
  return out;
}

// Your own goals. An example counts once you've started it.
export function ownGoals(s) {
  return s.sample ? s.goals.filter((g) => g.cur > 0 || g.ms.some((m) => m.d)) : s.goals;
}

// Goals still being worked on. The free plan counts these: reaching a goal makes room for the next one.
export const goalReached = (g) => g.target > 0 && g.cur >= g.target;
export const openGoals = (s) => ownGoals(s).filter((g) => !goalReached(g));

// The week the check-in on the Week page asks about. On Monday and Tuesday that's the week that just ended,
// if something was logged in it and its check-in is still empty.
export function checkinWeek(set, days, t = today()) {
  const mon = monday(t);
  const last = addDays(mon, -7);
  const c = set.checkins[last];
  const empty = !c || (!c.mood && !`${c.good}${c.hard}${c.next}`.trim());
  return t <= addDays(mon, 1) && empty && weekDates(last).some((d) => active(getDay(days, d))) ? last : mon;
}

// Example goals are replaced by the first goal of your own; the ones you started stay.
export function dropExamples(s) {
  s.goals = ownGoals(s);
  s.sample = false;
}

// Keeps how a year ended (its goals, word, statement and visions) with its review, before the next year's plan takes over.
export function keepYear(s) {
  const r = s.reviews[s.year] || { answers: {}, word: '', snooze: null, done: false, goals: [] };
  if (!s.sample) r.goals = s.goals.map((g) => ({ title: g.title, cur: g.cur, target: g.target, unit: g.unit, ms: (g.ms || []).map((m) => ({ t: m.t, d: m.d })) }));
  r.planWord = s.word;
  r.statement = s.statement;
  const named = (id) => (s.areas.find((a) => a.id === id) || { name: '' }).name;
  r.vision = Object.keys(s.vision).filter((id) => String(s.vision[id] || '').trim()).map((id) => ({ id, name: named(id), t: s.vision[id] }));
  r.habits = s.habits.map((h) => ({ id: h.id, name: h.name, area: h.area }));
  s.reviews[s.year] = r;
}

// Years before the plan year that can be looked back on, newest first.
export function pastReviews(set) {
  return Object.keys(set.reviews).map(Number).filter((y) => y < set.year).sort((a, b) => b - a);
}

export const REVIEW_QUESTIONS = [
  { id: 'proud', q: 'What are you proudest of this year?' },
  { id: 'moments', q: 'Which moments do you want to remember?' },
  { id: 'hard', q: 'What was hard, and how did you get through it?' },
  { id: 'learned', q: 'What did you learn about yourself?' },
  { id: 'leave', q: 'What will you leave behind?' },
  { id: 'carry', q: 'What do you want to carry into next year?' },
];

// Show the review prompt: from 15 December of the plan year until the review is done.
// The year review opens on 15 December of the plan year (and stays open after the year ends).
export const REVIEW_OPENS = { month: 12, day: 15, label: '15 December' };
export function reviewOpen(set, t = today()) {
  return t >= `${set.year}-12-15`;
}
export function reviewDue(set, t = today()) {
  if (!reviewOpen(set, t)) return false;
  const r = set.reviews[set.year];
  if (r && r.done) return false;
  return !(r && r.snooze && t < r.snooze);
}

// ---------- Your year at a glance ----------

export function weekdayName(s) {
  return WEEKDAYS[parse(s).getDay()];
}

// The earliest day with anything logged, or null.
export function firstLoggedDay(days) {
  return Object.keys(days).filter(isValidIso).sort().find((k) => active(getDay(days, k))) || null;
}

// A habit "starts" on its first tick, so one added in June doesn't drag January down.
export function habitStarts(days) {
  const out = {};
  Object.keys(days).sort().forEach((k) => {
    const h = (days[k] && days[k].h) || {};
    Object.keys(h).forEach((id) => {
      if (h[id] && !out[id]) out[id] = k;
    });
  });
  return out;
}

// A day counts towards totals once it's over, or today once something is logged.
export function counted(days, d, t = today()) {
  return d < t || (d === t && active(getDay(days, d)));
}

// What the year can be coloured by. Only options with something behind them.
export function colourOptions(set, days, year) {
  const inYear = Object.keys(days).filter((k) => k.startsWith(`${year}-`));
  const hasTr = (id) => inYear.some((k) => (getDay(days, k).tr[id] || 0) > 0);
  const out = [{ kind: 'habits', label: 'All habits', group: 'Habits' }];
  set.habits.forEach((h) => out.push({ kind: 'habit', id: h.id, label: h.name || 'Untitled habit', group: 'Habits' }));
  if (set.today.energy || inYear.some((k) => getDay(days, k).en != null)) out.push({ kind: 'energy', label: 'Energy', group: 'Daily' });
  set.trackers.forEach((t) => {
    if (t.on !== false || hasTr(t.id)) out.push({ kind: 'tracker', id: t.id, label: t.on === false ? `${t.name} (off)` : t.name, group: 'Daily' });
  });
  out.push({ kind: 'logged', label: 'Days you logged anything', group: 'Daily' });
  return out;
}
export const byKey = (by) => `${by.kind}:${by.id || ''}`;

// A day's raw value for the chosen colour: 0..1 (shares), 1..10 (energy) or null.
export function dayValue(set, log, by, starts, d) {
  switch (by.kind) {
    case 'habits': {
      const hs = set.habits.filter((h) => habitCounts(h, d, log, starts));
      if (!hs.length) return null;
      return hs.filter((h) => log.h[h.id]).length / hs.length;
    }
    case 'habit':
      return log.h[by.id] ? 1 : 0;
    case 'energy':
      return log.en;
    case 'tracker': {
      const t = tracker(set, by.id);
      if (!t || !(t.goal > 0)) return 0;
      return Math.min(1, (log.tr[by.id] || 0) / t.goal);
    }
    default:
      return active(log) ? 1 : 0;
  }
}

// 0..4 colour levels. Levels are skipped on purpose so neighbouring colours stay easy to tell apart.
export function dayLevel(kind, v) {
  if (v == null || v === 0) return 0;
  if (kind === 'habits') return v >= 1 ? 4 : v >= 0.5 ? 3 : 2;
  if (kind === 'energy') return v <= 3 ? 1 : v <= 6 ? 2 : v <= 8 ? 3 : 4;
  if (kind === 'tracker') return v >= 1 ? 4 : v >= 0.5 ? 3 : 1;
  return 4;
}

export const LEGENDS = {
  habits: [[0, 'None'], [2, 'Some'], [3, 'Most'], [4, 'All']],
  habit: [[0, 'Not done'], [4, 'Done']],
  energy: [[0, 'Not logged'], [1, '1–3'], [2, '4–6'], [3, '7–8'], [4, '9–10']],
  tracker: [[0, 'Nothing'], [1, 'Under half'], [3, 'Half or more'], [4, 'Goal met']],
  logged: [[0, 'Nothing'], [4, 'Logged']],
};
export const WEEK_LEGENDS = {
  habits: LEGENDS.habits,
  habit: LEGENDS.habits,
  energy: LEGENDS.energy,
  tracker: [[0, 'No days'], [2, 'Some days'], [3, 'Most days'], [4, 'Every day']],
  logged: [[0, 'No days'], [2, 'Some days'], [3, 'Most days'], [4, 'Every day']],
};

// Every date of the year with its state ('b' before you started, 'p' past, 't' today, 'f' to come),
// colour level and value, plus a one-line summary.
export function yearModel(set, days, year, by, t = today()) {
  const starts = habitStarts(days);
  const first = firstLoggedDay(days) || t;
  const cells = {};
  let n = 0; // counted days
  let full = 0;
  let some = 0;
  let enSum = 0;
  let enN = 0;
  let total = 0;
  let logged = 0;
  const tr = by.kind === 'tracker' ? tracker(set, by.id) : null;
  const len = daysInYear(year);
  for (let i = 0, d = `${year}-01-01`; i < len; i++, d = addDays(d, 1)) {
    const state = d < first ? 'b' : d > t ? 'f' : d === t ? 't' : 'p';
    if (state === 'b' || state === 'f') {
      cells[d] = { state, lvl: 0, v: null };
      continue;
    }
    const log = getDay(days, d);
    const v = dayValue(set, log, by, starts, d);
    cells[d] = { state, lvl: dayLevel(by.kind, v), v };
    if (!counted(days, d, t)) continue;
    n += 1;
    if (by.kind === 'energy') {
      if (v != null) { enSum += v; enN += 1; }
    } else if (v >= 1) full += 1;
    else if (v > 0) some += 1;
    if (tr) { total += log.tr[tr.id] || 0; if (log.tr[tr.id] > 0) logged += 1; }
  }
  let summary;
  const started = `${year}-01-01` <= t;
  if (!started) summary = `${year} hasn’t started yet.`;
  else if (by.kind === 'habits' && !set.habits.length) summary = 'No habits yet. Add one, or colour your year by energy or steps.';
  else if (!firstLoggedDay(days)) summary = 'Your year fills in as you log. Tick a habit on Today and today’s square takes colour.';
  else if (by.kind === 'habits') summary = `All habits done on ${full} ${full === 1 ? 'day' : 'days'}, some on ${some}.`;
  else if (by.kind === 'habit') {
    const h = set.habits.find((x) => x.id === by.id);
    summary = `${(h && h.name) || 'This habit'}: ${full} ${full === 1 ? 'day' : 'days'} so far.`;
  } else if (by.kind === 'energy') summary = enN ? `Average energy ${Math.round((enSum / enN) * 10) / 10} of 10, logged on ${enN} ${enN === 1 ? 'day' : 'days'}.` : 'No energy logged this year yet.';
  else if (by.kind === 'tracker' && tr) {
    summary = tr.id === 'water'
      ? `Water goal met on ${full} ${full === 1 ? 'day' : 'days'} · ${thousands(Math.round(total * (tr.litresPer || 0) * 10) / 10)} L of water this year.`
      : tr.id === 'sleep'
        ? `Sleep goal met on ${full} ${full === 1 ? 'night' : 'nights'} · ${logged ? `${thousands(Math.round((total / logged) * 10) / 10)} hours a night on average` : 'no nights logged yet'}.`
        : `${tr.name} goal met on ${full} ${full === 1 ? 'day' : 'days'} · ${thousands(total)} ${tr.unit} this year.`;
  } else summary = `Something logged on ${full} of ${n} ${n === 1 ? 'day' : 'days'}.`;
  return { cells, first, summary, counted: n, full, some };
}

// Weeks of the year in month rows. A week belongs to the month of its Thursday.
export function yearWeekModel(set, days, year, by, t = today()) {
  const starts = habitStarts(days);
  const first = firstLoggedDay(days) || t;
  const rows = MONTHS.map(() => []);
  yearWeeks(year).forEach((mon) => {
    const thu = addDays(mon, 3);
    const m = thu < `${year}-01-01` ? 0 : thu > `${year}-12-31` ? 11 : parse(thu).getMonth();
    const dates = weekDates(mon);
    let state = 'p';
    if (mon > monday(t)) state = 'f';
    else if (dates[6] < first) state = 'b';
    const cnt = dates.filter((d) => d >= first && counted(days, d, t));
    let lvl = 0;
    let text = '';
    if (state === 'p' && cnt.length) {
      const logs = cnt.map((d) => getDay(days, d));
      if (by.kind === 'habits') {
        const ws = set.habits.map((h) => habitWeek(h, days, mon, { counts: (d) => cnt.includes(d), starts, first, t }));
        const done = ws.reduce((a, w) => a + w.done, 0);
        const tot = ws.reduce((a, w) => a + w.of, 0);
        const r = tot ? done / tot : 0;
        lvl = dayLevel('habits', tot ? r : null);
        text = `${done} of ${tot} habit ticks`;
      } else if (by.kind === 'habit') {
        const h = set.habits.find((x) => x.id === by.id);
        const w = h ? habitWeek(h, days, mon, { counts: (d) => cnt.includes(d), starts, first, t }) : { done: 0, of: 0 };
        lvl = dayLevel('habits', w.of ? w.done / w.of : null);
        text = h ? habitWeekText(w, mon === monday(t)) : 'nothing to count yet';
      } else if (by.kind === 'energy') {
        const e = logs.map((l) => l.en).filter((v) => v != null);
        const avg = e.length ? e.reduce((a, b) => a + b, 0) / e.length : null;
        lvl = dayLevel('energy', avg == null ? null : Math.round(avg));
        text = avg == null ? 'energy not logged' : `average energy ${Math.round(avg * 10) / 10} of 10`;
      } else {
        const k = cnt.filter((d, i) => dayValue(set, logs[i], by, starts, d) >= 1).length;
        lvl = k === 0 ? 0 : k === cnt.length ? 4 : k / cnt.length >= 0.5 ? 3 : 2;
        text = `${by.kind === 'logged' ? 'something logged' : 'goal met'} on ${k} of ${cnt.length} days`;
      }
    } else if (state === 'p') text = 'nothing to count yet';
    rows[m].push({ mon, state, lvl, text });
  });
  return rows;
}

// Empty days in the week before today (only since you started), oldest first.
export function emptyDaysBefore(days, t = today()) {
  const first = firstLoggedDay(days);
  if (!first || first >= t) return [];
  const out = [];
  for (let i = 7; i >= 1; i--) {
    const d = addDays(t, -i);
    if (d >= first && !active(getDay(days, d))) out.push(d);
  }
  return out;
}

// Goal pace: share of the way to the due date, from 1 January or from the day it was added if that's later.
export function goalPace(g, year, t = today()) {
  const jan = `${year}-01-01`;
  const start = isValidIso(g.from) && g.from > jan ? g.from : jan;
  const due = isValidIso(g.due) ? g.due : `${year}-12-31`;
  return clamp(diffDays(start, t) / Math.max(1, diffDays(start, due)), 0, 1);
}
export function goalStatus(g, year, t = today()) {
  const p = pct(g);
  if (p >= 1) return 'Done';
  if (isValidIso(g.due) && t > g.due) return 'Due date passed';
  const pace = goalPace(g, year, t);
  if (p >= pace - 0.05) return 'On pace';
  if (p >= pace - 0.25) return 'A little behind an even pace';
  return 'Behind an even pace';
}
