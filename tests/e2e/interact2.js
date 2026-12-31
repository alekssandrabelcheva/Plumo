const { chromium } = require('playwright');
const assert = require('assert');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 360, height: 780 }, timezoneId: 'Europe/Athens' })).newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  const tab = async (t) => { await p.getByRole('tab', { name: t }).click(); await p.waitForTimeout(250); };
  const blob = () => p.evaluate(() => JSON.parse(localStorage.getItem('plumo.data.local-t') || 'null'));
  const typeInto = async (loc, txt) => { await loc.click(); await p.keyboard.press('Control+A'); await p.keyboard.type(txt); await loc.blur(); };

  await p.goto('http://localhost:8090/');
  await p.evaluate(() => { localStorage.setItem('plumo.previewAccount', JSON.stringify({ id: 'local-t', name: 'Test', email: 't@e.st', pw: 'x', signedIn: true })); localStorage.setItem('plumo.previewPremium.local-t', JSON.stringify({ plan: 'yearly' })); }); await p.evaluate(() => localStorage.setItem('masterplan2027', JSON.stringify({ set: { word: 'Bloom', sample: false,
    habits: [{ id: 'h9', name: 'Yoga', area: 'a2' }], goals: [{ id: 'g9', title: 'Save money', area: 'a5', cur: 25, target: 100, unit: '€', due: '2027-06-30', ms: [] }] },
    days: { '2026-12-25': { h: { h9: true }, jr: 'Old entry' } } })));
  await p.reload(); await p.waitForSelector('text=Year of');
  assert(await p.getByText('Yoga').isVisible()); await tab('Goals'); assert.equal(await p.getByLabel('Current').inputValue(), '25');
  await tab('Journal'); assert(await p.getByText('Old entry').isVisible()); console.log('✓ v1 data opens in new layout');

  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('plumo.previewAccount', JSON.stringify({ id: 'local-t', name: 'Test', email: 't@e.st', pw: 'x', signedIn: true })); localStorage.setItem('plumo.previewPremium.local-t', JSON.stringify({ plan: 'yearly' })); }); await p.reload(); await p.getByText('Skip setup').click(); await p.waitForTimeout(700); await p.evaluate(() => { const k = 'plumo.data.local-t'; const d = JSON.parse(localStorage.getItem(k)); d.set.today = { one: true, energy: true, areas: true, calm: true, people: true }; localStorage.setItem(k, JSON.stringify(d)); }); await p.reload(); await p.waitForSelector('text=Make 2027 yours');
  await p.getByText('Move for 30 minutes').click();
  await p.getByLabel('Add 1 glasses').click(); await p.getByLabel('Add 1 glasses').click();
  await p.getByText('+ bottle 0.5 L').click(); await p.getByLabel('Remove 1 glasses').click();
  await p.getByLabel('Add 1,000 steps').click();
  await p.getByLabel('Energy 6').click(); await p.getByLabel('Money 2 of 5').click();
  await p.getByPlaceholder('Add someone…').fill('Mum'); await p.getByText('every 14 days').click(); await p.getByText('Add', { exact: true }).click();
  await p.waitForTimeout(600);
  let s = await blob(); const d = Object.values(s.days)[0];
  assert.equal(d.tr.water, 3); assert.equal(d.tr.steps, 1000); assert.equal(d.en, 6); assert.equal(d.ar.a5, 2); assert(d.h.h1); assert.equal(s.set.people[0].every, 14);
  assert(await p.getByText('3 of 6 glasses · 0.75 of 1.5 L').isVisible());
  console.log('✓ Today: habits, water/bottle/undo, steps, energy, areas, people');

  await tab('Week');
  await p.getByText('Add or edit habits →').click();
  await p.getByPlaceholder(/New habit/).click(); await p.keyboard.type('Stretch'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await typeInto(p.getByLabel('Water goal'), '8');
  await p.getByText('Close').click(); await p.getByText('How was your week?').waitFor(); console.log('  habits now:', (await blob()).set.habits.map(h => h.name).join(', '));
  await p.getByText('Stretch', { exact: true }).first().waitFor();
  await p.getByText('Good', { exact: true }).click();
  await p.getByLabel('Previous').click(); await p.getByText('Okay', { exact: true }).click();
  await p.getByText(/Your mood went up from Okay to Good/).waitFor(); console.log('✓ Week: add habit, check-ins, insights');
  await p.getByText('This week', { exact: true }).click();
  await p.getByText(/Talk it through/).click(); await p.getByText('Almost ready').waitFor(); console.log('✓ Week coach link opens Coach');
  await p.getByText('Close').click(); await p.getByText('How was your week?').waitFor();

  await tab('Goals');
  await p.getByText('Clear the examples').click();
  await p.getByText('New goal').waitFor();
  await p.getByPlaceholder(/Goal, e.g./).fill('Swim'); await p.getByPlaceholder('Target (e.g. 12)').fill('1,5');
  await p.getByText('Add goal').click();
  await p.getByLabel('Increase').click(); await typeInto(p.getByLabel('Current'), '0.75');
  await p.getByText(/^Details/).click(); await p.getByPlaceholder('Add a milestone…').click(); await p.keyboard.type('Lesson 1'); console.log('  active:', await p.evaluate(() => [document.activeElement.placeholder, document.activeElement.value])); await p.keyboard.press('Enter');
  await p.waitForTimeout(400); console.log('  goal now:', JSON.stringify((await blob()).set.goals), await p.getByPlaceholder('Add a milestone…').count());
  await p.getByPlaceholder('Bloom').fill('Calm');
  await p.waitForTimeout(600); s = await blob();
  assert.equal(s.set.goals[0].target, 1.5); assert.equal(s.set.goals[0].cur, 0.75); assert.equal(s.set.goals[0].ms[0].t, 'Lesson 1'); assert.equal(s.set.word, 'Calm'); assert.equal(s.set.trackers[0].goal, 8);
  console.log('✓ Goals: vision, add goal, decimals, milestones');
  await p.reload(); await p.waitForSelector('text=Year of'); await tab('Week'); await p.getByText('Stretch').first().waitFor();
  console.log('✓ survives reload'); console.log(errs.length ? 'ERRORS ' + errs.join('\n') : 'no console errors');
  await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
