// Days are stored per year (plumo.days.<uid>.<year>), settings in plumo.data.<uid> = {v:2,set,years};
// unchanged years aren't rewritten; unreadable data shows a calm error with Try again and is never overwritten.
const assert = require('assert');
const { start, seed, data, has, shot, done, run } = require('./lib');

run('storage', async () => {
  const { b, p, errs } = await start({ clock: new Date('2027-03-10T10:00:00') });
  const set = { year: 2027, onboarded: true, sample: false, word: 'Bloom', habits: [{ id: 'h1', name: 'Stretch', area: 'a2' }, { id: 'h2', name: 'Walk', area: '' }], goals: [] };
  const y2026 = { '2026-06-01': { h: { h1: true }, jr: 'June entry' } };
  const y2027 = { '2027-03-09': { h: { h1: true }, top: [{ t: 'Yesterday thing', d: false }] } };
  const ls = (k) => p.evaluate((k) => localStorage.getItem(k), k);

  await seed(p, { raw: JSON.stringify({ v: 2, set, years: ['2026', '2027'] }) });
  await p.evaluate(([a, c]) => { localStorage.setItem('plumo.days.local-t.2026', a); localStorage.setItem('plumo.days.local-t.2027', c); }, [JSON.stringify(y2026), JSON.stringify(y2027)]);
  await p.reload(); await p.getByText('Year of').waitFor();
  // Started 1 Jun 2026; 3–8 Mar are empty: after a longer gap nothing nags, and no count says how few days there were.
  assert(!(await has(p, /Fill (it|them) in/))); assert.equal(await p.getByText(/Something logged on/).count(), 0);
  await p.getByRole('button', { name: 'Previous day' }).click();
  assert.equal(await p.getByLabel('The one thing that mattered today').inputValue(), 'Yesterday thing');
  await p.getByText('Back to today', { exact: true }).click();
  console.log('✓ v2 layout loads days from the per-year keys');

  await p.getByLabel('Walk').click();
  let d = await data(p, 'local-t');
  assert.deepEqual(d.years, ['2026', '2027']); assert.equal(d.days['2027-03-10'].h.h2, true); assert.equal(d.days['2026-06-01'].jr, 'June entry');
  assert.equal(JSON.parse(await ls('plumo.days.local-t.2027'))['2027-03-10'].h.h2, true);
  assert.equal(JSON.parse(await ls('plumo.data.local-t')).days, undefined);
  console.log('✓ a tick saves into plumo.days.local-t.2027; settings blob has {v:2,set,years}, no days');

  // A year that didn't change isn't rewritten.
  await p.evaluate(() => { const k = 'plumo.days.local-t.2026'; localStorage.setItem(k, JSON.stringify(JSON.parse(localStorage.getItem(k)), null, 2)); });
  const pretty = await ls('plumo.days.local-t.2026');
  await p.getByLabel('Stretch').click(); await data(p, 'local-t');
  assert.equal(await ls('plumo.days.local-t.2026'), pretty, '2026 left alone');
  assert.equal(JSON.parse(await ls('plumo.days.local-t.2027'))['2027-03-10'].h.h1, true);
  console.log('✓ unchanged years are not rewritten');

  // Unreadable settings: calm error, Try again, nothing overwritten.
  await p.evaluate(() => localStorage.setItem('plumo.data.local-t', '{"v":2,"set":{bad json'));
  await p.reload();
  await p.getByText('Your planner couldn’t be opened just now.').waitFor(); await shot(p, 'storage-error');
  assert(await has(p, 'Nothing has been changed or lost. Try again, or restart the app.'));
  await p.waitForTimeout(1200);
  assert.equal(await ls('plumo.data.local-t'), '{"v":2,"set":{bad json'); assert.equal(await ls('plumo.days.local-t.2026'), pretty);
  await p.getByRole('button', { name: 'Try again' }).click(); await p.waitForTimeout(500);
  await p.getByText('Your planner couldn’t be opened just now.').waitFor();
  assert.equal(await ls('plumo.data.local-t'), '{"v":2,"set":{bad json');
  console.log('✓ unreadable settings: error screen, Try again keeps trying, data never overwritten');
  await p.evaluate((s) => localStorage.setItem('plumo.data.local-t', JSON.stringify({ v: 2, set: s, years: ['2026', '2027'] })), set);
  await p.getByRole('button', { name: 'Try again' }).click(); await p.getByText('Year of').waitFor();
  assert.equal(await p.getByLabel('Stretch').getAttribute('aria-checked'), 'true');
  console.log('✓ once readable again, Try again opens the planner with its days');

  // Unreadable year of days: same screen, that year's data is not overwritten.
  await p.evaluate(() => localStorage.setItem('plumo.days.local-t.2026', 'nope{'));
  await p.reload(); await p.getByText('Your planner couldn’t be opened just now.').waitFor(); await p.waitForTimeout(1200);
  assert.equal(await ls('plumo.days.local-t.2026'), 'nope{');
  console.log('✓ unreadable year of days: error screen, not overwritten');
  await done(b, errs);
});
