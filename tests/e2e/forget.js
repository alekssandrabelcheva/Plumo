// Don't forget: add from + and from Today, daily with an end, ticking, undoing, the next day, removing.
const assert = require('assert');
const { start, seed, data, done, run, shot } = require('./lib');

run('forget', async () => {
  const { b, p, errs } = await start({ clock: new Date(2027, 0, 1, 10) });
  await seed(p);
  await p.getByText('Skip setup').click();
  const title = p.getByText('Don’t forget', { exact: true });
  const box = (n) => p.getByRole('checkbox', { name: n, exact: true });
  const btn = (n) => p.getByRole('button', { name: n, exact: true });
  await p.getByText('Habits', { exact: true }).waitFor();
  assert.equal(await title.count(), 0, 'nothing on Today while the list is empty');
  await p.getByRole('button', { name: /^Add: / }).click(); await shot(p, 'forget-plus');
  await btn('Don’t forget').click();
  const inp = p.getByPlaceholder('e.g. Call the dentist');
  await inp.click();
  for (const x of ['Call the dentist', 'Buy a card', 'Renew passport']) { await p.keyboard.type(x); await p.keyboard.press('Enter'); }
  assert.equal(await inp.inputValue(), ''); await p.getByText('Added. It’s on Today.').waitFor();
  await p.keyboard.type('Supplements'); await btn('Every day').click(); await btn('3 months').click();
  await btn('Last day 31 Mar 2027. Change the date').waitFor(); await p.getByText('Today is day 1 of 90.').waitFor(); await shot(p, 'forget-add');
  await btn('Add').click();
  await p.getByText('Every day until 31 Mar 2027').waitFor();
  // Started two weeks ago: tap it on the list, move the start, and the end follows.
  await btn('Change Supplements').click();
  await btn('Starts today, 1 Jan 2027. Change the date').click();
  assert.equal(await btn('Saturday, 2 Jan').isDisabled(), true, 'no start after today');
  await btn('Previous month').last().click(); await btn('Friday, 18 Dec 2026').click();
  await btn('Last day 17 Mar 2027. Change the date').waitFor(); await p.getByText('Today is day 15 of 90.').waitFor(); await shot(p, 'forget-start');
  await btn('Save').click(); await p.getByText('Every day until 17 Mar 2027').waitFor();
  await btn('Change Supplements').click(); await btn('1 month').click(); await btn('Started 18 Dec 2026. Change the date').click();
  await btn('Previous month').last().click(); await btn('Sunday, 1 Nov 2026').click();
  await p.getByText('That has already ended. Pick a longer time or a later start.').waitFor(); assert.equal(await btn('Save').isDisabled(), true);
  await btn('Cancel').click(); await p.getByText('Every day until 17 Mar 2027').waitFor();
  let k0 = (await data(p, null, 1000)).set.keep.find((k) => k.every); assert.equal(k0.from, '2026-12-18'); assert.equal(k0.until, '2027-03-17');
  console.log('✓ a start two weeks back moves the end; changing keeps the same thing');
  await btn('Change Supplements').click(); await btn('Started 18 Dec 2026. Change the date').click(); await btn('Next month').last().click(); await btn('Friday, 1 Jan').click(); await btn('Save').click();
  await btn('Back').click(); await btn('Close').last().click();
  console.log('✓ + adds several with Enter, and a daily one for 3 months');

  await box('Supplements, day 1 of 90').waitFor();
  assert.equal(await box('Renew passport').count(), 0, 'three at most'); await shot(p, 'forget-today');
  await btn('1 more').click(); await box('Renew passport').waitFor(); await btn('Show fewer').click();
  await box('Supplements, day 1 of 90').click(); await box('Call the dentist').click();
  assert.equal(await box('Call the dentist').getAttribute('aria-checked'), 'true', 'stays in place for a moment');
  await p.clock.runFor(2000);
  assert.equal(await box('Call the dentist').count(), 0); assert.equal(await box('Renew passport').count(), 1);
  await btn('2 done. Show').click(); await shot(p, 'forget-done');
  await box('Call the dentist').click(); await p.clock.runFor(2000);
  assert.equal(await box('Call the dentist').getAttribute('aria-checked'), 'false', 'a tick can be undone');
  await box('Call the dentist').click(); await p.clock.runFor(2500);
  const s = await data(p, null, 0);
  const sup = s.set.keep.find((k) => k.every);
  assert.equal(sup.until, '2027-03-31'); assert.equal(s.days['2027-01-01'].k[sup.id], true);
  assert.equal(s.set.keep.find((k) => k.t === 'Call the dentist').done, '2027-01-01');
  console.log('✓ Today shows three, folds ticked ones away, and lets them be undone');

  await p.clock.setFixedTime(new Date(2027, 0, 2, 9)); await p.reload();
  await box('Supplements, day 2 of 90').waitFor();
  assert.equal(await box('Supplements, day 2 of 90').getAttribute('aria-checked'), 'false', 'starts fresh each day');
  assert.equal(await box('Buy a card').count(), 1, 'waits for the next day'); assert.equal(await box('Call the dentist').count(), 0);
  assert.equal(await p.getByText(/done$/).count(), 0);
  await btn('Previous day').click(); await btn('1 done. Show').click();
  await box('Supplements, day 1 of 90').waitFor(); assert.equal(await box('Buy a card').count(), 0, 'one-offs only on today');
  await p.getByText('Back to today', { exact: true }).first().click();
  console.log('✓ next day: daily ones are back, one-offs wait, ticked ones are gone; yesterday can still be changed');
  await p.clock.setFixedTime(new Date(2027, 3, 1, 9)); await p.reload();
  await box('Buy a card').waitFor(); assert.equal(await p.getByRole('checkbox', { name: /^Supplements/ }).count(), 0);
  console.log('✓ after 3 months it leaves by itself');
  await done(b, errs);
});
