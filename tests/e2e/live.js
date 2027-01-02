// Live mode (real accounts, backup and coaches) against stand-ins for Supabase, RevenueCat and
// OpenAI, with the real coach server and the real delete-account function. Needs its own export, made with these keys:
//   EXPO_PUBLIC_SUPABASE_URL=http://localhost:8791 EXPO_PUBLIC_SUPABASE_ANON_KEY=anon-key
//   EXPO_PUBLIC_SERVER_URL=http://localhost:8792 npx expo export --platform web --output-dir <dir>
// Then: PLUMO_LIVE_DIR=<dir> node live.js   (skipped when PLUMO_LIVE_DIR is not set)
const assert = require('assert');
const fs = require('fs'); const http = require('http'); const path = require('path'); const { spawn } = require('child_process');
const DIR = process.env.PLUMO_LIVE_DIR;
if (!DIR) { console.log('skipped: set PLUMO_LIVE_DIR'); process.exit(0); }
const SITE = 'http://localhost:8793/';
process.env.PLUMO_URL = SITE;
const { start, typeIn, has, shot, run } = require('./lib');
const { mock } = require('./mock-live');

run('live', async () => {
  const m = mock(); await new Promise((r) => m.server.listen(8791, r));
  const api = spawn('node', [path.join(__dirname, '../../server/coach-server.js')], { stdio: 'pipe', env: { ...process.env, PORT: '8792', HOST: '127.0.0.1', OPENAI_API_KEY: m.keys.AI, SUPABASE_URL: 'http://localhost:8791', SUPABASE_ANON_KEY: m.keys.ANON, REVENUECAT_SECRET_KEY: m.keys.RC, OPENAI_BASE_URL: 'http://localhost:8791', REVENUECAT_API_URL: 'http://localhost:8791', ALLOWED_ORIGINS: 'http://localhost:8793' } });
  process.on('exit', () => api.kill());
  const types = { '.js': 'text/javascript', '.html': 'text/html', '.ttf': 'font/ttf', '.png': 'image/png' };
  const site = http.createServer((q, s) => {
    let f = path.join(DIR, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIR, 'index.html');
    s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
  }); await new Promise((r) => site.listen(8793, r));

  const { b, p, errs } = await start();
  const btn = (pg, t) => pg.getByRole('button', { name: t, exact: true });
  const ph = (pg, t) => pg.getByPlaceholder(t, { exact: true });
  const first = 'first-pass-1'; const second = 'second-pass-2'; const mail = 'nora@example.com';
  const signedIn = (pg) => pg.getByLabel('Account').first().waitFor({ timeout: 15000 });
  const signIn = async (pg, pw) => { await typeIn(pg, ph(pg, 'Email'), mail, { clear: true }); await typeIn(pg, ph(pg, 'Password'), pw, { clear: true }); await btn(pg, 'Sign in').click(); };

  // Sign up: the code from the email, a wrong one first, then a fresh one.
  await p.goto(SITE);
  await typeIn(p, ph(p, 'Your name'), 'Nora'); await typeIn(p, ph(p, 'Email'), mail); await typeIn(p, ph(p, 'Password (8+ characters)'), first);
  await btn(p, 'Create account').click(); await p.getByText('Check your email', { exact: true }).waitFor(); await shot(p, 'live-confirm');
  await typeIn(p, ph(p, 'Code from the email'), '999999'); await btn(p, 'Confirm').click();
  await p.getByText('That code isn’t right, or it has expired. Check it, or ask for a new one.').waitFor();
  // Gave up and came back later: signing in asks for the code again.
  await btn(p, 'Back to sign in').click(); await signIn(p, first); await p.getByText('Check your email', { exact: true }).waitFor(); await p.waitForTimeout(300);
  await typeIn(p, ph(p, 'Code from the email'), '654 321'); await btn(p, 'Confirm').click();
  await p.getByText('Skip', { exact: false }).first().waitFor({ timeout: 15000 });
  console.log('✓ sign-up: wrong code explained, a later sign-in asks for the code again, the code signs in');
  const uid = m.users[mail].id;
  await p.waitForFunction(() => Object.keys(localStorage).some((k) => k.startsWith('plumo.vault.')), null, { timeout: 15000 });
  await p.getByText('Skip', { exact: false }).first().click(); await signedIn(p);

  // Write something private, and wait for the backup.
  await p.getByRole('tab', { name: 'Journal' }).click(); await typeIn(p, ph(p, 'Write freely. Only you can read this.'), 'A secret line');
  await p.getByRole('tab', { name: 'Today' }).click(); await p.getByLabel('Read 20 pages').click();
  const rev = m.backups[uid] ? m.backups[uid].rev : 0;
  for (let i = 0; i < 40 && !(m.backups[uid] && m.backups[uid].rev > rev); i += 1) await p.waitForTimeout(250);
  const row = m.backups[uid]; assert(row && row.rev > rev, 'uploaded');
  assert(!JSON.stringify(row).includes('secret') && !JSON.stringify(row).includes('Read 20'), 'the backup is unreadable on the server');
  const code = await p.evaluate((u) => JSON.parse(localStorage.getItem(`plumo.vault.${u}`)).code, uid);
  console.log('✓ backup reaches the server, encrypted');

  // Opened with no connection after the sign-in expired: still your planner, and nothing is lost.
  const expire = () => p.evaluate(() => { const k = Object.keys(localStorage).find((x) => /^sb-.*-auth-token$/.test(x)); const s = JSON.parse(localStorage.getItem(k)); s.expires_at = 1; localStorage.setItem(k, JSON.stringify(s)); });
  await expire(); await p.route('http://localhost:8791/**', (r) => r.abort());
  const t0 = Date.now(); await p.goto(SITE); await signedIn(p); console.log(`  offline start took ${Date.now() - t0} ms`);
  assert(Date.now() - t0 < 8000, 'opens without waiting for the network');
  assert.equal(await p.getByLabel('Read 20 pages').getAttribute('aria-checked'), 'true');
  await p.getByLabel('Deep work block').click(); await p.waitForTimeout(6000); await signedIn(p);
  const before = m.backups[uid].rev;
  await p.unroute('http://localhost:8791/**'); await p.reload(); await signedIn(p);
  for (let i = 0; i < 60 && m.backups[uid].rev === before; i += 1) await p.waitForTimeout(250);
  assert(m.backups[uid].rev > before, 'the offline change goes up once back online');
  console.log('✓ offline with an expired sign-in: the planner opens, and changes upload later');

  // The coach: through the real server, with Premium checked, and without private text.
  await p.evaluate((u) => localStorage.setItem(`plumo.previewPremium.${u}`, JSON.stringify({ plan: 'yearly' })), uid); await p.reload(); await signedIn(p);
  await p.getByRole('button', { name: 'Coach', exact: true }).click();
  // Asked once, before anything is sent; Not now sends nothing.
  await p.getByText('Before you start', { exact: true }).waitFor(); assert.equal(await p.getByRole('switch', { name: /^Include steps/ }).getAttribute('aria-checked'), 'false');
  await btn(p, 'Not now').click(); assert.equal(m.log.coach.length, 0); await p.getByRole('button', { name: 'Coach', exact: true }).click(); await btn(p, 'Allow and start').click();
  const ask = ph(p, 'Message your goals coach…'); await typeIn(p, ask, 'Help me plan'); await p.getByLabel('Send').click();
  await p.getByText('Coaches are part of Premium.').waitFor(); assert.equal(await ask.inputValue(), 'Help me plan');
  m.log.premium[uid] = true; await p.getByLabel('Send').click(); await p.getByText('Coach reply 1').waitFor();
  const sent = JSON.stringify(m.log.coach); assert(sent.includes('Help me plan') && !sent.includes('secret'), 'journal never sent');
  assert(sent.includes("Today's trackers: Reading") || !sent.includes("Today's trackers"), "only non-health targets"); assert(!/(Steps|Sleep|Water|Exercise|Mindful\w*) \d/.test(sent), 'health numbers stay out until switched on');
  await btn(p, 'Close').click();
  console.log('✓ coach: refused without Premium (message kept), answers with it, no journal text sent');

  // Forgot the password: code and new password; this phone keeps its planner.
  await p.getByLabel('Account').first().click(); await btn(p, 'Sign out').click(); await p.getByText('Welcome back', { exact: true }).waitFor({ timeout: 10000 });
  const reset = async (pg, pw) => { await typeIn(pg, ph(pg, 'Email'), mail, { clear: true }); await btn(pg, 'Send a code').click(); await pg.getByText('Choose a new password', { exact: true }).waitFor(); await typeIn(pg, ph(pg, 'Code from the email'), '123456'); await typeIn(pg, ph(pg, 'New password (8+ characters)'), pw); await btn(pg, 'Save and sign in').click(); };
  await btn(p, 'Forgot password?').click(); await reset(p, first);
  await p.getByText('That’s already your password. Go back and sign in with it.').waitFor(); await shot(p, 'live-newpass');
  assert(!(await p.getByLabel('Account').count()), 'not let in before the new password is saved');
  await typeIn(p, ph(p, 'New password (8+ characters)'), second, { clear: true }); await btn(p, 'Save and sign in').click();
  await signedIn(p); assert.equal(m.users[mail].pw, second); assert.equal(await p.getByLabel('Deep work block').getAttribute('aria-checked'), 'true');
  await p.waitForTimeout(5000);
  console.log('✓ password reset: code, same password explained, new password signs in');

  // A new phone: the new password opens the backup, and both phones see each other's changes.
  const ctx2 = await b.newContext({ viewport: { width: 375, height: 780 } }); const q = await ctx2.newPage(); q.on('pageerror', (e) => errs.push('phone 2: ' + e.message));
  await q.goto(SITE); await btn(q, 'I already have an account').click(); await signIn(q, second); await signedIn(q);
  assert.equal(await q.getByLabel('Deep work block').getAttribute('aria-checked'), 'true');
  await q.getByRole('tab', { name: 'Journal' }).click(); assert.equal(await ph(q, 'Write freely. Only you can read this.').inputValue(), 'A secret line');
  console.log('✓ a second phone opens the backup with the new password');

  // A new phone after a reset there: the recovery code is needed once.
  const ctx3 = await b.newContext({ viewport: { width: 375, height: 780 } }); const r = await ctx3.newPage(); r.on('pageerror', (e) => errs.push('phone 3: ' + e.message));
  await r.goto(SITE); await btn(r, 'I already have an account').click(); await btn(r, 'Forgot password?').click(); await reset(r, 'third-pass-3');
  await r.getByLabel('Recovery code').waitFor({ timeout: 15000 }); await shot(r, 'live-unlock');
  await typeIn(r, r.getByLabel('Recovery code'), code); await r.getByRole('button', { name: /^Unlock/ }).first().click(); await signedIn(r);
  assert.equal(await r.getByLabel('Deep work block').getAttribute('aria-checked'), 'true');
  console.log('✓ reset on a new phone: the recovery code brings the planner back');

  // "Not now" on a new phone, a fresh setup there, then unlocking later: the real plan comes back.
  m.users[mail].pw = 'fourth-pass-4';
  const ctx4 = await b.newContext({ viewport: { width: 375, height: 780 } }); const s = await ctx4.newPage(); s.on('pageerror', (e) => errs.push('phone 4: ' + e.message));
  await s.goto(SITE); await btn(s, 'I already have an account').click(); await signIn(s, 'fourth-pass-4');
  await s.getByLabel('Recovery code').waitFor({ timeout: 15000 }); await btn(s, 'Not now').click();
  await s.getByText('Skip', { exact: false }).first().click(); await signedIn(s);
  await s.getByRole('tab', { name: 'Goals' }).click(); await typeIn(s, s.getByLabel('Word of the year'), 'Wrong'); await s.waitForTimeout(700);
  // Meanwhile the real plan has a word of its own, set on the first phone.
  await p.getByRole('tab', { name: 'Goals' }).click(); await typeIn(p, p.getByLabel('Word of the year'), 'Steady'); const rv = m.backups[uid].rev;
  for (let i = 0; i < 60 && m.backups[uid].rev === rv; i += 1) await p.waitForTimeout(250);
  await typeIn(s, s.getByLabel('Word of the year'), 'er'); await s.waitForTimeout(700); // newer than the backup
  await s.getByLabel('Account').first().click(); await s.getByText('Backup and sync', { exact: true }).click();
  await typeIn(s, s.getByLabel('Recovery code'), code); await btn(s, 'Unlock').click(); await s.getByText('Backup is on', { exact: true }).waitFor({ timeout: 15000 });
  await btn(s, 'Close').click(); await btn(s, 'Close').click().catch(() => {}); await s.getByRole('tab', { name: 'Goals' }).click();
  await s.waitForTimeout(500); assert.equal(await s.getByLabel('Word of the year').inputValue(), 'Steady');
  await p.reload(); await signedIn(p); await p.waitForTimeout(3000); await p.getByRole('tab', { name: 'Goals' }).click(); assert.equal(await p.getByLabel('Word of the year').inputValue(), 'Steady');
  console.log('✓ "Not now", a fresh setup, then unlocking: the real plan wins over the fresh one');

  // A phone that was signed out by the server (not deleted) keeps its planner.
  const planner = (pg) => pg.evaluate((u) => Object.keys(localStorage).filter((k) => k.includes(u)).length, uid);
  const endSignIn = (pg) => pg.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.endsWith('auth-token')); const v = JSON.parse(localStorage[k]);
    v.expires_at = 1; v.refresh_token = 'ended'; localStorage[k] = JSON.stringify(v);
  });
  const WIPED = 'This account was deleted, so its planner was removed from this phone.';
  await endSignIn(s); await s.reload(); await btn(s, 'Sign in').waitFor({ timeout: 15000 }); await s.waitForTimeout(2000);
  assert(await planner(s) > 0); assert(!(await has(s, WIPED)));
  console.log('✓ a phone whose sign-in ended keeps its planner');

  // A file restored while a slow backup check is under way, then undone: the planner and the backup stay as they were.
  {
    const os = require('os'); const f = path.join(os.tmpdir(), `plumo-${process.pid}.json`); fs.writeFileSync(f, JSON.stringify({ app: 'plumo', kind: 'backup', v: 1, set: { onboarded: true, year: 2027, word: 'Wrongfile', habits: [] }, days: {} }));
    await p.getByRole('tab', { name: 'Today' }).click(); await p.getByLabel('Account').first().click(); await p.getByText('Backup and sync', { exact: true }).click();
    const [c] = await Promise.all([p.waitForEvent('filechooser'), p.getByText('Restore from a file').click()]); await c.setFiles(f); await btn(p, 'Replace my planner').waitFor();
    const was = m.backups[uid].rev; let slow = 0;
    await p.route('**/rest/v1/backups*', async (x) => { if (x.request().method() === 'GET') { slow += 1; await new Promise((z) => setTimeout(z, 2500)); } await x.continue(); });
    await p.getByText('Back up now').click(); await p.waitForTimeout(400); assert(slow > 0, 'a check is waiting'); await btn(p, 'Replace my planner').click(); await p.waitForTimeout(4000);
    assert.equal(m.backups[uid].rev, was, 'nothing uploaded while it can be undone'); await btn(p, 'Undo').click(); await p.unroute('**/rest/v1/backups*'); await p.waitForTimeout(9000);
    await btn(p, 'Close').click(); await btn(p, 'Close').click().catch(() => {}); await p.getByRole('tab', { name: 'Goals' }).click(); assert.equal(await p.getByLabel('Word of the year').inputValue(), 'Steady'); fs.unlinkSync(f);
    console.log('✓ restoring a file during a slow backup check, then Undo: nothing is replaced');
  }

  // Supabase doesn't know the account, but no deletion was recorded (an older database was restored): keep everything.
  {
    const kept = m.users[mail]; delete m.users[mail]; await p.evaluate(() => 0); const before = await planner(p); await p.reload(); await p.waitForTimeout(5000);
    assert(await planner(p) >= before - 1 && !(await has(p, WIPED))); m.users[mail] = kept;
    console.log('✓ an account that is only missing, not deleted, keeps its planner');
  }

  // Delete the account: gone on the server and on this phone.
  const tapDelete = async () => { await r.getByText('Delete account', { exact: true }).click(); await r.getByText(/tap again/i).first().click().catch(() => {}); };
  await r.getByLabel('Account').first().click();
  m.log.failDelete = true; await tapDelete(); await r.getByText('Couldn’t delete the account right now. Check your connection and try again.').waitFor();
  assert.deepEqual(m.log.deleted, []); assert(m.backups[uid]); assert(await r.evaluate((u) => Object.keys(localStorage).some((k) => k.includes(u)), uid));
  console.log('✓ a failed deletion says so, and nothing is removed');
  m.log.failDelete = false; await r.waitForTimeout(5000); await tapDelete();
  for (let i = 0; i < 40 && !m.log.deleted.length; i += 1) await r.waitForTimeout(200);
  assert.deepEqual(m.log.deleted, [uid]); assert.deepEqual(m.log.rcDeleted, [uid]); assert(!m.backups[uid]);
  await r.waitForTimeout(800); const left = await r.evaluate((u) => Object.keys(localStorage).filter((k) => k.includes(u)), uid); assert.deepEqual(left, []);
  console.log('✓ delete account: account, backup and purchase record gone, nothing left on the phone');
  // The other phones. Without a clear "no" from Supabase nothing is removed.
  m.log.existsDown = true; await p.reload(); await signedIn(p); await p.waitForTimeout(3000); await s.reload(); await s.waitForTimeout(2000);
  assert(await planner(p) > 0); assert(await planner(s) > 0);
  await p.context().setOffline(true); m.log.existsDown = false;
  await p.getByLabel('Read 20 pages').click(); await p.waitForTimeout(6000); await signedIn(p); assert(await planner(p) > 0); await p.context().setOffline(false);
  console.log('✓ account deleted elsewhere: an error or no connection removes nothing');
  await p.reload(); await p.getByText(WIPED).waitFor({ timeout: 15000 }); await shot(p, 'live-wiped');
  await s.reload(); await s.getByText(WIPED).waitFor({ timeout: 15000 });
  await p.waitForTimeout(1500); assert.equal(await planner(p), 0); assert.equal(await planner(s), 0);
  for (const pg of [p, s]) assert.equal(await pg.evaluate((m) => Object.values(localStorage).some((v) => v.includes(m)), mail), false, 'name and email are gone too');
  await btn(p, 'I already have an account').click();
  await typeIn(p, ph(p, 'Email'), mail, { clear: true }); await typeIn(p, ph(p, 'Password'), second, { clear: true }); await btn(p, 'Sign in').click();
  await p.getByText('That email and password don’t match.').waitFor(); assert(!(await has(p, WIPED)));
  console.log('✓ account deleted elsewhere: a signed-in and a signed-out phone both remove the planner and say why');
  await b.close(); assert.deepEqual(errs.filter((e) => !/Failed to load resource|ERR_FAILED|status of 4/.test(e)), []);
  process.exit(0);
});
