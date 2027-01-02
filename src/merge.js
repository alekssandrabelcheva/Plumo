// Pure merge of this phone's planner with the backup's (no imports, so tests can load it).
//
// A planner here is { set, setT, days, dayT, gen, base }. setT and dayT say when the plan and each day
// last changed. `base` is what this phone and the backup last agreed on, kept only for the parts changed
// here since: { set?, days: { date: day } }. With it, two phones' changes are combined field by field.
// Without it (an older version saved no base) the newest change wins for the whole plan or day.
// `gen` goes up when a whole planner is replaced from a file, so other phones don't bring old days back.
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

// Same content, whatever order the keys are in.
export function same(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (!obj(a) || !obj(b)) return false;
  const ka = Object.keys(a).filter((k) => a[k] !== undefined);
  const kb = Object.keys(b).filter((k) => b[k] !== undefined);
  return ka.length === kb.length && ka.every((k) => same(a[k], b[k]));
}

// Nothing in it: a day that isn't there yet and an empty one count as the same.
const isBlank = (v) =>
  v == null || v === '' || v === false ||
  (Array.isArray(v) ? v.every(isBlank) : obj(v) ? Object.entries(v).every(([k, x]) => k === 'date' || isBlank(x)) : false);
const unchanged = (v, base) => same(v, base) || (isBlank(v) && isBlank(base));
const listOfIds = (v) => Array.isArray(v) && v.every((x) => obj(x) && typeof x.id === 'string');

// Longer writing: journal, gratitude, check-ins, the year review, the statement and the vision.
const isWriting = (key, parent) =>
  key === 'jr' || key === 'gr' || key === 'statement' || parent === 'answers' || parent === 'vision' ||
  (/^\d{4}-\d\d-\d\d$/.test(parent) && ['good', 'hard', 'next'].includes(key));

// Both phones wrote in the same box: keep both texts.
function joinText(base, l, r) {
  if (l.includes(r)) return l;
  if (r.includes(l)) return r;
  const b = typeof base === 'string' && l.startsWith(base) && r.startsWith(base) ? base : '';
  return `${r.replace(/\s+$/, '')}\n\n${l.slice(b.length).replace(/^\s+/, '')}`;
}

// "The one thing": three short lines on a day. Two phones' words for the same line are both kept.
const isLines = (v) => Array.isArray(v) && v.every((x) => obj(x) && typeof x.t === 'string');
function mergeLines(base, l, r, localNewer) {
  return Array.from({ length: Math.max(l.length, r.length) }, (_, i) => {
    const [a, b] = [l[i], r[i]];
    if (!a || !b) return a || b;
    const was = (isLines(base) && base[i]) || { t: '', d: false };
    const t = a.t === b.t || b.t === was.t || !b.t.trim() ? a.t : a.t === was.t || !a.t.trim() ? b.t
      : a.t.includes(b.t) ? a.t : b.t.includes(a.t) ? b.t : `${b.t.trim()}; ${a.t.trim()}`;
    const both = t !== a.t && t !== b.t;
    return { ...b, ...a, t, d: both ? a.d && b.d : merge3(!!was.d, !!a.d, !!b.d, localNewer) };
  });
}

// Three-way merge. Only what changed on a side counts; when both changed the same thing, writing is
// kept from both, daily numbers take the higher one, and for anything else the newer side wins.
export function merge3(base, l, r, localNewer, key = '', parent = '') {
  if (same(l, r)) return l;
  if (unchanged(l, base)) return r;
  if (unchanged(r, base)) return l;
  if (typeof l === 'string' && typeof r === 'string' && isWriting(key, parent)) return joinText(base, l, r);
  if (typeof l === 'number' && typeof r === 'number' && (parent === 'tr' || parent === 'hf')) return Math.max(l, r);
  if (key === 'top' && isLines(l) && isLines(r)) return mergeLines(base, l, r, localNewer);
  if (key === 'mood' && (!l || !r)) return l || r; // 0 is "not chosen yet"
  if (listOfIds(l) && listOfIds(r)) {
    const by = (list, id) => (listOfIds(list) ? list.find((x) => x.id === id) : undefined);
    const [first, second] = localNewer ? [l, r] : [r, l];
    const ids = [...new Set([...first, ...second].map((x) => x.id))];
    return ids.map((id) => merge3(by(base, id), by(l, id), by(r, id), localNewer, id, key)).filter((x) => x !== undefined);
  }
  if (obj(l) && obj(r)) {
    const out = {};
    new Set([...Object.keys(l), ...Object.keys(r)]).forEach((k) => {
      const v = merge3(obj(base) ? base[k] : undefined, l[k], r[k], localNewer, k, key);
      if (v !== undefined) out[k] = v;
    });
    return out;
  }
  // Removed on one phone, changed on the other: keep it.
  if (l === undefined) return r;
  if (r === undefined) return l;
  return localNewer ? l : r;
}

// Merges this phone's planner with the backup's. Returns the result and which side it changes.
export function mergeSnaps(local, remote) {
  const base = local.base || null;
  const lt = local.setT || 0;
  const rt = remote.setT || 0;
  const gen = Math.max(local.gen || 0, remote.gen || 0);
  // The planner was replaced from a file on another phone: only what's new here is added to it.
  const replaced = !!base && (remote.gen || 0) > (local.gen || 0);
  let toLocal = replaced;
  let toRemote = false;
  const out = { set: local.set, setT: lt, days: {}, dayT: {}, gen };

  // One part (the plan or a day): the merged value and its stamp.
  const part = (l, r, a, b, tracked, before) => {
    if (same(l, r)) return [l, Math.max(a, b)];
    let v;
    if (tracked) v = merge3(before, l, r, a >= b);
    else if (base) v = r; // not changed here since the last backup
    else v = b > a ? r : l;
    return [v, same(v, r) ? b : Math.max(a, b + 1)];
  };
  const note = (v, l, r) => {
    if (!same(v, l)) toLocal = true;
    if (!same(v, r)) toRemote = true;
  };

  if (replaced && base.set === undefined) {
    out.set = remote.set;
    out.setT = rt;
  } else {
    [out.set, out.setT] = part(local.set, remote.set, lt, rt, !!base && base.set !== undefined, base && base.set);
    note(out.set, local.set, remote.set);
  }
  if (out.setT > rt) toRemote = true;

  const rDays = remote.days || {};
  const lT = local.dayT || {};
  const rT = remote.dayT || {};
  new Set([...Object.keys(local.days), ...Object.keys(rDays)]).forEach((d) => {
    const l = local.days[d];
    const r = rDays[d];
    const mine = !!base && d in base.days;
    let t;
    if (r === undefined) {
      if (replaced && !mine) return;
      out.days[d] = l;
      t = lT[d] || 0;
      toRemote = true;
    } else if (l === undefined) {
      out.days[d] = r;
      t = rT[d] || 0;
      toLocal = true;
    } else {
      [out.days[d], t] = part(l, r, lT[d] || 0, rT[d] || 0, mine, mine ? base.days[d] : undefined);
      note(out.days[d], l, r);
    }
    if (t) out.dayT[d] = t;
  });
  return { merged: out, toLocal, toRemote };
}

// The planner restored from a file here takes the backup's place. What another phone wrote after the
// restore (this one may have been offline) is added to it, not lost.
export function replaceSnap(local, remote) {
  const since = local.gen || 0;
  const late = Object.keys(remote.days || {}).filter((d) => ((remote.dayT || {})[d] || 0) > since);
  const latePlan = (remote.setT || 0) > since;
  if (!late.length && !latePlan) return local;
  const out = { ...local, days: { ...local.days }, dayT: { ...local.dayT } };
  late.forEach((d) => {
    out.days[d] = merge3(undefined, local.days[d], remote.days[d], false);
    out.dayT[d] = Math.max((local.dayT || {})[d] || 0, remote.dayT[d] + 1);
  });
  if (latePlan) {
    out.set = { ...local.set };
    ['checkins', 'reviews'].forEach((k) => { out.set[k] = merge3(undefined, local.set[k] || {}, remote.set[k] || {}, false, k); });
    out.setT = Math.max(local.setT || 0, remote.setT + 1);
  }
  return out;
}

// First time this phone opens the backup: the backup's plan is the real one. What was done here while it
// was locked is added to it: days, check-ins, year reviews, Don't forget, and habits or goals already used.
// all: this phone had synced before and was locked out by a new backup made on another one. Its plan is as
// real as the backup's, so everything in it is kept: what only it has is added, and the newer side wins a difference.
export function adoptPlan(local, remote, all = false) {
  const L = local.set;
  const set = clone(remote.set);
  const newer = all && (local.setT || 0) > (remote.setT || 0);
  const list = (s, k) => (Array.isArray(s[k]) ? s[k] : []);
  const name = (x) => String(x.name || x.title || '').trim().toLowerCase();
  const twin = (k, x) => list(set, k).find((y) => y.id === x.id || (name(x) && name(y) === name(x)));
  const add = (k, x) => { set[k] = [...list(set, k), x]; };
  const ticked = new Set();
  Object.values(local.days).forEach((d) => Object.keys((d && d.h) || {}).forEach((id) => d.h[id] && ticked.add(id)));
  const areaOf = (x) => ({ ...x, area: list(set, 'areas').some((a) => a.id === x.area) ? x.area : '' });
  const renamed = {};
  const mine = (k, x) => { if (newer) set[k] = set[k].map((y) => (y.id === x.id ? { ...y, ...x, ...('area' in x ? { area: areaOf(x).area } : {}) } : y)); };
  if (L.onboarded) {
    if (all) {
      list(L, 'areas').forEach((a) => { if (!twin('areas', a)) add('areas', a); });
      list(L, 'calm').forEach((c) => { if (!list(set, 'calm').some((x) => x.id === c.id || x.t === c.t)) add('calm', c); });
      if (String(L.word || '').trim() && (newer || !String(set.word || '').trim())) set.word = L.word;
      set.statement = merge3('', L.statement || '', set.statement || '', newer, 'statement');
      set.vision = merge3({}, L.vision || {}, set.vision || {}, newer, 'vision');
      if (set.sample && !L.sample) { set.goals = []; set.sample = false; }
    }
    list(L, 'habits').forEach((h) => {
      const t = twin('habits', h);
      if (t) { if (t.id !== h.id) renamed[h.id] = t.id; else mine('habits', h); } else if (all || ticked.has(h.id)) add('habits', areaOf(h));
    });
    if (!L.sample) list(L, 'goals').forEach((g) => { if (twin('goals', g)) mine('goals', g); else if (all || g.cur > 0 || list(g, 'ms').some((m) => m.d)) add('goals', areaOf(g)); });
    list(L, 'keep').forEach((k) => { if (!list(set, 'keep').some((x) => x.id === k.id)) add('keep', k); else mine('keep', k); });
    list(L, 'people').forEach((p) => { if (!twin('people', p)) add('people', p); else mine('people', p); });
    ['checkins', 'reviews'].forEach((k) => { set[k] = merge3({}, L[k] || {}, set[k] || {}, newer, k); });
  }
  const days = {};
  Object.entries(local.days).forEach(([d, day]) => {
    const h = {};
    Object.entries((day && day.h) || {}).forEach(([id, v]) => { h[renamed[id] || id] = v; });
    days[d] = { ...day, h };
  });
  return {
    set, days, setT: remote.setT || 0, dayT: { ...(local.dayT || {}) }, gen: remote.gen || 0,
    base: { set: remote.set, days: Object.fromEntries(Object.keys(days).map((d) => [d, {}])) },
  };
}

// What to remember as `base` after agreeing with the backup: only the parts that differ from it.
export function baseFrom(cur, agreed) {
  const base = { days: {} };
  if (!same(cur.set, agreed.set)) base.set = agreed.set;
  Object.keys(cur.days).forEach((d) => {
    const r = (agreed.days || {})[d];
    if (!same(cur.days[d], r)) base.days[d] = r || {};
  });
  return base;
}
