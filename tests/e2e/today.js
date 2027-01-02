// A new Today page starts light; extras turn on in the setup step "Your Today page"; the one thing is saved;
// no future days; streak line only when > 0; Customise Today button at the end.
const assert = require('assert');
const { URL, start, data, has, shot, done, run } = require('./lib');

run('today', async () => {
  const { b, p, errs } = await start();
  const type = async (ph, t) => { await p.getByPlaceholder(ph).click(); await p.keyboard.type(t); };
  const sw = (n) => p.getByRole('switch', { name: n, exact: true });
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
  await type('Your name', 'Ana'); await type('Email', 'a@example.com'); await type('Password (8+ characters)', 'goodpassword');
  await p.getByText('Create account', { exact: true }).click();
  await p.getByText('Let’s begin').click();
  for (let i = 0; i < 4; i++) await p.getByText('Continue').click();
  await p.getByText('Your Today page').waitFor();
  assert.equal(await sw('Calm mind').isChecked(), false); assert.equal(await sw('People I love').isChecked(), false);
  assert.equal(await sw('Life areas').isChecked(), false);
  assert.equal(await sw('The one thing').isChecked(), true); assert.equal(await sw('Energy').isChecked(), true);
  assert.equal(await sw('Water').isChecked(), true); assert.equal(await sw('Steps').isChecked(), true);
  await shot(p, 'today-step');
  await sw('Calm mind').click(); assert.equal(await sw('Calm mind').isChecked(), true);
  await p.getByText('Continue').click(); await p.getByText('Start planning').click();
  const customise = p.getByRole('button', { name: 'Customise Today', exact: true });
  await customise.waitFor();
  assert(await has(p, 'The one thing')); assert(await has(p, 'Energy')); assert(await has(p, 'Calm mind')); assert(await has(p, 'Daily targets'));
  assert(!(await has(p, 'Life areas'))); assert(!(await has(p, 'People I love'))); assert(!(await has(p, 'Trackers')));
  console.log('✓ new Today page: habits, daily targets, energy, calm (picked), one thing; no life areas or people');

  // Order: The one thing is last, then the Customise Today button.
  const order = await p.evaluate(() => {
    const t = document.body.innerText; return ['Habits', 'Daily targets', 'Energy', 'Calm mind', 'The one thing', 'Customise Today'].map((x) => t.indexOf(x));
  });
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'sections in order: ' + order);
  // Calm mind on Today: tick only, no add/remove.
  assert.equal(await p.getByPlaceholder('Add a calm moment…').count(), 0); assert.equal(await p.getByLabel('Remove Five slow breaths').count(), 0);
  assert.equal(await p.getByText(/in a row/).count(), 0, 'no streak line at 0');
  const top = async () => (await p.getByText('Habits', { exact: true }).boundingBox()).y + (await p.evaluate(() => [...document.querySelectorAll('div')].reduce((m, e) => Math.max(m, e.scrollTop), 0)));
  const topBefore = await top();
  await p.getByLabel('Five slow breaths').click(); await p.getByText('1 of 3', { exact: true }).waitFor();
  assert.equal(await p.getByText(/Something logged on/).count(), 0, 'nothing to say on the first day');
  assert.equal(await top(), topBefore, 'the first tick does not move the page');
  console.log('✓ section order; calm mind is tick-only on Today; no count on the first day');

  await p.getByLabel('The one thing that mattered today').click(); await p.keyboard.type('Long walk with Mum');
  const d = await data(p);
  const day = Object.entries(d.days).find(([, v]) => v.top && v.top[0].t);
  assert.equal(day[1].top[0].t, 'Long walk with Mum'); assert(d.yearKeys.length === 1 && d.yearKeys[0].endsWith(day[0].slice(0, 4)));
  console.log('✓ the one thing is saved (in the per-year days key)');
  await shot(p, 'today-page', true);

  // No future days: › is disabled on today; going back a day enables it and shows "Back to today".
  const next = p.getByRole('button', { name: 'Next day' });
  assert.equal(await next.isDisabled(), true);
  await next.click({ force: true }); await p.waitForTimeout(200);
  assert(await p.getByText(/^Today · /).isVisible());
  await p.getByRole('button', { name: 'Previous day' }).click();
  await p.getByText('Back to today', { exact: true }).waitFor(); assert(await p.getByText('Back to today →', { exact: true }).isVisible()); assert.equal(await next.isDisabled(), false);
  assert.equal(await p.getByText(/in a row/).count(), 0, 'no streak line on other days');
  assert(await p.getByText('What mattered most that day.').isVisible());
  await next.click(); await p.getByText(/^Today · /).waitFor(); assert.equal(await next.isDisabled(), true);
  console.log('✓ no future days: › disabled on today, works after going back; Back to today');

  await p.reload(); await customise.waitFor(); assert(await has(p, 'Calm mind'));
  assert.equal(await p.getByLabel('The one thing that mattered today').inputValue(), 'Long walk with Mum');
  console.log('✓ survives reload');
  await done(b, errs);
});
