// Bottom tab bar and the + sheet; Reminders and Apple Health (preview sample numbers) on the Account page.
const assert = require('assert');
const { start, seed, data, has, shot, done, run, UID } = require('./lib');

const T = '2027-03-17';

run('connected', async () => {
  const { b, p, errs } = await start({ clock: new Date(`${T}T20:30:00`), viewport: { width: 390, height: 844 } });
  const set = { year: 2027, onboarded: true, word: 'Bloom', habits: [{ id: 'h1', name: 'Stretch' }, { id: 'h2', name: 'Read' }] };
  await seed(p, { set, days: { [T]: { tr: { steps: 12000 }, jr: 'Morning notes.' } } });
  await p.getByText('Today · Wednesday, 17 Mar', { exact: true }).waitFor();
  await p.evaluate((uid) => localStorage.setItem(`plumo.vault.${uid}`, JSON.stringify({ dk: 'A', code: 'X', codeSaved: true })), UID);

  // Tabs at the bottom, + in the middle.
  const tabs = await p.getByRole('tablist').first().getByRole('tab').evaluateAll((els) => els.map((e) => [e.getAttribute('aria-label'), Math.round(e.getBoundingClientRect().top)]));
  assert.deepEqual(tabs.map((x) => x[0]), ['Today', 'Week', 'Goals', 'Journal']);
  assert(tabs.every((x) => x[1] > 760), `tabs at the bottom (${tabs.map((x) => x[1])})`);
  const plus = p.getByRole('button', { name: /^Add:/ });
  const pb = await plus.boundingBox(); const wk = await p.getByRole('tab', { name: 'Week', exact: true }).boundingBox(); const gl = await p.getByRole('tab', { name: 'Goals', exact: true }).boundingBox();
  assert(pb.x > wk.x && pb.x < gl.x, '+ sits between Week and Goals');
  await p.getByRole('tab', { name: 'Goals', exact: true }).click(); await p.getByText('Word of the year').waitFor();
  assert.equal(await p.getByRole('tab', { name: 'Goals', exact: true }).getAttribute('aria-selected'), 'true');
  await p.getByRole('tab', { name: 'Today', exact: true }).click();
  console.log('✓ bottom tab bar: Today, Week, +, Goals, Journal');

  // + sheet: a thought, gratitude, habits, water.
  await plus.click(); await p.getByText('Add', { exact: true }).waitFor();
  await shot(p, 'quick-add');
  await p.getByRole('button', { name: 'A thought', exact: true }).click();
  assert.equal(await p.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true, 'Save off while empty');
  await p.keyboard.type('Walked home the long way.');
  await p.mouse.click(195, 60); // outside the sheet: stays open, nothing lost
  assert.equal(await p.getByLabel('A thought', { exact: true }).inputValue(), 'Walked home the long way.');
  await p.getByRole('button', { name: 'Back', exact: true }).click(); await p.getByText('Started, not saved yet').waitFor();
  await p.mouse.click(195, 60); await p.getByText('A glass of water').waitFor({ state: 'detached' });
  await plus.click(); await p.getByRole('button', { name: 'A thought', exact: true }).click();
  assert.equal(await p.getByLabel('A thought', { exact: true }).inputValue(), 'Walked home the long way.', 'kept after closing the sheet');
  await p.getByRole('button', { name: 'Save', exact: true }).click();
  await p.getByText('Saved to today’s journal.').waitFor();
  await p.getByRole('button', { name: 'Something I’m grateful for', exact: true }).click();
  await p.keyboard.type('Warm bread'); await p.getByRole('button', { name: 'Save', exact: true }).click();
  await p.getByText('Saved to today’s gratitude.').waitFor();
  await p.getByRole('button', { name: 'Tick a habit', exact: true }).click();
  await p.getByRole('checkbox', { name: 'Read' }).last().click(); // the sheet's copy (Today's list is behind it)
  await p.getByRole('button', { name: 'Back', exact: true }).click();
  await p.getByText('1 of 2 done today').waitFor();
  await p.getByRole('button', { name: /^Add a glass of water/ }).click(); await p.getByRole('button', { name: /^Add a glass of water/ }).click();
  await p.getByText('2 of 6 today').waitFor();
  let d = (await data(p, UID)).days[T];
  assert.equal(d.jr, 'Morning notes.\n\nWalked home the long way.', 'thought added as a new paragraph');
  assert.equal(d.gr, 'Warm bread'); assert.equal(d.h.h2, true); assert.equal(d.tr.water, 2); assert.equal(d.tr.steps, 12000);
  await p.getByRole('button', { name: 'Close', exact: true }).first().click();
  assert.equal(await p.getByText('A glass of water').count(), 0, 'sheet closed');
  console.log('✓ + sheet: thought → journal (new paragraph), gratitude, tick a habit, water +1');

  // Reminders.
  await p.getByRole('button', { name: 'Account' }).click(); await p.getByText('Reminders', { exact: true }).waitFor();
  assert.equal(await p.getByRole('switch', { name: 'Morning' }).isChecked(), false);
  await p.getByRole('switch', { name: 'Evening' }).click();
  await p.getByText(/stays quiet if today is already filled in/).waitFor();
  await p.getByRole('button', { name: 'Evening reminder 15 minutes later' }).click();
  await p.getByRole('button', { name: 'Evening reminder 15 minutes later' }).click();
  await p.getByRole('switch', { name: 'Morning' }).click();
  await p.getByRole('button', { name: 'Morning reminder 15 minutes earlier' }).click();
  assert(await has(p, 'In this preview nothing is sent. Reminders work in the phone app.'));
  const rem = await p.evaluate((uid) => JSON.parse(localStorage.getItem(`plumo.reminders.${uid}`)), UID);
  assert.deepEqual(rem, { morning: { on: true, h: 7, m: 45 }, evening: { on: true, h: 21, m: 30 } });
  console.log('✓ reminders: switches, times in 15-minute steps, saved per phone');

  // Apple Health (preview sample numbers).
  await p.getByRole('button', { name: 'Connect Apple Health' }).scrollIntoViewIfNeeded();
  assert(await has(p, 'Preview: these are made-up sample numbers, not real health data.'));
  await p.getByRole('button', { name: 'Connect Apple Health' }).click();
  await p.getByText(/^Filled in 30 days from Apple Health\.$/).waitFor();
  let all = (await data(p, UID)).days;
  assert.equal(all[T].tr.steps, 12000, 'a higher typed number stays');
  assert(all['2027-02-16'] && all['2027-02-16'].tr.steps > 0, 'goes back 30 days');
  assert.equal(all['2027-02-15'], undefined, 'not further');
  assert.equal(all[T].tr.sleep, undefined, 'Sleep is off, so not filled in');
  await p.getByRole('switch', { name: 'Sleep' }).click();
  await p.getByRole('button', { name: 'Update now' }).click(); await p.getByText(/^New numbers for \d+ days?\.$/).waitFor();
  all = (await data(p, UID)).days;
  assert(all[T].tr.sleep > 5 && all[T].tr.sleep < 9, `sleep filled in (${all[T].tr.sleep})`);
  assert.equal(await p.getByRole('switch', { name: 'Coaches can see these numbers' }).isChecked(), false, 'coaches off by default');
  await shot(p, 'health-connected');
  await p.getByRole('button', { name: 'Close', exact: true }).click();
  await p.getByRole('button', { name: 'Some filled in from Apple Health. Settings' }).waitFor();
  assert(await p.getByLabel('Sleep, in hours').isVisible(), 'Sleep shows on Today');
  console.log('✓ Apple Health: 30 days filled, typed higher number kept, only targets that are on, Sleep on → filled, coaches off by default');

  // A second day: Health tops up a lower typed number.
  await p.getByLabel('Steps, in steps').click(); await p.keyboard.press('Control+A'); await p.keyboard.type('100'); await p.keyboard.press('Tab');
  await p.getByRole('button', { name: 'Account' }).click();
  await p.getByRole('button', { name: 'Update now' }).click(); await p.getByText(/^New numbers for \d+ days?\.$|^Up to date\.$/).waitFor();
  all = (await data(p, UID)).days;
  assert(all[T].tr.steps > 100, `lower typed number topped up (${all[T].tr.steps})`);
  await p.getByRole('button', { name: 'Disconnect' }).click();
  await p.getByRole('button', { name: 'Connect Apple Health' }).waitFor();
  const hs = await p.evaluate((uid) => JSON.parse(localStorage.getItem(`plumo.health.${uid}`)), UID);
  assert.equal(hs.on, false);
  console.log('✓ Health tops up a lower typed number; Disconnect');

  // Dark mode smoke on the sheet.
  await p.getByRole('button', { name: 'Close', exact: true }).click();
  await p.emulateMedia({ colorScheme: 'dark' }); await plus.click(); await p.getByText('Add', { exact: true }).waitFor();
  await shot(p, 'quick-add-dark');
  await done(b, errs);
});
