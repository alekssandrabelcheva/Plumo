// The daily reading target appears only when a reading habit or goal was chosen.
const { chromium } = require('playwright');
const assert = require('assert');
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const run = async (pickReading) => {
    const p = await (await b.newContext({ viewport: { width: 375, height: 780 } })).newPage();
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
    const type = async (ph, t) => { await p.getByPlaceholder(ph).click(); await p.keyboard.type(t); };
    await p.goto('http://localhost:8090/'); await p.evaluate(() => localStorage.clear()); await p.reload();
    await type('Your name', 'Ana'); await type('Email', 'a@example.com'); await type('Password (8+ characters)', 'goodpassword');
    await p.getByText('Create account', { exact: true }).click();
    await p.getByText('Let’s begin').click(); await p.getByText('Continue').click();
    await p.getByText(pickReading ? 'Read 20 pages' : 'Move for 30 minutes', { exact: true }).click();
    await p.getByText('Continue').click();
    await p.getByText('Run a 10K', { exact: true }).click();
    await p.getByText('Continue').click(); await p.getByText('Daily targets').waitFor();
    const readingShown = await p.getByText('Reading', { exact: true }).count();
    assert.equal(readingShown, pickReading ? 1 : 0);
    assert.equal(await p.getByText('Water', { exact: true }).count(), 1);
    await p.screenshot({ path: `${process.argv[2]}/reading-${pickReading ? 'yes' : 'no'}.png` });
    await p.getByText('Continue').click();
    await p.getByText('Your Today page').waitFor(); await p.getByText('Continue').click();
    await p.getByText(pickReading ? 'daily targets for water, reading and steps.' : 'daily targets for water and steps.', { exact: false }).waitFor();
    await p.getByText('Start planning').click(); await p.getByText('Choose what shows here →').waitFor();
    assert.equal(await p.getByText('Reading', { exact: true }).count(), pickReading ? 1 : 0);
    console.log(`✓ ${pickReading ? 'reading habit' : 'no reading'}: targets step and Today ${pickReading ? 'show' : 'hide'} Reading`);
    if (!pickReading) {
      await p.getByLabel('Add and edit habits, goals and targets').click();
      await p.getByText('Hidden from Today').waitFor();
      await p.getByLabel('Show Reading on Today').click();
      await p.getByText('pages a day').waitFor(); await p.waitForTimeout(500);
      assert.equal(await p.getByLabel('Show Reading on Today').isChecked(), true);
      await p.screenshot({ path: `${process.argv[2]}/reading-edit.png` });
      await p.getByText('Close').click(); await p.getByText('Choose what shows here →').waitFor(); await p.getByText('Reading', { exact: true }).waitFor();
      await p.getByRole('tab', { name: 'Week' }).click();
      console.log('✓ switching Reading on in Edit shows it on Today');
    }
  };
  try { await run(false); await run(true); } catch (e) { for (const c of b.contexts()) for (const pg of c.pages()) await pg.screenshot({ path: process.argv[2] + '/reading-fail.png' }); throw e; }
  console.log(errs.length ? 'ERRORS ' + errs.join('\n') : 'no console errors');
  await b.close();
})().catch(e => { console.error('FAIL', e.message.split('\n')[0]); process.exit(1); });
