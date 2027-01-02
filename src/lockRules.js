// When the app lock asks again (no phone APIs, so it can be unit tested).
// It always asks when Plumo starts. `after`: minutes away before it asks again; 0 = only when it starts.
export const LOCK_AFTER = [3, 5, 0];

export function cleanLock(x) {
  const o = x && typeof x === 'object' ? x : {};
  return { on: o.on === true, after: LOCK_AFTER.includes(o.after) ? o.after : 3 };
}

// left: when Plumo went to the background (0: it didn't). A clock moved back counts as a long time.
export function locksAfter(lock, left, now) {
  if (!lock.on || !lock.after || !left) return false;
  return now < left || now - left >= lock.after * 60000;
}
