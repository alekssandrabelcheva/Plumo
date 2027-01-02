// When a habit is planned: every day, some days, times a week, and a pause. Set in Edit, followed by Today,
// the + sheet, Week and Year. The clock is Saturday 9 January 2027.
const assert = require('assert');
const { EDIT, start, seed, data, typeIn, has, bottom, shot, done, run } = require('./lib');

run('plan', async () => {
  const { b, p, errs } = await start({ timezoneId: 'Europe/Athens', clock: new Date('2027-01-09T10:00:00+02:00') });
  const D = (i) => `2027-01-${String(4 + i).padStart(2, '0')}`; // 0 = Monday 4 January
  const set = { year: 2027, onboarded: true, sample: false, goals: [], people: [], word: 'Calm',
    habits: [{ id: 'h1', name: 'Stretch', area: 'a2' }, { id: 'h2', name: 'Strength', area: '' }, { id: 'h3', name: 'Run', area: '' }] };
  const days = Object.fromEntries([['h1', 'h2', 'h3'], ['h1'], ['h2', 'h3'], ['h1'], ['h1', 'h2']].map((h, i) => [D(i), { h: Object.fromEntries(h.map((x) => [x, true])) }]));
  days['2026-12-29'] = { h: { h1: true, h3: true } };
  await seed(p, { premium: true, set, days });
  const habits = async () => Object.fromEntries((await data(p, 'local-t')).set.habits.map((h) => [h.name, h]));
  const edit = async () => { await p.getByRole('button', { name: EDIT }).click(); await p.getByText('Edit your plan', { exact: true }).waitFor(); };
  const openPlan = (n) => p.getByRole('button', { name: new RegExp(`Change when ${n} is planned`) }).click();
  const chip = (n) => p.getByRole('button', { name: n, exact: true }).click();
  const save = async () => { await bottom(p, 'Save changes').click(); await p.getByText('Changes saved').waitFor(); };
  const tab = (n) => p.getByRole('tab', { name: n, exact: true }).click();
  const box = (n) => p.getByRole('checkbox', { name: n, exact: true });

  await box('Run').waitFor(); assert(await has(p, '0 of 3'));
  // Edit: one quiet line per habit; choosing and choosing back leaves nothing to save.
  await edit(); assert.equal(await p.getByText('Every day', { exact: true }).count(), 2); assert(await has(p, 'Every day · Health & wellness'));
  await openPlan('Run'); await chip('Times a week'); await bottom(p, 'Save changes').waitFor(); await chip('Every day'); await bottom(p, 'Done').waitFor();
  await chip('Times a week'); await p.getByRole('button', { name: 'More times' }).click(); await has(p, '4 times a week'); await p.getByRole('button', { name: 'Fewer times' }).click();
  await shot(p, 'plan-edit-times');
  await openPlan('Strength'); await chip('Some days');
  for (const n of ['Monday', 'Wednesday', 'Friday']) await box(n).click(); // the last one can't be switched off
  assert.equal(await box('Friday').getAttribute('aria-checked'), 'true'); await box('Monday').click(); await box('Wednesday').click();
  await shot(p, 'plan-edit-days'); assert(await p.getByText('Mon, Wed, Fri', { exact: true }).isVisible());
  await save();
  let h = await habits();
  assert.deepEqual(h.Run.plan, { [D(5)]: { kind: 'times', days: [0, 2, 4], n: 3, off: false } }); assert.deepEqual(h.Strength.plan[D(5)].days, [0, 2, 4]); assert(!('plan' in h.Stretch));
  console.log('✓ Edit: every day, some days, times a week; changing back saves nothing');

  // Today: Strength isn't for Saturday; Run says where the week stands.
  assert.equal(await box('Strength').count(), 0); assert(await has(p, '0 of 2')); assert(await has(p, '2 of 3 this week'));
  await p.getByRole('button', { name: /^Add: / }).click(); await p.getByText('0 of 2 done today').click(); assert.equal(await box('Strength').count(), 0);
  await box('Run').last().click(); await p.keyboard.press('Escape'); await p.getByRole('button', { name: /close/i }).first().click().catch(() => {});
  await p.getByText('3 of 3, done for the week').waitFor(); await shot(p, 'plan-today');
  console.log('✓ Today and the + sheet show only what is planned; times a week counts up');

  // Week: dots for days off, which can still be ticked; the week before keeps its old rule.
  await tab('Week');
  assert(await has(p, '3 of 3 planned days')); assert(await has(p, '3 of 3, done for the week')); assert.equal(await p.getByText(/in a row/).count(), 0);
  const tue = box('Strength, Saturday, 9 Jan, not planned'); await tue.click(); await box('Strength, Saturday, 9 Jan').waitFor(); assert(await has(p, '3 of 3 planned days')); await shot(p, 'plan-week', true);
  await box('Strength, Saturday, 9 Jan').click();
  await p.getByRole('button', { name: 'Previous week' }).click(); assert(await has(p, '1 of 6 planned days'), 'last week is still judged as every day');
  await p.getByText('Back to this week', { exact: true }).first().click();
  console.log('✓ Week: planned days, extra days, and earlier weeks unchanged');

  // Sunday: Run has left Today, and is back on Monday.
  const go = async (k) => { await p.clock.setSystemTime(new Date(`${k}T10:00:00+02:00`)); await p.reload(); await box('Stretch').waitFor(); };
  await go(D(6)); assert.equal(await box('Run').count(), 0); await go(D(7)); assert.equal(await box('Run').count(), 1); assert(await has(p, '0 of 3 this week')); assert.equal(await box('Strength').count(), 1);
  console.log('✓ done for the week: gone the next day, back on Monday');

  // Pause and start again.
  await edit(); await openPlan('Run'); await p.getByRole('button', { name: 'Pause: Run' }).click(); await p.getByText(/^Paused\. It’s off your Today page/).waitFor(); await shot(p, 'plan-paused'); await save();
  assert.equal(await box('Run').count(), 0); await tab('Week'); assert(await has(p, 'Paused')); await shot(p, 'plan-week-paused', true);
  await go(D(9)); await edit(); await openPlan('Run'); await p.getByRole('button', { name: 'Start again: Run' }).click(); await save();
  await box('Run').waitFor(); h = await habits(); assert.deepEqual(Object.values(h.Run.plan).map((x) => [x.kind, x.off]), [['times', false], ['times', true], ['times', false]]);
  assert.equal(Object.values((await data(p, 'local-t')).days).filter((d) => d.h && d.h.h3).length, 4, 'every tick kept');
  console.log('✓ pause takes it off Today and keeps the history; start again brings it back');

  // Everything paused: Today says so calmly.
  await edit(); for (const n of ['Stretch', 'Strength', 'Run']) { await openPlan(n); await p.getByRole('button', { name: `Pause: ${n}` }).click(); } await save();
  await p.getByText('No habits planned for today.', { exact: true }).waitFor();
  await tab('Week'); await p.getByRole('tab', { name: 'Whole year' }).click(); await p.getByText(/All habits done on/).first().waitFor();
  console.log('✓ nothing planned: a quiet line, and the year still opens');
  await done(b, errs);
});
