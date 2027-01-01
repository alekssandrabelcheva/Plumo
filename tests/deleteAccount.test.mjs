// The delete-account function, on its own: who may delete what, and what happens when things fail.
import assert from 'node:assert/strict';
const env = {}; let handle; let calls; let answers;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handle = h; } };
await import('../supabase/functions/delete-account/index.ts');
const errors = []; console.error = (...a) => errors.push(a.join(' '));
globalThis.fetch = async (url, o = {}) => {
  calls.push({ url, method: o.method || 'GET', h: o.headers });
  const a = answers[url.includes('revenuecat') ? 'rc' : url.includes('/admin/') ? 'del' : 'who'];
  if (a === 'down') throw new Error('unreachable');
  return new Response(JSON.stringify(a[1]), { status: a[0] });
};
const call = async (over = {}, req = {}) => {
  calls = []; answers = { who: [200, { id: 'me' }], del: [200, {}], rc: [200, {}], ...over };
  const r = await handle(new Request('http://x/functions/v1/delete-account', { method: 'POST', headers: { authorization: 'Bearer my-token' }, ...req }));
  return r.status;
};
const deletes = () => calls.filter((c) => c.method === 'DELETE');

assert.equal(await call(), 500); assert.equal(calls.length, 0); // no keys: does nothing
Object.assign(env, { SUPABASE_URL: 'http://sb', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}' });
assert.equal(await call(), 200);
assert.deepEqual(deletes().map((c) => c.url), ['http://sb/auth/v1/admin/users/me']);
assert.deepEqual(deletes()[0].h, { apikey: 'sb_secret_x' }); // new keys never go in Authorization
// Naming someone else in the request changes nothing.
await call({}, { body: JSON.stringify({ id: 'someone-else', user_id: 'someone-else' }) });
assert.deepEqual(deletes().map((c) => c.url), ['http://sb/auth/v1/admin/users/me']);
// Nobody is deleted without a valid sign-in, or when it can't be checked.
assert.equal(await call({}, { headers: {} }), 401); assert.equal(calls.length, 0);
for (const [who, status] of [[[401, {}], 401], [[403, { error_code: 'bad_jwt' }], 401], [[500, {}], 503], [[200, {}], 503], ['down', 502]]) {
  assert.equal(await call({ who }), status); assert.equal(deletes().length, 0);
}
assert.equal(await call({}, { method: 'GET' }), 405); assert.equal(calls.length, 0);
assert.equal(await call({}, { method: 'OPTIONS' }), 204); assert.equal(calls.length, 0);
// Asking again after it worked is fine; a real failure is reported.
assert.equal(await call({ who: [403, { error_code: 'user_not_found' }] }), 200); assert.equal(deletes().length, 0);
assert.equal(await call({ del: [404, {}] }), 200);
assert.equal(await call({ del: [500, {}] }), 502); assert.equal(await call({ del: 'down' }), 502);
// RevenueCat: only with its key, only after the account is gone, and never blocking.
env.REVENUECAT_SECRET_KEY = 'rc';
assert.equal(await call(), 200); assert.equal(deletes()[1].url, 'https://api.revenuecat.com/v1/subscribers/me');
assert.equal(await call({ rc: 'down' }), 200); assert.equal(await call({ del: [500, {}] }), 502); assert.equal(deletes().length, 1);
// The older kind of key still works.
env.SUPABASE_SECRET_KEYS = ''; env.SUPABASE_SERVICE_ROLE_KEY = 'eyJold'; await call(); assert.equal(deletes()[0].h.Authorization, 'Bearer eyJold');
assert(!errors.join().includes('sb_secret') && !errors.join().includes('my-token')); // nothing secret in the logs
console.log('account deletion: own account only, signed in only, failures reported');
