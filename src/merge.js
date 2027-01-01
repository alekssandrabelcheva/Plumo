// Pure merge of this phone's planner with the backup's (no imports, so tests can load it).
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Merges this phone's planner with the backup's. Returns the result and which side it changes.
export function mergeSnaps(local, remote) {
  const out = { set: local.set, setT: local.setT || 0, days: { ...local.days }, dayT: { ...(local.dayT || {}) } };
  let toLocal = false;
  let toRemote = false;
  const lt = local.setT || 0;
  const rt = remote.setT || 0;
  if (rt > lt) {
    out.set = remote.set;
    out.setT = rt;
    toLocal = true;
  } else if (lt > rt || !same(local.set, remote.set)) toRemote = true;
  const rDays = remote.days || {};
  const rT = remote.dayT || {};
  const dates = new Set([...Object.keys(out.days), ...Object.keys(rDays)]);
  dates.forEach((d) => {
    const inL = d in local.days;
    const inR = d in rDays;
    const a = (local.dayT && local.dayT[d]) || 0;
    const b = rT[d] || 0;
    if (inL && !inR) toRemote = true;
    else if (inR && (!inL || b > a)) {
      if (!inL || !same(local.days[d], rDays[d])) {
        out.days[d] = rDays[d];
        toLocal = true;
      }
      if (b) out.dayT[d] = b;
    } else if (a > b || !same(local.days[d], rDays[d])) toRemote = true;
  });
  return { merged: out, toLocal, toRemote };
}
