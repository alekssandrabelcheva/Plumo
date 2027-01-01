// Customise Today: draft with Save / Cancel; extras and daily targets switches, daily goal numbers; Today reflects it;
// the Life areas switch is blocked while life areas are off.
const assert = require('assert');
const { EDIT, start, seed, data, typeIn, has, bottom, shot, done, run } = require('./lib');

run('customise', async () => {
  const { b, p, errs } = await start();
  const sw = (n) => p.getByRole('switch', { name: n, exact: true });
  const set = async () => (await data(p, 'local-t')).set;
  await seed(p);
  await p.getByText('Skip setup').click(); await p.getByText('Make 2027 yours').waitFor();
  const openC = async () => { await p.getByRole('button', { name: 'Customise Today', exact: true }).click(); await p.getByText('Extras', { exact: true }).waitFor(); };

  await openC();
  assert.equal(await p.getByRole('tab').count(), 0);
  assert(await p.getByText('Close', { exact: true }).isVisible()); assert(await bottom(p, 'Done').isVisible());
  assert.deepEqual(await Promise.all(['Energy', 'Life areas', 'Calm mind', 'People I love', 'The one thing', 'Water', 'Reading', 'Steps'].map((n) => sw(n).isChecked())),
    [true, false, false, false, true, true, true, true]);
  await shot(p, 'customise');
  console.log('✓ Customise Today opens from Today: Close / Done, no tabs, default switches');

  // Change → Cancel → Discard keeps the Today page as it was.
  await sw('Energy').click(); await typeIn(p, p.getByLabel('Water daily goal'), '8', { clear: true });
  assert(await bottom(p, 'Save changes').isVisible());
  await p.getByText('Cancel', { exact: true }).click(); await p.getByText('Leave without saving your changes?').waitFor();
  await p.getByRole('button', { name: 'Discard' }).click(); await p.getByText('Make 2027 yours').waitFor();
  assert(await has(p, 'Energy')); assert(await has(p, 'of 6 glasses · 0 of 1.5 L'));
  let s = await set(); assert.equal(s.today.energy, true); assert.equal(s.trackers[0].goal, 6);
  console.log('✓ change → Cancel → Discard: Today unchanged');

  // Toggle extras and targets, Save, Today reflects it.
  await openC();
  await sw('Energy').click(); await sw('People I love').click(); await sw('Life areas').click(); await sw('Steps').click();
  assert.equal(await p.getByLabel('Steps daily goal').count(), 0, 'goal field hidden when off');
  await typeIn(p, p.getByLabel('Water daily goal'), '8', { clear: true });
  await p.getByText('Daily goal · 2,000 ml').waitFor();
  await typeIn(p, p.getByLabel('Reading daily goal'), '30', { clear: true });
  await bottom(p, 'Save changes').click();
  await p.getByText('Today page updated').waitFor(); await p.getByText('Make 2027 yours').waitFor();
  assert(!(await has(p, 'Energy'))); assert(await has(p, 'People I love')); assert(await has(p, 'Life areas'));
  assert(!(await has(p, 'Steps'))); assert(await has(p, 'of 8 glasses · 0 of 2 L')); assert(await has(p, 'of 30 pages'));
  assert(await p.getByRole('radio', { name: 'Career 3 of 5' }).isVisible());
  s = await set();
  assert.deepEqual(s.today, { one: true, energy: false, areas: true, calm: false, people: true });
  assert.deepEqual(s.trackers.map((t) => [t.id, t.on !== false, t.goal]), [['water', true, 8], ['reading', true, 30], ['steps', false, 8000], ['move', false, 30], ['sleep', false, 8], ['mindful', false, 10]]);
  await shot(p, 'customise-today', true);
  console.log('✓ Save: “Today page updated”; Today hides Energy and Steps, shows People, Life areas rating, new goals');
  await p.getByRole('button', { name: 'Undo', exact: true }).click(); await p.getByText('Energy', { exact: true }).waitFor();
  assert.equal((await set()).today.energy, true);
  await openC(); await sw('Energy').click(); await sw('People I love').click(); await sw('Life areas').click(); await sw('Steps').click();
  await bottom(p, 'Save changes').click(); await p.getByText('Today page updated').waitFor();
  console.log('✓ Undo on the bar puts the Today page back');

  // All daily targets off → no Daily targets card.
  await openC(); await sw('Water').click(); await sw('Reading').click();
  await bottom(p, 'Save changes').click(); await p.getByText('Make 2027 yours').waitFor();
  assert(!(await has(p, 'Daily targets')));
  // People empty state opens Edit.
  await p.getByText('Who do you want to stay close to? Tap to add them.').click(); await p.getByText('Edit your plan', { exact: true }).waitFor();
  console.log('✓ all targets off hides the Daily targets card; empty People opens Edit');

  // Life areas off in Edit → Life areas switch blocked in Customise and gone from Today.
  await sw('Use life areas').click(); await bottom(p, 'Save changes').click(); await p.getByText('Changes saved').waitFor();
  assert(!(await has(p, 'Life areas')));
  await openC();
  await p.getByText('Life areas are turned off in Edit your plan.').waitFor();
  assert.equal(await sw('Life areas').isChecked(), false);
  await sw('Life areas').click(); assert.equal(await sw('Life areas').isChecked(), false); assert(await bottom(p, 'Done').isVisible());
  await bottom(p, 'Done').click();
  s = await set(); assert.equal(s.areasOn, false); // today.areas is kept so the rating returns when areas are back on
  console.log('✓ with life areas off, the Customise switch is blocked and Today has no rating');

  // Opened from Edit, Close goes back to Edit.
  await p.getByRole('button', { name: EDIT }).click(); await p.getByText('Customise Today', { exact: true }).click();
  await p.getByText('Extras', { exact: true }).waitFor(); await p.getByText('Close', { exact: true }).click();
  await p.getByText('Edit your plan', { exact: true }).waitFor(); await p.getByText('Close', { exact: true }).click();
  await p.getByRole('button', { name: 'Customise Today', exact: true }).waitFor();
  console.log('✓ Customise opened from Edit closes back to Edit, then Today');
  await done(b, errs);
});
