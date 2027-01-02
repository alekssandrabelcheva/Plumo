// Life areas are the person's own: rename, remove, add their own or from ideas (max 8), or go without.
// Turning them off hides area dots, the Today rating and Goals visions; turning them back on keeps the list.
const assert = require('assert');
const { URL, EDIT, start, data, typeIn, has, bottom, shot, done, run } = require('./lib');

run('areas', async () => {
  const { b, p, errs } = await start();
  const set = async () => (await data(p)).set;
  const sw = (n) => p.getByRole('switch', { name: n, exact: true });
  const areaNames = () => p.getByLabel('Life area name').evaluateAll((es) => es.map((e) => e.value));
  const signUp = async () => {
    await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
    for (const [ph, t] of [['Your name', 'Ana'], ['Email', 'a@example.com'], ['Password (8+ characters)', 'goodpassword']]) { await p.getByPlaceholder(ph).click(); await p.keyboard.type(t); }
    await p.getByText('Create account', { exact: true }).click();
    await p.getByText('Let’s begin').click(); await p.getByText('Continue').click();
    await p.getByText('Your life areas').waitFor();
  };

  // Welcome: keep, rename, remove, add own, add from ideas.
  await signUp();
  assert.deepEqual(await areaNames(), ['Career', 'Health & wellness', 'Love & family', 'Personal growth', 'Money']);
  await typeIn(p, p.getByLabel('Life area name').first(), 'Work', { clear: true });
  await p.getByLabel('Remove Money').click();
  await typeIn(p, p.getByPlaceholder('Your own life area…'), 'Garden'); await p.getByRole('button', { name: 'Add', exact: true }).click();
  await p.getByRole('button', { name: '+ Friends' }).click();
  assert.deepEqual(await areaNames(), ['Work', 'Health & wellness', 'Love & family', 'Personal growth', 'Garden', 'Friends']);
  assert.equal(await p.getByRole('button', { name: '+ Friends' }).count(), 0, 'used idea no longer offered');
  await shot(p, 'areas-welcome');
  await p.getByText('Continue').click(); await p.getByText('Pick your habits').waitFor();
  await p.getByText('Move for 30 minutes', { exact: true }).click(); await p.getByText('Deep work block', { exact: true }).click();
  await p.getByText('Continue').click(); await p.getByText('Continue').click();
  await p.getByText('Your Today page').waitFor(); await sw('Life areas').click();
  await p.getByText('Continue').click(); await p.getByText('Start planning').click();
  await p.getByRole('radio', { name: 'Garden 4 of 5' }).click();
  let s = await set();
  assert.deepEqual(s.areas.map((a) => a.name), ['Work', 'Health & wellness', 'Love & family', 'Personal growth', 'Garden', 'Friends']);
  assert.equal(s.areasOn, true); assert.equal(s.today.areas, true);
  assert.deepEqual(s.habits.map((h) => h.area), ['a2', 'a1']);
  const garden = s.areas[4].id; assert(Object.values((await data(p, null, 0)).days).some((d) => d.ar && d.ar[garden] === 4));
  console.log('✓ welcome: rename, remove, add own, add idea; Today rates the person’s own areas');

  // Edit: rename, remove (draft + footer undo), add own, ideas, max 8.
  await p.getByRole('button', { name: EDIT }).click(); await p.getByText('Edit your plan', { exact: true }).waitFor();
  assert(await has(p, '6 of 8'));
  await p.getByRole('button', { name: /Change when Deep work block is planned/ }).click();
  assert.equal(await p.getByRole('radio', { name: 'Life area Garden' }).count(), 1, 'area dots for the open habit');
  await typeIn(p, p.getByLabel('Life area name').nth(1), 'Health', { clear: true });
  await p.getByLabel('Remove Work').click(); await p.getByText('“Work” will be removed').waitFor();
  await p.getByRole('button', { name: 'Undo', exact: true }).click(); assert.equal((await areaNames())[0], 'Work');
  await p.getByLabel('Remove Work').click(); await p.getByText('“Work” will be removed').waitFor();
  await typeIn(p, p.getByPlaceholder('Your own life area…'), 'Music'); await p.keyboard.press('Enter');
  await typeIn(p, p.getByPlaceholder('Your own life area…'), 'music'); await p.keyboard.press('Enter'); // duplicate name ignored
  await p.getByRole('button', { name: '+ Home' }).click(); await p.getByRole('button', { name: '+ Travel' }).click();
  await p.getByText('That’s 8, the most you can have. Remove one to add another.').waitFor();
  assert(await has(p, '8 of 8')); assert.equal(await p.getByPlaceholder('Your own life area…').count(), 0);
  await shot(p, 'areas-edit', true);
  await bottom(p, 'Save changes').click(); await p.getByText('Changes saved').waitFor();
  s = await set();
  assert.deepEqual(s.areas.map((a) => a.name), ['Health', 'Love & family', 'Personal growth', 'Garden', 'Friends', 'Music', 'Home', 'Travel']);
  assert.deepEqual(s.habits.map((h) => h.area), ['a2', ''], 'habit in the removed area now has none');
  assert.equal(new Set(s.areas.map((a) => a.c)).size, 8, 'each area its own colour');
  console.log('✓ Edit: rename, remove + footer Undo, add own (duplicates ignored), ideas, max 8; removed area cleared from habits');

  // Turn life areas off: no dots, no rating, no visions; Customise switch blocked.
  await p.getByRole('button', { name: EDIT }).click(); await p.getByText('Edit your plan', { exact: true }).waitFor();
  await sw('Use life areas').click();
  await p.getByText('No areas anywhere in the app. Your list is kept if you turn this back on.').waitFor();
  assert.equal(await p.getByLabel('Life area name').count(), 0); assert.equal(await p.getByRole('radio', { name: /^Life area / }).count(), 0);
  await bottom(p, 'Save changes').click(); await p.getByText('Changes saved').waitFor();
  assert(!(await has(p, 'Life areas'))); assert.equal(await p.getByRole('radio', { name: /of 5$/ }).count(), 0);
  await p.getByRole('tab', { name: 'Goals' }).click(); await p.getByText('2027 in review').waitFor();
  assert(!(await has(p, 'Vision for each life area')));
  s = await set(); assert.equal(s.areasOn, false); assert.equal(s.areas.length, 8); // today.areas is kept for when areas come back
  console.log('✓ life areas off: no area dots in Edit, no rating on Today, no visions on Goals; list kept in storage');

  // Turn back on: same list.
  await p.getByRole('button', { name: EDIT }).click(); await p.getByText('Edit your plan', { exact: true }).waitFor();
  await sw('Use life areas').click();
  assert.deepEqual(await areaNames(), ['Health', 'Love & family', 'Personal growth', 'Garden', 'Friends', 'Music', 'Home', 'Travel']);
  await bottom(p, 'Save changes').click(); await p.getByText('Changes saved').waitFor();
  await p.getByText('Vision for each life area').waitFor();
  assert.equal((await set()).areasOn, true);
  console.log('✓ turning life areas back on keeps the list');

  // Welcome: "I’d rather not use life areas".
  await signUp();
  await p.getByText('I’d rather not use life areas').click(); await p.getByText('Pick your habits').waitFor();
  await p.getByText('Back').click(); await p.getByText('No life areas, then. Plumo works fine without them.').waitFor();
  await p.getByText('Continue').click();
  await p.getByText('Read 20 pages', { exact: true }).click();
  await p.getByText('Continue').click(); await p.getByText('Continue').click();
  await p.getByText('Your Today page').waitFor(); assert.equal(await sw('Life areas').count(), 0, 'no Life areas switch when not used');
  await p.getByText('Continue').click(); await p.getByText('Start planning').click();
  await p.getByRole('button', { name: 'Customise Today', exact: true }).waitFor();
  s = await set(); assert.equal(s.areasOn, false); assert.deepEqual(s.habits.map((h) => h.area), ['']); assert.equal(s.today.areas, false);
  await p.getByRole('button', { name: EDIT }).click(); await p.getByText('Edit your plan', { exact: true }).waitFor();
  assert.equal(await sw('Use life areas').isChecked(), false); assert.equal(await p.getByRole('radio', { name: /^Life area / }).count(), 0);
  console.log('✓ welcome “I’d rather not use life areas”: no areas anywhere, habits have no area');
  await done(b, errs);
});
