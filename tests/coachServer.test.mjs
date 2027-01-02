// The coach server, started the way a host starts it, against stand-ins (tests/e2e/mock-live.js).
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import net from 'node:net';
import { createRequire } from 'node:module';
const { mock } = createRequire(import.meta.url)('./e2e/mock-live.js');
const m = mock(); await new Promise((r) => m.server.listen(8795, r));
const SB = 'http://localhost:8795'; const AT = 'http://127.0.0.1:8796';
const keys = { OPENAI_API_KEY: m.keys.AI, SUPABASE_URL: SB, SUPABASE_ANON_KEY: m.keys.ANON, REVENUECAT_SECRET_KEY: m.keys.RC };
const boot = (env) => {
  const c = spawn(process.execPath, ['server/coach-server.js'], { env: { PATH: process.env.PATH, PORT: '8796', OPENAI_BASE_URL: SB, REVENUECAT_API_URL: SB, ...env } });
  c.out = ''; c.stdout.on('data', (d) => (c.out += d)); c.stderr.on('data', (d) => (c.out += d));
  c.ended = new Promise((r) => c.on('exit', (code) => r(code)));
  return c;
};
const up = async () => { for (let i = 0; i < 50; i += 1) { try { if ((await fetch(`${AT}/health`)).ok) return; } catch (e) {} await new Promise((r) => setTimeout(r, 100)); } throw new Error('did not start'); };
const post = (path, body) => fetch(SB + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());
const person = async (email) => { await post('/auth/v1/signup', { email, password: 'pw', data: { name: 'Nora' } }); return post('/auth/v1/verify', { email, token: '123456' }); };

// Missing settings: it says which, and stops.
for (const k of Object.keys(keys)) { const c = boot({ ...keys, [k]: '' }); assert.equal(await c.ended, 1); assert(c.out.includes(`missing ${k}.`), c.out); }

const c = boot({ ...keys, CLIENT_IP_HEADER: 'X-Real-IP', IP_LIMIT_PER_HOUR: '12', COACH_LIMIT_PER_HOUR: '9' });
try {
  await up();
  const { access_token: token, user } = await person('nora@example.com');
  let ip = '1.1.1.1';
  const ask = async (over = {}, t = token) => {
    const r = await fetch(`${AT}/coach`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': ip, ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: JSON.stringify({ coach: 'goals', messages: [{ role: 'user', content: 'Hi' }], context: 'Word: Steady', ...over }) });
    return { status: r.status, ...(await r.json()) };
  };
  assert.equal((await ask({}, null)).error, 'signed_out'); assert.equal((await ask({}, 'nonsense')).error, 'signed_out');
  assert.equal((await ask()).error, 'not_premium'); assert.equal(m.log.coach.length, 0);
  m.log.premium[user.id] = true;
  const chat = [{ role: 'assistant', content: 'Hello' }, { role: 'user', content: 'One' }, { role: 'assistant', content: 'Two' }, { role: 'user', content: 'Three' }];
  assert.equal((await ask({ messages: chat })).reply, 'Coach reply 1');
  const sent = m.log.coach[0];
  assert.deepEqual(sent.input.map((x) => x.role), ['user', 'assistant', 'user']);
  assert(sent.input[0].content.includes('<planner_context>\nWord: Steady') && sent.input[0].content.endsWith('One'));
  assert.equal(sent.store, false); assert.match(sent.safety_identifier, /^[0-9a-f]{64}$/);
  assert(!JSON.stringify(sent).includes(user.id) && !JSON.stringify(sent).includes('nora@example.com'));
  // Things going wrong at OpenAI: a friendly code to the app, the reason in the log.
  for (const [ai, error] of [['refusal', 'coach_declined'], ['filter', 'coach_declined'], ['empty', 'coach_unavailable'], ['spend', 'coach_unavailable']]) {
    m.log.ai = ai; const r = await ask(); assert.deepEqual([r.status, r.error], [502, error]);
  }
  assert(c.out.includes('project_spend_limit_exceeded'));
  m.log.ai = ''; assert.equal((await ask({ coach: 'nobody' })).status, 400);
  assert.equal((await ask()).reply, 'Coach reply 6');
  // The hourly limits: per person, and per visitor address from the host's header.
  ip = '2.2.2.2'; assert.equal((await ask()).status, 200); assert.equal((await ask()).status, 200); assert.equal((await ask()).error, 'rate_limited');
  ip = '3.3.3.3'; const many = []; for (let i = 0; i < 13; i += 1) many.push((await ask({}, null)).error);
  assert.deepEqual([many[11], many[12]], ['signed_out', 'rate_limited']);
  ip = '4.4.4.4'; assert.equal((await ask({}, null)).error, 'signed_out'); // someone else isn't affected
  assert.equal((await fetch(`${AT}/account/delete`, { method: 'POST' })).status, 404);
  // A phone that loses signal halfway through sending must not take the server down for everyone.
  const sol = await person('sol@example.com'); m.log.premium[sol.user.id] = true; ip = '6.6.6.6';
  await new Promise((r) => { const s = net.connect(8796, '127.0.0.1', () => { s.write(`POST /coach HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer ${sol.access_token}\r\nx-real-ip: 6.6.6.6\r\nContent-Length: 500\r\n\r\n{"coa`); setTimeout(() => { s.destroy(); r(); }, 400); }); });
  await new Promise((r) => setTimeout(r, 300));
  // A long earlier reply is shortened, not refused; a long message in Cyrillic fits too.
  const long = [{ role: 'user', content: 'Я'.repeat(1900) }, { role: 'assistant', content: 'b'.repeat(2600) }, { role: 'user', content: 'And then?' }];
  const before = m.log.coach.length; assert.equal((await ask({ messages: long }, sol.access_token)).status, 200);
  assert.equal(m.log.coach[before].input[1].content.length, 2000);
  assert.equal((await ask({ messages: [{ role: 'user', content: 'c'.repeat(2001) }] }, sol.access_token)).status, 400);
  const eleven = Array.from({ length: 11 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'Я'.repeat(1900) }));
  assert.equal((await ask({ messages: eleven }, sol.access_token)).status, 200);
  // A restart by the host lets a reply under way finish.
  const two = await person('mia@example.com'); m.log.premium[two.user.id] = true; m.log.ai = 'slow'; ip = '5.5.5.5';
  const late = ask({}, two.access_token); await new Promise((r) => setTimeout(r, 500)); c.kill('SIGTERM');
  assert.equal((await late).reply, 'Slow reply'); assert.equal(await c.ended, 0);
  for (const secret of [m.keys.AI, m.keys.RC, token, 'nora@example.com', 'Steady']) assert(!c.out.includes(secret), 'nothing private in the log');
} finally { c.kill('SIGKILL'); m.server.close(); m.server.closeAllConnections(); }
// The daily limits: one person's, and everyone's together.
const n = mock(); await new Promise((r) => n.server.listen(8795, r));
const d = boot({ ...keys, COACH_LIMIT_PER_DAY: '2', COACH_TOTAL_PER_DAY: '3' });
try {
  await up();
  const say = async (t) => (await (await fetch(`${AT}/coach`, { method: 'POST', headers: { authorization: `Bearer ${t}` }, body: JSON.stringify({ coach: 'goals', messages: [{ role: 'user', content: 'Hi' }] }) })).json());
  const a = await person('a@example.com'); const b = await person('b@example.com'); n.log.premium[a.user.id] = true; n.log.premium[b.user.id] = true;
  assert((await say(a.access_token)).reply); assert((await say(a.access_token)).reply); assert.equal((await say(a.access_token)).error, 'daily_limit');
  assert((await say(b.access_token)).reply); assert.equal((await say(b.access_token)).error, 'coach_unavailable');
  assert.equal(n.log.coach.length, 3); assert(d.out.includes('daily total'));
} finally { d.kill('SIGKILL'); n.server.close(); n.server.closeAllConnections(); }
console.log('coach server: dropped connection, long messages, daily limits, settings, sign-in, Premium, OpenAI request and errors, limits, clean restart');
