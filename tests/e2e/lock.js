// App lock. On the web Unlock opens without asking, so this covers everything around Face ID, not Face ID itself.
const assert = require('assert');
const { start, seed, shot, done, run, UID } = require('./lib');

const T = '2027-03-17';

run('lock', async () => {
  const { b, p, errs } = await start({ clock: new Date(`${T}T10:30:00`), viewport: { width: 390, height: 844 } });
  const set = { year: 2027, onboarded: true, word: 'Bloom', habits: [{ id: 'h1', name: 'Stretch' }] };
  await seed(p, { set, days: {} });
  const title = p.getByText('Plumo is locked', { exact: true });
  const unlock = p.getByRole('button', { name: 'Unlock', exact: true });
  const saved = () => p.evaluate((u) => JSON.parse(localStorage.getItem(`plumo.lock.${u}`)), UID);
  const visible = (v) => p.evaluate((s) => {
    Object.defineProperty(document, 'visibilityState', { value: s, configurable: true });
    Object.defineProperty(document, 'hidden', { value: s === 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, v ? 'visible' : 'hidden');
  const away = async (min) => { await visible(false); await p.clock.fastForward(min * 60000); await visible(true); await p.waitForTimeout(200); };
  const account = async () => { await p.getByRole('button', { name: 'Account', exact: true }).click(); await p.getByText('App lock', { exact: true }).waitFor(); };

  // Off until someone turns it on.
  await p.getByText('Today · Wednesday, 17 Mar', { exact: true }).waitFor();
  await away(30);
  assert.equal(await title.count(), 0, 'no lock while it is off');
  await account();
  const sw = p.getByRole('switch', { name: 'Lock Plumo' });
  assert.equal(await sw.getAttribute('aria-checked'), 'false');
  assert.equal(await p.getByText('Ask again after time away').count(), 0, 'choices hidden while off');
  await sw.click(); await p.getByText('Ask again after time away').waitFor();
  assert.deepEqual(await saved(), { on: true, after: 3 }, 'starts on 3 minutes');
  await p.getByText('App lock', { exact: true }).scrollIntoViewIfNeeded(); await shot(p, 'lock-account');
  console.log('✓ Account: off at first; on shows the choices, 3 minutes chosen');

  // Time away.
  await visible(false); await p.waitForTimeout(200);
  assert.equal(await p.locator('[aria-hidden="true"]', { hasText: 'App lock' }).count() > 0, true, 'page covered while away');
  await visible(true); await p.waitForTimeout(200);
  assert.equal(await title.count(), 0);
  await away(2); assert.equal(await title.count(), 0, '2 minutes: open');
  await away(3); await title.waitFor(); await shot(p, 'lock-screen');
  await unlock.click(); await title.waitFor({ state: 'detached' });
  await p.getByText('App lock', { exact: true }).waitFor(); // still on the same page
  await p.getByRole('button', { name: '5 minutes', exact: true }).click();
  await away(4); assert.equal(await title.count(), 0, '5 minutes chosen, 4 away: open');
  await away(5); await unlock.click(); await title.waitFor({ state: 'detached' });
  await p.getByRole('button', { name: 'Only when it starts', exact: true }).click();
  await away(300); assert.equal(await title.count(), 0, 'only when it starts: open after hours away');
  assert.deepEqual(await saved(), { on: true, after: 0 });
  console.log('✓ time away: covered while away; 3 minutes, 5 minutes and only when it starts');

  // Starting Plumo always asks, and nothing behind is reachable.
  await p.reload(); await title.waitFor(); await p.waitForTimeout(500);
  assert.equal(await p.getByRole('tab', { name: 'Week', exact: true }).count(), 0, 'tabs not reachable while locked');
  await unlock.click(); await p.getByRole('tab', { name: 'Week', exact: true }).waitFor();
  console.log('✓ start: locked, pages behind hidden from screen readers');

  // Half-typed words survive a lock.
  await account(); await p.getByRole('button', { name: '3 minutes', exact: true }).click();
  await p.getByRole('button', { name: 'Close', exact: true }).click();
  await p.getByRole('button', { name: /^Add:/ }).click(); await p.getByRole('button', { name: 'A thought', exact: true }).click();
  await p.keyboard.type('Half a thou');
  await away(10); await title.waitFor(); await unlock.click(); await title.waitFor({ state: 'detached' });
  assert.equal(await p.getByLabel('A thought', { exact: true }).inputValue(), 'Half a thou');
  await p.getByRole('button', { name: 'Back', exact: true }).click(); await p.mouse.click(195, 60);
  console.log('✓ half-typed words are still there after unlocking');

  // Signing in with a password doesn't ask a second time; the next start does.
  await p.evaluate(() => { const a = JSON.parse(localStorage.getItem('plumo.previewAccount')); localStorage.setItem('plumo.previewAccount', JSON.stringify({ ...a, signedIn: false })); });
  await p.reload(); await p.waitForTimeout(600);
  assert.equal(await title.count(), 0, 'signed out: the sign-in page, not the lock');
  await p.evaluate(() => { const a = JSON.parse(localStorage.getItem('plumo.previewAccount')); localStorage.setItem('plumo.previewAccount', JSON.stringify({ ...a, signedIn: true })); });
  await p.reload(); await unlock.click();
  // Off again.
  await account(); await sw.click(); await p.getByText('Ask again after time away').waitFor({ state: 'detached' });
  await p.reload(); await p.getByRole('tab', { name: 'Week', exact: true }).waitFor();
  assert.equal(await title.count(), 0, 'off: opens straight away');
  console.log('✓ signed out shows sign-in; switched off opens straight away');
  await done(b, errs);
});
