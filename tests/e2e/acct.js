const { chromium } = require('playwright');
const assert = require('assert');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 360, height: 780 } })).newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  const shot = (n) => p.screenshot({ path: `${process.argv[2]}/a-${n}.png` });
  const type = async (ph, txt) => { await p.getByPlaceholder(ph).click(); await p.keyboard.type(txt); };
  const ls = () => p.evaluate(() => Object.keys(localStorage).sort());

  // Old pre-account data must move into the first account
  await p.goto('http://localhost:8090/');
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('masterplan2027', JSON.stringify({ set: { word: 'Legacy' }, days: {} })); });
  await p.reload();
  await p.getByText('Create your account').waitFor(); await shot('signup'); console.log('✓ sign-up screen shown first');
  await p.getByText('Create account', { exact: true }).click();
  await p.getByText('Add your name.').waitFor();
  await type('Your name', 'Ana'); await type('Email', 'ana@example'); await type('Password (8+ characters)', 'short');
  await p.getByText('Create account', { exact: true }).click(); await p.getByText('That email doesn’t look right.').waitFor();
  await type('Email', '.com'); await p.getByText('Create account', { exact: true }).click();
  await p.getByText('Use a password of at least 8 characters.').waitFor(); console.log('✓ validation messages');
  await type('Password (8+ characters)', 'longenough'); await p.getByText('Create account', { exact: true }).click();
  await p.getByText('Year of').waitFor(); assert(await p.getByText('Legacy').isVisible()); console.log('✓ signed up; pre-account data carried over');
  console.log('  storage keys:', (await ls()).join(', '));

  // Free limits
  await p.getByRole('tab', { name: 'Week' }).click();
  assert(await p.getByText('Week analysis').isVisible()); assert(await p.getByText('All 53 weeks of your year at a glance.').isVisible());
  await p.getByLabel('Add and edit habits, goals and targets').click(); await p.getByText(/free plan has room for 3 habits/).waitFor(); await shot('week-free'); await p.getByText('Close').click();
  console.log('✓ Week: analysis locked, habit limit 3');
  await p.getByRole('tab', { name: 'Goals' }).click(); assert(await p.getByText('The free plan includes 2 goals.').isVisible()); console.log('✓ Goals: limit 2');
  await p.getByText('Coach', { exact: true }).click(); await p.getByText('Coaches are part of Premium.').waitFor(); console.log('✓ Coaches locked');
  await p.getByText('Close').click();

  // Paywall from a lock
  await p.getByRole('tab', { name: 'Goals' }).click();
  await p.getByText('Unlock with Premium →').click();
  await p.getByText('Set as many goals as you like with Premium.').waitFor();
  assert(await p.getByText('€29.99').first().isVisible()); assert(await p.getByText('€3.99').first().isVisible()); assert(await p.getByText(/7-day free trial/).first().isVisible());
  await shot('paywall'); console.log('✓ paywall: reason, yearly €29.99 with trial, monthly €3.99');
  await p.getByText('Monthly', { exact: true }).click(); assert(await p.getByText('Subscribe for €3.99 / month').isVisible());
  await p.getByText('Yearly', { exact: true }).click();
  await p.getByText('Start free trial').click();
  await p.getByText('New goal').waitFor(); console.log('✓ preview purchase returns to Goals, limit lifted');
  await p.getByRole('tab', { name: 'Week' }).click(); assert(await p.getByText('Medals', { exact: true }).isVisible()); console.log('✓ Week analysis unlocked');

  // Account page
  await p.getByLabel('Account').click(); await p.getByText('Premium · Yearly').waitFor(); assert(await p.getByText('ana@example.com').isVisible());
  await shot('account'); console.log('✓ account page shows email and plan');
  await p.getByText('Back to Free (preview)').click(); await p.getByText('Free', { exact: true }).waitFor();
  await p.getByText('Restore purchases').click(); await p.getByText('No active subscription found.').waitFor(); console.log('✓ back to Free, restore says none');
  await p.getByText('Sign out').click(); await p.getByText('Create your account').waitFor();
  await p.getByText('I already have an account').click();
  await type('Email', 'ana@example.com'); await type('Password', 'wrongpass'); await p.getByText('Sign in', { exact: true }).click();
  await p.getByText('That email and password don’t match.').waitFor();
  await p.getByPlaceholder('Password').click(); await p.keyboard.press('Control+A'); await p.keyboard.type('shortlongenough'); await p.getByText('Sign in', { exact: true }).click();
  await p.waitForTimeout(1500); console.log('  inputs:', await p.locator('input').evaluateAll(es => es.map(e => e.placeholder + '=' + e.value)), 'texts:', (await p.locator('body').innerText()).slice(0, 400).replace(/\n/g, ' | ')); await shot('signin-fail');
  await p.getByText('Year of').waitFor(); assert(await p.getByText('Legacy').isVisible()); console.log('✓ sign out / wrong password / sign in keeps data');

  await p.getByLabel('Account').click();
  await p.getByText('Delete account').click(); await p.getByText('Tap again to remove').click();
  await p.getByText('Create your account').waitFor(); await p.waitForTimeout(900);
  const keys = await ls(); assert(!keys.some(k => k.startsWith('plumo.data.') || k === 'plumo.previewAccount')); console.log('✓ delete account wipes account + its planner; left:', keys.join(', ') || '(nothing)');
  console.log(errs.length ? 'ERRORS ' + errs.join('\n') : 'no console errors');
  await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
