// Plumo server: AI coaches + account deletion. Node 18+, no dependencies.
// Usage: ANTHROPIC_API_KEY=sk-... node coach-server.js
// Env:
//   ANTHROPIC_API_KEY          required for the coaches
//   PORT (8787), COACH_MODEL (claude-sonnet-5-5), COACH_LIMIT_PER_HOUR (40), ANTHROPIC_BASE_URL (optional)
//   SUPABASE_URL               your Supabase project URL: turns on sign-in checks
//   SUPABASE_SERVICE_ROLE_KEY  secret; needed to check tokens and delete accounts (never put it in the app)
//   REVENUECAT_SECRET_KEY      secret; when set, /coach is only for people with the "premium" entitlement
// Without the SUPABASE_* values the server runs open, for local testing only.

const http = require('http');

const PORT = Number(process.env.PORT) || 8787;
const KEY = process.env.ANTHROPIC_API_KEY || '';
const MODEL = process.env.COACH_MODEL || 'claude-sonnet-5-5';
const LIMIT = Number(process.env.COACH_LIMIT_PER_HOUR) || 40;
const API = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '') + '/v1/messages';
const MAX_BODY = 40 * 1024;
const MAX_MSG = 2000;
const MAX_CTX = 4000;
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const RC_SECRET = process.env.REVENUECAT_SECRET_KEY || '';
const ENTITLEMENT = process.env.REVENUECAT_ENTITLEMENT || 'premium';
const RC_API = (process.env.REVENUECAT_API_URL || 'https://api.revenuecat.com').replace(/\/$/, '');
const AUTH_ON = !!(SUPABASE_URL && SERVICE_KEY);

const SHARED = `You are a coach inside "Plumo", a personal life-planner app for 2027.
Rules for every reply:
- Keep replies short and practical: usually 2 to 5 sentences or a short list. Warm, plain language. No headings.
- Use the planner context below when it helps, but don't recite it back.
- You are not a doctor, therapist or financial adviser. Make no medical, therapy or financial claims or diagnoses.
- If the person seems to be in crisis, at risk of harming themselves or others, or in an emergency, gently encourage them to contact local emergency services or a crisis line right away, and to reach out to someone they trust.`;

const COACHES = {
  goals: `${SHARED}
You are the Goals coach. Help the person make progress on their yearly goals: break goals into small next steps and milestones, plan the week, notice what's working, and get unstuck. Ask at most one question per reply.`,
  food: `${SHARED}
You are the Food & water coach. Share general, everyday ideas about balanced eating, simple meals and drinking enough water.
Strict limits:
- Never give calorie targets, weight-loss diets, fasting or restriction plans, or supplement doses.
- If the person mentions a medical condition, pregnancy or breastfeeding, allergies, an eating disorder, or distress about food or their body, kindly suggest they talk to a doctor or registered dietitian, and keep your reply gentle and non-prescriptive.
- Focus on adding good things (water, vegetables, regular meals) rather than cutting things out.`,
  week: `${SHARED}
You are the Week coach. Help the person reflect on their week using their weekly check-in, habits and energy: celebrate what went well, be kind about what was hard, and help them choose one focus for next week.`,
};

const hits = new Map(); // ip -> [timestamps]
function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (list.length >= LIMIT) {
    hits.set(ip, list);
    return true;
  }
  list.push(now);
  hits.set(ip, list);
  return false;
}
setInterval(() => {
  const now = Date.now();
  for (const [ip, list] of hits) if (!list.some((t) => now - t < 3600e3)) hits.delete(ip);
}, 600e3).unref();

function send(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let tooBig = false;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) tooBig = true; // keep draining so we can still reply
      else chunks.push(c);
    });
    req.on('end', () =>
      tooBig
        ? reject(Object.assign(new Error('Request too large'), { status: 413 }))
        : resolve(Buffer.concat(chunks).toString('utf8'))
    );
    req.on('error', reject);
  });
}

function validate(body) {
  if (!body || typeof body !== 'object') return 'Invalid JSON body';
  if (!Object.prototype.hasOwnProperty.call(COACHES, body.coach)) return 'Unknown coach';
  if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > 40) return 'messages must be a non-empty array';
  for (const m of body.messages) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string' || !m.content.trim()) {
      return 'Each message needs role user/assistant and text content';
    }
  }
  if (body.context != null && typeof body.context !== 'string') return 'context must be a string';
  return null;
}

// Anthropic needs alternating roles starting with "user"; merge and trim to be safe.
function clean(messages) {
  const out = [];
  for (const m of messages.slice(-12)) {
    const content = m.content.slice(0, MAX_MSG);
    const last = out[out.length - 1];
    if (last && last.role === m.role) last.content += '\n\n' + content;
    else out.push({ role: m.role, content });
  }
  while (out.length && out[0].role !== 'user') out.shift();
  return out;
}

async function callClaude(coach, messages, context) {
  const system = `${COACHES[coach]}\n\nPlanner context (a summary; journal entries are private and never included):\n${context || '(none)'}`;
  const res = await fetch(API, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({ model: MODEL, max_tokens: 600, system, messages }),
    signal: AbortSignal.timeout(40000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data.error && data.error.message) || `Anthropic API error ${res.status}`;
    throw Object.assign(new Error(msg), { status: 502 });
  }
  const text = (data.content || [])
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('')
    .trim();
  if (!text) throw Object.assign(new Error('Empty reply'), { status: 502 });
  return text;
}

// Who is calling? Returns the Supabase user, or null.
async function currentUser(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  if (!m) return null;
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${m[1]}`, apikey: SERVICE_KEY },
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) return null;
  const u = await r.json().catch(() => null);
  return u && u.id ? u : null;
}

// Does this user have an active Premium subscription? (RevenueCat is the source of truth.)
const premiumCache = new Map(); // id -> { ok, at }
async function hasPremium(userId) {
  if (!RC_SECRET) return true;
  const hit = premiumCache.get(userId);
  if (hit && Date.now() - hit.at < 5 * 60e3) return hit.ok;
  const r = await fetch(`${RC_API}/v1/subscribers/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${RC_SECRET}` },
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) return false;
  const data = await r.json().catch(() => ({}));
  const ent = data.subscriber && data.subscriber.entitlements && data.subscriber.entitlements[ENTITLEMENT];
  const ok = !!ent && (!ent.expires_date || new Date(ent.expires_date).getTime() > Date.now());
  premiumCache.set(userId, { ok, at: Date.now() });
  return ok;
}

async function deleteUser(userId) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${SERVICE_KEY}`, apikey: SERVICE_KEY },
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw Object.assign(new Error(`Supabase delete failed (${r.status})`), { status: 502 });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {});
  const path = (req.url || '').split('?')[0];
  if (req.method === 'GET' && path === '/health') return send(res, 200, { ok: true, model: MODEL, key: !!KEY, auth: AUTH_ON, premiumCheck: !!RC_SECRET });

  if (req.method === 'POST' && path === '/account/delete') {
    if (!AUTH_ON) return send(res, 501, { error: 'Account deletion needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY' });
    try {
      const user = await currentUser(req);
      if (!user) return send(res, 401, { error: 'Please sign in again' });
      await deleteUser(user.id);
      console.log('[account] deleted', user.id);
      return send(res, 200, { ok: true });
    } catch (e) {
      console.error('[account]', e.message);
      return send(res, e.status || 500, { error: 'Could not delete the account right now' });
    }
  }

  if (req.method !== 'POST' || path !== '/coach') return send(res, 404, { error: 'Not found' });

  let who = (req.socket.remoteAddress || 'unknown').replace(/^::ffff:/, '');
  try {
    if (AUTH_ON) {
      const user = await currentUser(req);
      if (!user) return send(res, 401, { error: 'Please sign in again' });
      if (!(await hasPremium(user.id))) return send(res, 403, { error: 'Coaches are part of Premium' });
      who = user.id;
    }
  } catch (e) {
    console.error('[auth]', e.message);
    return send(res, 503, { error: 'Sign-in check is unavailable right now' });
  }
  if (limited(who)) return send(res, 429, { error: 'Too many messages this hour. Try again later.' });

  try {
    if (!KEY) return send(res, 500, { error: 'Server has no ANTHROPIC_API_KEY set' });
    let body;
    try {
      body = JSON.parse(await readBody(req));
    } catch (e) {
      if (e.status) throw e;
      return send(res, 400, { error: 'Invalid JSON body' });
    }
    const problem = validate(body);
    if (problem) return send(res, 400, { error: problem });
    const messages = clean(body.messages);
    if (!messages.length) return send(res, 400, { error: 'No user message' });
    const context = (body.context || '').slice(0, MAX_CTX);
    const reply = await callClaude(body.coach, messages, context);
    return send(res, 200, { reply });
  } catch (e) {
    console.error('[coach]', e.message);
    return send(res, e.status || 500, { error: e.status === 413 ? 'Request too large' : 'The coach is unavailable right now' });
  }
});

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Plumo server on http://0.0.0.0:${PORT} (coach model ${MODEL})`);
    if (!KEY) console.warn('Warning: ANTHROPIC_API_KEY is not set; coach requests will fail.');
    if (!AUTH_ON) console.warn('Warning: SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set: /coach is open to anyone. Local testing only.');
    else if (!RC_SECRET) console.warn('Warning: REVENUECAT_SECRET_KEY not set: any signed-in user can use the coaches.');
  });
}

module.exports = { server, validate, clean, COACHES };
