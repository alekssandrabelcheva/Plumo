// What the paywall says about each plan, worked out from the store's own numbers.
// Pure (no store APIs), so it can be unit tested.

// A free trial's length in words, from the store's introductory offer; null when it isn't free.
export function trialLength(intro) {
  if (!intro || intro.price !== 0) return null;
  const n = (Number(intro.periodNumberOfUnits) || 1) * (Number(intro.cycles) || 1);
  const unit = String(intro.periodUnit || '').toLowerCase();
  if (unit === 'week') return `${n * 7} days`;
  if (!['day', 'month', 'year'].includes(unit)) return null;
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}

// base: the plans from config.js. packages: the store's { monthly, yearly }, when loaded.
// usedTrial: product ids this person can't get a free trial for (they've had one).
export function describePlans(base, packages = {}, { preview = false, usedTrial = [] } = {}) {
  const out = {};
  const product = (id) => packages[id] && packages[id].product;
  for (const id of ['monthly', 'yearly']) {
    const p = product(id);
    if (!p) {
      out[id] = { ...base[id], trialDays: base[id].trial ? '7 days' : null, available: preview };
      continue;
    }
    const length = usedTrial.includes(p.identifier) ? null : trialLength(p.introPrice);
    let note = base[id].note;
    if (id === 'yearly') {
      // Prices differ per country, so the comparison is worked out, never fixed text.
      const m = product('monthly');
      const save = m && m.price > 0 && m.currencyCode === p.currencyCode ? Math.round((1 - p.price / (m.price * 12)) * 100) : 0;
      note = [p.pricePerMonthString ? `${p.pricePerMonthString} a month` : '', save > 0 ? `save ${save}%` : ''].filter(Boolean).join(' · ');
    }
    out[id] = { ...base[id], price: p.priceString, note, trial: length ? `${length} free` : null, trialDays: length, available: true };
  }
  return out;
}
