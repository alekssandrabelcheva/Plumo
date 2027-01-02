// Edit your plan works on a draft: Done / Save changes, Cancel asks before discarding, typed-but-not-added text is saved,
// calm moments and people are edited here, example goals are replaced by the first own goal, Close goes back.
const assert = require('assert');
const { EDIT, start, seed, data, typeIn, has, bottom, shot, done, run } = require('./lib');

run('edit', async () => {
  const { b, p, errs } = await start();
  const set = async () => (await data(p, 'local-t')).set;
  const openEdit = async () => { await p.getByRole('button', { name: EDIT }).click(); await p.getByText('Edit your plan', { exact: true }).waitFor(); };
  const names = () => p.getByLabel('Habit name').evaluateAll((es) => es.map((e) => e.value));
  await seed(p);
  await p.getByText('Skip setup').click(); await p.getByText('Make 2027 yours').waitFor();

  // Clean page: Close + Done, no tab row.
  await openEdit();
  assert.equal(await p.getByRole('tab').count(), 0);
  assert(await p.getByText('Close', { exact: true }).isVisible()); assert(await bottom(p, 'Done').isVisible());
  await bottom(p, 'Done').click(); await p.getByText('Make 2027 yours').waitFor();
  await p.waitForTimeout(300); assert.equal(await p.getByText('Changes saved').count(), 0);
  console.log('✓ Edit opens with Close / Done and no tabs; Done with no change saves nothing');

  // Change → Cancel → Keep editing → Cancel → Discard keeps the old plan.
  await openEdit();
  await typeIn(p, p.getByLabel('Habit name').first(), ' daily');
  assert(await bottom(p, 'Save changes').isVisible()); assert(await p.getByText('Cancel', { exact: true }).isVisible());
  await p.getByText('Cancel', { exact: true }).click();
  await p.getByText('Leave without saving your changes?').waitFor(); await shot(p, 'edit-leave');
  await p.getByRole('button', { name: 'Keep editing' }).click();
  assert.equal(await p.getByText('Leave without saving your changes?').count(), 0);
  assert.equal((await names())[0], 'Move for 30 minutes daily');
  await p.getByText('Cancel', { exact: true }).click(); await p.getByRole('button', { name: 'Discard' }).click();
  await p.getByText('Make 2027 yours').waitFor();
  assert(await has(p, 'Move for 30 minutes')); assert.equal((await set()).habits[0].name, 'Move for 30 minutes');
  console.log('✓ change → Cancel asks; Keep editing keeps the draft; Discard leaves the plan as it was');

  // Change → Save changes → saved, with Undo bar.
  await openEdit();
  await typeIn(p, p.getByLabel('Habit name').first(), ' daily');
  await bottom(p, 'Save changes').click();
  await p.getByText('Changes saved').waitFor(); await p.getByText('Move for 30 minutes daily', { exact: true }).waitFor();
  assert.equal((await set()).habits[0].name, 'Move for 30 minutes daily');
  console.log('✓ change → Save changes → saved, “Changes saved” bar, Today shows it');

  // Example goals don't count; the first own goal replaces them.
  await openEdit();
  assert(await has(p, '0 of 1 on the free plan.')); assert(await has(p, 'These are examples. Your first own goal replaces them, except any you’ve started.'));
  await typeIn(p, p.getByPlaceholder('New goal…'), 'Learn piano'); await typeIn(p, p.getByPlaceholder('Target', { exact: true }), '12'); await typeIn(p, p.getByPlaceholder('Unit', { exact: true }), 'lessons');
  await p.getByRole('button', { name: 'Add', exact: true }).click();
  assert.deepEqual(await p.getByLabel('Goal title').evaluateAll((es) => es.map((e) => e.value)), ['Learn piano']);
  assert(await has(p, '1 of 1 on the free plan.'));
  console.log('✓ Edit: example goals not counted; first own goal replaces them');

  // Calm mind list: rename, remove (footer undo), add.
  assert(await has(p, 'Turned off on Today. Switch it on in Customise Today.'));
  await typeIn(p, p.getByLabel('Calm moment', { exact: true }).first(), 'Ten slow breaths', { clear: true });
  await p.getByLabel('Remove 10 minutes outside').click(); await p.getByText('Calm moment will be removed').waitFor();
  await typeIn(p, p.getByPlaceholder('Add a calm moment…'), 'Stretch my back'); await p.keyboard.press('Enter');
  assert.deepEqual(await p.getByLabel('Calm moment', { exact: true }).evaluateAll((es) => es.map((e) => e.value)), ['Ten slow breaths', 'Phone away for an hour', 'Stretch my back']);
  // People: add with every 14 days, then change to every 30 days.
  await typeIn(p, p.getByPlaceholder('Add someone…'), 'Mum');
  await p.getByRole('button', { name: 'every 14 days' }).click(); await p.getByRole('button', { name: 'Add', exact: true }).click();
  await p.getByLabel('Name', { exact: true }).waitFor();
  await p.getByRole('button', { name: 'every 30 days' }).click();
  // Typed but not added yet: Save adds it too.
  await typeIn(p, p.getByPlaceholder('Add someone…'), 'Dad');
  await typeIn(p, p.getByPlaceholder('Add a calm moment…'), 'Tea in the garden');
  await shot(p, 'edit-lists', true);
  await bottom(p, 'Save changes').click(); await p.getByText('Changes saved').waitFor();
  let s = await set();
  assert.equal(s.sample, false); assert.deepEqual(s.goals.map((g) => [g.title, g.target, g.unit]), [['Learn piano', 12, 'lessons']]);
  assert.deepEqual(s.calm.map((c) => c.t), ['Ten slow breaths', 'Phone away for an hour', 'Stretch my back', 'Tea in the garden']);
  assert.deepEqual(s.people.map((x) => [x.name, x.every]), [['Mum', 30], ['Dad', 7]]);
  console.log('✓ calm moments renamed/removed/added; people added with every N days; typed-but-not-added text saved too');

  // Typed text alone makes the page dirty.
  await openEdit();
  await typeIn(p, p.getByPlaceholder('Add someone…'), 'Sis');
  assert(await bottom(p, 'Save changes').isVisible());
  await p.getByText('Cancel', { exact: true }).click(); await p.getByRole('button', { name: 'Discard' }).click();
  assert.equal((await set()).people.length, 2);
  console.log('✓ text typed in an add field alone turns Done into Save changes; Discard drops it');

  // Customise Today row: saves the Edit changes, then opens Customise; Save there comes back to Edit.
  await openEdit();
  await typeIn(p, p.getByLabel('Name', { exact: true }).first(), ' ♥');
  await p.getByText('Customise Today', { exact: true }).click(); await p.getByText('Extras', { exact: true }).waitFor();
  assert.equal((await set()).people[0].name, 'Mum ♥');
  await p.getByRole('switch', { name: 'Calm mind', exact: true }).click(); await p.getByRole('switch', { name: 'People I love', exact: true }).click();
  await bottom(p, 'Save changes').click();
  await p.getByText('Edit your plan', { exact: true }).waitFor();
  assert(await has(p, 'Small moments of calm to tick off on Today.'));
  await p.getByText('Close', { exact: true }).click(); await p.getByText('Make 2027 yours').waitFor();
  await p.getByLabel('Stretch my back').waitFor(); await p.getByText('Mum ♥', { exact: true }).waitFor(); await p.getByText('Dad', { exact: true }).waitFor();
  assert.equal(await p.getByPlaceholder('Add a calm moment…').count(), 0);
  console.log('✓ Customise Today row keeps Edit changes, Save returns to Edit, Close returns to Today showing calm + people');

  // A new goal without a number: Save stays, says what's missing and goes to Target. Nothing is dropped.
  await openEdit();
  await p.getByLabel('Remove Learn piano').click(); // the free plan has room for one goal
  const goalsBefore = (await set()).goals.length - 1; const needs = p.getByText('Add a target number for this goal, or clear it to carry on.');
  await typeIn(p, p.getByPlaceholder('New goal…'), 'Swim');
  await bottom(p, 'Save changes').click(); await needs.waitFor();
  assert.equal(await p.evaluate(() => document.activeElement.getAttribute('placeholder')), 'Target');
  await p.getByText('Customise Today', { exact: true }).click(); assert.equal(await p.getByText('Extras', { exact: true }).count(), 0, 'links stay too');
  await typeIn(p, p.getByPlaceholder('Target', { exact: true }), '20'); assert.equal(await needs.count(), 0);
  await bottom(p, 'Save changes').click(); await p.getByText('Changes saved').waitFor();
  const gs = (await set()).goals; assert.equal(gs.length, goalsBefore + 1); assert.deepEqual([gs[gs.length - 1].title, gs[gs.length - 1].target], ['Swim', 20]);
  console.log('✓ a new goal without a number is never dropped: Save and links wait for it');

  // Opening Premium from Edit keeps the changes made there.
  await openEdit();
  await typeIn(p, p.getByLabel('Habit name').first(), ' daily');
  const renamed = await p.getByLabel('Habit name').first().inputValue();
  await p.getByText('Unlock with Premium →').first().click(); await p.getByText('Not now', { exact: true }).click();
  await p.getByText('Edit your plan', { exact: true }).waitFor();
  assert.equal(await p.getByLabel('Habit name').first().inputValue(), renamed); assert.equal((await set()).habits[0].name, renamed);
  await p.getByText('Close', { exact: true }).click();
  console.log('✓ Unlock with Premium from Edit keeps the changes');

  // Close goes back to the page Edit was opened from.
  await p.getByRole('tab', { name: 'Goals' }).click(); await openEdit();
  await p.getByText('Close', { exact: true }).click();
  await p.getByText('2027 in review', { exact: true }).waitFor();
  console.log('✓ Close goes back to the tab Edit was opened from');
  await p.reload(); await p.getByText('Make 2027 yours').waitFor(); s = await set();
  assert.equal(s.today.calm, true); assert.equal(s.people[0].name, 'Mum ♥');
  console.log('✓ survives reload');
  await done(b, errs);
});
