// Today, Week, Goals interactions on a Premium preview account; old data layouts open and get split by year.
const assert = require('assert');
const { URL, start, seed, data, typeIn, bottom, done, run } = require('./lib');

run('interact2', async () => {
  const { b, p, errs } = await start({ viewport: { width: 360, height: 780 }, timezoneId: 'Europe/Athens' });
  const tab = async (t) => { await p.getByRole('tab', { name: t }).click(); await p.waitForTimeout(250); };
  const todayKey = () => p.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });

  // v1 (pre-account) data opens in the new layout, and its days move to per-year keys on the first save.
  await p.goto(URL);
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('plumo.previewAccount', JSON.stringify({ id: 'local-t', name: 'Test', email: 't@e.st', pw: 'x', signedIn: true }));
    localStorage.setItem('plumo.previewPremium.local-t', JSON.stringify({ plan: 'yearly' }));
    localStorage.setItem('masterplan2027', JSON.stringify({ set: { word: 'Bloom', sample: false,
      habits: [{ id: 'h9', name: 'Yoga', area: 'a2' }], goals: [{ id: 'g9', title: 'Save money', area: 'a5', cur: 25, target: 100, unit: '€', due: '2027-06-30', ms: [] }] },
    days: { '2025-03-02': { h: { h9: true }, jr: 'Older entry' }, '2026-12-25': { h: { h9: true }, jr: 'Old entry' } } }));
  });
  await p.reload(); await p.waitForSelector('text=Year of');
  assert(await p.getByText('Yoga').isVisible()); await tab('Goals'); assert.equal(await p.getByLabel(/, so far$/).inputValue(), '25');
  await tab('Journal'); assert(await p.getByText('Old entry').isVisible()); console.log('✓ v1 data opens in new layout');
  let s = await data(p, 'local-t');
  assert.equal(s.v, 2); assert.deepEqual(s.years, ['2025', '2026']); assert.equal(s.days['2026-12-25'].jr, 'Old entry'); assert.equal(s.days['2025-03-02'].jr, 'Older entry');
  const raw = await p.evaluate(() => [JSON.parse(localStorage.getItem('plumo.data.local-t')).days, localStorage.getItem('masterplan2027')]);
  assert.equal(raw[0], undefined, 'days no longer inside the settings blob'); assert.equal(raw[1], null, 'legacy key removed');
  console.log('✓ old {set,days} blob split on load: {v:2,set,years} + plumo.days.local-t.2025 / .2026');

  // Fresh Premium account, everything on Today switched on.
  await seed(p, { premium: true });
  await p.getByText('Skip setup').click(); await p.waitForTimeout(700);
  await p.evaluate(() => {
    const k = 'plumo.data.local-t'; const d = JSON.parse(localStorage.getItem(k));
    d.set.today = { one: true, energy: true, areas: true, calm: true, people: true };
    d.set.people = [{ id: 'p1', name: 'Mum', every: 14, last: null }];
    localStorage.setItem(k, JSON.stringify(d));
  });
  await p.reload(); await p.waitForSelector('text=Make 2027 yours');
  assert.equal(await p.getByText(/in a row/).count(), 0, 'no streak line at 0');
  await p.getByText('Move for 30 minutes').click();
  await p.getByLabel('More water').click(); await p.getByLabel('More water').click();
  await p.getByText('+ bottle 0.5 L').click(); await p.getByLabel('Less water').click();
  await p.getByLabel('More steps').click();
  await p.getByLabel('Energy 6').click(); await p.getByLabel('Money 2 of 5').click();
  await p.getByLabel('Five slow breaths').click();
  await p.getByLabel('Reached out to Mum').click(); await p.getByText('Done ✓').waitFor();
  const k = await todayKey();
  s = await data(p, 'local-t'); const d = s.days[k];
  assert.equal(d.tr.water, 3); assert.equal(d.tr.steps, 1000); assert.equal(d.en, 6); assert.equal(d.ar.a5, 2); assert(d.h.h1); assert(d.calm.c1);
  assert.equal(s.set.people[0].last, k); assert.deepEqual(s.yearKeys, [`plumo.days.local-t.${k.slice(0, 4)}`]);
  assert(await p.getByText('of 6 glasses · 0.75 of 1.5 L').isVisible()); assert.equal(await p.getByLabel('Water, in glasses').inputValue(), '3');
  assert.equal(await p.getByLabel('Steps, in steps').inputValue(), '1,000');
  assert.equal(await p.getByText(/Something logged on|in a row/).count(), 0, 'nothing to say on the first day');
  // People: tap again to undo a mistaken tap.
  await p.getByLabel('Reached out to Mum. Tap to undo').click(); await p.getByText('Reached out', { exact: true }).waitFor();
  assert.equal((await data(p, 'local-t')).set.people[0].last, null);
  console.log('✓ Today: habits, water/bottle/less, steps, energy, area rating, calm tick, people toggle + undo, streak line');

  // Week → Edit: add a habit; Customise Today from Edit keeps it; water goal.
  await tab('Week');
  await p.getByText('Add or edit habits →').click(); await p.getByText('Edit your plan', { exact: true }).waitFor();
  await p.getByPlaceholder('New habit…').click(); await p.keyboard.type('Stretch'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  await p.getByText('Customise Today', { exact: true }).click(); await p.getByText('Daily targets', { exact: true }).waitFor();
  assert.deepEqual((await data(p, 'local-t')).set.habits.map((h) => h.name).slice(-1), ['Stretch'], 'opening Customise keeps Edit changes');
  await typeIn(p, p.getByLabel('Water daily goal'), '8', { clear: true });
  await bottom(p, 'Save changes').click();
  await p.getByText('Edit your plan', { exact: true }).waitFor(); // back to where Customise was opened from
  await p.getByText('Close', { exact: true }).click(); await p.getByText(/^How (was your week|is your week going|was last week)\?$/).waitFor();
  await p.getByText('Stretch', { exact: true }).first().waitFor();
  await p.getByText('Good', { exact: true }).click();
  await p.getByRole('button', { name: /^Previous (day|week)$/ }).click(); // label bug: Week's DateNav says "day"
  await p.getByText('Back to this week', { exact: true }).waitFor(); await p.waitForTimeout(300); await p.getByText('Okay', { exact: true }).click();
  await p.getByText(/Your mood went up from Okay to Good/).waitFor(); console.log('✓ Week: Edit → add habit, Customise → water goal, Close goes back to Week; check-ins, insights');
  await p.getByText('Back to this week', { exact: true }).click();
  await p.getByText(/Talk it through/).click(); await p.getByText(/^Coaches (need their server|are on their way)$/).waitFor(); assert.equal(await p.getByRole('tab').count(), 0); console.log('✓ Week coach link opens Coach (no tab row)');
  await p.getByText('Close', { exact: true }).click(); await p.getByText(/^How (was your week|is your week going|was last week)\?$/).waitFor();

  await tab('Goals');
  await p.getByText('Clear the examples').click();
  await p.getByPlaceholder('Goal, e.g. Learn to swim').waitFor();
  await p.getByPlaceholder('Goal, e.g. Learn to swim').click(); await p.keyboard.type('Swim');
  await p.getByPlaceholder('Target (e.g. 12)').click(); await p.keyboard.type('1,5');
  await p.getByText('Add goal').click();
  await p.getByLabel('More Swim').click(); await typeIn(p, p.getByLabel(/, so far$/), '0.75', { clear: true, blur: true });
  await p.getByText(/^Details/).click(); await p.getByPlaceholder('Add a milestone…').click(); await p.keyboard.type('Lesson 1'); await p.keyboard.press('Enter');
  await typeIn(p, p.getByLabel('Word of the year'), 'Calm', { clear: true });
  s = await data(p, 'local-t');
  assert.equal(s.set.goals[0].target, 1.5); assert.equal(s.set.goals[0].cur, 0.75); assert.equal(s.set.goals[0].ms[0].t, 'Lesson 1'); assert.equal(s.set.word, 'Calm'); assert.equal(s.set.trackers[0].goal, 8);
  console.log('✓ Goals: vision word, add goal, decimals, milestones');
  await p.reload(); await p.waitForSelector('text=Year of'); await tab('Week'); await p.getByText('Stretch').first().waitFor();
  console.log('✓ survives reload');
  await done(b, errs);
});
