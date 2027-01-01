// Deletes the account of the person who calls it, and nobody else's. Apple requires this for any
// app with sign-up. The encrypted backup goes with the account (see supabase/backups.sql).
//
// Deploy: Supabase → Edge Functions → Deploy a new function → Via Editor, named exactly
// "delete-account", with "Verify JWT" left on. Supabase supplies its own keys.
// Later, add REVENUECAT_SECRET_KEY under Edge Function Secrets to erase purchase records too.

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

// The project's secret key. It never leaves this function.
function secretKey() {
  try {
    const key = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default;
    if (key) return key;
  } catch (e) {}
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
}

// New keys (sb_secret_…) go in `apikey` only; the older service_role key is also a bearer token.
const asServer = (key) => ({ apikey: key, ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }) });

async function handle(req) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

  const signIn = /^Bearer (\S+)$/i.exec(req.headers.get('authorization') || '');
  if (!signIn) return reply(401, { error: 'signed_out' });
  const url = (Deno.env.get('SUPABASE_URL') || '').replace(/\/$/, '');
  const key = secretKey();
  if (!url || !key) return reply(500, { error: 'not_set_up' });

  try {
    // Supabase says who is calling. Nothing in the request itself can name another account.
    const who = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: key, Authorization: `Bearer ${signIn[1]}` },
      signal: AbortSignal.timeout(10000),
    });
    const user = await who.json().catch(() => null);
    // Deleted a moment ago, but the answer never reached the phone: that's done, not an error.
    if (!who.ok && user && user.error_code === 'user_not_found') return reply(200, { ok: true });
    if (who.status === 401 || who.status === 403) return reply(401, { error: 'signed_out' });
    if (!who.ok || !user || !user.id) return reply(503, { error: 'signin_check_unavailable' });

    const id = encodeURIComponent(user.id);
    const gone = await fetch(`${url}/auth/v1/admin/users/${id}`, {
      method: 'DELETE',
      headers: asServer(key),
      signal: AbortSignal.timeout(10000),
    });
    if (!gone.ok && gone.status !== 404) {
      console.error('[delete-account] Supabase status', gone.status);
      return reply(502, { error: 'delete_failed' });
    }

    // Best effort: the account is already gone. Subscriptions are cancelled in the store, not here.
    const rc = Deno.env.get('REVENUECAT_SECRET_KEY');
    if (rc) {
      const r = await fetch(`https://api.revenuecat.com/v1/subscribers/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${rc}` },
        signal: AbortSignal.timeout(10000),
      }).catch(() => null);
      if (!r || (!r.ok && r.status !== 404)) console.error('[delete-account] RevenueCat status', r ? r.status : 'unreachable');
    }
    return reply(200, { ok: true });
  } catch (e) {
    console.error('[delete-account]', e.message);
    return reply(502, { error: 'delete_failed' });
  }
}

Deno.serve(handle);
