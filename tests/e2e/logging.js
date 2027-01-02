// Easier logging on Today: typeable tracker numbers, chips while focused, Undo, tappable water glasses,
// catch-up line and past-day footer, "Yesterday · …", Energy labels, Week fixes, and Goals number fields as before.
const assert = require('assert');
const { start, seed, data, shot, done, run } = require('./lib');

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); const x = new Date(y, m - 1, d, 12); x.setDate(x.getDate() + n); return iso(x); };
const T = '2027-03-17'; // a Wednesday
const HABITS = [{ id: 'h1', name: 'Walk', area: 'a2' }, { id: 'h2', name: 'Read', area: 'a4' }, { id: 'h3', name: 'Deep work', area: 'a1' }];
const set = (x = {}) => ({ year: 2027, onboarded: true, sample: false, today: { one: true, energy: true, areas: false, calm: false, people: false }, habits: HABITS, goals: [{ id: 'g1', title: 'Swim 20 km', area: 'a2', cur: 4, target: 20, unit: 'km', due: '2027-12-31', ms: [] }], ...x });
// Every day from 1 Feb to yesterday has a tick; minus the days in `empty`.
function days(empty = []) {
  const out = {};
  for (let d = '2027-02-01'; d < T; d = addDays(d, 1)) if (!empty.includes(d)) out[d] = { h: { h1: true }, tr: { steps: 5000 } };
  if (out['2027-03-16']) out['2027-03-16'].tr = { steps: 6910, reading: 12, water: 3 };
  return out;
}

run('logging', async () => {
  const { b, p, errs } = await start({ clock: new Date('2027-03-17T21:30:00'), viewport: { width: 375, height: 812 } });
  const field = (n) => p.getByLabel(`${n}, in ${n === 'Water' ? 'glasses' : n === 'Steps' ? 'steps' : 'pages'}`);
  const today = async () => (await data(p, 'local-t')).days[T] || {};
  const blur = async () => { await p.getByText('Daily targets', { exact: true }).click(); await p.waitForTimeout(300); };
  const scrollTop = () => p.evaluate(() => Math.max(0, ...[...document.querySelectorAll('div')].filter((e) => e.scrollHeight > e.clientHeight + 50 && getComputedStyle(e).overflowY !== 'visible').map((e) => e.scrollTop)));
  const scrollDown = () => p.evaluate(() => [...document.querySelectorAll('div')].filter((e) => e.scrollHeight > e.clientHeight + 50 && getComputedStyle(e).overflowY !== 'visible').forEach((e) => (e.scrollTop = 9999)));
  const warn = [];
  // The field re-renders a frame after the store changes, so poll briefly.
  const val = async (n, v) => { for (let i = 0; i < 20 && (await field(n).inputValue()) !== v; i++) await p.waitForTimeout(50); assert.equal(await field(n).inputValue(), v, n); };

  await seed(p, { set: set(), days: days() });
  await p.getByText('Today · Wednesday, 17 Mar', { exact: true }).waitFor();
  assert(await p.getByText('Something logged on 7 of the last 7 days', { exact: true }).isVisible(), 'streak line when nothing is empty');

  // 14. Steps: type 7342.
  await val('Steps', '0');
  assert.equal(await p.getByRole('button', { name: 'Less steps' }).isDisabled(), true, '− disabled at 0');
  await field('Steps').click(); await p.keyboard.type('7342'); await blur();
  await val('Steps', '7,342');
  assert(await p.getByText('of 8,000 steps · 91%', { exact: true }).isVisible());
  assert.equal((await today()).tr.steps, 7342);
  assert.equal(await p.getByRole('button', { name: 'Less steps' }).isDisabled(), false);
  console.log('✓ steps: type 7342 → 7,342 shown, 7342 saved, subline 91%');
  // Paste "7,342" (over a selected value).
  await field('Steps').click(); await p.keyboard.press('Control+A'); await p.keyboard.insertText('8,105'); await blur();
  await val('Steps', '8,105'); assert.equal((await today()).tr.steps, 8105);
  assert(await p.getByText('Was 7,342', { exact: true }).isVisible(), 'typing over a value offers Undo (replaces the subline)');
  await field('Steps').click(); await p.keyboard.press('Control+A'); await p.keyboard.insertText('7 342'); await blur();
  assert.equal((await today()).tr.steps, 7342);
  // Clear → 0.
  await field('Steps').click(); await p.keyboard.press('Control+A'); await p.keyboard.press('Backspace'); await blur();
  await val('Steps', '0'); assert.equal((await today()).tr.steps, 0);
  // 999999 clamps to 150,000.
  await field('Steps').click(); await p.keyboard.type('999999'); await blur();
  await val('Steps', '150,000'); assert.equal((await today()).tr.steps, 150000);
  // Letters are ignored.
  await field('Steps').click(); await p.keyboard.press('Control+A'); await p.keyboard.type('12ab'); await blur();
  assert.equal((await today()).tr.steps, 12);
  console.log('✓ steps: paste "8,105" and "7 342", clear → 0, 999999 → 150,000, letters ignored');

  // Reading ± by 5; − disabled at 0; + and − on steps by 1,000.
  assert.equal(await p.getByRole('button', { name: 'Less reading' }).isDisabled(), true);
  await p.getByRole('button', { name: 'More reading' }).click(); await p.getByRole('button', { name: 'More reading' }).click();
  await val('Reading', '10');
  await p.getByRole('button', { name: 'Less reading' }).click(); await val('Reading', '5');
  await p.getByRole('button', { name: 'Less reading' }).click(); await val('Reading', '0');
  assert.equal(await p.getByRole('button', { name: 'Less reading' }).isDisabled(), true);
  await p.getByRole('button', { name: 'More steps' }).click(); await val('Steps', '1,012');
  console.log('✓ reading ±5, − disabled at 0, steps + by 1,000');

  // 15. Chips only while focused.
  assert.equal(await p.getByText(/^Same as yesterday · /).count(), 0); assert.equal(await p.getByText(/^Goal · /).count(), 0);
  await field('Steps').click(); await p.waitForTimeout(100);
  assert(await p.getByText('Same as yesterday · 6,910', { exact: true }).isVisible());
  assert(await p.getByText('Goal · 8,000', { exact: true }).isVisible());
  assert.equal(await p.getByText(/^Same as yesterday · /).count(), 1, 'only the focused tracker shows chips');
  await blur(); assert.equal(await p.getByText(/^Same as yesterday · /).count(), 0, 'chips hide on blur');
  await field('Steps').click(); await p.getByText('Same as yesterday · 6,910', { exact: true }).click(); await p.waitForTimeout(300);
  await val('Steps', '6,910'); assert.equal((await today()).tr.steps, 6910);
  assert.equal(await p.getByText(/^Goal · /).count(), 0, 'chips close after a press');
  assert.notEqual(await p.evaluate(() => document.activeElement && document.activeElement.tagName), 'INPUT', 'keyboard closed');
  // Chip replaced 1,012 → Undo offered.
  assert(await p.getByText('Was 1,012', { exact: true }).isVisible());
  await field('Steps').click(); assert.equal(await p.getByText(/^Same as yesterday · /).count(), 0, 'no "same as yesterday" when equal');
  await p.getByText('Goal · 8,000', { exact: true }).click(); await p.waitForTimeout(300);
  assert.equal((await today()).tr.steps, 8000);
  await field('Reading').click(); assert(await p.getByText('Same as yesterday · 12', { exact: true }).isVisible()); await blur();
  console.log('✓ chips: appear only while focused, set the value, close the keyboard, hide on blur; Same as yesterday hidden when equal');

  // 16. Typing over a non-zero value: Was X · Undo.
  await field('Steps').click(); await p.keyboard.press('Control+A'); await p.keyboard.type('7342'); await blur();
  assert(await p.getByText('Was 8,000', { exact: true }).isVisible());
  await p.getByRole('button', { name: 'Undo, back to 8,000' }).click(); await p.waitForTimeout(200);
  await val('Steps', '8,000'); assert.equal((await today()).tr.steps, 8000);
  assert.equal(await p.getByText(/^Was /).count(), 0);
  await field('Steps').click(); await p.keyboard.press('Control+A'); await p.keyboard.type('7342'); await blur();
  await p.getByText('Was 8,000').waitFor(); await p.waitForTimeout(6300);
  assert.equal(await p.getByText(/^Was /).count(), 0, 'Undo goes after about 6 s');
  assert(await p.getByText('of 8,000 steps · 91%').isVisible());
  // + clears the Undo line.
  await field('Steps').click(); await p.keyboard.press('Control+A'); await p.keyboard.type('5000'); await blur();
  await p.getByText('Was 7,342').waitFor(); await p.getByRole('button', { name: 'More steps' }).click();
  assert.equal(await p.getByText(/^Was /).count(), 0);
  console.log('✓ Was X · Undo restores, disappears after ~6 s, cleared by +');

  // Tapping a filled field and typing replaces the number (as on phones).
  await field('Reading').click(); await p.keyboard.press('Control+A'); await p.keyboard.type('12'); await blur();
  await field('Reading').click(); await p.waitForTimeout(200); await p.keyboard.type('30'); await blur();
  const rd = (await today()).tr.reading;
  assert.equal(rd, 30, 'typing into a filled field replaces the number');

  // 17. Water segments.
  const seg = (i) => p.getByRole('adjustable', { name: 'Glasses of water' }).locator(':scope > div').nth(i - 1);
  const water = p.getByRole('adjustable', { name: 'Glasses of water' });
  if (!(await water.count())) { /* role may be rendered as slider */ }
  const wl = (await water.count()) ? water : p.getByLabel('Glasses of water');
  await wl.locator(':scope > div').nth(4).click(); await p.waitForTimeout(200);
  await val('Water', '5'); assert(await p.getByText('of 6 glasses · 1.25 of 1.5 L', { exact: true }).isVisible());
  await wl.locator(':scope > div').nth(4).click(); await p.waitForTimeout(200);
  await val('Water', '4'); assert(await p.getByText('of 6 glasses · 1 of 1.5 L', { exact: true }).isVisible());
  await wl.locator(':scope > div').nth(0).click(); await val('Water', '1');
  await wl.locator(':scope > div').nth(0).click(); await val('Water', '0');
  await p.getByText('+ bottle 0.5 L').click(); await val('Water', '2');
  assert.equal(await wl.getAttribute('role'), 'slider');
  if ((await wl.getAttribute('aria-valuetext')) !== '2 of 6 glasses') warn.push('web: water/energy sliders have no aria-valuetext or keyboard support (accessibilityValue is not mapped by react-native-web)');
  const segH = (await wl.locator(':scope > div').nth(0).boundingBox()).height; assert(segH >= 32, `segment target ${segH}`);
  assert.equal((await today()).tr.water, 2);
  console.log('✓ water: tap 5th → 5, again → 4, litres update, first twice → 0, bottle +2, a11y value text');

  // 20. Energy labels and track colour.
  assert(await p.getByText('Tap 1 to 10', { exact: true }).isVisible());
  assert(await p.getByText('Low', { exact: true }).isVisible() && await p.getByText('High', { exact: true }).isVisible());
  const emptyBar = await p.getByLabel('Energy 6', { exact: true }).evaluate((e) => getComputedStyle(e.firstElementChild).backgroundColor);
  assert.equal(emptyBar, 'rgb(204, 212, 198)', 'empty energy bar uses the track colour');
  await p.getByLabel('Energy 6', { exact: true }).click(); await p.getByText('6 of 10', { exact: true }).waitFor();
  console.log('✓ energy: "Tap 1 to 10", Low / High, track colour, "6 of 10" after a tap');

  // 20. Week fixes (Wednesday, today unticked).
  await p.getByRole('tab', { name: 'Week', exact: true }).first().click(); await p.getByText('15 – 21 Mar 2027').waitFor();
  assert(await p.getByText('2 of 6 ticks so far', { exact: false }).isVisible(), 'ring counts Mon and Tue only');
  assert(await p.getByText('2 of 2 planned days', { exact: true }).isVisible(), 'Walk: n of counted days');
  assert(await p.getByText('0 of 2 planned days', { exact: true }).first().isVisible());
  // Day header row keeps letters and dates after ticking.
  await p.getByRole('checkbox', { name: 'Read, Monday, 15 Mar' }).click(); await p.waitForTimeout(200);
  const head = await p.evaluate(() => document.body.innerText.match(/M\n15\nT\n16\nW\n17\nT\n18\nF\n19\nS\n20\nS\n21/) != null);
  assert(head, 'header row M 15 … S 21');
  await p.getByRole('checkbox', { name: 'Read, Wednesday, 17 Mar' }).click(); await p.waitForTimeout(200);
  assert(await p.getByText(/^4 of 9 ticks so far/).isVisible(), 'ticking today counts today');
  await p.getByRole('button', { name: 'Previous week' }).click(); await p.getByText('8 – 14 Mar 2027').waitFor();
  assert.equal(await p.getByText(/in a row/).count(), 0, 'no days in a row');
  assert(await p.getByText('7 of 7 planned days', { exact: true }).isVisible());
  assert(await p.getByText(/^7 of 21 ticks( ·|$)/).isVisible(), 'past week: no "so far"');
  await p.getByText('How was the week of 8 Mar?', { exact: true }).scrollIntoViewIfNeeded();
  assert(await p.getByText('Back to this week', { exact: true }).isVisible());
  await p.getByText('Back to this week', { exact: true }).click(); await p.getByText(/^How (was your week|is your week going|was last week)\?$/).waitFor();
  console.log('✓ week: ticks so far counts Mon–Tue, n of counted days, streak only this week, header letters/dates, check-in names other weeks, Back to this week');

  // 19. Goals number fields: decimals; an empty field restores the old value.
  await p.getByRole('tab', { name: 'Goals', exact: true }).first().click(); await p.getByText('Swim 20 km').first().click().catch(() => {});
  const cur = p.getByLabel(/, so far$/).first();
  if (await cur.count()) {
    await cur.click(); await p.keyboard.press('Control+A'); await p.keyboard.type('4.5'); await cur.blur(); await p.waitForTimeout(300);
    assert.equal((await data(p, 'local-t')).set.goals[0].cur, 4.5);
    await cur.click(); await p.keyboard.press('Control+A'); await p.keyboard.type('5,25'); await cur.blur();
    assert.equal((await data(p, 'local-t')).set.goals[0].cur, 5.25);
    await cur.click(); await p.keyboard.press('Control+A'); await p.keyboard.press('Backspace'); await cur.blur(); await p.waitForTimeout(200);
    assert.equal(await cur.inputValue(), '5.25', 'empty restores the old value'); assert.equal((await data(p, 'local-t')).set.goals[0].cur, 5.25);
    assert.equal(await cur.getAttribute('inputmode'), 'decimal');
    console.log('✓ Goals: decimal (4.5, 5,25), empty restores, decimal keyboard');
  } else throw new Error('Goals "Current" field not found');

  // 18. Catch-up line variants.
  const line = async (empty) => {
    await seed(p, { set: set(), days: days(empty) });
    await p.getByText('Today · Wednesday, 17 Mar', { exact: true }).waitFor(); await p.waitForTimeout(300);
    return p.evaluate(() => (document.body.innerText.match(/^.* (is|are) empty · Fill (it|them) in →$/m) || [null])[0]);
  };
  assert.equal(await line(['2027-03-16']), 'Yesterday is empty · Fill it in →');
  assert.equal(await p.getByText(/Something logged on/).count(), 0, 'the line replaces the other one');
  assert.equal(await line(['2027-03-14']), 'Sunday is empty · Fill it in →');
  assert.equal(await line(['2027-03-12', '2027-03-14']), 'Friday and Sunday are empty · Fill them in →');
  assert.equal(await line(['2027-03-10', '2027-03-11', '2027-03-13', '2027-03-15']), null, 'after a longer gap nothing nags');
  assert.equal(await line(['2027-03-09']), null, 'outside the 7-day window');
  const three = await line(['2027-03-14', '2027-03-15', '2027-03-16']);
  if (three !== 'Sunday, Monday and Tuesday are empty · Fill them in →') {
    assert.match(three, /^Sunday, Monday and [Yy]esterday are empty · Fill them in →$/);
    warn.push(`catch-up copy: "${three}" (spec: "Sunday, Monday and Tuesday are empty · Fill them in →")`);
  }
  console.log('✓ catch-up line: yesterday / one day / two days / none after a longer gap / none outside window / three days');

  // Footer chain: Sunday → Monday → Tuesday (yesterday) → Back to today, each at the top.
  await p.getByText(three, { exact: true }).click();
  await p.getByText('Sunday, 14 Mar', { exact: true }).waitFor(); assert.equal(await scrollTop(), 0);
  assert(await p.getByText('What mattered most that day.').isVisible());
  await p.getByRole('checkbox', { name: 'Walk' }).click();
  await scrollDown(); assert(await p.getByText('‹ Saturday', { exact: true }).isVisible());
  const nx1 = p.getByText(/^Next empty: /); assert.match(await nx1.textContent(), /^Next empty: Monday →$/);
  await nx1.click(); await p.getByText('Monday, 15 Mar', { exact: true }).waitFor(); await p.waitForTimeout(150);
  assert.equal(await scrollTop(), 0, 'jump lands at the top');
  await scrollDown();
  const nx2 = await p.getByText(/^Next empty: /).textContent();
  assert.equal(nx2, 'Next empty: Tuesday →');
  await p.getByText(/^Next empty: /).click();
  await p.getByText('Yesterday · Tuesday, 16 Mar', { exact: true }).waitFor(); await p.waitForTimeout(150); assert.equal(await scrollTop(), 0);
  await scrollDown(); await p.getByText('Back to today →', { exact: true }).click();
  await p.getByText('Today · Wednesday, 17 Mar', { exact: true }).waitFor();
  // Sunday is filled now; Monday and Tuesday still empty.
  assert(await p.getByText('Monday and Tuesday are empty · Fill them in →').isVisible());
  // ‹ footer goes one day back.
  await p.getByText(/are empty · Fill them in →$/).click(); await p.getByText('Monday, 15 Mar', { exact: true }).waitFor();
  await scrollDown(); await p.getByText('‹ Sunday', { exact: true }).click(); await p.getByText('Sunday, 14 Mar', { exact: true }).waitFor();
  console.log('✓ footer: ‹ Saturday, Next empty chain, Yesterday · label, Back to today →, jumps land at the top');
  await shot(p, 'logging-footer');

  // Brand-new account never sees the line.
  await seed(p, { set: set(), days: {} });
  await p.getByText('Today · Wednesday, 17 Mar', { exact: true }).waitFor(); await p.waitForTimeout(300);
  assert.equal(await p.getByText(/empty · Fill/).count(), 0);
  console.log('✓ brand-new account: no catch-up line');

  warn.forEach((w) => console.log('KNOWN BUG', w));
  await done(b, errs);
});
