// Run: tests/unit.sh (copies the pure modules next to this file first)
import assert from 'node:assert/strict';
import { dayList, healthChanges, healthFilled, healthShare, minutesByDay, sleepByDay, toTrackerValues, utcStamp } from './tmp/healthMath.mjs';
import { cleanReminders, clockTime, tappedDay, dayDone, latestOnly, planReminders, reminderText, shiftTime } from './tmp/reminderPlan.mjs';
import { migrate, today, addDays } from './tmp/utils.mjs';
import { askCoach, buildContext } from './tmp/coach.mjs';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('✓', name); };
const H = (h, m = 0, day = 17) => new Date(2027, 2, day, h, m).getTime();

ok('day list and UTC stamps', () => {
  assert.deepEqual(dayList('2027-02-27', '2027-03-02'), ['2027-02-27', '2027-02-28', '2027-03-01', '2027-03-02']);
  assert.match(utcStamp(new Date(2027, 2, 17)), /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
  assert.equal(new Date(utcStamp(new Date(2027, 2, 17))).getTime(), new Date(2027, 2, 17).getTime());
});
ok('sleep: phone and watch overlap counted once, night goes to the wake-up day', () => {
  const s = sleepByDay([[H(23, 0, 16), H(7, 0)], [H(23, 30, 16), H(6, 30)], [H(14), H(14, 30)]]);
  assert.deepEqual(Object.keys(s), ['2027-03-17']);
  assert.equal(s['2027-03-17'], 8.5);
});
ok('mindful minutes split at midnight', () => {
  const m = minutesByDay([[H(23, 50, 16), H(0, 10)], [H(8), H(8, 15)]]);
  assert.equal(m['2027-03-16'], 10); assert.equal(m['2027-03-17'], 25);
});
ok('only trackers that are on; water litres → glasses; caps', () => {
  const set = migrate({ onboarded: true });
  let v = toTrackerValues({ steps: 7342.4, water: 1.3, move: 41.6, sleep: 7.26, mindful: 12 }, set);
  assert.deepEqual(v, { steps: 7342, water: 5 }, 'Exercise, Sleep, Mindful start off');
  set.trackers.forEach((t) => (t.on = true));
  v = toTrackerValues({ steps: 999999, water: 1.3, move: 41.6, sleep: 7.26, mindful: 12 }, set);
  assert.deepEqual(v, { steps: 150000, water: 5, move: 42, sleep: 7.3, mindful: 12 });
});
ok('Health only raises numbers; a higher typed number stays', () => {
  const set = migrate({ onboarded: true });
  const days = { '2027-03-17': { tr: { steps: 12000, water: 2 } } };
  const c = healthChanges({ '2027-03-17': { steps: 9000, water: 1 }, '2027-03-16': { steps: 5000 } }, set, days);
  assert.deepEqual(c, { '2027-03-17': { water: 4 }, '2027-03-16': { steps: 5000 } });
});
ok('the Health label is only for numbers that came from Health', () => {
  const set = migrate({ onboarded: true });
  const d = '2027-03-17';
  const days = { [d]: { tr: { steps: 12000, water: 2 } } };
  const filled = healthFilled({ [d]: { steps: 9000, water: 1 } }, set, days);
  assert.deepEqual(filled, { [d]: { water: 4 } }, 'a higher typed number is not from Health');
  const ids = ['steps', 'water'];
  assert.equal(healthShare(filled[d], { steps: 12000, water: 4 }, ids), 'some');
  assert.equal(healthShare(filled[d], { water: 4 }, ids), 'all');
  assert.equal(healthShare(filled[d], { water: 5 }, ids), '', 'changed by hand since');
  assert.equal(healthShare(undefined, { steps: 7342 }, ids), ''); assert.equal(healthShare(filled[d], {}, ids), '');
});
{
  // Coach errors: the friendly words for each code, and never raw error text.
  const real = globalThis.fetch;
  const fails = async (f, re) => { globalThis.fetch = f; await assert.rejects(askCoach('goals', [], '', null), (e) => e.friendly && re.test(e.message)); };
  await fails(async () => ({ ok: false, json: async () => ({ error: 'rate_limited', message: 'raw' }) }), /lot of questions/);
  await fails(async () => ({ ok: false, json: async () => ({ error: 'new_code', message: 'raw' }) }), /short break/);
  await fails(async () => { throw new Error('ECONNREFUSED 10.0.0.1'); }, /^Can’t reach the coach\. Check your connection/);
  globalThis.fetch = real;
  ok('coach errors are friendly, never raw', () => {});
}
{
  // Quick changes: never two at once, the last one wins, and a failure doesn't block the next.
  const ran = []; let busy = 0;
  const go = latestOnly(async (v) => { assert.equal(busy, 0); busy = 1; await new Promise((r) => setTimeout(r, 5)); busy = 0; ran.push(v); if (v === 'bad') throw new Error('x'); });
  const first = go('a'); await new Promise((r) => setTimeout(r, 1));
  go('b'); go('c'); await go('d'); await first;
  assert.deepEqual(ran, ['a', 'd']);
  await assert.rejects(go('bad')); await go('e'); assert.deepEqual(ran, ['a', 'd', 'bad', 'e']);
  ok('reminder changes: one at a time, the newest wins', () => {});
}
ok('migration: new trackers arrive off for saved data, existing on/off kept', () => {
  const old = migrate({ onboarded: true, trackers: [{ id: 'water', goal: 8, on: true }, { id: 'reading', on: false }, { id: 'steps', goal: 9000 }] });
  const by = Object.fromEntries(old.trackers.map((t) => [t.id, t]));
  assert.equal(by.water.goal, 8); assert.equal(by.reading.on, false); assert.equal(by.steps.on, true);
  assert.equal(by.move.on, false); assert.equal(by.sleep.on, false); assert.equal(by.mindful.on, false);
  assert.equal(by.sleep.dec, true); assert.equal(by.sleep.step, 0.5);
  const again = migrate(JSON.parse(JSON.stringify({ ...old, trackers: old.trackers.map((t) => (t.id === 'sleep' ? { ...t, on: true } : t)) })));
  assert.equal(again.trackers.find((t) => t.id === 'sleep').on, true, 'turned on stays on');
});
ok('a brand-new account: the new targets start off', () => {
  const fresh = migrate(null);
  assert.deepEqual(fresh.trackers.filter((t) => t.on).map((t) => t.id), ['water', 'reading', 'steps']);
});
ok('reminder settings are cleaned; times wrap round midnight', () => {
  assert.deepEqual(cleanReminders(null).evening, { on: false, h: 21, m: 0 });
  assert.deepEqual(cleanReminders({ morning: { on: 1, h: 30, m: 7 } }).morning, { on: true, h: 8, m: 5 });
  assert.deepEqual(shiftTime(23, 50, 15), { h: 0, m: 5 }); assert.deepEqual(shiftTime(0, 0, -15), { h: 23, m: 45 });
});
ok('30 days planned; past times skipped; evening quiet when today is done', () => {
  const set = migrate({ onboarded: true, habits: [{ id: 'a', name: 'Stretch' }, { id: 'b', name: 'Read' }] });
  const t = today();
  const [y, mo, d] = t.split('-').map(Number);
  const s = { morning: { on: true, h: 8, m: 0 }, evening: { on: true, h: 21, m: 0 } };
  const noon = new Date(y, mo - 1, d, 12, 0);
  let plan = planReminders(s, set, {}, noon);
  assert.equal(plan.length, 59, '29 mornings + 30 evenings: iPhone keeps 64');
  assert.equal(plan[0].kind, 'evening'); assert.equal(plan[0].date, t);
  const done = { [t]: { h: { a: true, b: true } } };
  assert.equal(dayDone(set, done, t), true);
  plan = planReminders(s, set, done, noon);
  assert.equal(plan.length, 58); assert.equal(plan[0].date, addDays(t, 1));
  const half = { [t]: { h: { a: true } } };
  assert.equal(reminderText('evening', set, half, t, t).body, '1 habit still open.');
  assert.equal(reminderText('evening', set, {}, t, t).body, 'A minute to look back before bed.');
  assert.match(reminderText('morning', set, {}, t, t).body, /^What’s the one thing for today\?$|^A minute to set up your day\.$/);
  assert.doesNotMatch(JSON.stringify(plan), /Stretch|Read\b/, 'no habit names on the lock screen');
  assert.equal(planReminders({ morning: { on: false }, evening: { on: false } }, set, {}, noon).length, 0);
});
ok('an evening reminder after midnight is about the evening before', () => {
  const set = migrate({ onboarded: true, habits: [{ id: 'a', name: 'Stretch' }, { id: 'b', name: 'Read' }] });
  const t = today(); const [y, mo, d] = t.split('-').map(Number); const s = { evening: { on: true, h: 0, m: 15 } };
  const done = { h: { a: true, b: true } }; const noon = new Date(y, mo - 1, d, 12); const after = new Date(y, mo - 1, d, 0, 5);
  let plan = planReminders(s, set, {}, noon); assert.equal(plan[0].date, t); assert.equal(plan[0].at.getDate(), new Date(y, mo - 1, d + 1).getDate());
  assert.equal(planReminders(s, set, { [t]: done }, noon)[0].date, addDays(t, 1), 'quiet when the day is filled in');
  const yday = addDays(t, -1);
  plan = planReminders(s, set, { [yday]: { h: { a: true } } }, after); assert.equal(plan[0].date, yday); assert.equal(plan[0].body, '1 habit still open.');
  assert.equal(planReminders(s, set, { [yday]: done }, after)[0].date, t); assert(planReminders({ ...s, morning: { on: true, h: 8, m: 0 } }, set, {}, after).length <= 60);
  const data = { plumo: 'evening', date: yday };
  assert.equal(tappedDay(data, after, t), yday); assert.equal(tappedDay(data, noon, t), t); assert.equal(tappedDay({ plumo: 'morning', date: yday }, after, t), t); assert.equal(tappedDay(undefined, after, t), t);
  assert.deepEqual(clockTime(new Date(2027, 2, 9, 21, 5)), { year: 2027, month: 3, day: 9, hour: 21, minute: 5 });
});
ok('reminders and coaches follow what is planned', () => {
  const t = today(); const wd = (new Date().getDay() + 6) % 7; const from = addDays(t, -30);
  const H = (b) => migrate({ onboarded: true, habits: [{ id: 'a', name: 'Stretch' }, { id: 'c', name: 'Walk' }, { id: 'b', name: 'Run', plan: { [from]: b } }] });
  const done = { [t]: { h: { a: true, c: true } } }; const half = { [t]: { h: { a: true } } };
  const notToday = H({ kind: 'days', days: [(wd + 1) % 7] }); const paused = H({ kind: 'every', off: true });
  assert.equal(dayDone(notToday, done, t), true); assert.equal(dayDone(paused, done, t), true);
  assert.equal(dayDone(H({ kind: 'days', days: [wd] }), done, t), false);
  assert.equal(reminderText('evening', paused, half, t, t).body, '1 habit still open.');
  const none = migrate({ onboarded: true, habits: [{ id: 'b', name: 'Run', plan: { [from]: { kind: 'every', off: true } } }] });
  assert.equal(dayDone(none, {}, t), false); assert.equal(dayDone(none, { [t]: { jr: 'A good day' } }, t), true, 'no habits planned: writing counts'); assert.equal(reminderText('evening', none, {}, t, t).body, 'A minute to look back before bed.');
  assert.match(buildContext(H({ kind: 'times', n: 3 }), {}), /- Run: 0 \(3 times a week\)/); assert.match(buildContext(paused, {}), /- Run: 0 \(paused\)/);
});
ok('don’t forget: in the reminders, never sent to the coaches', () => {
  const t = today();
  const set = migrate({ onboarded: true, habits: [{ id: 'a', name: 'Stretch' }], keep: [{ id: 'k1', t: 'Magnesium', every: true, from: t }, { id: 'k2', t: 'Call the dentist' }] });
  const all = { [t]: { h: { a: true } } };
  assert.equal(dayDone(set, all, t), false, 'a daily thing still open');
  assert.equal(reminderText('evening', set, all, t, t).body, '2 things not to forget.');
  assert.match(reminderText('morning', set, {}, addDays(t, 3), t).body, / 2 things not to forget\.$/);
  const taken = { [t]: { h: { a: true }, k: { k1: true } } };
  assert.equal(dayDone(set, taken, t), true, 'a one-off may wait');
  assert.match(reminderText('evening', set, taken, addDays(t, 1), t).body, /2 things not to forget/);
  const onlyDaily = { ...set, keep: [set.keep[0]] };
  assert.equal(reminderText('evening', onlyDaily, all, t, t).body, 'Don’t forget: Magnesium.');
  assert.doesNotMatch(buildContext(set, taken), /Magnesium|dentist/);
});
ok('coaches: Health numbers left out unless allowed', () => {
  const set = migrate({ onboarded: true });
  const days = { [today()]: { tr: { steps: 7342, water: 3, reading: 12 } } };
  const all = buildContext(set, days);
  assert.match(all, /Steps 7342\/8000 steps/); assert.match(all, /Water 3\/6 glasses/);
  const hidden = buildContext(set, days, ['steps', 'water', 'move', 'sleep', 'mindful']);
  assert.doesNotMatch(hidden, /Steps|Water/); assert.match(hidden, /Reading 12\/20 pages/);
});
console.log(`${n} health and reminder checks passed`);
