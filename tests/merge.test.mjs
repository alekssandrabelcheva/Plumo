// Run: cp src/merge.js tests/merge-copy.mjs && node tests/merge.test.mjs
import assert from 'node:assert/strict';
import { mergeSnaps } from './merge-copy.mjs';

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
console.log(`${n} merge checks passed`);
