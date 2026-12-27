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
assert.equal(m.trackers.length, 3); assert.deepEqual(m.people, []); assert.equal(m.calm.length, 3); assert.deepEqual(m.checkins, {});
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
assert.equal(U.streak(days, 'h1'), 10); ok('habit streak');
assert.equal(U.activityStreak(days), 10); ok('activity streak');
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
