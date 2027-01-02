// When the app lock asks again.
import assert from 'node:assert/strict';
import { cleanLock, locksAfter } from './tmp/lockRules.mjs';
const MIN = 60000, t = 1_800_000_000_000;
assert.deepEqual(cleanLock(null), { on: false, after: 3 });
assert.deepEqual(cleanLock({ on: 'yes', after: 4 }), { on: false, after: 3 });
assert.deepEqual(cleanLock({ on: true, after: 0 }), { on: true, after: 0 }, 'only when it starts is kept');
const three = { on: true, after: 3 }, five = { on: true, after: 5 };
assert.equal(locksAfter(three, t, t + 3 * MIN - 1), false);
assert.equal(locksAfter(three, t, t + 3 * MIN), true);
assert.equal(locksAfter(five, t, t + 4 * MIN), false);
assert.equal(locksAfter(five, t, t + 5 * MIN), true);
assert.equal(locksAfter({ on: true, after: 0 }, t, t + 600 * MIN), false, 'only when it starts');
assert.equal(locksAfter({ on: false, after: 3 }, t, t + 600 * MIN), false, 'off');
assert.equal(locksAfter(three, 0, t), false, 'never left');
assert.equal(locksAfter(three, t, t - MIN), true, 'clock moved back');
console.log('lock: all passed');
