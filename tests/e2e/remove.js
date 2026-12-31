// One-tap remove and Undo: in Edit your plan (draft, Undo in the footer, kept only on Save) and on Goals (store Undo bar).
const assert = require('assert');
const { EDIT, start, seed, data, bottom, shot, done, run } = require('./lib');

run('remove', async () => {
  const { b, p, errs } = await start();
  const set = async () => (await data(p, 'local-t')).set;
  await seed(p, { premium: true, set: { year: 2027, onboarded: true, sample: false, word: 'Bloom',
    habits: [{ id: 'h1', name: 'Stretch', area: 'a2' }, { id: 'h2', name: 'Read', area: 'a4' }],
    goals: [{ id: 'g1', title: 'Swim', area: 'a2', cur: 2, target: 10, unit: 'lessons', due: '2027-12-31', ms: [{ id: 'm1', t: 'Buy goggles', d: false }] }, { id: 'g2', title: 'Save', area: 'a5', cur: 0, target: 5, unit: 'k', due: '2027-12-31', ms: [] }],
    people: [{ id: 'p1', name: 'Mum', every: 7, last: null }], today: { one: true, energy: true, areas: false, calm: false, people: true } } });
  await p.getByText('Year of').waitFor();
  const openEdit = async () => { await p.getByRole('button', { name: EDIT }).click(); await p.getByText('Edit your plan', { exact: true }).waitFor(); };

  // Edit: remove is draft-only, with Undo in the footer.
  await openEdit();
  assert(await bottom(p, 'Done').isVisible()); assert(await p.getByText('Close', { exact: true }).isVisible());
  await p.getByLabel('Remove Stretch').click();
  await p.getByText('“Stretch” will be removed').waitFor(); await shot(p, 'rm-footer');
  assert(await bottom(p, 'Save changes').isVisible()); assert(await p.getByText('Cancel', { exact: true }).isVisible());
  assert.equal(await p.getByLabel('Remove Stretch').count(), 0);
  assert.deepEqual((await set()).habits.map((h) => h.name), ['Stretch', 'Read'], 'nothing saved before Save changes');
  console.log('✓ Edit: one tap removes from the draft, footer says “will be removed”, button becomes Save changes');
  await p.getByRole('button', { name: 'Undo', exact: true }).click();
  assert.equal(await p.getByText('“Stretch” will be removed').count(), 0);
  assert.deepEqual(await p.getByLabel('Habit name').evaluateAll((es) => es.map((e) => e.value)), ['Stretch', 'Read']);
  assert(await bottom(p, 'Done').isVisible()); assert(await p.getByText('Close', { exact: true }).isVisible());
  console.log('✓ footer Undo brings it back in the same place; page is clean again (Done / Close)');

  // The footer note goes after 6 s, the removal stays in the draft.
  await p.getByLabel('Remove Save').click(); await p.getByText('“Save” will be removed').waitFor();
  await p.waitForTimeout(6300); assert.equal(await p.getByText('“Save” will be removed').count(), 0);
  assert(await bottom(p, 'Save changes').isVisible());
  // Another edit ends the footer undo.
  await p.getByLabel('Remove Read').click(); await p.getByText('“Read” will be removed').waitFor();
  await p.getByLabel('Habit name').first().click(); await p.keyboard.type('!');
  assert.equal(await p.getByText('“Read” will be removed').count(), 0);
  console.log('✓ footer note goes after 6 s; another edit ends the undo (no lost edits)');
  await p.getByLabel('Remove Mum').click(); await p.getByText('Mum will be removed').waitFor();
  await bottom(p, 'Save changes').click();
  await p.getByText('Changes saved').waitFor(); await shot(p, 'rm-saved');
  let s = await set();
  assert.deepEqual(s.habits.map((h) => h.name), ['Stretch!']); assert.deepEqual(s.goals.map((g) => g.title), ['Swim']); assert.equal(s.people.length, 0);
  console.log('✓ Save changes writes the removals and shows “Changes saved” with Undo');
  await p.getByRole('button', { name: 'Undo', exact: true }).click();
  s = await set();
  assert.deepEqual(s.habits.map((h) => h.name), ['Stretch', 'Read']); assert.equal(s.goals.length, 2); assert.equal(s.people.length, 1);
  assert.equal(await p.getByText('Changes saved').count(), 0);
  console.log('✓ Undo on the saved bar puts the whole save back');

  // Goals: one tap remove with the store Undo bar (6 s).
  await p.getByRole('tab', { name: 'Goals' }).click();
  await p.getByText(/Details · milestones 0\/1/).click();
  await p.getByLabel('Remove Buy goggles').click(); await p.getByText('Milestone removed').waitFor();
  assert.equal((await set()).goals[0].ms.length, 0); await p.getByRole('button', { name: 'Undo', exact: true }).click(); assert.equal((await set()).goals[0].ms.length, 1); console.log('✓ milestone remove + undo');
  await p.getByLabel('Remove Swim').click(); await p.getByText('“Swim” removed').waitFor(); assert.equal((await set()).goals.length, 1);
  await p.getByRole('button', { name: 'Undo', exact: true }).click(); const g = (await set()).goals[0]; assert.equal(g.title, 'Swim'); assert.equal(g.cur, 2); assert.equal(g.ms.length, 1); console.log('✓ goal remove + undo keeps progress, milestones and place');
  await p.getByText(/Details · milestones 0\/0/).click();
  await p.getByLabel('Remove Save').click(); await p.getByText('“Save” removed').waitFor();
  await p.waitForTimeout(5000); assert.equal(await p.getByText('“Save” removed').count(), 1, 'bar still there at 5 s');
  const t0 = Date.now(); while (await p.getByText('“Save” removed').count() && Date.now() - t0 < 30000) await p.waitForTimeout(250);
  const gone = 5 + (Date.now() - t0) / 1000;
  assert.equal(await p.getByText('“Save” removed').count(), 0, 'bar gone');
  // On phones 6 s (20 s with a screen reader). React Native Web always reports a screen reader, so the web build waits 20 s.
  assert(gone < 22, `bar gone after ${gone} s`);
  if (gone > 8) console.log(`  NOTE: on web the bar lasted ${gone.toFixed(1)} s (RN Web's isScreenReaderEnabled() is always true)`);
  console.log('✓ Undo bar stays at least 5 s then goes; removal kept');

  // Today has no remove buttons for people or calm moments.
  await p.getByRole('tab', { name: 'Today' }).click(); await p.getByText('People I love', { exact: true }).waitFor();
  assert.equal(await p.getByLabel('Remove Mum').count(), 0); assert.equal(await p.getByPlaceholder('Add someone…').count(), 0);
  console.log('✓ no add/remove for people on Today');
  await p.reload(); await p.getByText('Year of').waitFor(); s = await set();
  assert.deepEqual([s.habits.length, s.goals.length, s.people.length], [2, 1, 1]); console.log('✓ survives reload');
  await done(b, errs);
});
