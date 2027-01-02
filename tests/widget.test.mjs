// The home screen widget: what it shows on each day, and its ticks coming back.
import assert from 'node:assert/strict';
import { addDays, defaults, getDay, migrate, monday, setRule } from './tmp/utils.mjs';
import { chooseNames, cleanWidget, namesShown, planWidget, readTaps, widgetItems, WIDGET_DAYS, withTaps } from './tmp/widgetPlan.mjs';

const t = '2027-03-17'; // a Wednesday
const uid = 'u1';
const colours = { light: {}, dark: {} };
const base = (over = {}) => migrate({ ...defaults(2027), year: 2027, onboarded: true,
  habits: [{ id: 'h1', name: 'Stretch' }, { id: 'h2', name: 'Run' }],
  keep: [{ id: 'k1', t: 'Supplements', every: true, from: '2027-03-01', until: '2027-03-19', done: null }, { id: 'k2', t: 'Call the dentist', every: false, from: '2027-03-10', until: null, done: null }], ...over });
const names = (l) => l.map((x) => x.t);
const ok = (s) => console.log(`✓ ${s}`);

let set = base();
let days = { [t]: { h: { h1: true } } };
assert.deepEqual(names(widgetItems(set, days, t, t)), ['Stretch', 'Run', 'Supplements', 'Call the dentist']);
assert.deepEqual(widgetItems(set, days, t, t).map((x) => x.on), [1, 0, 0, 0]);
assert.deepEqual(names(widgetItems(set, days, '2027-03-20', t)), ['Stretch', 'Run', 'Call the dentist'], 'supplements ended; the one-off still waits');
assert.equal(widgetItems(set, days, '2027-03-18', t)[0].on, 0, 'a new day starts empty');
ok('a day’s list: habits, daily things until they end, open one-offs carried on');

const plan = planWidget({ uid, set, days, colours, names: true, t });
assert.equal(plan.length, WIDGET_DAYS + 1);
assert.equal(plan[0].date.getTime(), new Date(2027, 2, 17).getTime()); assert.equal(plan[1].date.getHours(), 0);
assert.equal(plan[0].props.left, 3); assert.equal(plan[WIDGET_DAYS].props.empty, 1, 'then it asks to open Plumo');
const bad = (v) => v === null || v === undefined || typeof v === 'boolean' || (typeof v === 'object' && Object.values(v).some(bad));
assert(!plan.some((e) => bad(e.props)), 'nothing the phone can’t store');
ok('one entry per day from midnight, only storable values');

const hidden = JSON.stringify(planWidget({ uid, set, days, colours, names: false, t }));
assert(!/Stretch|Run|Supplements|dentist/.test(hidden), 'names never leave Plumo when hidden'); assert(hidden.includes('"left":3'));
assert.deepEqual(planWidget({ uid, set: { ...set, onboarded: false }, days, colours, names: true, t }).map((e) => e.props.empty), [1]);
ok('names hidden: only the number; before setup: nothing');

// Pause, some days and times a week follow the plan.
const paused = base(); setRule(paused.habits[0], { off: true }, t); setRule(paused.habits[1], { kind: 'days', days: [4] }, t);
assert.deepEqual(names(widgetItems(paused, {}, t, t)), ['Supplements', 'Call the dentist']);
assert(names(widgetItems(paused, {}, '2027-03-19', t)).includes('Run'), 'Friday only');
const twice = base(); setRule(twice.habits[1], { kind: 'times', n: 2 }, monday(t));
const ran = { [monday(t)]: { h: { h2: true } }, [addDays(monday(t), 1)]: { h: { h2: true } } };
assert(!names(widgetItems(twice, ran, t, t)).includes('Run'), 'done for the week');
ok('paused habits, days off and finished weeks stay away');

// Ticks come back on the day they were made.
const tap = (e, taps) => ({ ...e, props: { ...e.props, taps } });
const back = [tap(plan[1], { h1: 1, k2: 1 }), tap(plan[0], { h1: 0, h2: 1, k1: 1, k2: 1, gone: 1 }), tap(plan[2], { h1: 1 })];
const next = addDays(t, 1);
const taps = readTaps(back, uid, next);
assert.equal(taps[0].day, t, 'oldest first'); assert(!taps.some((x) => x.day > next), 'never a day ahead');
const before = JSON.stringify({ set, days });
const r = withTaps(set, days, taps);
assert.equal(JSON.stringify({ set, days }), before, 'the planner itself is untouched');
assert.deepEqual(getDay(r.days, t).h, { h2: true }, 'one unticked, one ticked'); assert.equal(getDay(r.days, t).k.k1, true);
assert.deepEqual(getDay(r.days, next).h, { h1: true });
assert.equal(r.set.keep.find((k) => k.id === 'k2').done, t, 'a one-off ticked twice keeps the first day');
assert.deepEqual(r.changedDays, [t, next]); assert.equal(r.changedSet, true);
const again = withTaps(r.set, r.days, taps); assert.deepEqual([again.changedDays, again.changedSet], [[], false], 'reading twice changes nothing');
assert.deepEqual(readTaps(back, 'someone-else', next), [], 'another account’s ticks are ignored');
assert.deepEqual(readTaps([null, {}, { props: { empty: 1 } }], uid, t), []);
ok('ticks: on their own day, once, and only for this account');

// After a flight the entries change day at the old midnight: the phone's own date at the tick decides.
const west = { ...tap(plan[1], { h1: 1, k2: 0 }) }; west.props = { ...west.props, when: { h1: t, k2: t } };
assert.deepEqual(readTaps([west], uid, t), [{ day: t, id: 'h1', on: true }], 'flew west: tomorrow’s list, today’s tick');
const east = { ...tap(plan[0], { h1: 1, h2: 0 }) }; east.props = { ...east.props, when: { h1: next, h2: next } };
assert.deepEqual(readTaps([east], uid, next), [{ day: t, id: 'h2', on: false }, { day: next, id: 'h1', on: true }], 'flew east: yesterday’s list, today’s tick');
ok('ticks after a flight land on the day they were made');

const undone = withTaps(r.set, r.days, [{ day: t, id: 'k2', on: false }]);
assert.equal(undone.set.keep.find((k) => k.id === 'k2').done, null);
ok('unticking on the widget works too');

const w = cleanWidget(null);
assert.equal(namesShown(w, false), true); assert.equal(namesShown(w, true), false, 'the lock hides names');
assert.equal(namesShown(chooseNames(true, true), true), true, 'unless chosen');
assert.equal(namesShown(chooseNames(false, false), false), false);
assert.equal(namesShown(chooseNames(true, false), true), false, 'switching back to the usual follows the lock again');
ok('names follow the app lock unless someone chooses');
console.log('widget: all passed');
