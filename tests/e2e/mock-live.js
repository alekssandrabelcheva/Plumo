// Stand-ins for Supabase (sign-in, backups table), RevenueCat and OpenAI, so live mode can be
// tested without keys. Emails aren't sent: the code is always 123456 (a resent one 654321).
const http = require('http');
const SERVICE = 'sb_secret_test', ANON = 'anon-key', RC = 'rc-secret', AI = 'ai-secret';

// The real delete-account function, as Supabase would run it.
let runDelete;
const realFetch = globalThis.fetch;
globalThis.Deno = { env: { get: (k) => ({ SUPABASE_URL: 'http://localhost:8791', SUPABASE_SECRET_KEYS: JSON.stringify({ default: SERVICE }), REVENUECAT_SECRET_KEY: RC })[k] }, serve: (h) => { runDelete = h; } };
globalThis.fetch = (u, o) => realFetch(String(u).replace('https://api.revenuecat.com', 'http://localhost:8791'), o);
import('../../supabase/functions/delete-account/index.ts');

function mock() {
  const users = {}; // email -> { id, email, name, pw, confirmed, code }
  const tokens = {}; // access or refresh token -> email
  const backups = {}; // user id -> row
  const log = { failDelete: false, existsDown: false, coach: [], deleted: [], rcDeleted: [], premium: {} };
  let n = 0;
  const pub = (u, extra = {}) => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, user_metadata: { name: u.name }, app_metadata: {}, identities: [{ id: u.id }], created_at: '2027-01-01T00:00:00Z', ...extra });
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const session = (u) => {
    n += 1;
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const access_token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, exp, n })}.c2ln`;
    const refresh_token = `refresh-${n}`;
    tokens[access_token] = u.email; tokens[refresh_token] = u.email;
    return { access_token, refresh_token, token_type: 'bearer', expires_in: 3600, expires_at: exp, user: pub(u) };
  };
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*, authorization, apikey, content-type, prefer, accept-profile, content-profile, x-client-info, x-supabase-api-version', 'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS', 'Access-Control-Expose-Headers': '*' };
      const j = (s, o) => { res.writeHead(s, { 'content-type': 'application/json', ...cors }); res.end(o === undefined ? '' : JSON.stringify(o)); };
      const bad = (s, code, msg) => j(s, { code: s, error_code: code, msg });
      if (req.method === 'OPTIONS' && !req.url.startsWith('/functions/')) { res.writeHead(204, cors); return res.end(); }
      const url = new URL(req.url, 'http://x');
      if (url.pathname === '/functions/v1/delete-account') {
        runDelete(new Request(`http://x${req.url}`, { method: req.method, headers: req.headers, body: raw || undefined }))
          .then(async (r) => { res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(await r.text()); });
        return undefined;
      }
      const body = raw ? JSON.parse(raw) : {};
      const bearer = (req.headers.authorization || '').replace('Bearer ', '');
      const me = users[tokens[bearer]];
      const at = `${req.method} ${url.pathname}`;
      const u = users[body.email];
      if (at === 'POST /auth/v1/signup') {
        if (u && u.confirmed) return j(200, pub(u, { identities: [] }));
        users[body.email] = { id: `00000000-0000-4000-8000-${String(Object.keys(users).length + 1).padStart(12, '0')}`, email: body.email, name: body.data.name, pw: body.password, confirmed: false, code: '123456' };
        return j(200, pub(users[body.email]));
      }
      if (at === 'POST /auth/v1/verify') {
        if (!u || !u.code || u.code !== body.token) return bad(403, 'otp_expired', 'Token has expired or is invalid');
        u.code = null; u.confirmed = true;
        return j(200, session(u));
      }
      if (at === 'POST /auth/v1/resend') { if (u) u.code = '654321'; return j(200, {}); }
      if (at === 'POST /auth/v1/recover') { if (u) u.code = '123456'; return j(200, {}); }
      if (at === 'POST /auth/v1/token') {
        if (url.searchParams.get('grant_type') === 'refresh_token') {
          const r = users[tokens[body.refresh_token]];
          return r ? j(200, session(r)) : bad(400, 'refresh_token_not_found', 'Invalid Refresh Token: Refresh Token Not Found');
        }
        if (!u || u.pw !== body.password) return bad(400, 'invalid_credentials', 'Invalid login credentials');
        if (!u.confirmed) return bad(400, 'email_not_confirmed', 'Email not confirmed');
        return j(200, session(u));
      }
      if (at === 'POST /auth/v1/logout') return j(204);
      if (url.pathname === '/auth/v1/user') {
        if (!me) return bad(401, 'bad_jwt', 'invalid JWT');
        if (req.method === 'PUT') {
          if (body.password && body.password === me.pw) return bad(422, 'same_password', 'New password should be different from the old password.');
          if (body.password) me.pw = body.password;
          if (body.data) me.name = body.data.name;
        }
        return j(200, pub(me));
      }
      if (req.method === 'DELETE' && url.pathname.startsWith('/auth/v1/admin/users/')) {
        // New secret keys belong in `apikey`, never in Authorization.
        if (req.headers.apikey !== SERVICE || bearer) return bad(401, 'bad_jwt', 'not allowed');
        if (log.failDelete) return bad(500, 'unexpected_failure', 'try later');
        const id = url.pathname.split('/').pop();
        log.deleted.push(id); delete backups[id];
        Object.keys(users).forEach((e) => users[e].id === id && delete users[e]);
        return j(200, {});
      }
      // supabase/account-deleted.sql
      if (at === 'POST /rest/v1/rpc/account_deleted') {
        if (log.existsDown) return j(404, { code: 'PGRST202', message: 'Could not find the function' });
        return j(200, log.deleted.includes(body.account) && !Object.values(users).some((x) => x.id === body.account));
      }
      if (url.pathname === '/rest/v1/backups') {
        // Row-level security: without a sign-in there is simply nothing to see.
        const id = (url.searchParams.get('user_id') || '').replace('eq.', '');
        const row = me && backups[me.id];
        if (req.method === 'GET') return j(200, row && id === me.id ? [{ rev: row.rev, keys: row.keys, data: row.data }] : []);
        if (!me) return j(401, { code: '42501', message: 'new row violates row-level security policy for table "backups"' });
        if (req.method === 'POST') {
          if (row) return j(409, { code: '23505', message: 'duplicate key value violates unique constraint' });
          if (body.user_id !== me.id) return j(403, { code: '42501', message: 'row-level security' });
          backups[me.id] = body;
          return j(201);
        }
        if (req.method === 'PATCH') {
          if (!row || id !== me.id || url.searchParams.get('rev') !== `eq.${row.rev}`) return j(200, []);
          Object.assign(row, body);
          return j(200, [{ rev: row.rev }]);
        }
      }
      if (url.pathname.startsWith('/v1/subscribers/')) {
        if (bearer !== RC) return j(401, {});
        const id = decodeURIComponent(url.pathname.split('/').pop());
        if (req.method === 'DELETE') { log.rcDeleted.push(id); return j(200, {}); }
        return j(200, { subscriber: { entitlements: log.premium[id] ? { premium: { expires_date: '2099-01-01T00:00:00Z' } } : {} } });
      }
      if (at === 'POST /v1/responses') {
        if (bearer !== AI) return j(401, { error: { code: 'invalid_api_key' } });
        const ok = body.model && body.instructions && body.store === false && Array.isArray(body.input) && body.input[0].role === 'user'
          && body.input.every((x) => ['user', 'assistant'].includes(x.role) && typeof x.content === 'string');
        if (!ok) return j(400, { error: { code: 'invalid_request' } });
        log.coach.push(body);
        const said = (content, more = {}) => j(200, { status: 'completed', incomplete_details: null, output: [{ type: 'reasoning', summary: [] }, { type: 'message', role: 'assistant', content }], ...more });
        if (log.ai === 'spend') return j(429, { error: { code: 'project_spend_limit_exceeded' } });
        if (log.ai === 'refusal') return said([{ type: 'refusal', refusal: 'no' }]);
        if (log.ai === 'filter') return said([{ type: 'output_text', text: 'Half' }], { status: 'incomplete', incomplete_details: { reason: 'content_filter' } });
        if (log.ai === 'empty') return j(200, { status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' }, output: [{ type: 'reasoning', summary: [] }] });
        if (log.ai === 'slow') return setTimeout(() => said([{ type: 'output_text', text: 'Slow reply' }]), 1500);
        return said([{ type: 'output_text', text: `Coach reply ${log.coach.length}` }]);
      }
      return j(404, { message: `mock: ${at}` });
    });
  });
  return { server, users, backups, log, keys: { SERVICE, ANON, RC, AI } };
}
module.exports = { mock };
