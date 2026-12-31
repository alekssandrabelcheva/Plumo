const { chromium } = require('playwright');
const assert = require('assert');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 375, height: 780 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  const data = async () => { await p.waitForTimeout(600); return p.evaluate(() => JSON.parse(localStorage.getItem('plumo.data.local-t')).set); };
  await p.goto('http://localhost:8090/');
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('plumo.previewAccount', JSON.stringify({ id: 'local-t', name: 'T', email: 't@e.st', pw: 'x', signedIn: true }));
    localStorage.setItem('plumo.previewPremium.local-t', JSON.stringify({ plan: 'yearly' }));
    localStorage.setItem('plumo.data.local-t', JSON.stringify({ set: { year: 2027, onboarded: true, sample: false, word: 'Bloom',
      habits: [{ id: 'h1', name: 'Stretch', area: 'a2' }, { id: 'h2', name: 'Read', area: 'a4' }],
      goals: [{ id: 'g1', title: 'Swim', area: 'a2', cur: 2, target: 10, unit: 'lessons', due: '2027-12-31', ms: [{ id: 'm1', t: 'Buy goggles', d: false }] }, { id: 'g2', title: 'Save', area: 'a5', cur: 0, target: 5, unit: 'k', due: '2027-12-31', ms: [] }],
      people: [{ id: 'p1', name: 'Mum', every: 7, last: null }], today: { one: true, energy: true, areas: false, calm: false, people: true } }, days: {} }));
  });
  await p.reload(); await p.getByText('Year of').waitFor();
  await p.getByLabel('Add and edit habits, goals and targets').click(); await p.getByText('Edit your plan').waitFor();
  await p.getByLabel('Remove Stretch').click();
  await p.getByText('“Stretch” removed').waitFor(); await p.screenshot({ path: process.argv[2] + '/rm-bar.png' });
  assert.deepEqual((await data()).habits.map(h => h.name), ['Read']); console.log('✓ one tap removes a habit, Undo bar shows');
  await p.getByLabel('Undo').click();
  assert.deepEqual((await data()).habits.map(h => h.name), ['Stretch', 'Read']); assert.equal(await p.getByText('“Stretch” removed').count(), 0); console.log('✓ Undo brings it back, in the same place');
  await p.getByLabel('Remove Save').click(); await p.getByText('“Save” removed').waitFor();
  await p.waitForTimeout(5300); assert.equal(await p.getByText('“Save” removed').count(), 0);
  assert.deepEqual((await data()).goals.map(g => g.title), ['Swim']); console.log('✓ bar disappears after 5 s, removal kept');
  await p.getByLabel('Remove Read').click(); await p.getByText('“Read” removed').waitFor();
  await p.getByLabel('Habit name').first().click(); await p.keyboard.type('!');
  assert.equal(await p.getByText('“Read” removed').count(), 0); console.log('✓ another edit ends the undo (no lost edits)');
  await p.getByText('Close').click();
  await p.getByRole('tab', { name: 'Goals' }).click();
  await p.getByText(/Details · milestones/).click();
  await p.getByLabel('Remove Buy goggles').click(); await p.getByText('Milestone removed').waitFor();
  assert.equal((await data()).goals[0].ms.length, 0); await p.getByLabel('Undo').click(); assert.equal((await data()).goals[0].ms.length, 1); console.log('✓ milestone remove + undo');
  await p.getByLabel('Remove Swim').click(); await p.getByText('“Swim” removed').waitFor(); assert.equal((await data()).goals.length, 0);
  await p.getByLabel('Undo').click(); const g = (await data()).goals[0]; assert.equal(g.cur, 2); assert.equal(g.ms.length, 1); console.log('✓ goal remove + undo keeps progress and milestones');
  await p.getByRole('tab', { name: 'Today' }).click();
  await p.getByLabel('Remove Mum').click(); await p.getByText('Mum removed').waitFor(); assert.equal((await data()).people.length, 0); console.log('✓ people remove on Today');
  await p.reload(); await p.getByText('Year of').waitFor(); const s = await data();
  assert.deepEqual([s.habits.length, s.goals.length, s.people.length], [1, 1, 0]); console.log('✓ survives reload');
  console.log(errs.length ? 'ERRORS ' + errs.join('\n') : 'no console errors');
  await b.close();
})().catch(e => { console.error('FAIL', e.message.split('\n')[0]); process.exit(1); });
