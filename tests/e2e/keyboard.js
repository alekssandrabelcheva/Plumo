// Enter: short boxes finish or move on, "add" boxes add and then close, long boxes start a new line.
const assert = require('assert');
const { EDIT, start, seed, typeIn, done, run } = require('./lib');

run('keyboard', async () => {
  const { b, p, errs } = await start();
  await seed(p);
  await p.getByText('Skip setup').click();
  const at = () => p.evaluate(() => { const e = document.activeElement; return e.placeholder || e.getAttribute('aria-label') || ''; });
  const enter = async () => { await p.keyboard.press('Enter'); await p.waitForTimeout(150); };

  const one = p.getByLabel('The one thing that mattered today');
  await typeIn(p, one, 'A walk with Mia'); await enter();
  assert.equal(await one.inputValue(), 'A walk with Mia', 'Enter adds no line'); assert.equal(await at(), '', 'Enter leaves the box');
  await p.getByText('Saved.', { exact: true }).waitFor();
  console.log('✓ the one thing: Enter finishes');

  await p.getByRole('tab', { name: 'Journal' }).click();
  const jr = p.getByPlaceholder('Write freely. Only you can read this.');
  await typeIn(p, jr, 'One'); await enter(); await p.keyboard.type('Two');
  assert.equal(await jr.inputValue(), 'One\nTwo'); console.log('✓ journal: Enter still starts a new line');

  await p.getByRole('tab', { name: 'Week' }).click();
  await typeIn(p, p.getByPlaceholder('What went well?'), 'Slept early'); await enter(); assert.equal(await at(), 'What was hard?');
  await enter(); assert.equal(await at(), 'One focus for next week'); await enter(); assert.equal(await at(), '');
  console.log('✓ weekly check-in: Enter moves through the three questions, then closes');

  await p.getByRole('button', { name: EDIT }).click();
  await p.getByPlaceholder('Add a calm moment…').click(); await p.keyboard.type('Stretch'); await enter();
  assert.equal(await at(), 'Add a calm moment…', 'stays for another'); await enter(); assert.equal(await at(), '', 'Enter on an empty box closes');
  console.log('✓ lists: Enter adds and stays; on an empty box it closes');
  await done(b, errs);
});
