// Nothing written is lost, and a backup can always be opened: uploads that fail before the app closes,
// password resets, two phones, a wrong clock, a full phone, restoring a file, unreadable data.
// node safety.js <shots> keys | phones | both | file   (one part, so they can run side by side; default: all)
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { URL, EDIT, start, data, typeIn, done, run } = require('./lib');

const part = process.argv[3] || 'all';
const on = (x) => part === 'all' || part === x;
const ls = (p) => p.evaluate(() => ({ ...localStorage }));
const put = (p, o) => p.evaluate((o) => { for (const k in o) localStorage.setItem(k, o[k]); }, o);
const planner = (p) => p.getByText('Customise Today').waitFor();
const signUp = async (p) => {
  await p.goto(URL); await p.getByPlaceholder('Your name').fill('Mara'); await p.getByPlaceholder('Email').fill('mara@example.com');
  await p.getByPlaceholder('Password (8+ characters)').fill('first-pass-1'); await p.getByRole('button', { name: 'Create account' }).click();
  await p.getByText('Skip setup').click(); await planner(p);
};
const signIn = async (p, pw) => {
  await p.getByPlaceholder('Email').fill('mara@example.com'); await p.getByPlaceholder('Password', { exact: true }).fill(pw);
  await p.getByRole('button', { name: 'Sign in' }).click();
};
// sessionStorage.down = 1: the backup can't be reached for writing. full = 1: the phone can't save.
const flaky = (p) => p.addInitScript(() => {
  const set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (sessionStorage.down === '1' && k.startsWith('plumo.previewCloud.')) throw new Error('Network request failed');
    if (sessionStorage.full === '1' && /^plumo\.(data|days|stamps)\./.test(k)) throw new Error('QuotaExceededError');
    return set.call(this, k, v);
  };
  // away = 1: the backup can't be reached at all.
  const get = Storage.prototype.getItem;
  Storage.prototype.getItem = function (k) {
    if (sessionStorage.away === '1' && k.startsWith('plumo.previewCloud.')) throw new Error('Network request failed');
    return get.call(this, k);
  };
});
// A backup row with its contents changed, locked again with the same key (as src/vault.js does).
const reseal = async (row, [uid, dk], change) => {
  const f = path.join(__dirname, `vault-${process.pid}.mjs`); // next to node_modules, so its imports are found
  fs.writeFileSync(f, fs.readFileSync(path.join(__dirname, '../../src/vault.js'), 'utf8').replace("import { getRandomBytes } from 'expo-crypto';", "import { randomBytes as getRandomBytes } from 'node:crypto';"));
  const V = await import(f).finally(() => fs.unlinkSync(f));
  const key = V.fromB64(dk);
  return { ...row, rev: row.rev + 1, data: V.encryptData(key, uid, change(V.decryptData(key, uid, row.data))) };
};
const flag = (p, k, v) => p.evaluate(([k, v]) => { sessionStorage[k] = v ? '1' : ''; }, [k, v]);
const cloud = async (p) => { const s = await ls(p); const k = Object.keys(s).find((x) => x.startsWith('plumo.previewCloud.')); return k ? [k, s[k]] : null; };
const row = async (p, ok) => { for (let i = 0; i < 60; i += 1) { const c = await cloud(p); if (c && ok(JSON.parse(c[1]))) return c; await p.waitForTimeout(200); } throw new Error('the backup never arrived'); };
const backupPage = async (p) => { await p.getByRole('tab', { name: 'Today' }).click().catch(() => {}); await p.getByLabel('Account', { exact: true }).click(); await p.getByText('Backup and sync', { exact: true }).first().click(); };
const code = async (p) => (await p.getByLabel(/^Recovery code/).first().textContent()).trim();
const journal = async (p, t) => { await p.getByRole('tab', { name: 'Journal' }).click(); const j = p.getByPlaceholder('Write freely. Only you can read this.'); await typeIn(p, j, t); return j; };
// Another phone, signed in with pw, holding only what the server has.
const newPhone = async (b, p, pw) => {
  const acc = JSON.parse((await ls(p))['plumo.previewAccount']); const [k, v] = await cloud(p);
  const q = await (await b.newContext()).newPage(); await q.goto(URL); await q.evaluate(() => localStorage.clear());
  await put(q, { [k]: v, 'plumo.previewAccount': JSON.stringify({ ...acc, pw, signedIn: false }) });
  await q.reload(); await q.getByText('I already have an account').click(); await signIn(q, pw);
  return q;
};
const jr = async (p) => { const d = (await data(p, null, 500)).days; return Object.values(d).map((x) => x.jr).join('|'); };

run('safety', async () => {
  const { b, p, errs } = await start();
  await flaky(p);

  if (on('keys')) {
    await p.goto(URL); await flag(p, 'down', true); await signUp(p); await p.waitForTimeout(2500);
    assert.equal(await cloud(p), null);
    await flag(p, 'down', false); await p.reload(); await planner(p);
    const [, first] = await row(p, (r) => r.rev >= 1); const keys = JSON.parse(first).keys;
    assert(keys && keys.pw && keys.rc, 'the locked copies of the key go up with the first backup that works');
    console.log('✓ first upload failed and the app was closed: the next backup can still be opened');

    await backupPage(p); const old = await code(p); const rev = JSON.parse((await cloud(p))[1]).rev;
    await flag(p, 'down', true); await p.getByText(/^Make a new code/).click(); await p.getByText('Tap again to confirm').click();
    await p.getByText('This code works once your next backup has gone through.').waitFor();
    const fresh = await code(p); assert.notEqual(fresh, old);
    await flag(p, 'down', false); await p.reload(); await planner(p); await row(p, (r) => r.rev > rev);
    const q = await newPhone(b, p, 'reset-pass-2');
    await q.getByLabel('Recovery code').fill(old); await q.getByRole('button', { name: 'Unlock' }).click(); await q.getByText('That recovery code doesn’t unlock this backup.', { exact: false }).waitFor();
    await q.getByLabel('Recovery code').fill(fresh); await q.getByRole('button', { name: 'Unlock' }).click(); await planner(q);
    console.log('✓ new recovery code while offline: it is the one that opens the backup');

    // The first phone still shows its own code; once another phone makes a new one it stops showing it.
    const [k2] = await cloud(q); const r2 = JSON.parse((await cloud(q))[1]).rev;
    await backupPage(q); await q.getByText(/^Make a new code/).click(); await q.getByText('Tap again to confirm').click();
    const [, v2] = await row(q, (r) => r.rev > r2); await put(p, { [k2]: v2 }); await p.reload(); await planner(p); await p.waitForTimeout(800);
    await backupPage(p); await p.getByText(/If you don’t have it, make a new one/).waitFor(); await q.close();
    console.log('✓ a code replaced on another phone is no longer shown here');

    // Password reset, then signing in here while the upload can't get through.
    await p.evaluate(() => { const a = JSON.parse(localStorage['plumo.previewAccount']); localStorage['plumo.previewAccount'] = JSON.stringify({ ...a, pw: 'reset-pass-3', signedIn: false }); sessionStorage.down = '1'; });
    await p.reload(); await signIn(p, 'reset-pass-3'); await planner(p); await p.waitForTimeout(2500);
    const r3 = JSON.parse((await cloud(p))[1]).rev; await flag(p, 'down', false); await p.reload(); await planner(p); await row(p, (r) => r.rev > r3);
    const z = await newPhone(b, p, 'reset-pass-3'); await planner(z); await z.close();
    console.log('✓ after a password reset the new password opens the backup, even if the first try failed');
    await p.evaluate(() => localStorage.clear());
  }

  if (on('phones')) {
    await signUp(p); await row(p, (r) => r.rev >= 1); await p.waitForTimeout(4500);
    const all = await ls(p); const q = await (await b.newContext()).newPage(); await q.goto(URL); await put(q, all); await q.reload(); await planner(q); await q.waitForTimeout(700);
    const r0 = JSON.parse((await cloud(p))[1]).rev; await journal(p, 'A long and precious entry'); const [k, v] = await row(p, (r) => r.rev > r0);
    await put(q, { [k]: v }); // the server has it; the second phone hasn't looked yet
    await q.getByLabel('Account', { exact: true }).click(); await q.getByRole('button', { name: /^Connect/ }).click(); await q.getByText(/^(Filled in|New numbers)/).waitFor();
    const [, v2] = await row(q, (r) => r.rev > JSON.parse(v).rev);
    assert.match(await jr(q), /A long and precious entry/); await put(p, { [k]: v2 }); await p.reload(); await planner(p); await p.waitForTimeout(800);
    assert.match(await jr(p), /A long and precious entry/);
    const d = (await data(p, null, 0)).days; assert(Object.values(d).some((x) => x.tr.steps > 0 && x.jr), 'both phones’ changes in one day');
    console.log('✓ Health on a second phone keeps the journal entry written on the first');
    await q.close();

    await p.addInitScript(() => { const now = Date.now.bind(Date); window.ahead = 0; Date.now = () => now() + window.ahead; });
    await p.reload(); await planner(p); await p.evaluate(() => { window.ahead = 3 * 3600e3; }); const j = await journal(p, ' Morning.'); await p.waitForTimeout(4700);
    await p.evaluate(() => { window.ahead = 0; }); await typeIn(p, j, ' Evening words.'); await p.waitForTimeout(5200);
    assert.match(await j.inputValue(), /Morning\. Evening words\.$/);
    console.log('✓ the phone’s clock was ahead: later writing stays');

    await flag(p, 'full', true); await typeIn(p, j, ' More.'); await p.getByText(/New changes can’t be saved on this phone right now/).waitFor({ timeout: 9000 });
    await flag(p, 'full', false); await p.getByText(/New changes can’t be saved/).waitFor({ state: 'detached', timeout: 9000 }); await p.reload(); await planner(p); assert.match(await jr(p), /More\./);
    console.log('✓ a full phone: it says so, keeps trying, and the words are saved once there is room');
    await p.evaluate(() => localStorage.clear());
  }

  if (on('both')) {
    const give = async (from, to) => { const [k, v] = await cloud(from); await put(to, { [k]: v }); await front(to); };
    const front = (pg) => pg.evaluate(() => ['hidden', 'visible'].forEach((v) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }));
    const names = async (pg) => (await data(pg, null)).set.habits.map((h) => h.name);
    await signUp(p); await row(p, (r) => r.rev >= 1); await p.waitForTimeout(4500);
    const q = await (await b.newContext()).newPage(); await flaky(q); await q.goto(URL); await put(q, await ls(p)); await q.reload(); await planner(q); await q.waitForTimeout(700);

    // Edit left open here while another phone renames a habit.
    const edit = async (pg) => { await pg.getByRole('button', { name: EDIT }).click(); await pg.getByText('Edit your plan', { exact: true }).waitFor(); };
    const rename = async (pg, i, t) => { await typeIn(pg, pg.getByLabel('Habit name').nth(i), t); await pg.getByRole('button', { name: 'Save changes' }).click(); };
    const rev = async (pg) => JSON.parse((await cloud(pg))[1]).rev;
    await edit(p); await edit(q); let at = await rev(q); await rename(q, 2, ' there'); await row(q, (r) => r.rev > at); await give(q, p); await p.waitForTimeout(1200);
    at = await rev(p); await rename(p, 0, ' here'); await row(p, (r) => r.rev > at); let all = await names(p); assert(all[0].endsWith(' here') && all[2].endsWith(' there'), all.join());
    await give(p, q); await q.waitForTimeout(1200); assert.deepEqual(await names(q), all);
    console.log('✓ saving Edit keeps what another phone changed while it was open');

    // The one thing, written on both phones before either synced.
    const one = async (pg) => Object.values((await data(pg, null)).days).map((x) => x.top && x.top[0].t).join('|');
    const box = (pg) => pg.getByPlaceholder('One thing, in a few words…');
    await flag(q, 'down', true); at = await rev(p); await typeIn(p, box(p), 'Finish the report'); await typeIn(q, box(q), 'Walk with Anna'); await row(p, (r) => r.rev > at); await p.waitForTimeout(3000); await flag(q, 'down', false);
    await give(p, q); await q.waitForTimeout(6000); assert.match(await one(q), /Finish the report/); assert.match(await one(q), /Walk with Anna/); await give(q, p); await p.waitForTimeout(1200); assert.equal(await one(p), await one(q));
    console.log('✓ the one thing written on two phones: both stay');

    // The other phone loses its key and starts a new backup; both keep writing; then this one unlocks.
    await q.evaluate(() => Object.keys(localStorage).filter((k) => /plumo\.(vault|sync)\./.test(k)).forEach((k) => localStorage.removeItem(k))); await q.reload();
    await q.getByText('Unlock →').click(); await q.getByLabel('Password').fill('first-pass-1'); await q.getByText('Start a new backup', { exact: true }).click(); await q.getByText('Tap again to confirm').click(); await q.getByText('Backup is on').waitFor(); await q.waitForTimeout(800);
    await q.getByRole('button', { name: 'Close' }).click(); await give(q, p); await p.getByText('Unlock →').waitFor();
    await journal(p, 'Written here'); await p.getByRole('tab', { name: 'Today' }).click(); await edit(p); await p.getByLabel('Remove', { exact: false }).first().waitFor(); await rename(p, 1, ' mine');
    at = await rev(q); await journal(q, 'Written there'); await row(q, (r) => r.rev > at); await p.waitForTimeout(600); { const [k, v] = await cloud(q); await put(p, { [k]: v }); }
    await p.getByText('Unlock →').click(); await p.getByLabel('Password').fill('first-pass-1'); await p.getByRole('button', { name: 'Unlock' }).click(); await p.getByText('Backup is on').waitFor(); await p.waitForTimeout(1500);
    assert.match(await jr(p), /Written there[\s\S]*Written here/); all = await names(p); assert.equal(all.length, 3); assert(all[1].endsWith(' mine'), all.join());
    console.log('✓ locked out by a new backup, then unlocked: writing and changes from both phones stay');
    await q.close();

    // Unreadable planner, no connection: no setup until the backup has arrived.
    await p.reload(); await planner(p); await p.waitForTimeout(5000); const before = await data(p, null);
    await p.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith('plumo.data.')); localStorage.setItem(k, '{"v":2,"set":{"wo'); sessionStorage.away = '1'; });
    await p.reload(); await p.getByRole('button', { name: 'Bring back my last backup' }).click(); await p.getByText('Can’t reach your backup').waitFor(); assert.equal(await p.getByText('Skip setup').count(), 0);
    await p.getByText('Start without it for now').click(); await p.getByText('Skip setup').click(); await planner(p); await p.waitForTimeout(900); // even then the real plan wins later
    await flag(p, 'away', false); await p.reload(); await planner(p); await p.waitForTimeout(5500);
    const after = await data(p, null); assert.deepEqual(after.set.habits, before.set.habits); assert.match(await jr(p), /Written here/);
    console.log('✓ bringing the backup back with no connection: setup never replaces the real plan');

    // A backup from a newer Plumo is left alone.
    const [k] = await cloud(p); const held = await p.evaluate(() => { const v = Object.keys(localStorage).find((x) => x.startsWith('plumo.vault.')); return [v.slice(12), JSON.parse(localStorage[v]).dk]; });
    const newer = await reseal(JSON.parse((await cloud(p))[1]), held, (x) => ({ ...x, v: 99, set: { ...x.set, word: 'Later' } })); await put(p, { [k]: JSON.stringify(newer) });
    await front(p); await p.getByText('Your backup was saved by a newer Plumo. Update the app on this phone to keep backing up.').waitFor(); await journal(p, ' More'); await p.waitForTimeout(5000);
    assert.equal((await cloud(p))[1], JSON.stringify(newer), 'not touched'); assert.match(await jr(p), /More/);
    console.log('✓ a backup from a newer Plumo isn’t overwritten, and this phone says to update');
    await p.evaluate(() => localStorage.clear());
  }

  if (on('file')) {
    await signUp(p); await journal(p, 'today’s text'); await row(p, (r) => r.rev >= 2);
    const x = await data(p, null); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plumo-'));
    const file = (n, o) => { const f = path.join(dir, n); fs.writeFileSync(f, JSON.stringify({ app: 'plumo', kind: 'backup', v: 1, ...o })); return f; };
    const pick = async (f) => { const [c] = await Promise.all([p.waitForEvent('filechooser'), p.getByText('Restore from a file').click()]); await c.setFiles(f); };
    await backupPage(p);
    await pick(file('new.json', { v: 2, set: x.set, days: {} })); await p.getByText(/newer version of Plumo/).waitFor();
    await pick(file('wrong.json', { saved: 'garbage', set: x.set, days: { ...x.days, '2026-05-05': { jr: 'from the wrong file' } } }));
    await p.getByText(/^Backup file with 2 days/).waitFor(); await p.getByRole('button', { name: 'Replace my planner' }).click();
    const r1 = JSON.parse((await cloud(p))[1]).rev; await p.waitForTimeout(4800); await p.getByRole('button', { name: 'Undo' }).click(); await p.waitForTimeout(5000);
    assert.deepEqual(Object.keys((await data(p, null)).days), Object.keys(x.days), 'undone for good'); assert.equal(JSON.parse((await cloud(p))[1]).rev, r1, 'the backup was never touched');
    console.log('✓ restoring the wrong file and undoing it leaves nothing behind');
    await pick(file('old.json', { saved: '2026-05-06', set: { ...x.set, word: 'Fromfile' }, days: { '2026-05-05': { jr: 'old entry' } } }));
    await p.getByText(/^Backup file from 6 May 2026/).waitFor(); const r2 = JSON.parse((await cloud(p))[1]).rev;
    await p.getByRole('button', { name: 'Replace my planner' }).click(); await row(p, (r) => r.rev > r2); await p.reload(); await planner(p); await p.waitForTimeout(800);
    const y = await data(p, null); assert.deepEqual(Object.keys(y.days), ['2026-05-05']); assert.equal(y.set.word, 'Fromfile');
    console.log('✓ a restored file replaces the planner and the backup; old days don’t come back');

    // Unreadable data: the backup can be brought back, and the damaged copy is set aside, not deleted.
    await p.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith('plumo.days.')); localStorage.setItem(k, '{"2026-05-05":{"jr":"cut o'); });
    await p.reload(); await p.getByText('Your planner couldn’t be opened just now.').waitFor(); await p.getByRole('button', { name: 'Sign out' }).waitFor();
    await p.getByRole('button', { name: 'Bring back my last backup' }).click(); await planner(p); await p.waitForTimeout(600);
    assert.equal((await data(p, null)).days['2026-05-05'].jr, 'old entry'); assert(Object.keys(await ls(p)).some((k) => k.startsWith('plumo.damaged.')));
    console.log('✓ unreadable data: the last backup comes back, the damaged copy is kept');
    fs.rmSync(dir, { recursive: true });
  }
  await done(b, errs);
});
