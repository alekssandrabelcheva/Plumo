// Run: cp src/merge.js tests/merge-copy.mjs && node tests/merge.test.mjs
import assert from 'node:assert/strict';
import { adoptPlan, baseFrom, merge3, mergeSnaps, replaceSnap } from './merge-copy.mjs';

const S = (set, setT, days = {}, dayT = {}) => ({ set, setT, days, dayT });
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('✓', name); };

ok('newer settings win; older side learns them', () => {
  const r = mergeSnaps(S({ word: 'a' }, 10), S({ word: 'b' }, 20));
  assert.equal(r.merged.set.word, 'b'); assert.equal(r.toLocal, true); assert.equal(r.toRemote, false);
  const r2 = mergeSnaps(S({ word: 'a' }, 30), S({ word: 'b' }, 20));
  assert.equal(r2.merged.set.word, 'a'); assert.equal(r2.toLocal, false); assert.equal(r2.toRemote, true);
});
ok('a fresh phone (setT 0) takes the backup settings', () => {
  const r = mergeSnaps(S({ onboarded: false }, 0), S({ onboarded: true }, 5));
  assert.equal(r.merged.set.onboarded, true); assert.equal(r.toLocal, true);
});
ok('days from both phones are kept; same day: the later change wins', () => {
  const local = S({}, 1, { '2027-01-01': { j: 'phone' }, '2027-01-02': { j: 'both-old' } }, { '2027-01-01': 5, '2027-01-02': 5 });
  const remote = S({}, 1, { '2027-01-03': { j: 'tablet' }, '2027-01-02': { j: 'both-new' } }, { '2027-01-03': 6, '2027-01-02': 9 });
  const r = mergeSnaps(local, remote);
  assert.deepEqual(Object.keys(r.merged.days).sort(), ['2027-01-01', '2027-01-02', '2027-01-03']);
  assert.equal(r.merged.days['2027-01-02'].j, 'both-new'); assert.equal(r.merged.dayT['2027-01-02'], 9);
  assert.equal(r.toLocal, true); assert.equal(r.toRemote, true);
});
ok('nothing to do when both sides match', () => {
  const a = S({ w: 1 }, 3, { '2027-01-01': { e: 4 } }, { '2027-01-01': 3 });
  const r = mergeSnaps(a, JSON.parse(JSON.stringify(a)));
  assert.equal(r.toLocal, false); assert.equal(r.toRemote, false);
});
ok('equal stamps but different content keep this phone and upload it', () => {
  const r = mergeSnaps(S({ w: 1 }, 3, { '2027-01-01': { e: 4 } }), S({ w: 2 }, 3, { '2027-01-01': { e: 5 } }));
  assert.equal(r.merged.set.w, 1); assert.equal(r.merged.days['2027-01-01'].e, 4); assert.equal(r.toRemote, true); assert.equal(r.toLocal, false);
});
ok('merging never deletes a day', () => {
  const r = mergeSnaps(S({}, 9, {}, {}), S({}, 1, { '2026-12-31': { j: 'x' } }, { '2026-12-31': 1 }));
  assert.equal(r.merged.days['2026-12-31'].j, 'x');
});
const d = '2027-01-02';
const B = (s, base, more = {}) => ({ ...s, base, ...more });
ok('two phones, one day: each field is kept from the phone that changed it', () => {
  const was = { jr: '', h: { a: true }, tr: { water: 2 } };
  const phone = B(S({}, 1, { [d]: { jr: 'mine', h: { a: true }, tr: { water: 4 } } }, { [d]: 5 }), { days: { [d]: was } });
  const r = mergeSnaps(phone, S({}, 1, { [d]: { jr: '', h: { b: true }, tr: { water: 3, steps: 9000 } } }, { [d]: 9 }));
  assert.deepEqual(r.merged.days[d], { jr: 'mine', h: { b: true }, tr: { water: 4, steps: 9000 } });
  assert(r.merged.dayT[d] > 9); assert(r.toLocal && r.toRemote);
});
ok('both wrote in the journal: both texts stay, once', () => {
  const go = (base, l, r) => mergeSnaps(B(S({}, 1, { [d]: { jr: l } }, { [d]: 5 }), { days: { [d]: { jr: base } } }), S({}, 1, { [d]: { jr: r } }, { [d]: 6 })).merged.days[d].jr;
  assert.equal(go('Hi.', 'Hi. Phone.', 'Hi. Tablet.'), 'Hi. Tablet.\n\nPhone.');
  assert.equal(go('', 'one', 'one two'), 'one two');
});
ok('a day not changed here takes the backup’s, whatever the clocks say', () => {
  const r = mergeSnaps(B(S({}, 1, { [d]: { jr: 'old' } }, { [d]: 99 }), { days: {} }), S({}, 1, { [d]: { jr: 'new' } }, { [d]: 6 }));
  assert.equal(r.merged.days[d].jr, 'new'); assert.equal(r.toRemote, false);
});
ok('one phone pauses a habit, the other changes its days: both count', () => {
  const rule = (x) => ({ kind: 'every', days: [0, 2, 4], n: 3, off: false, ...x }); const H = (plan) => ({ habits: [{ id: 'a', name: 'Run', plan }] });
  const was = H({ '2027-01-01': rule() });
  const r = merge3(was, H({ '2027-01-01': rule(), '2027-01-09': rule({ off: true }) }), H({ '2027-01-01': rule(), '2027-01-07': rule({ kind: 'times' }) }), true);
  assert.deepEqual(Object.keys(r.habits[0].plan).sort(), ['2027-01-01', '2027-01-07', '2027-01-09']);
  const same = merge3(was, H({ '2027-01-01': rule({ off: true }) }), H({ '2027-01-01': rule({ kind: 'days', days: [1] }) }), true).habits[0].plan['2027-01-01'];
  assert.deepEqual(same, rule({ kind: 'days', days: [1], off: true }));
});
ok('the plan: habits, check-ins and removals from both phones', () => {
  const was = { word: 'Calm', habits: [{ id: 'a', name: 'Walk' }, { id: 'b', name: 'Read' }], checkins: {} };
  const phone = { word: 'Brave', habits: [{ id: 'a', name: 'Walk' }, { id: 'c', name: 'Swim' }], checkins: {} }; // b removed, c added
  const tablet = { word: 'Calm', habits: [{ id: 'a', name: 'Walk far' }, { id: 'b', name: 'Read' }], checkins: { '2027-01-04': { good: 'x' } } };
  const r = mergeSnaps(B(S(phone, 5), { set: was, days: {} }), S(tablet, 9)).merged;
  assert.deepEqual(r.set, { word: 'Brave', habits: [{ id: 'a', name: 'Walk far' }, { id: 'c', name: 'Swim' }], checkins: { '2027-01-04': { good: 'x' } } });
  assert(r.setT > 9);
});
ok('a planner restored on another phone: old days don’t come back, new writing here stays', () => {
  const here = B(S({ w: 1 }, 5, { '2026-01-01': { jr: 'old' }, [d]: { jr: 'just now' } }, {}), { days: { [d]: {} } }, { gen: 0 });
  const r = mergeSnaps(here, { ...S({ w: 2 }, 9, { '2026-02-02': { jr: 'file' } }, {}), gen: 7 });
  assert.deepEqual(Object.keys(r.merged.days).sort(), ['2026-02-02', d]); assert.equal(r.merged.set.w, 2); assert.equal(r.merged.gen, 7);
});
ok('base: only what differs from the backup', () => {
  const b = baseFrom({ set: { w: 1 }, days: { [d]: { jr: 'x' }, '2027-01-01': { jr: 'y' } } }, { set: { w: 1 }, days: { '2027-01-01': { jr: 'y' } } });
  assert.deepEqual(b, { days: { [d]: {} } });
});
ok('unlocking late: the backup’s plan stays, what was really used here is added', () => {
  const here = S({ onboarded: true, habits: [{ id: 'x1', name: 'read', area: '' }, { id: 'x2', name: 'Sing', area: 'zz' }, { id: 'x3', name: 'Unused' }], goals: [{ id: 'g', title: 'Row', cur: 3, ms: [] }], keep: [{ id: 'k', t: 'Pill' }], people: [], checkins: { '2027-01-04': { good: 'mine' } }, reviews: {} }, 50, { [d]: { h: { x1: true, x2: true } } }, { [d]: 50 });
  const there = S({ onboarded: true, habits: [{ id: 'r1', name: 'Read' }], goals: [], areas: [], checkins: {}, reviews: {} }, 9, { [d]: { h: {}, jr: 'there' } }, { [d]: 9 });
  const r = mergeSnaps(adoptPlan(here, there), there).merged;
  assert.deepEqual(r.set.habits.map((h) => h.name), ['Read', 'Sing']); assert.equal(r.set.goals[0].title, 'Row'); assert.equal(r.set.keep.length, 1); assert.equal(r.set.checkins['2027-01-04'].good, 'mine');
  assert.deepEqual(r.days[d], { h: { r1: true, x2: true }, jr: 'there' });
});
ok('check-ins and the year review: both texts stay, and "no mood yet" never beats a mood', () => {
  const c = (good, mood) => ({ checkins: { '2027-01-04': { good, mood, hard: '', next: '' } } });
  assert.deepEqual(merge3(c('', 0), c('mine', 4), c('theirs', 0), false).checkins['2027-01-04'], { good: 'theirs\n\nmine', mood: 4, hard: '', next: '' });
  const v = (x) => ({ reviews: { 2027: { answers: { proud: x } } } });
  assert.equal(merge3(v(''), v('a'), v('b'), true).reviews[2027].answers.proud, 'b\n\na');
});
ok('a planner restored on another phone: a check-in written here stays', () => {
  const here = B(S({ word: 'Old', checkins: { '2027-01-04': { good: 'mine' } } }, 5), { set: { word: 'Old', checkins: {} }, days: {} }, { gen: 0 });
  assert.deepEqual(mergeSnaps(here, { ...S({ word: 'File', checkins: {} }, 9), gen: 7 }).merged.set, { word: 'File', checkins: { '2027-01-04': { good: 'mine' } } });
});
ok('a restore uploaded late: what was written elsewhere since is kept, older days are not', () => {
  const file = { ...S({ word: 'File', checkins: {}, reviews: {} }, 10, { [d]: { jr: 'file' } }, { [d]: 10 }), gen: 10, replace: true };
  const old = S({ word: 'Old', checkins: {} }, 5, { '2026-01-01': { jr: 'old' } }, { '2026-01-01': 5 });
  assert.equal(replaceSnap(file, old), file);
  const r = replaceSnap(file, S({ word: 'Old', checkins: { '2027-01-04': { good: 'new' } } }, 12, { '2026-01-01': { jr: 'old' }, [d]: { jr: 'since' }, '2027-01-03': { jr: 'later' } }, { '2026-01-01': 5, [d]: 12, '2027-01-03': 13 }));
  assert.deepEqual(Object.keys(r.days).sort(), [d, '2027-01-03']); assert.match(r.days[d].jr, /since[\s\S]*file/); assert.equal(r.set.word, 'File'); assert.equal(r.set.checkins['2027-01-04'].good, 'new');
});
ok('the one thing: words from both phones stay, a tick and an edit combine', () => {
  const day = (t, d = false) => ({ top: [{ t, d }, { t: '', d: false }, { t: '', d: false }] });
  const top = (base, l, r) => merge3(base, l, r, true).top[0];
  assert.deepEqual(top({}, day('Walk'), day('Report')), { t: 'Report; Walk', d: false });
  assert.deepEqual(top(day('Walk'), day('Walk', true), day('Walk far')), { t: 'Walk far', d: true });
  assert.equal(top(day('Walk'), day(''), day('Walk far')).t, 'Walk far'); assert.equal(top(day('Walk'), day(''), day('Walk')).t, '');
  assert.deepEqual(top({}, day('Walk', true), day('Report')), { t: 'Report; Walk', d: false }, 'not done until both are');
});
ok('locked out by a new backup, then unlocked: everything from both phones stays', () => {
  const plan = (x) => ({ onboarded: true, sample: false, word: 'Calm', statement: '', vision: {}, areas: [{ id: 'a1', name: 'Work', c: 0 }], habits: [{ id: 'h1', name: 'Read', area: 'a1' }], goals: [{ id: 'g1', title: 'Row', cur: 2, target: 9, ms: [] }], keep: [], people: [], calm: [], checkins: {}, reviews: {}, ...x });
  const here = S(plan({ habits: [{ id: 'h1', name: 'Read more', area: 'a1' }, { id: 'h9', name: 'Sing', area: 'a9' }], areas: [{ id: 'a1', name: 'Work', c: 0 }, { id: 'a9', name: 'Music', c: 3 }], statement: 'Mine' }), 50, { [d]: { h: { h1: true }, jr: 'mine' } }, { [d]: 50 });
  const there = S(plan({ habits: [{ id: 'h1', name: 'Read', area: 'a1' }, { id: 'h5', name: 'Swim', area: '' }], goals: [] }), 40, { [d]: { h: {}, jr: 'there' } }, { [d]: 60 });
  const r = mergeSnaps(adoptPlan(here, there, true), there); const s = r.merged.set;
  assert.deepEqual(s.habits.map((h) => `${h.name} ${h.area}`), ['Read more a1', 'Swim ', 'Sing a9']); assert.equal(s.goals[0].title, 'Row'); assert.equal(s.areas.length, 2); assert.equal(s.statement, 'Mine');
  assert.deepEqual(r.merged.days[d], { h: { h1: true }, jr: 'there\n\nmine' }); assert.equal(r.toRemote, true);
  const older = mergeSnaps(adoptPlan({ ...here, setT: 10 }, there, true), there).merged.set; assert.equal(older.habits[0].name, 'Read', 'the newer name wins');
  const fresh = mergeSnaps(adoptPlan(here, { ...there, set: { ...there.set, sample: true, goals: [{ id: 'x', title: 'Example', cur: 0, ms: [] }] } }, true), there).merged.set; assert.deepEqual(fresh.goals.map((g) => g.title), ['Row'], 'examples never push out real goals');
});
ok('saving a page that was open while another phone changed the plan keeps both', () => {
  const was = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }];
  const draft = [{ id: 'a', name: 'A2' }, { id: 'c', name: 'C' }]; // renamed a, removed b
  const now = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C2' }, { id: 'd', name: 'D' }];
  assert.deepEqual(merge3(was, draft, now, true, 'habits').map((h) => h.name), ['A2', 'C2', 'D']);
  assert.deepEqual(merge3(was, draft, was, true, 'habits'), draft);
});
console.log(`${n} merge checks passed`);
