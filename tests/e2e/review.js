// December pop-up, snooze, year review, rollover to the next year. `node review.js <dir> free` for the free plan.
const assert = require('assert');
const lib = require('./lib');

lib.run('review', async () => {
  const premium = process.argv[3] !== 'free';
  const { b, p, errs } = await lib.start({ clock: new Date('2027-12-14T10:00:00') });
  const shot = (n) => lib.shot(p, `r-${n}${premium ? '' : '-free'}`);
  const data = async () => (await lib.data(p, 'local-t', 0)).set;
  await p.goto(lib.URL);
  await p.evaluate((premium) => {
    localStorage.clear();
    localStorage.setItem('plumo.previewAccount', JSON.stringify({ id: 'local-t', name: 'Maya', email: 't@e.st', pw: 'x', signedIn: true }));
    if (premium) localStorage.setItem('plumo.previewPremium.local-t', JSON.stringify({ plan: 'yearly' }));
    const days = {};
    const d = new Date(2027, 0, 1, 12);
    let i = 0;
    while (d < new Date(2027, 11, 5)) {
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if ((i * 7) % 10 < 7 + (d.getMonth() > 5 ? 2 : 0)) days[k] = { h: { h1: i % 3 !== 0, h2: i % 2 === 0, h3: i % 5 === 0 }, tr: { water: 5 + (i % 3), reading: 20, steps: 7000 + (i % 4) * 1000 }, en: 5 + (i % 5), jr: i % 4 === 0 ? 'note' : '', top: [] };
      d.setDate(d.getDate() + 1); i++;
    }
    const checkins = { '2027-03-01': { mood: 4 }, '2027-06-07': { mood: 5 }, '2027-09-06': { mood: 4 } };
    localStorage.setItem('plumo.data.local-t', JSON.stringify({ set: {
      year: 2027, onboarded: true, sample: false, word: 'Bloom', statement: 'Calmer and stronger', vision: { a1: 'A team of my own' }, checkins,
      habits: [{ id: 'h1', name: 'Morning stretch', area: 'a2' }, { id: 'h2', name: 'Read 20 pages', area: 'a4' }, { id: 'h3', name: 'Deep work block', area: 'a1' }],
      goals: [
        { id: 'g1', title: 'Read 24 books', area: 'a4', cur: 24, target: 24, unit: 'books', due: '2027-12-31', ms: [] },
        { id: 'g2', title: 'Run a 10K', area: 'a2', cur: 6, target: 10, unit: 'km', due: '2027-09-30', ms: [{ id: 'm1', t: 'Run 5k', d: true }] },
      ] }, days }));
  }, premium);
  await p.reload();
  await p.getByText('Year of').waitFor(); await p.waitForTimeout(500);
  assert.equal(await p.getByText('2027 is almost done.').count(), 0);
  await p.getByRole('tab', { name: 'Goals' }).click();
  await p.getByText('Opens on 15 December, when there’s a year to look back on.').waitFor();
  console.log('✓ 14 Dec: no pop-up, and Goals says the review opens on 15 December (no way in)');
  await p.clock.setSystemTime(new Date('2027-12-16T10:00:00')); await p.reload();
  await p.getByText('2027 is almost done.').waitFor(); await shot('1-prompt'); console.log('✓ pop-up appears on 16 Dec 2027');
  await p.getByText('Remind me in a week').click(); await p.waitForTimeout(700);
  assert.equal((await data()).reviews['2027'].snooze, '2027-12-23');
  await p.reload(); await p.getByText('Year of').waitFor(); await p.waitForTimeout(500);
  assert.equal(await p.getByText('2027 is almost done.').count(), 0); console.log('✓ "Remind me in a week" snoozes until 23 Dec');
  await p.clock.setSystemTime(new Date('2027-12-24T10:00:00')); await p.reload();
  await p.getByText('2027 is almost done.').waitFor(); console.log('✓ pop-up back after the week');
  await p.getByText('Start my year review').click();
  await p.getByText('Your year in numbers').waitFor(); await shot('2-review-top');
  const nums = await p.evaluate(() => document.body.innerText.match(/(\d[\d,.]*M?)\n(days you showed up|habits ticked|longest streak, in days|litres of water|pages read|steps|journal entries)/g));
  console.log('  numbers:', nums.map(s => s.replace('\n', ' ')).join(' · '));
  assert(await p.getByText('1 of 2').first().isVisible());
  if (premium) {
    await p.getByText('Month by month').waitFor(); await p.getByText(/Best: /).waitFor();
    await p.getByText(/Average energy/).waitFor(); console.log('✓ premium: months, habits, feelings shown');
  } else {
    await p.getByText('Unlock with Premium →').waitFor(); assert.equal(await p.getByText('Month by month', { exact: true }).count(), 0); console.log('✓ free: numbers + reflection, details locked');
  }
  await p.getByLabel('What are you proudest of this year?').click(); await p.keyboard.type('Reading every day');
  await p.getByLabel('2027 in one word').click(); await p.keyboard.type('Growth');
  await p.getByLabel('What do you want to carry into next year?').scrollIntoViewIfNeeded(); await shot('3-reflect');
  await p.getByText('Finish my review').click(); await p.getByText('Ready for 2028?').waitFor(); await p.waitForTimeout(700);
  let s = await data(); assert.equal(s.reviews['2027'].answers.proud, 'Reading every day'); assert.equal(s.reviews['2027'].word, 'Growth'); assert(s.reviews['2027'].done); assert.equal(s.reviews['2027'].goals.length, 2);
  await shot('4-ready'); console.log('✓ answers saved, review done, goals snapshot kept');
  await p.getByText('Plan 2028').click(); await p.getByText('Hello, 2028.').waitFor(); await shot('5-newyear');
  await p.getByText('Let’s begin').click(); await p.getByText('Your word for 2028').waitFor();
  await p.getByPlaceholder('Type a word').click(); await p.keyboard.type('Steady');
  await p.getByText('Continue').click(); await p.getByText('Your life areas').waitFor();
  await p.getByText('Continue').click(); await p.getByText('3 of 3 chosen').or(p.getByText('3 chosen')).first().waitFor(); console.log('✓ new year keeps habits ticked');
  await p.getByText('Continue').click(); await p.getByText('Carry over · 6 of 10 km').waitFor();
  assert.equal(await p.getByText('Read 24 books', { exact: true }).count(), 1); // finished goal is not a carry-over, still in ideas
  assert.equal(await p.getByText(/Carry over · 24/).count(), 0);
  await p.getByText('Run a 10K', { exact: true }).click(); await shot('6-carry'); console.log('✓ unfinished goal offered as carry-over, finished one not');
  await p.getByText('Continue').click(); await p.getByText('Your Today page').waitFor(); await p.getByText('Continue').click(); await p.getByText('Start 2028').click();
  await p.getByText('Year of').waitFor(); await p.waitForTimeout(700);
  s = await data();
  const all = await lib.data(p, 'local-t', 0);
  assert.deepEqual(all.yearKeys, ['plumo.days.local-t.2027']); assert(Object.keys(all.days).length > 200, 'year of days kept');
  assert.equal(s.year, 2028); assert.equal(s.word, 'Steady'); assert.equal(s.statement, ''); assert.equal(s.goals.length, 1);
  assert.equal(s.goals[0].cur, 6); assert.equal(s.goals[0].due, '2028-12-31'); assert.equal(s.goals[0].ms.length, 1);
  assert.equal(s.reviews['2027'].answers.proud, 'Reading every day');
  assert(await p.getByText('17 days until 2028').isVisible() || await p.getByText(/days until 2028/).isVisible());
  await shot('7-today'); console.log('✓ rolled over to 2028: new word, goal carried with progress, 2027 review kept');
  assert.equal(await p.getByText('2028 is almost done.').count(), 0);
  await p.getByRole('tab', { name: 'Goals' }).click(); await p.getByText('2028 in review').waitFor(); console.log('✓ Goals shows 2028 in review link, no pop-up');
  await p.getByText('Look back at 2027 →').click(); await p.getByText('What you planned for 2027').waitFor(); await p.getByText('Calmer and stronger').waitFor();
  await p.getByText('Milestones reached: Run 5k').waitFor(); await p.getByText('A team of my own').waitFor(); await shot('8-lookback'); console.log('✓ looking back at 2027: its statement, visions and milestones are still there');
  await lib.done(b, errs);
});
