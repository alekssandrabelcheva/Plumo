import 'react-native-url-polyfill/auto';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config';
import { removeAccountData } from './store';

// Two modes:
// - 'live': real accounts with Supabase (set EXPO_PUBLIC_SUPABASE_URL and _ANON_KEY).
// - 'preview': no keys yet. The account is kept on this device only, so the whole
//   flow can be tried. It is NOT secure and must never ship to the stores.
export const AUTH_MODE = SUPABASE_URL && SUPABASE_ANON_KEY ? 'live' : 'preview';

const PREVIEW_KEY = 'plumo.previewAccount';
const LAST_USER_KEY = 'plumo.lastUser';
const AuthCtx = createContext(null);

let supabase = null;
function client() {
  if (!supabase && AUTH_MODE === 'live') {
    const { createClient } = require('@supabase/supabase-js');
    supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
    });
  }
  return supabase;
}
export const getSupabase = client;

const toUser = (u) => (u ? { id: u.id, email: u.email, name: (u.user_metadata && u.user_metadata.name) || '' } : null);
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

export function friendlyAuthError(e) {
  const m = String((e && e.message) || e || '');
  if (/invalid login/i.test(m)) return 'That email and password don’t match.';
  if (/token|otp|code/i.test(m) && /expired|invalid/i.test(m)) return 'That code isn’t right, or it has expired. Check it, or ask for a new one.';
  if (/different from the old/i.test(m)) return 'That’s already your password. Go back and sign in with it.';
  if (/rate limit|security purposes|too many/i.test(m)) return 'Too many tries just now. Wait a minute, then try again.';
  if (/already registered|already exists/i.test(m)) return 'There’s already an account with that email. Try signing in.';
  if (/password/i.test(m) && /6|short|weak/i.test(m)) return 'Use a password of at least 8 characters.';
  if (/network|fetch/i.test(m)) return 'No connection. Check your internet and try again.';
  return m || 'Something went wrong. Please try again.';
}

// Signed up, but the code from the email hasn't been entered yet.
export const needsConfirm = (e) => /not confirmed/i.test(String((e && e.message) || ''));

// Offline, or the server didn't answer: says nothing about whether the sign-in is still good.
const unreachable = (e) => !!e && (e.name === 'AuthRetryableFetchError' || /network|fetch|timed? ?out/i.test(String(e.message)));

// The real accounts with a planner on this phone (preview accounts have other ids).
async function accountsHere() {
  const keys = await AsyncStorage.getAllKeys();
  return keys.map((k) => (/^plumo\.data\.([0-9a-f]{8}-[0-9a-f-]{27})$/.exec(k) || [])[1]).filter(Boolean);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const userRef = useRef(null);
  userRef.current = user;
  // Shown on the sign-in screen after a planner was removed because its account is gone.
  const [notice, setNotice] = useState('');
  // Set by sync.js: stops saving and syncing, so nothing is written back after a wipe.
  const beforeWipe = useRef(null);
  const sweeping = useRef(false);

  // An account deleted on another phone: remove its planner here too, signed in or not.
  // Only a recorded deletion counts (supabase/account-deleted.sql). An error, no connection,
  // an expired sign-in, or an account Supabase simply doesn't know never removes anything.
  const removeDeleted = useCallback(async () => {
    if (AUTH_MODE !== 'live' || sweeping.current) return;
    sweeping.current = true;
    try {
      for (const id of await accountsHere()) {
        const { data, error } = await client().rpc('account_deleted', { account: id });
        if (error || data !== true) continue;
        const mine = !!userRef.current && userRef.current.id === id;
        if (mine && beforeWipe.current) beforeWipe.current();
        await removeAccountData(id);
        // The name and email kept for opening offline go too.
        const last = await AsyncStorage.getItem(LAST_USER_KEY);
        if (last && last.includes(id)) await AsyncStorage.removeItem(LAST_USER_KEY);
        if (mine) {
          try { await client().auth.signOut({ scope: 'local' }); } catch (e) {}
          setUser(null);
        }
        if (mine || !userRef.current) setNotice('This account was deleted, so its planner was removed from this phone.');
      }
    } catch (e) {
      // Asked again the next time the app opens.
    } finally {
      sweeping.current = false;
    }
  }, []);
  const [ready, setReady] = useState(false);
  // True from entering a reset code until the new password is saved: signed in to Supabase,
  // but the app stays on the reset screen.
  const resetting = useRef(false);

  useEffect(() => {
    let sub;
    (async () => {
      if (AUTH_MODE === 'live') {
        // Offline or a failed token refresh must not lock someone out of the planner on their
        // own phone: fall back to the last signed-in person, and only sign out when asked to.
        // (getSession doesn't throw offline: it returns no session plus an error, and can retry for
        // half a minute first, so after a moment the planner opens without waiting for it.)
        const sb = client();
        let last = null;
        try {
          const raw = await AsyncStorage.getItem(LAST_USER_KEY);
          last = raw ? JSON.parse(raw) : null;
        } catch (e) {}
        const check = sb.auth.getSession()
          .catch((error) => ({ data: null, error }))
          .then(({ data, error }) => {
            const u = toUser(data && data.session && data.session.user);
            if (u) {
              setUser(u);
              AsyncStorage.setItem(LAST_USER_KEY, JSON.stringify(u)).catch(() => {});
            } else if (last && unreachable(error)) setUser(last);
            else setUser(null);
          });
        let timer;
        const slow = last ? new Promise((r) => { timer = setTimeout(() => r('slow'), 2500); }) : null;
        if ((await (slow ? Promise.race([check, slow]) : check)) === 'slow') setUser(last);
        clearTimeout(timer);
        try {
          sub = sb.auth.onAuthStateChange((event, session) => {
            if (resetting.current) return;
            const u = toUser(session && session.user);
            if (u) {
              setUser(u);
              AsyncStorage.setItem(LAST_USER_KEY, JSON.stringify(u)).catch(() => {});
            } else if (event === 'SIGNED_OUT') {
              setUser(null);
              AsyncStorage.removeItem(LAST_USER_KEY).catch(() => {});
              // (Supabase must not be called from inside this callback.)
              setTimeout(removeDeleted, 500);
            }
          }).data.subscription;
        } catch (e) {}
        setTimeout(removeDeleted, 500);
      } else {
        try {
          const raw = await AsyncStorage.getItem(PREVIEW_KEY);
          const acc = raw ? JSON.parse(raw) : null;
          if (acc && acc.signedIn) setUser({ id: acc.id, email: acc.email, name: acc.name });
        } catch (e) {}
      }
      setReady(true);
    })();
    return () => sub && sub.unsubscribe();
  }, []);

  const signUp = useCallback(async ({ name, email, password }) => {
    email = email.trim().toLowerCase();
    if (!name.trim()) throw new Error('Add your name.');
    if (!emailOk(email)) throw new Error('That email doesn’t look right.');
    if (password.length < 8) throw new Error('Use a password of at least 8 characters.');
    if (AUTH_MODE === 'live') {
      const { data, error } = await client().auth.signUp({ email, password, options: { data: { name: name.trim() } } });
      if (error) throw error;
      // An email that already has an account gets this answer, and no email is sent.
      if (!data.session && data.user && data.user.identities && !data.user.identities.length) throw new Error('already registered');
      if (!data.session) return { needsConfirm: true };
      return {};
    }
    const acc = { id: 'local-' + Date.now().toString(36), name: name.trim(), email, pw: password, signedIn: true };
    await AsyncStorage.setItem(PREVIEW_KEY, JSON.stringify(acc));
    setUser({ id: acc.id, email, name: acc.name });
    return {};
  }, []);

  const signIn = useCallback(async ({ email, password }) => {
    email = email.trim().toLowerCase();
    if (AUTH_MODE === 'live') {
      const { error } = await client().auth.signInWithPassword({ email, password });
      if (error) throw error;
      return;
    }
    const raw = await AsyncStorage.getItem(PREVIEW_KEY);
    const acc = raw ? JSON.parse(raw) : null;
    if (!acc || acc.email !== email || acc.pw !== password) throw new Error('Invalid login credentials');
    acc.signedIn = true;
    await AsyncStorage.setItem(PREVIEW_KEY, JSON.stringify(acc));
    setUser({ id: acc.id, email: acc.email, name: acc.name });
  }, []);

  // Checks the password of the signed-in person (to lock the backup with it).
  const checkPassword = useCallback(async (password) => {
    if (!user) return false;
    if (AUTH_MODE === 'live') {
      const { error } = await client().auth.signInWithPassword({ email: user.email, password });
      if (error && /network|fetch/i.test(String(error.message))) throw error;
      return !error;
    }
    const raw = await AsyncStorage.getItem(PREVIEW_KEY);
    const acc = raw ? JSON.parse(raw) : null;
    return !!acc && acc.pw === password;
  }, [user]);

  const resetPassword = useCallback(async (email) => {
    email = email.trim().toLowerCase();
    if (!emailOk(email)) throw new Error('Enter the email you signed up with.');
    if (AUTH_MODE === 'live') {
      const { error } = await client().auth.resetPasswordForEmail(email);
      if (error) throw error;
    }
  }, []);

  // The emails hold a code to type in, not a link, so they work whichever device opens them.
  // (The Supabase email templates must include {{ .Token }}: see supabase/email-templates.)
  const confirmEmail = useCallback(async ({ email, code }) => {
    const { error } = await client().auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.replace(/\D/g, ''), type: 'signup' });
    if (error) throw error;
  }, []);

  const resendCode = useCallback(async (email) => {
    const { error } = await client().auth.resend({ type: 'signup', email: email.trim().toLowerCase() });
    if (error) throw error;
  }, []);

  // The code works once. If only saving the password fails, trying again skips the code.
  const finishReset = useCallback(async ({ email, code, password }) => {
    if (password.length < 8) throw new Error('Use a password of at least 8 characters.');
    const sb = client();
    if (!resetting.current) {
      resetting.current = true;
      const { error } = await sb.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.replace(/\D/g, ''), type: 'recovery' })
        .catch((e) => ({ error: e }));
      if (error) {
        resetting.current = false;
        throw error;
      }
    }
    const { data, error } = await sb.auth.updateUser({ password });
    if (error) throw error;
    resetting.current = false;
    const u = toUser(data.user);
    AsyncStorage.setItem(LAST_USER_KEY, JSON.stringify(u)).catch(() => {});
    setUser(u);
  }, []);

  // Left the reset screen after the code, before choosing a password: stay signed out.
  const cancelReset = useCallback(async () => {
    if (!resetting.current) return;
    try { await client().auth.signOut({ scope: 'local' }); } catch (e) {}
    resetting.current = false;
  }, []);

  const signOut = useCallback(async () => {
    if (AUTH_MODE === 'live') {
      // Signs out on this phone even when offline (the server session then just expires).
      try { await client().auth.signOut({ scope: 'local' }); } catch (e) {}
      AsyncStorage.removeItem(LAST_USER_KEY).catch(() => {});
      setUser(null);
    } else {
      const raw = await AsyncStorage.getItem(PREVIEW_KEY);
      if (raw) await AsyncStorage.setItem(PREVIEW_KEY, JSON.stringify({ ...JSON.parse(raw), signedIn: false }));
      setUser(null);
    }
  }, []);

  const updateName = useCallback(async (name) => {
    if (AUTH_MODE === 'live') {
      const { data, error } = await client().auth.updateUser({ data: { name } });
      if (error) throw error;
      setUser(toUser(data.user));
    } else {
      const raw = await AsyncStorage.getItem(PREVIEW_KEY);
      if (raw) await AsyncStorage.setItem(PREVIEW_KEY, JSON.stringify({ ...JSON.parse(raw), name }));
      setUser((u) => ({ ...u, name }));
    }
  }, []);

  // Access token for calls to the coach server and the delete-account function.
  const token = useCallback(async () => {
    if (AUTH_MODE !== 'live') return null;
    const { data } = await client().auth.getSession();
    return data.session ? data.session.access_token : null;
  }, []);

  // Deleting the account is required by Apple for any app with sign-up.
  // Live: the Supabase function in supabase/functions/delete-account does it (it needs the secret key).
  // beforeSignOut runs once the account is gone but before the app leaves it (to wipe local data).
  const deleteAccount = useCallback(async (beforeSignOut) => {
    if (AUTH_MODE === 'live') {
      const sorry = 'Couldn’t delete the account right now. Check your connection and try again.';
      const t = await token();
      if (!t) throw new Error(sorry);
      const res = await fetch(`${SUPABASE_URL}/functions/v1/delete-account`, { method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${t}` } }).catch(() => null);
      if (!res || !res.ok) throw new Error(sorry);
      if (beforeSignOut) await beforeSignOut();
      try { await client().auth.signOut({ scope: 'local' }); } catch (e) {}
      AsyncStorage.removeItem(LAST_USER_KEY).catch(() => {});
      setUser(null);
    } else {
      await AsyncStorage.removeItem(PREVIEW_KEY);
      if (beforeSignOut) await beforeSignOut();
      setUser(null);
    }
  }, [token]);

  const value = useMemo(
    () => ({ user, ready, mode: AUTH_MODE, signUp, signIn, signOut, resetPassword, confirmEmail, resendCode, finishReset, cancelReset, updateName, deleteAccount, token, checkPassword, removeDeleted, beforeWipe, notice, setNotice }),
    [user, ready, signUp, signIn, signOut, resetPassword, confirmEmail, resendCode, finishReset, cancelReset, updateName, deleteAccount, token, checkPassword, removeDeleted, notice]
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  return useContext(AuthCtx);
}
