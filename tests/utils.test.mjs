import * as U from './utils-copy.mjs';
import assert from 'node:assert/strict';
const ok = (m) => console.log('✓', m);

assert.equal(U.monday('2027-01-01'), '2026-12-28'); ok('monday of Jan 1 2027 is Dec 28 2026');
assert.equal(U.monday('2027-01-03'), '2026-12-28'); assert.equal(U.monday('2027-01-04'), '2027-01-04'); ok('Mon–Sun weeks');
assert.equal(U.yearWeeks(2027).length, 53); ok('53 weeks in the grid');
assert.equal(U.addDays('2027-03-27', 2), '2027-03-29'); assert.equal(U.addDays('2027-10-30', 2), '2027-11-01'); ok('addDays across DST changes');
assert.equal(U.iso(new Date(2027, 0, 1, 0, 30)), '2027-01-01'); ok('iso() uses local date just after midnight (toISOString would give Dec 31)');
assert.equal(U.yearInfo(2027, '2026-12-26').until, 6); assert.equal(U.yearInfo(2027, '2027-01-01').dayN, 1); assert.equal(U.yearInfo(2027, '2027-12-31').dayN, 365); ok('yearInfo');
assert.equal(U.isValidIso('2027-02-30'), false); assert.equal(U.isValidIso('2027-02-28'), true); ok('isValidIso');
assert.equal(U.thousands(8000), '8,000'); assert.equal(U.thousands(1234567), '1,234,567'); ok('thousands');
assert.equal(U.pct({ cur: 30, target: 24 }), 1); assert.equal(U.pct({ cur: 5, target: 0 }), 0); ok('pct clamps');

// v1 blob: no trackers / people / calm / checkins
const v1 = { word: 'Bloom', statement: 'x', vision: { a1: 'lead' }, sample: false,
  areas: [{ id: 'a1', name: 'Work', c: 0 }, { id: 'a2', name: 'Health', c: 1 }, { id: 'a3', name: 'Love', c: 2 }, { id: 'a4', name: 'Growth', c: 3 }, { id: 'a5', name: 'Money', c: 4 }],
  habits: [{ id: 'h9', name: 'Yoga', area: 'a2' }], goals: [{ id: 'g9', title: 'Save', area: 'a5', cur: 10, target: 100, unit: '€', due: '2027-06-30', ms: [] }] };
const m = U.migrate(v1);
assert.equal(m.trackers.length, 6); assert.deepEqual(m.trackers.filter((t) => t.on).map((t) => t.id), ['water', 'reading', 'steps']); assert.deepEqual(m.people, []); assert.equal(m.calm.length, 3); assert.deepEqual(m.checkins, {});
assert.equal(m.word, 'Bloom'); assert.equal(m.areas[0].name, 'Work'); assert.equal(m.habits[0].name, 'Yoga'); assert.equal(m.goals[0].cur, 10);
ok('migrate() opens a first-version blob and keeps its data');
assert.equal(U.migrate(null).habits.length, 3); assert.equal(U.migrate(null).onboarded, false); assert.equal(U.migrate({ word: 'x' }).onboarded, true); ok('migrate(null) gives defaults');
const d = U.norm({ h: { h9: true }, top: [{ t: 'a', d: true }] }, '2027-01-05');
assert.equal(d.top.length, 3); assert.deepEqual(d.tr, {}); assert.deepEqual(d.calm, {}); ok('norm() fills old day logs');

// stats with today's real date
const t = U.today(); const mon = U.monday(t);
const set = U.migrate(null);
const days = {};
for (let i = 0; i < 10; i++) { const dd = U.addDays(t, -i); days[dd] = { h: { h1: true, h2: i % 2 === 0 }, tr: { water: 6, reading: 25 }, en: 7 }; }
assert.deepEqual(U.lastDays(days), { n: 7, of: 7 }); assert.deepEqual(U.lastDays({}), { n: 0, of: 0 });
{ const some = { '2027-03-01': { en: 3 }, '2027-03-03': { en: 3 } };
  assert.deepEqual(U.lastDays(some, '2027-03-04'), { n: 2, of: 3 }); assert.deepEqual(U.lastDays(some, '2027-03-12'), { n: 0, of: 7 }); } ok('days logged, of the last seven');
const ws = U.weekStats(set, days, mon);
assert.equal(ws.total, set.habits.length * U.weekDates(mon).filter((x) => x <= t).length); ok('weekStats total counts elapsed days only');
const md = U.weekMedals(set, days, mon);
console.log('  medals:', md.medals.map((x) => `${x.name}:${x.earned ? 'yes' : x.progress}`).join(', '), '| next:', md.next && md.next.name);
set.checkins[U.addDays(mon, -7)] = { mood: 3, good: 'walks', hard: '', next: '' };
assert.equal(U.checkinInsights(set, days).lines.length, 0);
set.checkins[mon] = { mood: 4, good: 'slept well', hard: '', next: '' };
console.log('  insights:\n   ' + U.checkinInsights(set, days).lines.join('\n   '));
ok('checkinInsights after 2 check-ins');
const p = { last: U.addDays(t, -8), every: 7 }; assert.equal(U.isDue(p), true); assert.equal(U.isDue({ last: t, every: 3 }), false); ok('isDue');

// migrate(): life areas are the person's own list
assert.equal(U.migrate({ word: 'x' }).areasOn, true); assert.equal(U.migrate({ word: 'x', areasOn: false }).areasOn, false); ok('areasOn defaults to true, false is kept');
const one = U.migrate({ areas: [{ id: 'a2', name: 'Only' }], habits: [{ id: 'h1', name: 'A', area: 'a2' }, { id: 'h2', name: 'B', area: 'a1' }],
  goals: [{ id: 'g1', title: 'G', area: 'a5', cur: -3, target: 0 }, { id: 'g2', title: 'H', area: 'a2', cur: 2, target: -1 }] });
assert.equal(one.areas.length, 1); assert.deepEqual([one.areas[0].id, one.areas[0].name], ['a2', 'Only']); ok('one saved area stays one area (no position-based matching)');
assert.deepEqual(U.migrate({ areas: [] }).areas, []); ok('empty area list kept empty');
const many = U.migrate({ areas: Array.from({ length: 10 }, (_, i) => ({ id: `a${i % 9}`, name: `Area ${i}`, c: i })) });
assert.equal(many.areas.length, 8); assert.equal(new Set(many.areas.map((a) => a.id)).size, 8); assert.equal(many.areas[0].name, 'Area 0'); ok('areas capped at 8, duplicate ids dropped, order kept');
assert.equal(U.migrate({ word: 'x' }).areas.length, 5); ok('no saved list gets the five presets');
assert.deepEqual(one.habits.map((h) => h.area), ['a2', '']); assert.deepEqual(one.goals.map((g) => g.area), ['', 'a2']); ok('habit/goal area becomes \'\' when its area is gone');
assert.deepEqual(one.goals.map((g) => g.target), [1, 1]); assert.deepEqual(one.goals.map((g) => g.cur), [0, 2]); ok('goal target <= 0 becomes 1, cur >= 0');
const ck = U.migrate({ checkins: { '2027-03-01': { mood: 4, good: 'walks', hard: 7, next: null }, '2027-03-08': { mood: 9 }, '2027-03-15': { mood: 2.5 }, 'nope': { mood: 3 }, '2027-02-30': { mood: 3 }, '2027-03-22': 'x' } }).checkins;
assert.deepEqual(Object.keys(ck).sort(), ['2027-03-01', '2027-03-08', '2027-03-15']);
assert.deepEqual(ck['2027-03-01'], { mood: 4, good: 'walks', hard: '', next: '' }); assert.equal(ck['2027-03-08'].mood, 0); assert.equal(ck['2027-03-15'].mood, 0); ok('check-ins sanitised: mood 0-5 integer, texts strings, bad keys dropped');
const future = U.addDays(U.today(), 3); const past = U.addDays(U.today(), -10);
const ppl = U.migrate({ people: [{ id: 'p1', name: 'Mum', every: 7, last: future, prev: past }, { id: 'p2', name: 'Dad', every: 5, last: past }] }).people;
assert.equal(ppl[0].last, U.today()); assert.equal(ppl[0].prev, past); assert.equal(ppl[1].last, past); assert.equal(ppl[1].every, 7); ok('people: last in the future becomes today, prev kept, odd intervals become 7');

// norm(): day logs
const n2 = U.norm({ tr: { water: '3', steps: 'abc', reading: -2 }, en: 11 }, '2027-01-05');
assert.deepEqual(n2.tr, { water: 3, steps: 0, reading: 0 }); assert.equal(n2.en, null);
assert.equal(U.norm({ en: 0 }, '2027-01-05').en, null); assert.equal(U.norm({ en: 10 }, '2027-01-05').en, 10); assert.equal(U.norm({ en: 5.5 }, '2027-01-05').en, null); ok('norm(): tracker text becomes numbers, energy outside 1-10 becomes null');

assert.equal(U.thousands(2.5), '2.5'); assert.equal(U.thousands(12500), '12,500'); ok('thousands keeps decimals');
const ty = Number(U.today().slice(0, 4));
assert(!/\d{4}$/.test(U.fmtDay(`${ty}-03-02`))); assert(U.fmtDay(`${ty - 1}-03-02`).endsWith(` ${ty - 1}`)); assert(U.fmtDay(`${ty + 1}-03-02`).endsWith(` ${ty + 1}`)); ok('fmtDay adds the year only for other years');

{ const s = { year: 2027, reviews: {} };
  assert.equal(U.reviewOpen(s, '2027-12-14'), false); assert.equal(U.reviewOpen(s, '2027-12-15'), true); assert.equal(U.reviewOpen(s, '2028-01-03'), true);
  assert.equal(U.reviewDue(s, '2027-12-01'), false); assert.equal(U.reviewDue(s, '2027-12-15'), true);
  assert.equal(U.reviewDue({ year: 2027, reviews: { 2027: { done: true } } }, '2027-12-20'), false);
  ok('year review opens on 15 December of the plan year, not before'); }

// ---------- Year at a glance, catch-up, goal pace ----------
{ const set = U.migrate({ year: 2027, habits: [{ id: 'h1', name: 'A' }, { id: 'h2', name: 'B' }], goals: [] });
  const days = {
    '2027-03-01': { h: { h1: true, h2: true }, tr: { steps: 8000 }, en: 7 },
    '2027-03-02': { h: { h1: true } , tr: { steps: 3000 } },
    '2027-03-03': {},
    '2027-03-05': { jr: 'hi' },
  };
  const t = '2027-03-06';
  const m = U.yearModel(set, days, 2027, { kind: 'habits' }, t);
  assert.equal(m.cells['2027-02-28'].state, 'b'); assert.equal(m.cells['2027-03-01'].lvl, 4); assert.equal(m.cells['2027-03-02'].lvl, 3);
  assert.equal(m.cells['2027-03-03'].lvl, 0); assert.equal(m.cells['2027-03-06'].state, 't'); assert.equal(m.cells['2027-03-07'].state, 'f');
  assert.equal(m.full, 1); assert.equal(m.some, 1); assert.equal(m.counted, 5); assert.equal(m.summary, 'All habits done on 1 day, some on 1.');
  const s = U.yearModel(set, days, 2027, { kind: 'tracker', id: 'steps' }, t);
  assert.equal(s.cells['2027-03-01'].lvl, 4); assert.equal(s.cells['2027-03-02'].lvl, 1); assert.match(s.summary, /Steps goal met on 1 day · 11,000 steps this year\./);
  const e = U.yearModel(set, days, 2027, { kind: 'energy' }, t); assert.equal(e.cells['2027-03-01'].lvl, 3);
  // a habit starts on its first tick: h2 ticked only on 1 Mar, so it counts from then on
  assert.equal(U.habitStarts(days).h2, '2027-03-01');
  // weeks: each week once, in the month of its Thursday; 28 Dec 2026 week sits in January
  const rows = U.yearWeekModel(set, days, 2027, { kind: 'habits' }, t);
  assert.equal(rows.flat().length, U.yearWeeks(2027).length); assert.equal(rows[0][0].mon, '2026-12-28');
  assert(rows.every((r) => r.length <= 5)); assert.equal(rows.flat().find((w) => w.mon === '2027-03-08').state, 'f');
  assert.deepEqual(U.emptyDaysBefore(days, t), ['2027-03-03', '2027-03-04']);
  assert.deepEqual(U.emptyDaysBefore({}, t), []);
  ok('year model: states, levels, summaries, weeks by Thursday, empty days to fill in'); }
{ const g = { cur: 5, target: 10, due: '2027-12-31' };
  assert.equal(U.goalStatus(g, 2027, '2027-07-01'), 'On pace'); assert.equal(U.goalStatus({ ...g, cur: 1 }, 2027, '2027-07-01'), 'Behind an even pace');
  assert.equal(U.goalStatus({ ...g, cur: 10 }, 2027, '2027-07-01'), 'Done'); assert.equal(U.goalStatus({ ...g, due: '2027-06-01' }, 2027, '2027-07-01'), 'Due date passed');
  ok('goal pace and status'); }
{ const set = U.migrate({ year: 2027, habits: [{ id: 'h1', name: 'A' }] });
  const days = { '2027-03-01': { h: { h1: true } } };
  const ws = U.weekStats(set, { ...days }, '2027-03-01');
  assert.equal(set.trackers.find((x) => x.id === 'steps').max, 150000); assert.equal(set.trackers.find((x) => x.id === 'reading').step, 5);
  ok('trackers get max and reading steps of 5 from migrate'); }
{ const set = U.migrate({ year: 2027, habits: [{ id: 'h1', name: 'A' }, { id: 'h2', name: 'B' }] });
  // A past week, joined on the Friday: Health filled in the days before, which doesn't count as starting.
  const days = { '2026-03-03': { tr: { steps: 5000 } }, '2026-03-06': { h: { h1: true, h2: true } }, '2026-03-07': { h: { h1: true } } };
  const ws = U.weekStats(set, days, '2026-03-02');
  assert.deepEqual([ws.done, ws.total, ws.elapsed], [3, 6, 3]);
  assert.equal(U.weekStats(set, days, '2026-02-23').total, 0); assert.equal(U.weekStats(set, days, '2026-03-09').elapsed, 7);
  assert.equal(U.weekStats(set, {}, '2026-03-02').total, 0);
  ok('days before the first tick ever do not count against a week'); }
// A habit added later doesn't make earlier weeks or days look worse.
{
  const w = U.migrate({ ...U.defaults(), habits: [{ id: 'a', name: 'A', area: '' }, { id: 'b', name: 'B', area: '', from: '2026-03-11' }, { id: 'c', name: 'C', area: '', from: 'bad' }] });
  assert.equal(w.habits[1].from, '2026-03-11'); assert(!('from' in w.habits[0]) && !('from' in w.habits[2]));
  w.habits = w.habits.slice(0, 2);
  const log = { '2026-03-02': { h: { a: true } }, '2026-03-04': { h: { b: true } }, '2026-03-12': { h: { a: true } } };
  const before = U.weekStats(w, log, '2026-03-02');
  const of = (ws) => Object.fromEntries(Object.entries(ws.habits).map(([k, v]) => [k, v.of]));
  assert.deepEqual([before.done, before.total, of(before)], [2, 8, { a: 7, b: 1 }]); // the ticked day counts
  assert.deepEqual(of(U.weekStats(w, log, '2026-03-09')), { a: 7, b: 5 });
  const y = U.yearModel(w, { '2026-03-02': { h: { a: true } } }, 2026, { kind: 'habits' });
  assert.equal(y.cells['2026-03-02'].v, 1); assert.equal(y.cells['2026-03-11'].v, 0);
}
ok('a habit counts from the day it was added');

// When a habit is planned: some days, times a week, paused. Weeks are in 2026, long over; W is a Monday.
{
  const W = '2026-03-02'; const D = (i) => U.addDays(W, i);
  const H = (plan, x = {}) => U.migrate({ word: 'x', habits: [{ id: 'a', name: 'A', plan, ...x }] }).habits[0];
  const wk = (h, ticks, t = D(20), mon = W) => {
    const days = Object.fromEntries(ticks.map((i) => [D(i), { h: { a: true } }]));
    return U.habitWeek(h, days, mon, { counts: (d) => d < t || (d === t && !!days[d]), t });
  };
  const nums = (w) => [w.done, w.of];
  const MWF = { [D(-7)]: { kind: 'days', days: [4, 0, 2, 2, 9], n: 99 } };
  const three = { [D(-7)]: { kind: 'times', n: 3 } };

  // Saved data
  assert.deepEqual(H(MWF).plan[D(-7)], { kind: 'days', days: [0, 2, 4], n: 6, off: false });
  assert(!('plan' in H(undefined)) && !('plan' in H({ bad: {}, '2026-02-30': {} })) && !('plan' in H([])));
  assert.deepEqual(H({ [W]: { kind: 'hourly', days: [], off: 1 } }).plan[W], { kind: 'every', days: [0, 2, 4], n: 3, off: true });
  ok('habit plans are cleaned; habits saved before have none, which means every day');

  // Changing it
  const h = H(undefined);
  U.setRule(h, { kind: 'days', days: [1] }, W); assert.equal(U.ruleOn(h, D(-1)).kind, 'every'); assert.equal(U.ruleOn(h, D(9)).kind, 'days');
  U.setRule(h, { kind: 'every' }, W); assert(!('plan' in h), 'changed back: nothing left behind');
  U.setRule(h, { kind: 'times', n: 2 }, W); U.setRule(h, { off: true }, D(8)); U.setRule(h, { off: false }, D(10));
  assert.deepEqual([D(-1), D(0), D(8), D(9), D(10)].map((d) => U.ruleText(U.ruleOn(h, d))), ['Every day', 'Twice a week', 'Paused', 'Paused', 'Twice a week']);
  U.setRule(h, { off: true }, D(12)); U.setRule(h, { off: false }, D(12)); assert.equal(Object.keys(h.plan).length, 3);
  assert.equal(U.ruleText(U.ruleOn(H(MWF), W)), 'Mon, Wed, Fri');
  ok('a change counts from its day on; earlier days keep their rule');

  // Some days
  assert.deepEqual(nums(wk(H(MWF), [0, 2, 4])), [3, 3]); assert.deepEqual(nums(wk(H(MWF), [0])), [1, 3]);
  assert.deepEqual(nums(wk(H(MWF), [0, 1, 4])), [3, 3], 'Tuesday makes up for Wednesday');
  assert.deepEqual(nums(wk(H(MWF), [0, 1, 2, 4])), [3, 3], 'an extra day is never over 100%');
  assert.deepEqual(nums(wk(H(MWF), [0], D(1))), [1, 1], 'on Tuesday only Monday was planned');
  // Times a week: a miss only once there aren't enough days left
  assert.deepEqual(nums(wk(H(three), [0, 1, 5])), [3, 3]); assert.deepEqual(nums(wk(H(three), [0, 1, 2, 3, 4])), [3, 3]); assert.deepEqual(nums(wk(H(three), [3])), [1, 3]);
  assert.deepEqual(nums(wk(H(three), [0], D(2))), [1, 1]); assert.deepEqual(nums(wk(H(three), [0], D(6))), [1, 2], 'Sunday: one day left, so one is missed');
  assert.equal(U.habitWeekText(wk(H(three), [0, 2], D(5)), true), '2 of 3 this week'); assert.equal(U.habitWeekText(wk(H(three), [0, 2, 5], D(5)), true), '3 of 3, done for the week');
  assert.equal(U.habitWeekText(wk(H(three), [0, 1, 2, 3], D(5)), true), '4 times this week'); assert.equal(U.habitWeekText(wk(H(MWF), [0, 2]), false), '2 of 3 planned days');
  assert.deepEqual(nums(wk(H(three, { from: D(5) }), [5])), [1, 2], 'added on Saturday: two days to do it');
  // Every day, changed on Saturday to three times a week: this week is judged by the new rule, last week isn't
  const sat = H({ [D(5)]: { kind: 'times', n: 3 } });
  assert.deepEqual(nums(wk(sat, [0, 2], D(5))), [2, 2]); assert.deepEqual(nums(wk(sat, [-7], D(5), D(-7))), [1, 7]);
  const toMWF = H({ [D(5)]: { kind: 'days', days: [0, 2, 4] } });
  assert.deepEqual(nums(wk(toMWF, [0, 2, 4], D(5))), [3, 3], 'Tuesday and Thursday are not missed once they are days off');
  const toAll = H({ ...MWF, [D(5)]: { kind: 'every' } }); assert.deepEqual(nums(wk(toAll, [0, 2, 4, 5, 6])), [5, 5], 'nor were they when it becomes every day');
  // Paused
  const rest = H({ [D(2)]: { kind: 'every', off: true }, [D(5)]: { kind: 'every', off: false } });
  assert.deepEqual(nums(wk(rest, [0, 1, 5, 6])), [4, 4], 'the days off are not missed'); assert.deepEqual(nums(wk(rest, [0, 1, 3, 5, 6])), [5, 5]);
  const offRun = H({ ...three, [D(3)]: { kind: 'times', n: 3, off: true } });
  assert.deepEqual(nums(wk(offRun, [0])), [1, 1]); assert.equal(U.habitWeekText(wk(offRun, [0], D(4)), true), 'Paused'); assert.deepEqual(nums(wk(offRun, [], D(20), D(7))), [0, 0]);
  ok('a habit week: some days, times a week, pauses and changes half-way');

  // Today's list, and the year
  const set = U.migrate({ word: 'x', habits: [{ id: 'e', name: 'E' }, { id: 'a', name: 'A', plan: three }, { id: 'b', name: 'B', plan: MWF }] });
  const days = { [D(0)]: { h: { e: true, a: true, b: true } }, [D(1)]: { h: { e: true, a: true } }, [D(2)]: { h: { a: true } }, [D(3)]: { h: { e: true } } };
  const list = (i) => U.habitsFor(set, days, D(i)).map((x) => x.id).join('');
  assert.deepEqual([0, 1, 2, 3, 4, 7].map(list), ['eab', 'ea', 'eab', 'e', 'eb', 'eab']);
  const y = U.yearModel(set, days, 2026, { kind: 'habits' }, D(6));
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => y.cells[D(i)].lvl), [4, 4, 2, 4, 0], 'a day off for a habit is not a miss');
  const row = (by) => U.yearWeekModel(set, days, 2026, by, D(20)).flat().find((w) => w.mon === W);
  assert.equal(row({ kind: 'habits' }).text, '7 of 13 habit ticks'); assert.equal(row({ kind: 'habit', id: 'a' }).lvl, 4); assert.equal(row({ kind: 'habit', id: 'b' }).text, '1 of 3 planned days');
  ok('Today shows what is planned; the year counts the same way');
}

// Don't forget
{
  assert.deepEqual(U.migrate({ word: 'x' }).keep, []); assert.deepEqual(U.norm({}, '2027-01-05').k, {});
  const t = U.today();
  const k = U.migrate({ keep: [null, { t: ' ' }, { id: 'a', t: 'Magnesium', every: true, from: '2027-01-01', until: '2027-03-31', done: 'x' }, { id: 'b', t: 'Call', done: null }, { id: 'c', t: 'Bad end', every: true, from: '2027-02-01', until: '2027-01-01' }] }).keep;
  assert.deepEqual(k.map((x) => x.id), ['a', 'b', 'c']); assert.equal(k[0].done, null); assert.equal(k[2].until, null); assert.equal(k[1].from, t);
  assert.equal(U.monthsFrom('2027-01-01', 3), '2027-03-31'); assert.equal(U.monthsFrom('2027-01-31', 1), '2027-02-27'); assert.equal(U.monthsFrom('2027-11-15', 3), '2028-02-14');
  const s = { keep: k }; const ids = (d, now) => U.keepFor(s, {}, d, now).map((x) => x.id);
  assert.deepEqual(ids('2027-01-24', '2027-01-24'), ['a', 'b']); assert.deepEqual(ids('2027-01-23', '2027-01-24'), ['a'], 'one-offs only on today');
  assert.deepEqual(ids('2027-04-01', '2027-04-01'), ['c', 'b'], 'ended by itself'); assert.deepEqual(ids('2026-12-31', '2027-01-24'), []);
  assert.equal(U.keepSub(k[0], '2027-01-24'), 'day 24 of 90'); assert.equal(U.keepSub(k[0], '2027-03-31'), 'last day'); assert.equal(U.keepSub(k[2], '2027-03-31'), '');
  const d1 = { keep: [{ ...k[1], done: '2027-01-24' }] };
  assert.equal(U.keepFor(d1, {}, '2027-01-24', '2027-01-24')[0].on, true); assert.equal(U.keepFor(d1, {}, '2027-01-25', '2027-01-25').length, 0, 'gone the day after');
  assert.equal(U.active(U.norm({ k: { a: true } }, '2027-01-05')), true);
}
ok('don’t forget: saved shape, daily stretches, one-offs wait and then go');

// Numbers as people type them, goals, examples, and keeping a year.
assert.deepEqual(['1,5', '1.5', '12', '', 'abc', '10,000', '10.000', '1 200'].map(U.readNumber), [1.5, 1.5, 12, NaN, NaN, 10000, 10000, 1200]); ok('readNumber(): commas, points and thousands');
{
  const s = { ...U.migrate({ year: 2027 }), sample: true, goals: [{ id: 'x', cur: 0, ms: [] }, { id: 'y', cur: 2, ms: [] }], word: 'Calm' };
  U.dropExamples(s); assert.deepEqual(s.goals.map((g) => g.id), ['y']); assert.equal(s.sample, false);
  s.goals = [{ id: 'g', title: 'Row', cur: 3, target: 5, unit: 'km' }]; U.keepYear(s);
  assert.equal(s.reviews[2027].planWord, 'Calm'); assert.equal(s.reviews[2027].goals[0].cur, 3); assert(!s.reviews[2027].done); assert.equal(U.migrate(s).reviews[2027].habits.length, s.habits.length);
  s.year = 2028; assert.deepEqual(U.pastReviews(s), [2027]); ok('dropExamples(), keepYear(), pastReviews()');
}
{
  const s = U.migrate({ year: 2027, sample: false, statement: 'Write it', areas: [{ id: 'a1', name: 'Work', c: 0 }], vision: { a1: 'My own team', gone: 'Old area', a2: ' ' }, goals: [{ id: 'g', title: 'Book', cur: 9, target: 9, ms: [{ id: 'm', t: 'Chapter one', d: true }] }] });
  U.keepYear(s); const r = U.migrate(JSON.parse(JSON.stringify(s))).reviews[2027];
  assert.equal(r.statement, 'Write it'); assert.deepEqual(r.vision, [{ id: 'a1', name: 'Work', t: 'My own team' }, { id: 'gone', name: '', t: 'Old area' }]); assert.deepEqual(r.goals[0].ms, [{ t: 'Chapter one', d: true }]);
  const old = U.migrate({ year: 2028, reviews: { 2027: { answers: {} } } }).reviews[2027]; assert.equal(old.statement, ''); assert.deepEqual(old.vision, []); ok('keepYear() keeps the statement, visions and milestones');
  assert.equal(U.openGoals(s).length, 0, 'a reached goal makes room'); s.goals[0].cur = 8; assert.equal(U.openGoals(s).length, 1); ok('openGoals()');
  const mon = '2027-03-15'; const days = { '2027-03-10': { jr: 'x' } }; const c = (x) => ({ ...s, checkins: x });
  assert.equal(U.checkinWeek(c({}), days, mon), '2027-03-08'); assert.equal(U.checkinWeek(c({}), days, '2027-03-16'), '2027-03-08'); assert.equal(U.checkinWeek(c({}), days, '2027-03-17'), mon);
  assert.equal(U.checkinWeek(c({}), {}, mon), mon, 'nothing logged last week'); assert.equal(U.checkinWeek(c({ '2027-03-08': { mood: 3, good: '', hard: '', next: '' } }), days, mon), mon, 'already answered'); ok('checkinWeek()');
}
assert.equal(U.nextPlanYear({ year: 2026 }, '2026-12-20'), 2027); assert.equal(U.nextPlanYear({ year: 2025 }, '2027-02-01'), 2027); ok('nextPlanYear(): the next year, never one that is over');
assert.equal(U.wholeGoal({ dec: true, max: 24 }, 7.52), 7.5); assert.equal(U.wholeGoal({ max: 100 }, 250.4), 100); assert.equal(U.wholeGoal({}, 0), 1); ok('wholeGoal()');
