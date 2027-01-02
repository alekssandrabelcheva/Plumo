// Welcome setup (hello, word, areas, habits, goals, today, done), then Edit your plan and rerunning the setup.
const assert = require('assert');
const { URL, EDIT, start, data, typeIn, bottom, shot, done, run } = require('./lib');

run('welcome', async () => {
  const { b, p, errs } = await start({ viewport: { width: 360, height: 780 } });
  const type = async (ph, txt) => { await p.getByPlaceholder(ph).click(); await p.keyboard.type(txt); };
  const set = async (wait = 700) => { const d = await data(p, null, wait); return d && d.set; };
  const noSkip = async () => { assert.equal(await p.getByText('Skip', { exact: true }).count(), 0); assert.equal(await p.getByText('Skip setup', { exact: true }).count(), 1); };

  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
  await type('Your name', 'Maya Ivanova'); await type('Email', 'maya@example.com'); await type('Password (8+ characters)', 'goodpassword');
  await p.getByText('Create account', { exact: true }).click();
  await p.getByText('Hi Maya.').waitFor(); await shot(p, 'w-1-hello'); console.log('✓ welcome greets by first name');
  await p.getByText('Let’s begin').click();
  await p.getByText('Your word for 2027').waitFor(); await noSkip();
  await p.getByText('Brave', { exact: true }).click(); await shot(p, 'w-2-word');
  await p.getByText('Continue').click();
  await p.getByText('Your life areas').waitFor(); await noSkip(); await shot(p, 'w-3-areas');
  await p.getByText('Continue').click();
  await p.getByText('Pick your habits').waitFor(); await noSkip();
  for (const h of ['Move for 30 minutes', 'Read 20 pages']) await p.getByText(h, { exact: true }).click();
  // Typed but not added: Continue adds it.
  await type('Or write your own…', 'Water the plants');
  await p.getByText('Continue').click(); await p.getByText('Choose your goals').waitFor();
  await p.getByText('Back').click(); await p.getByText('3 of 3 chosen').waitFor();
  assert.equal(await p.getByRole('checkbox', { name: 'Deep work block' }).getAttribute('aria-disabled'), 'true');
  await shot(p, 'w-4-habits'); console.log('✓ habits: 2 ideas + 1 custom, 4th blocked at free limit');
  await p.getByText('Continue').click();
  await p.getByText('Choose your goals').waitFor(); await noSkip();
  await type('Or write your own goal…', 'Learn to draw');
  // No number yet: Continue stays here and says what's missing.
  await p.getByText('Continue').click(); await p.getByText('Add a target number for this goal, or clear it to carry on.').waitFor();
  await type('Target, e.g. 12', '30'); await type('Unit, e.g. lessons', 'sketches');
  await p.getByText('Continue').click(); await p.getByText('Your Today page').waitFor();
  await p.getByText('Back').click(); await p.getByText('1 of 1 chosen').waitFor();
  assert.equal(await p.getByRole('checkbox', { name: 'Run a 10K' }).getAttribute('aria-disabled'), 'true', 'a 2nd goal is blocked on the free plan');
  await shot(p, 'w-5-goals'); console.log('✓ goals: 1 custom, 2nd blocked at free limit');
  await p.getByText('Continue').click();
  await p.getByText('Your Today page').waitFor(); await noSkip();
  await typeIn(p, p.getByLabel('Water daily goal'), '8', { clear: true, blur: true });
  await p.getByText('glasses a day · 2,000 ml').waitFor();
  await p.getByRole('switch', { name: 'Calm mind', exact: true }).click(); await shot(p, 'w-6-today');
  await p.getByText('Back').click(); await p.getByText('Choose your goals').waitFor(); assert(await p.getByText('1 of 1 chosen').isVisible());
  await p.getByText('Continue').click(); await p.getByText('Your Today page').waitFor();
  assert.equal(await p.getByRole('switch', { name: 'Calm mind', exact: true }).isChecked(), true);
  assert.equal(await p.getByLabel('Water daily goal').inputValue(), '8');
  await p.getByText('Continue').click();
  await p.getByText('Your year of').waitFor(); await shot(p, 'w-7-done'); console.log('✓ back keeps choices; summary shows year of Brave');
  assert.equal(await set(0), null, 'nothing written before the end');
  await p.getByText('Start planning').click();
  await p.getByText('Year of').waitFor();
  let s = await set();
  assert.equal(s.word, 'Brave'); assert.deepEqual(s.habits.map((h) => h.name), ['Move for 30 minutes', 'Read 20 pages', 'Water the plants']);
  assert.deepEqual(s.goals.map((g) => g.title), ['Learn to draw']); assert.equal(s.goals[0].target, 30); assert.equal(s.trackers[0].goal, 8);
  assert.equal(s.today.calm, true); assert.equal(s.onboarded, true); assert.equal(s.sample, false);
  await shot(p, 'w-8-today'); console.log('✓ setup saved: word, habits, goals, targets, Today extras');

  // Edit page (draft): rename, change area, limit message, remove, add from idea, rename area, then Save.
  await p.getByRole('button', { name: EDIT }).click();
  await p.getByText('Edit your plan', { exact: true }).waitFor();
  await typeIn(p, p.getByLabel('Habit name').nth(2), ' 🌿');
  await p.getByRole('button', { name: /Change when Read 20 pages is planned/ }).click();
  await p.getByRole('radio', { name: 'Life area Love & family' }).first().click();
  await p.getByText('The free plan has room for 3 habits. Remove one, or go Premium for more.').waitFor();
  await p.getByLabel('Remove Move for 30 minutes').click();
  await p.getByRole('button', { name: '+ Deep work block' }).click();
  await typeIn(p, p.getByLabel('Life area name').first(), 'Work', { clear: true });
  assert.equal((await set()).habits.length, 3); assert.equal((await set(0)).habits[0].name, 'Move for 30 minutes', 'draft only');
  await bottom(p, 'Save changes').click(); await p.getByText('Changes saved').waitFor();
  s = await set();
  assert.deepEqual(s.habits.map((h) => h.name), ['Read 20 pages', 'Water the plants 🌿', 'Deep work block']);
  assert.equal(s.habits.find((h) => h.name === 'Read 20 pages').area, 'a3'); assert.equal(s.areas[0].name, 'Work');
  await shot(p, 'w-9-edit'); console.log('✓ Edit: rename, change area, limit message, remove, add from idea, rename area; saved only on Save');

  await p.getByRole('button', { name: EDIT }).click(); await p.getByText('Edit your plan', { exact: true }).waitFor();
  await p.getByText('Start over with the welcome setup').click(); await p.getByText('Set up again').waitFor();
  assert.equal(await p.getByText('Skip setup').count(), 0);
  await p.getByText('Cancel', { exact: true }).click(); await p.getByText('Year of').waitFor(); s = await set(); assert.equal(s.habits.length, 3); console.log('✓ rerun setup → Cancel keeps everything');
  await p.reload(); await p.getByText('Year of').waitFor(); console.log('✓ setup not shown again after reload');
  await p.getByRole('tab', { name: 'Week' }).click(); await p.getByText('Add or edit habits →').click(); await p.getByText('Edit your plan', { exact: true }).waitFor(); console.log('✓ Week link opens Edit');
  await done(b, errs);
});
