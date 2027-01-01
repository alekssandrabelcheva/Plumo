// Shared helpers for the browser tests. Base URL from PLUMO_URL (default http://localhost:8090/).
const { chromium } = require('playwright');

const URL = process.env.PLUMO_URL || 'http://localhost:8090/';
const SHOTS = process.argv[2] || '/tmp';
const UID = 'local-t';
let current = null; // last page opened, screenshotted on failure
const EDIT = 'Edit your plan: habits, goals, people and life areas';

async function start({ viewport = { width: 375, height: 780 }, timezoneId, clock } = {}) {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport, ...(timezoneId ? { timezoneId } : {}) });
  const p = await ctx.newPage();
  current = p;
  if (clock) await p.clock.install({ time: clock });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  return { b, p, errs };
}

// Signed-in preview account (and optionally Premium and a planner) before the app loads.
async function seed(p, { premium = false, set = null, days = null, raw = null, clear = true } = {}) {
  await p.goto(URL);
  await p.evaluate(({ uid, premium, set, days, raw, clear }) => {
    if (clear) localStorage.clear();
    localStorage.setItem('plumo.previewAccount', JSON.stringify({ id: uid, name: 'Test', email: 't@e.st', pw: 'x', signedIn: true }));
    if (premium) localStorage.setItem(`plumo.previewPremium.${uid}`, JSON.stringify({ plan: 'yearly' }));
    if (raw != null) localStorage.setItem(`plumo.data.${uid}`, raw);
    else if (set) localStorage.setItem(`plumo.data.${uid}`, JSON.stringify(days ? { set, days } : { set }));
  }, { uid: UID, premium, set, days, raw, clear });
  await p.reload();
}

// The saved planner: settings plus all days merged from the per-year keys.
// Waits first, because saves are delayed 400 ms.
async function data(p, uid, wait = 700) {
  if (wait) await p.waitForTimeout(wait);
  return p.evaluate((uid) => {
    const k = uid ? `plumo.data.${uid}` : Object.keys(localStorage).find((x) => x.startsWith('plumo.data.'));
    if (!k || !localStorage.getItem(k)) return null;
    const id = k.slice('plumo.data.'.length);
    const blob = JSON.parse(localStorage.getItem(k));
    const days = { ...(blob.days || {}) };
    const yearKeys = Object.keys(localStorage).filter((x) => x.startsWith(`plumo.days.${id}.`)).sort();
    yearKeys.forEach((y) => Object.assign(days, JSON.parse(localStorage.getItem(y))));
    return { ...blob, days, yearKeys };
  }, uid);
}

const typeIn = async (p, loc, txt, { clear = false, blur = false } = {}) => {
  await loc.click();
  await p.keyboard.press(clear ? 'Control+A' : 'End');
  await p.keyboard.type(txt);
  if (blur) await loc.blur();
};
const has = async (p, t) => (await p.getByText(t, { exact: true }).count()) > 0;
const shot = (p, name, full = false) => p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full });
// Bottom button of a draft page (Edit your plan, Customise Today).
const bottom = (p, t) => p.getByRole('button', { name: t, exact: true });

async function done(b, errs) {
  await b.close();
  if (errs.length) {
    console.error('FAIL console errors:\n' + errs.join('\n'));
    process.exit(1);
  }
  console.log('no console errors');
}

function run(name, fn) {
  fn().catch(async (e) => {
    if (current) await current.screenshot({ path: `${SHOTS}/${name}-fail.png`, fullPage: true }).catch(() => {});
    console.error('FAIL', name, e.message.split('\n').slice(0, 3).join(' | '), e.actual !== undefined ? `(actual ${JSON.stringify(e.actual)}, expected ${JSON.stringify(e.expected)}) ${(e.stack || '').split('\n').find((l) => l.includes('tests/e2e/') && !l.includes('lib.js')) || ''}` : '');
    if (process.env.DEBUG) console.error(e.stack);
    process.exit(1);
  });
}

module.exports = { URL, SHOTS, UID, EDIT, start, seed, data, typeIn, has, shot, bottom, done, run };
