// Backup and sync (preview mode: the "server" is a localStorage key holding exactly what the
// real server would get). Covers: sign-up creates an encrypted backup; nothing readable is
// uploaded; a "new phone" gets everything back after sign-in; after a password reset the
// recovery code unlocks it and the new password works from then on; an existing account
// turns backup on with its password; the backup file saves and restores with Undo.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { URL, SHOTS, start, typeIn, shot, done, run } = require('./lib');

const SECRET = 'marmalade-lighthouse-42';
const CODE_RE = /^[0-9A-Z]{5}-[0-9A-Z]{5}-[0-9A-Z]{5}-[0-9A-Z]{5}$/;

run('backup', async () => {
  const { b, p, errs } = await start();
  await p.goto(URL);
  await p.evaluate(() => localStorage.clear());
  await p.reload();

  // Sign up, skip setup, write a journal entry.
  await p.getByText('Create your account').first().waitFor();
  await typeIn(p, p.getByPlaceholder('Your name'), 'Mara');
  await typeIn(p, p.getByPlaceholder('Email'), 'mara@example.com');
  await typeIn(p, p.getByPlaceholder('Password (8+ characters)'), 'first-pass-1');
  await p.getByRole('button', { name: 'Create account' }).click();
  await p.getByText('Skip setup').click();
  // The recovery code is never brought up on Today, only in Account.
  await p.getByText('Customise Today').waitFor(); assert.equal(await p.getByText(/recovery code/i).count(), 0);
  await p.getByRole('tab', { name: 'Journal' }).click();
  await typeIn(p, p.getByPlaceholder('Write freely. Only you can read this.'), `Dear diary ${SECRET}`);
  await p.waitForTimeout(5500); // save (0.4 s) + quiet time before upload (4 s)

  const store = await p.evaluate(() => ({ ...localStorage }));
  const uid = JSON.parse(store['plumo.previewAccount']).id;
  const cloud = store[`plumo.previewCloud.${uid}`];
  assert(cloud, 'a backup was uploaded');
  assert(!cloud.includes(SECRET) && !cloud.includes('Dear diary') && !cloud.includes('Mara'), 'the upload is not readable');
  const row = JSON.parse(cloud);
  assert(row.keys.pw && row.keys.rc && row.rev >= 1, 'the data key is locked with the password and the code');
  assert(!JSON.stringify(row).includes('first-pass-1'), 'the password is not uploaded');
  console.log('✓ sign-up creates an encrypted backup; no readable text, password or name is uploaded');

  // Backup page: status, recovery code, "I've saved it".
  await p.getByRole('tab', { name: 'Today' }).click();
  await p.getByLabel('Account', { exact: true }).click();
  await p.getByText(/^Your recovery code is here. Keep a copy/).click();
  await p.getByText('Backup and sync', { exact: true }).waitFor();
  await p.getByText(/^Backed up /).waitFor();
  const code = (await p.getByText(CODE_RE).textContent()).trim();
  assert.match(code, CODE_RE);
  await p.getByRole('button', { name: 'I’ve saved it' }).click();
  await p.getByText('Saved. Thank you.').waitFor();
  await shot(p, 'backup-page');
  console.log('✓ Backup page shows the status and the recovery code; only Account mentions the code');

  // A new phone: wipe everything but the account and the "server".
  const newPhone = async (pw) => {
    // Leave the app first, so no late save lands after the wipe.
    await p.goto('about:blank');
    await p.goto(URL + '?wipe');
    await p.evaluate(() => {
      Object.keys(localStorage).filter((k) => !k.startsWith('plumo.previewCloud.') && k !== 'plumo.previewAccount').forEach((k) => localStorage.removeItem(k));
      const a = JSON.parse(localStorage.getItem('plumo.previewAccount'));
      a.signedIn = false;
      localStorage.setItem('plumo.previewAccount', JSON.stringify(a));
    });
    if (pw) await p.evaluate((pw) => { const a = JSON.parse(localStorage.getItem('plumo.previewAccount')); a.pw = pw; localStorage.setItem('plumo.previewAccount', JSON.stringify(a)); }, pw);
    await p.goto(URL);
    await p.getByText('I already have an account').click();
  };
  const signIn = async (pw) => {
    await typeIn(p, p.getByPlaceholder('Email'), 'mara@example.com');
    await typeIn(p, p.getByPlaceholder('Password', { exact: true }), pw);
    await p.getByRole('button', { name: 'Sign in' }).click();
  };
  const journalHasSecret = async () => {
    await p.getByRole('tab', { name: 'Journal' }).click();
    await p.getByText(new RegExp(SECRET)).first().waitFor();
  };

  await newPhone();
  await signIn('first-pass-1');
  await journalHasSecret();
  assert.equal(await p.getByText('Skip setup').count(), 0, 'no setup on a phone that got its planner back');
  console.log('✓ new phone: signing in brings the planner back, journal included, without setup');

  // Password reset: the old backup needs the recovery code once.
  await newPhone('second-pass-2');
  await signIn('second-pass-2');
  await p.getByText('Welcome back', { exact: true }).waitFor();
  // The password just used doesn't open it, so the code is asked for straight away.
  await p.getByLabel('Recovery code').waitFor();
  await typeIn(p, p.getByLabel('Recovery code'), 'wrong-code');
  await p.getByRole('button', { name: 'Unlock' }).click();
  await p.getByText('That recovery code doesn’t unlock this backup. Check it and try again.').waitFor();
  await typeIn(p, p.getByLabel('Recovery code'), code.toLowerCase().replace(/-/g, ' '), { clear: true });
  await p.getByRole('button', { name: 'Unlock' }).click();
  await journalHasSecret();
  console.log('✓ after a password reset, the recovery code (any case, any spacing) unlocks the backup; a wrong code is refused');
  await p.waitForTimeout(1200);
  await newPhone();
  await signIn('second-pass-2');
  await journalHasSecret();
  console.log('✓ …and from then on the new password alone brings it back');

  // Existing account with no backup yet.
  await p.goto('about:blank');
  await p.goto(URL + '?wipe');
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('plumo.previewAccount', JSON.stringify({ id: 'local-t', name: 'Test', email: 't@e.st', pw: 'old-account-pw', signedIn: true }));
  });
  await p.goto(URL);
  await p.getByText('Skip setup').click();
  await p.getByText('Turn on backup →').click();
  await typeIn(p, p.getByLabel('Password'), 'nope');
  await p.getByRole('button', { name: 'Turn on backup' }).click();
  await p.getByText('That isn’t your password.').waitFor();
  await typeIn(p, p.getByLabel('Password'), 'old-account-pw', { clear: true });
  await p.getByRole('button', { name: 'Turn on backup' }).click();
  await p.getByText('Backup is on').waitFor();
  assert(await p.evaluate(() => !!localStorage.getItem('plumo.previewCloud.local-t')));
  console.log('✓ an existing account turns backup on with its password (a wrong one is refused)');

  // Backup file: save, then restore with Undo.
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Save a backup file' }).click()]);
  const file = `${SHOTS}/plumo-backup-test.json`;
  await dl.saveAs(file);
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(saved.app, 'plumo'); assert(saved.set && saved.days);
  saved.set.word = 'Restored';
  fs.writeFileSync(file, JSON.stringify(saved));
  const [chooser] = await Promise.all([p.waitForEvent('filechooser'), p.getByText('Restore from a file').click()]);
  await chooser.setFiles(file);
  await p.getByText(/^Backup file from .* with \d+ days\./).waitFor();
  await p.getByRole('button', { name: 'Replace my planner' }).click();
  await p.getByText('Planner restored from the file').waitFor();
  await p.waitForTimeout(700);
  const word = await p.evaluate(() => JSON.parse(localStorage.getItem('plumo.data.local-t')).set.word);
  assert.equal(word, 'Restored');
  await p.getByRole('button', { name: 'Undo' }).click();
  await p.waitForTimeout(700);
  assert.notEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('plumo.data.local-t')).set.word), 'Restored');
  fs.writeFileSync(`${SHOTS}/not-plumo.json`, '{"hello":1}');
  const [ch2] = await Promise.all([p.waitForEvent('filechooser'), p.getByText('Restore from a file').click()]);
  await ch2.setFiles(`${SHOTS}/not-plumo.json`);
  await p.getByText('That file isn’t a Plumo backup.').waitFor();
  console.log('✓ backup file saves, restores with Undo, and other files are refused');

  // Deleting the account deletes the backup.
  await p.getByRole('button', { name: 'Close' }).click().catch(() => {});
  await p.getByLabel('Account').click();
  await p.getByText('Delete account').click();
  await p.getByText('Tap again to confirm').click();
  await p.getByText('Create your account').first().waitFor();
  const left = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('local-t')));
  assert.deepEqual(left, []);
  console.log('✓ deleting the account deletes its backup and every local key');

  await done(b, errs);
});
