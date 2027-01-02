// Six weeks of use, one day at a time, by tapping: signs up, ticks habits, skips days, fills in
// yesterday, adds and removes a habit, writes a journal, checks in on Sundays, leaves the app open
// past midnight, and crosses the clock change. What's saved and shown is compared with a separate count.
// Usage: node days.js [shots-dir] [timezone]
const assert = require('assert');
const { URL, start, data, typeIn, has, shot, done, run } = require('./lib');
const TZ = process.argv[3] || 'Europe/Athens';
const pad = (n) => String(n).padStart(2, '0');
const key = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const plus = (k, n) => { const d = new Date(`${k}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return key(d); };
const dow = (k) => (new Date(`${k}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 = Monday
// The moment it is `hh:mm` on day k in TZ.
const at = (k, hh, mm = 0) => {
  const guess = Date.parse(`${k}T${pad(hh)}:${pad(mm)}:00Z`);
  const f = (t) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(t).map((x) => [x.type, x.value])); return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`); };
  return new Date(guess - (f(guess) - guess));
};
let seedN = 7; const rnd = () => { seedN = (seedN * 1103515245 + 12345) % 2147483648; return seedN / 2147483648; };

run('days', async () => {
  const first = '2027-03-03'; // a Wednesday; the clocks change on 14 March (US) and 28 March (Europe)
  const { b, p, errs } = await start({ timezoneId: TZ, clock: at(first, 9) });
  const go = async (k, h = 9) => { await p.clock.setSystemTime(at(k, h)); await p.goto(URL); await p.getByRole('tab', { name: 'Today', includeHidden: true }).waitFor(); await p.waitForTimeout(150); };
  await p.goto(URL);
  for (const [f, t] of [['Your name', 'Ana'], ['Email', 'a@example.com'], ['Password (8+ characters)', 'goodpassword']]) await typeIn(p, p.getByPlaceholder(f, { exact: true }), t);
  await p.getByRole('button', { name: 'Create account', exact: true }).click(); await p.getByText('Skip', { exact: false }).first().click();
  await p.getByRole('tab', { name: 'Today' }).waitFor();
  const uid = await p.evaluate(() => JSON.parse(localStorage.getItem('plumo.previewAccount')).id);
  await p.evaluate((u) => localStorage.setItem(`plumo.previewPremium.${u}`, JSON.stringify({ plan: 'yearly' })), uid);

  let habits = ['Move for 30 minutes', 'Read 20 pages', 'Deep work block'];
  const added = {}; // habit -> day it was added
  const model = {}; // day -> { h: Set, jr }
  const day = (k) => (model[k] = model[k] || { h: new Set(), jr: '' });
  const on = (k) => !!model[k] && (model[k].h.size > 0 || !!model[k].jr);
  const tick = async (k, h) => { await p.getByLabel(h, { exact: true }).first().click(); day(k).h.add(h); };
  const problems = [];
  const check = (ok, msg) => { if (!ok) { problems.push(msg); console.log('  ✗ ' + msg); } };
  const weekTicks = (mon, t) => {
    const starts = Object.keys(model).filter((k) => [...model[k].h].length).sort()[0];
    let doneN = 0; let total = 0;
    for (let i = 0; i < 7; i += 1) {
      const k = plus(mon, i); const mine = habits.filter((h) => model[k] && model[k].h.has(h));
      if (k > t || !starts || k < starts || (k === t && !mine.length)) continue;
      doneN += mine.length; total += habits.filter((h) => !added[h] || k >= added[h] || mine.includes(h)).length;
    }
    return total ? `${doneN} of ${total} ticks` : 'none';
  };
  const shownWeek = async () => { const t = await p.evaluate(() => document.body.innerText); const m = t.match(/(\d+ of \d+ ticks)/); return m ? m[1] : 'none'; };

  const seen = {}; // week -> what its number was when it ended
  for (let n = 0; n < 45; n += 1) {
    const t = plus(first, n);
    if (rnd() < 0.15 && n > 1 && dow(t) !== 6) continue; // not opened at all
    await go(t, 8 + Math.floor(rnd() * 12));
    check(await p.getByText(/^Today · /).count() === 1, `${t}: Today is shown`);
    for (const h of habits) check((await p.getByLabel(h, { exact: true }).first().getAttribute('aria-checked')) !== 'true', `${t}: ${h} starts unticked`);
    if (n === 12) { // a habit added in the third week
      await p.getByLabel(/^Edit your plan/).click(); await typeIn(p, p.getByPlaceholder('New habit…'), 'Stretch'); await p.keyboard.press('Enter');
      await p.getByRole('button', { name: 'Save changes', exact: true }).click(); await p.getByRole('tab', { name: 'Today' }).waitFor();
      habits = [...habits, 'Stretch']; added.Stretch = t;
    }
    // Yesterday was missed: fill it in first, sometimes.
    const y = plus(t, -1);
    if (n > 1 && !on(y) && rnd() < 0.5) {
      await p.getByRole('button', { name: 'Previous day' }).click(); await tick(y, habits[0]);
      await p.getByText('Back to today', { exact: true }).first().click();
    }
    for (const h of habits) if (rnd() < 0.7) await tick(t, h);
    if (rnd() < 0.4) { await p.getByRole('tab', { name: 'Journal' }).click(); day(t).jr = `Note for ${t}`; await typeIn(p, p.getByPlaceholder('Write freely. Only you can read this.'), day(t).jr); await p.getByRole('tab', { name: 'Today' }).click(); }
    await p.waitForTimeout(100);
    // The last seven days, or the nudge about recent empty days.
    const gap = [1, 2, 3].some((i) => plus(t, -i) >= Object.keys(model).filter(on).sort()[0] && !on(plus(t, -i)));
    if (!gap) {
      const end = on(t) ? t : plus(t, -1); const from = Object.keys(model).filter(on).sort()[0];
      const last = [0, 1, 2, 3, 4, 5, 6].map((i) => plus(end, -i)).filter((k) => from && k >= from); const s = last.filter(on).length;
      check((await has(p, `Something logged on ${s} of the last ${last.length} days`)) === (s > 1 && s * 2 >= last.length), `${t}: logged on ${s} of ${last.length}`);
    } else check((await p.getByText(/(is|are) empty · Fill/).count()) > 0, `${t}: says which days are empty`);
    // The week, this one and the last one.
    await p.getByRole('tab', { name: 'Week' }).click(); const mon = plus(t, -dow(t));
    check((await shownWeek()) === weekTicks(mon, t), `${t}: this week shows ${await shownWeek()}, counted ${weekTicks(mon, t)}`);
    if (plus(mon, -7) >= plus(first, -6)) {
      await p.getByRole('button', { name: 'Previous week' }).click(); const lw = plus(mon, -7); const got = await shownWeek();
      check(got === weekTicks(lw, t), `${t}: week of ${lw} shows ${got}, counted ${weekTicks(lw, t)}`);
      await p.getByText('Back to this week', { exact: true }).first().click();
    }
    if (dow(t) === 6) { await p.getByRole('radio', { name: n % 2 ? 'Good' : 'Okay', exact: true }).click(); await typeIn(p, p.getByPlaceholder('What went well?'), `Week ${mon}`); seen[mon] = await shownWeek(); }
    await p.getByRole('tab', { name: 'Today' }).click();
    // Once a week: still writing at midnight. The page moves to the new day; yesterday's text stays put.
    if (dow(t) === 3) {
      await p.clock.setSystemTime(at(t, 23, 58)); await p.clock.fastForward(4 * 60000); await p.waitForTimeout(200);
      const nt = plus(t, 1);
      check(await p.getByText(new RegExp(`^Today · .*${Number(nt.slice(8))} `)).count() === 1, `${t}: after midnight, Today moves to ${nt}`);
      await tick(nt, habits[1]);
      const d = await data(p, uid); check(Object.values((d.days[nt] || {}).h || {}).filter(Boolean).length === 1, `${nt}: a tick just after midnight lands on the new day`);
      n += 1; // that day is used
    }
    // What's saved is exactly what was tapped.
    const d = await data(p, uid); const names = Object.fromEntries(d.set.habits.map((h) => [h.id, h.name]));
    for (const k of Object.keys(model)) {
      const got = Object.entries((d.days[k] || {}).h || {}).filter(([, v]) => v).map(([id]) => names[id]).sort().join();
      if (got !== [...model[k].h].sort().join()) check(false, `${t}: saved ticks for ${k} are ${got}, tapped ${[...model[k].h]}`);
      if (((d.days[k] || {}).jr || '') !== model[k].jr) check(false, `${t}: journal for ${k}`);
    }
    for (const k of Object.keys(d.days)) check(on(k) || !Object.values(d.days[k].h || {}).some(Boolean), `${t}: nothing logged on ${k} by mistake`);
  }
  console.log(`  ${Object.keys(model).filter(on).length} days logged in ${TZ}, ${Object.keys(seen).length} check-ins`);
  await p.getByRole('tab', { name: 'Week' }).click(); await shot(p, 'days-week', true);
  await p.getByRole('tab', { name: 'Journal' }).click(); const notes = Object.values(model).filter((m) => m.jr).length;
  check((await p.getByText(/^Note for 2027/).count()) === notes, `Journal lists all ${notes} entries`);
  // The end of the year: the review, planning the next one, and New Year's Day.
  const before = await data(p, uid);
  await go('2027-12-20', 20); await p.getByText('Start my year review').click(); await typeIn(p, p.getByLabel('What are you proudest of this year?'), 'Six weeks of ticks');
  check(await has(p, String(Object.keys(model).filter(on).length)), 'review: days you showed up');
  await p.getByRole('button', { name: 'Finish my review', exact: true }).click(); await p.getByRole('button', { name: 'Plan 2028', exact: true }).click();
  const next = async () => p.getByRole('button', { name: /^(Start|Continue|Next|Let’s|Begin)/ }).last().click();
  for (let i = 0; i < 8 && !(await has(p, 'Pick your habits')); i += 1) { await next(); await p.waitForTimeout(100); }
  // Changed their mind about a habit and back again: it must keep its history.
  const h0 = p.getByLabel(habits[0], { exact: true }).or(p.getByText(habits[0], { exact: true })).first(); await h0.click(); await h0.click(); await shot(p, 'days-newyear');
  for (let i = 0; i < 8 && !(await p.getByRole('tab', { name: 'Today' }).count()); i += 1) { await p.getByRole('button').last().waitFor(); await p.getByRole('button', { name: /^(Start|Continue|Next|Open|Done|Finish|Go|Let’s|Begin)/ }).last().click(); await p.waitForTimeout(150); }
  let d = await data(p, uid);
  check(d.set.year === 2028, 'the plan year is 2028'); check(await p.getByText(/^12 days until 2028$/).count() === 1, 'counts down to 2028');
  const ids = (s) => Object.fromEntries(s.habits.map((h) => [h.name, h.id])); for (const h of habits) check(ids(d.set)[h] === ids(before.set)[h], `${h} keeps its history into 2028`);
  await tick('2027-12-20', habits[1]);
  await go('2028-01-01', 10); check(await p.getByText(/^Day 1 of 366/).count() === 1, 'Day 1 of 366'); await tick('2028-01-01', habits[1]);
  await p.getByRole('tab', { name: 'Week' }).click(); check((await shownWeek()) === `1 of ${habits.length * 6} ticks`, `the week across New Year shows ${await shownWeek()}`);
  d = await data(p, uid); check(d.yearKeys.length === 2, 'two years of days are kept'); check(d.set.reviews[2027].answers.proud === 'Six weeks of ticks', 'the review is kept');
  for (const k of Object.keys(before.days)) check(JSON.stringify(before.days[k]) === JSON.stringify(d.days[k]), `${k} is unchanged`);
  assert.deepEqual(problems, []);
  console.log('✓ New Year: review, plan 2028, day 1, and last year kept');
  console.log('✓ six weeks: ticks, streaks, weeks, journal, midnight and the clock change all match a separate count');
  await done(b, errs);
});
