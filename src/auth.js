import 'react-native-url-polyfill/auto';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SERVER_URL, SUPABASE_ANON_KEY, SUPABASE_URL } from './config';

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
  if (/already registered|already exists/i.test(m)) return 'There’s already an account with that email. Try signing in.';
  if (/password/i.test(m) && /6|short|weak/i.test(m)) return 'Use a password of at least 8 characters.';
  if (/confirm/i.test(m)) return 'Check your inbox to confirm your email, then sign in.';
  if (/network|fetch/i.test(m)) return 'No connection. Check your internet and try again.';
  return m || 'Something went wrong. Please try again.';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let sub;
    (async () => {
      if (AUTH_MODE === 'live') {
        // Offline or a failed token refresh must not lock someone out of the planner on their
        // own phone: fall back to the last signed-in person, and only sign out when asked to.
        const sb = client();
        try {
          const { data } = await sb.auth.getSession();
          const u = toUser(data && data.session && data.session.user);
          if (u) {
            setUser(u);
            AsyncStorage.setItem(LAST_USER_KEY, JSON.stringify(u)).catch(() => {});
          } else setUser(null);
        } catch (e) {
          try {
            const raw = await AsyncStorage.getItem(LAST_USER_KEY);
            if (raw) setUser(JSON.parse(raw));
          } catch (e2) {}
        }
        try {
          sub = sb.auth.onAuthStateChange((event, session) => {
            const u = toUser(session && session.user);
            if (u) {
              setUser(u);
              AsyncStorage.setItem(LAST_USER_KEY, JSON.stringify(u)).catch(() => {});
            } else if (event === 'SIGNED_OUT') {
              setUser(null);
              AsyncStorage.removeItem(LAST_USER_KEY).catch(() => {});
            }
          }).data.subscription;
        } catch (e) {}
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

  // Access token for calls to your own server (coach, account deletion).
  const token = useCallback(async () => {
    if (AUTH_MODE !== 'live') return null;
    const { data } = await client().auth.getSession();
    return data.session ? data.session.access_token : null;
  }, []);

  // Deleting the account is required by Apple for any app with sign-up.
  // Live: the server deletes the Supabase user (it needs the service-role key).
  // beforeSignOut runs once the account is gone but before the app leaves it (to wipe local data).
  const deleteAccount = useCallback(async (beforeSignOut) => {
    if (AUTH_MODE === 'live') {
      if (!SERVER_URL) throw new Error('Account deletion needs EXPO_PUBLIC_SERVER_URL.');
      const t = await token();
      const res = await fetch(`${SERVER_URL}/account/delete`, { method: 'POST', headers: { Authorization: `Bearer ${t}` } });
      if (!res.ok) throw new Error('Couldn’t delete the account right now. Please try again.');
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
    () => ({ user, ready, mode: AUTH_MODE, signUp, signIn, signOut, resetPassword, updateName, deleteAccount, token, checkPassword }),
    [user, ready, signUp, signIn, signOut, resetPassword, updateName, deleteAccount, token, checkPassword]
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  return useContext(AuthCtx);
}
