// Less common paths that once went wrong: the free limit through a second setup, started examples,
// an emptied Don't forget item, half-typed things, a re-added habit, and looking back at a past year.
const assert = require('assert');
const { start, seed, data, done, run, EDIT } = require('./lib');

const base = { year: 2027, onboarded: true, sample: false, word: 'Calm', habits: ['Aaa', 'Bbb', 'Ccc'].map((name, i) => ({ id: `h${i + 1}`, name, area: '' })), goals: [{ id: 'g1', title: 'Old goal', area: '', cur: 2, target: 5, unit: 'u', due: '2027-12-31', ms: [] }] };

run('corners', async () => {
  const { b, p, errs } = await start({ viewport: { width: 320, height: 640 }, clock: new Date('2027-03-10T10:00:00') });
  const open = async (set, days) => { await seed(p, { set, days }); await p.getByText('Customise Today').waitFor(); };
  const cont = () => p.getByRole('button', { name: /^(Let’s begin|Continue)$/ }).click();
  const box = (n) => p.getByRole('checkbox', { name: n });
  const tab = (n) => p.getByRole('tab', { name: n }).click();
  const set = async () => (await data(p)).set;

  await open(base); await p.getByRole('button', { name: EDIT }).click(); await p.getByText('Your past days and journal stay.').waitFor();
  await p.getByText('Start over with the welcome setup').click(); await cont(); await cont(); await cont();
  await box('Aaa').click(); await box('Aaa').click(); await p.getByText('3 of 3 chosen').waitFor();
  await box('Aaa').click(); await box('Move for 30 minutes').click();
  assert.equal(await box('Aaa').getAttribute('aria-disabled'), 'true', 'swapped for a new one: the limit counts'); await box('Move for 30 minutes').click(); await box('Aaa').click();
  await cont(); await cont(); await cont(); await p.getByRole('button', { name: 'Start planning' }).click(); await p.getByText('Plan updated').waitFor();
  assert.deepEqual((await set()).habits.map((h) => h.id).sort(), ['h1', 'h2', 'h3']); await p.getByRole('button', { name: 'Undo' }).click();
  console.log('✓ second setup: unticked habits can come back as themselves, without passing the free limit');

  await open({ year: 2027, onboarded: true }); await tab('Goals'); await p.getByText('New goal', { exact: true }).waitFor();
  await p.getByLabel('More Read 24 books').click(); await p.getByText('The free plan includes 1 goal.').waitFor();
  await p.getByText('Clear the examples').click(); assert.equal((await set()).goals.length, 0); await p.getByRole('button', { name: 'Undo' }).click(); assert.equal((await set()).goals.length, 2);
  await p.getByText('You’ve started “Read 24 books”, so it’s your goal on the free plan.').waitFor();
  await p.getByText('Choose my own goal instead →').click(); await p.getByPlaceholder('Goal, e.g. Learn to swim').fill('Row'); await p.getByPlaceholder('Target (e.g. 12)').fill('5'); await p.getByText('Add goal', { exact: true }).click();
  await p.getByText('The free plan includes 1 goal.').waitFor(); for (let k = 0; k < 5; k += 1) await p.getByLabel('More Row').click();
  await p.getByText('New goal', { exact: true }).waitFor(); assert.equal(await p.getByText('The free plan includes 1 goal.').count(), 0);
  console.log('✓ free plan: an example can be swapped for your own goal, and reaching a goal makes room for the next');
  await p.clock.setSystemTime(new Date('2027-03-15T09:00:00'));
  await open({ ...base, checkins: {}, habits: [{ id: 'h1', name: 'Aaa', area: '', from: '2027-01-01' }] }, { '2027-03-10': { h: { h1: true } } }); await tab('Week');
  await p.getByText('How was last week?').waitFor(); await p.getByText('Great', { exact: true }).click(); await p.getByPlaceholder('What went well?').fill('Rest');
  assert.deepEqual((await set()).checkins, { '2027-03-08': { mood: 5, good: 'Rest', hard: '', next: '' } }); await tab('Today'); await tab('Week'); await p.getByText('How is your week going?').waitFor();
  await p.clock.setSystemTime(new Date('2027-03-10T10:00:00'));
  console.log('✓ Monday: the check-in asks about the week that just ended, once');
  console.log('✓ a started example counts as a goal; clearing the examples can be undone');

  await open({ ...base, keep: [{ id: 'k1', t: 'Call the dentist', every: false, from: '2027-03-10', until: null, done: null }] });
  const sheet = () => p.getByRole('button', { name: 'Add something not to forget' }).click(); const what = p.getByLabel('Something not to forget', { exact: true });
  await sheet(); await p.getByLabel('Change Call the dentist').click(); await what.fill(''); await p.mouse.click(160, 15); await what.waitFor({ state: 'detached' });
  await sheet(); await what.fill('Buy milk'); await what.press('Enter'); assert.deepEqual((await set()).keep.map((k) => k.t), ['Call the dentist', 'Buy milk']);
  await what.fill('Half'); await p.getByText('Every day', { exact: true }).click(); await p.getByText('Back', { exact: true }).click(); await p.getByText('Started, not added yet').waitFor(); await p.getByText('Close', { exact: true }).last().click();
  await sheet(); assert.equal(await what.inputValue(), 'Half'); await p.getByText('For how long?').waitFor();
  console.log('✓ Don’t forget: an emptied item is left alone, and a half-filled form waits');

  await open({ ...base, habits: [{ id: 'h1', name: 'Aaa', area: 'a1', from: '2027-01-01' }], goals: [] }); await p.getByRole('button', { name: EDIT }).click();
  await p.getByLabel('Remove Aaa').click(); await p.getByPlaceholder('New habit…').fill('aaa'); await p.getByRole('radio', { name: 'Life area Money' }).first().click();
  await p.getByPlaceholder('Your own life area…').fill('Garden'); await p.getByText('Save changes').click(); await p.getByText('Changes saved').waitFor();
  const s = await set(); assert.equal(s.habits[0].id, 'h1'); assert.equal(s.habits[0].from, '2027-01-01'); assert.equal(s.habits[0].area, s.areas.find((a) => a.name === 'Money').id); assert(s.areas.some((a) => a.name === 'Garden'));
  console.log('✓ Edit: a habit removed and typed again keeps its history; a typed life area is saved');

  await open(base); await tab('Goals'); await p.getByText(/^Details/).click(); const m = p.getByPlaceholder('Add a milestone…');
  await m.click(); await p.keyboard.type('One'); await p.keyboard.press('Enter'); await p.keyboard.type('Two'); await tab('Journal'); assert.deepEqual((await set()).goals[0].ms.map((x) => x.t), ['One', 'Two']);
  await tab('Goals'); const t = p.getByPlaceholder('Goal title'); await t.fill(''); await t.blur(); assert.equal(await t.inputValue(), 'Old goal');
  console.log('✓ Goals: a typed milestone is kept once; an emptied title comes back');

  // Into 2028, then back to how 2027 went.
  const days = {}; for (let i = 10; i < 30; i += 1) days[`2027-11-${i}`] = { h: { h1: true }, en: 6 };
  await p.clock.setFixedTime(new Date('2028-01-05T10:00:00')); await seed(p, { premium: true, set: base, days });
  await p.getByText('Not now').last().click(); await p.getByText('Plan 2028 →').click(); await cont(); await cont(); await cont();
  await box('Aaa').click(); await box('Read 20 pages').click(); await cont(); await box(/^Old goal/).click(); await cont(); await cont(); await p.getByText('Start 2028').click(); await p.getByText('2028 is ready').waitFor();
  const n = await set(); assert.equal(n.year, 2028); assert.equal(n.goals[0].cur, 2); assert.equal(n.goals[0].due, '2028-12-31'); assert.equal(n.reviews[2027].planWord, 'Calm');
  await tab('Goals'); await p.getByText('Look back at 2027 →').click(); await p.getByText('Your year of Calm.', { exact: false }).waitFor(); await p.getByText('Aaa', { exact: true }).waitFor(); await p.getByText('20 days', { exact: true }).waitFor(); assert.equal(await p.getByText('Read 20 pages').count(), 0);
  console.log('✓ a new year keeps the old one: its word, goals and habits can be looked back on');
  await done(b, errs);
});
