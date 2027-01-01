// What the paywall says, worked out from store prices.
import assert from 'node:assert/strict';
import { describePlans, trialLength } from '../src/storePlans.js';
const base = { monthly: { title: 'Monthly', price: '€3.99', note: 'Cancel any time' }, yearly: { title: 'Yearly', price: '€29.99', note: '€2.50 a month · save 37%', trial: '7-day free trial' } };
const week = { price: 0, periodUnit: 'WEEK', periodNumberOfUnits: 1, cycles: 1 };
const store = {
  monthly: { product: { identifier: 'm', price: 4.99, priceString: '$4.99', currencyCode: 'USD', introPrice: null } },
  yearly: { product: { identifier: 'y', price: 39.99, priceString: '$39.99', pricePerMonthString: '$3.33', currencyCode: 'USD', introPrice: week } },
};
assert.equal(trialLength(week), '7 days'); assert.equal(trialLength({ ...week, periodUnit: 'MONTH' }), '1 month'); assert.equal(trialLength({ ...week, price: 1 }), null); assert.equal(trialLength(null), null);
const a = describePlans(base, store);
assert.deepEqual([a.yearly.price, a.yearly.note, a.yearly.trial, a.yearly.trialDays], ['$39.99', '$3.33 a month · save 33%', '7 days free', '7 days']);
assert.equal(a.monthly.trial, null); assert.equal(a.monthly.note, 'Cancel any time');
assert.equal(describePlans(base, store, { usedTrial: ['y'] }).yearly.trial, null); // no second free trial promised
const off = describePlans(base, {});
assert.equal(off.yearly.available, false); assert.equal(describePlans(base, {}, { preview: true }).yearly.available, true);
assert(!describePlans(base, { yearly: store.yearly }).yearly.note.includes('save')); // nothing to compare with
console.log('store prices, trial length and savings checked');
