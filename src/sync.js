// Backup and sync. The planner is encrypted on the phone (see vault.js) and kept in one
// row per account on the server (Supabase table `backups`, see supabase/backups.sql).
// Every phone merges what it has with the backup: for the settings and for each day,
// the most recent change wins. Days are never deleted by a merge.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AUTH_MODE, getSupabase, useAuth } from './auth';
import { useStore } from './store';
import * as V from './vault';
import { mergeSnaps } from './merge';
export { mergeSnaps };

// The password typed at sign-in or sign-up, held in memory only, so the backup can be
// unlocked (or locked for the first time) without asking again. Never saved.
let pendingPassword = null;
export function rememberPassword(pw) {
  pendingPassword = pw || null;
}

const vaultKey = (uid) => `plumo.vault.${uid}`;
const metaKey = (uid) => `plumo.sync.${uid}`;
// Preview mode (no server keys): the "server" is a key on this device, so the whole
// flow can be tried. It stores exactly what the real server would: encrypted text.
const cloudKey = (uid) => `plumo.previewCloud.${uid}`;

const CONFLICT = new Error('conflict');
const MAX_BYTES = 15 * 1024 * 1024;

export const cloud = {
  async get(uid) {
    if (AUTH_MODE === 'live') {
      // Without a sign-in the server answers "no backup", which must never look like a real answer.
      const { data: s } = await getSupabase().auth.getSession();
      if (!s || !s.session) throw new Error('offline: no session');
      const { data, error } = await getSupabase().from('backups').select('rev, keys, data').eq('user_id', uid).maybeSingle();
      if (error) throw error;
      return data || null;
    }
    const raw = await AsyncStorage.getItem(cloudKey(uid));
    return raw ? JSON.parse(raw) : null;
  },
  // Writes only if the backup is still at `rev` (null: there is none yet), so two phones
  // saving at once never overwrite each other: the second one merges and tries again.
  async put(uid, { keys, data }, rev) {
    if (data.length > MAX_BYTES) throw new Error('too_large');
    const next = (rev || 0) + 1;
    if (AUTH_MODE === 'live') {
      const sb = getSupabase();
      if (rev == null) {
        const { error } = await sb.from('backups').insert({ user_id: uid, rev: next, keys, data });
        if (error) throw error.code === '23505' ? CONFLICT : error;
        return next;
      }
      const { data: rows, error } = await sb.from('backups').update({ rev: next, keys, data }).eq('user_id', uid).eq('rev', rev).select('rev');
      if (error) throw error;
      if (!rows || !rows.length) throw CONFLICT;
      return next;
    }
    const raw = await AsyncStorage.getItem(cloudKey(uid));
    const cur = raw ? JSON.parse(raw) : null;
    if ((cur ? cur.rev : null) !== rev) throw CONFLICT;
    await AsyncStorage.setItem(cloudKey(uid), JSON.stringify({ rev: next, keys, data }));
    return next;
  },
};

const payload = (s) => ({ v: 1, set: s.set, setT: s.setT, days: s.days, dayT: s.dayT });
const isOffline = (e) => /network|fetch|timed? ?out|connection|offline/i.test(String((e && e.message) || e));

const SyncCtx = createContext(null);

export function SyncProvider({ children }) {
  const store = useStore();
  const { removeDeleted, beforeWipe } = useAuth();
  const uid = store.uid;
  const storeRef = useRef(store);
  storeRef.current = store;

  // vault: { dk (base64), code (or null if unknown on this phone), codeSaved }
  const [vault, setVaultState] = useState(undefined);
  const vaultRef = useRef(undefined);
  const [status, setStatus] = useState({ state: 'starting' });
  // First visit on this phone: hold the planner back until the backup has been checked,
  // so setup isn't shown to someone whose planner is on its way.
  const [firstCheck, setFirstCheck] = useState(store.fresh ? 'waiting' : 'done');
  const meta = useRef({ rev: null, at: 0 });
  const keysRef = useRef(null); // the locked copies of the data key, as last seen
  const pendingKeys = useRef(null); // new locked copies still to upload
  const replaceRemote = useRef(false); // "start a new backup": overwrite, don't merge
  const preferRemote = useRef(false); // first unlock on this phone: the backup's plan wins
  const busy = useRef(false);
  const again = useRef(false);
  const stopped = useRef(false);

  const setVault = useCallback(
    async (v) => {
      vaultRef.current = v;
      setVaultState(v);
      if (v) await AsyncStorage.setItem(vaultKey(uid), JSON.stringify(v));
      else await AsyncStorage.removeItem(vaultKey(uid));
    },
    [uid]
  );
  const saveMeta = useCallback((m) => {
    meta.current = { ...meta.current, ...m };
    AsyncStorage.setItem(metaKey(uid), JSON.stringify(meta.current)).catch(() => {});
  }, [uid]);

  const syncNow = useCallback(async () => {
    const v = vaultRef.current;
    if (!v || stopped.current) return;
    if (busy.current) {
      again.current = true;
      return;
    }
    busy.current = true;
    setStatus((s) => ({ ...s, state: 'syncing' }));
    const dk = V.fromB64(v.dk);
    try {
      for (let tries = 0; tries < 4; tries++) {
        const row = await cloud.get(uid);
        if (row) keysRef.current = row.keys;
        const local = storeRef.current.snapshot();
        if (preferRemote.current) local.setT = 0;
        let merged = local;
        let toRemote = true;
        if (row && !replaceRemote.current) {
          let remote;
          try {
            remote = V.decryptData(dk, uid, row.data);
          } catch (e) {
            // Locked with another key (a new backup was started on another phone).
            await setVault(null);
            setStatus({ state: 'locked', at: meta.current.at });
            return;
          }
          const m = mergeSnaps(local, remote);
          merged = m.merged;
          toRemote = m.toRemote;
          if (m.toLocal) storeRef.current.applyMerged(merged);
          preferRemote.current = false;
        }
        if (!toRemote && !pendingKeys.current) {
          saveMeta({ rev: row.rev, at: Date.now() });
          setStatus({ state: 'ok', at: Date.now() });
          return;
        }
        const keys = pendingKeys.current || keysRef.current;
        try {
          const rev = await cloud.put(uid, { keys, data: V.encryptData(dk, uid, payload(merged)) }, row ? row.rev : null);
          keysRef.current = keys;
          pendingKeys.current = null;
          replaceRemote.current = false;
          saveMeta({ rev, at: Date.now() });
          setStatus({ state: 'ok', at: Date.now() });
          return;
        } catch (e) {
          if (e !== CONFLICT) throw e;
        }
      }
      throw new Error('busy');
    } catch (e) {
      setStatus({ state: isOffline(e) ? 'offline' : 'error', at: meta.current.at, why: String((e && e.message) || e) });
      // The server refused: perhaps the account was deleted on another phone.
      if (!isOffline(e)) removeDeleted();
    } finally {
      busy.current = false;
      if (again.current) {
        again.current = false;
        setTimeout(() => syncNow(), 0);
      }
    }
  }, [uid, setVault, saveMeta]);

  // Opens the backup with a password or recovery code, or starts one if there is none.
  // Returns 'ok', 'wrong' (doesn't unlock it) or throws when the server can't be reached.
  const connect = useCallback(
    async ({ password, code, startNew }) => {
      const row = await cloud.get(uid);
      if (row && !startNew) {
        let dk = password ? await V.unlockWithPassword(row.keys, uid, password) : null;
        const byCode = !dk && code ? V.unlockWithCode(row.keys, uid, code) : null;
        if (!dk && !byCode) return 'wrong';
        keysRef.current = row.keys;
        // This phone has never synced, so its plan is at most a fresh setup made while the backup
        // was locked. It must not replace the real habits and goals. Days are merged as always.
        if (meta.current.rev == null) preferRemote.current = true;
        if (byCode) {
          dk = byCode;
          // Unlocked with the code (say, after a password reset): lock it with the
          // current password too, so the code isn't needed next time.
          if (password) pendingKeys.current = { ...row.keys, pw: (await V.lockKey(dk, uid, { password })).pw };
        }
        const typed = byCode ? V.normaliseCode(code).match(/.{5}/g).join('-') : null;
        await setVault({ dk: V.toB64(dk), code: typed, codeSaved: true });
      } else {
        if (!password) return 'wrong';
        const dk = V.newDataKey();
        const newCode = V.newRecoveryCode();
        pendingKeys.current = await V.lockKey(dk, uid, { password, code: newCode });
        replaceRemote.current = !!row;
        await setVault({ dk: V.toB64(dk), code: newCode, codeSaved: false });
      }
      await syncNow();
      return 'ok';
    },
    [uid, setVault, syncNow]
  );

  // Start: load what this phone knows, then unlock with the sign-in password if needed.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [[, rawV], [, rawM]] = await AsyncStorage.multiGet([vaultKey(uid), metaKey(uid)]);
        if (rawM) meta.current = { rev: null, at: 0, ...JSON.parse(rawM) };
        const v = rawV ? JSON.parse(rawV) : null;
        if (!alive) return;
        vaultRef.current = v;
        setVaultState(v);
        if (v) {
          await syncNow();
          // Signed in again after a password reset, on a phone that still has the key:
          // lock the key with the new password.
          const pw = pendingPassword;
          if (pw && keysRef.current && !(await V.unlockWithPassword(keysRef.current, uid, pw)) && vaultRef.current) {
            pendingKeys.current = { ...keysRef.current, pw: (await V.lockKey(V.fromB64(vaultRef.current.dk), uid, { password: pw })).pw };
            await syncNow();
          }
          pendingPassword = null;
        } else if (pendingPassword) {
          const pw = pendingPassword;
          const r = await connect({ password: pw });
          if (r === 'ok') pendingPassword = null;
          else setStatus({ state: 'locked', at: 0 });
        } else {
          const row = await cloud.get(uid);
          if (row) keysRef.current = row.keys;
          setStatus({ state: row ? 'locked' : 'off', at: 0 });
        }
        if (alive) setFirstCheck('done');
      } catch (e) {
        if (!alive) return;
        setStatus({ state: 'offline', at: meta.current.at });
        setFirstCheck((f) => (f === 'waiting' ? 'offline' : f));
      }
    })();
    return () => {
      alive = false;
    };
  }, [uid]);

  // After saves: upload once things go quiet.
  const firstSaves = useRef(store.saves);
  useEffect(() => {
    if (store.saves === firstSaves.current || !vaultRef.current) return undefined;
    const t = setTimeout(syncNow, 4000);
    return () => clearTimeout(t);
  }, [store.saves, syncNow]);

  // Coming back to the app: fetch what other phones saved. Leaving: upload now.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') syncNow();
      else {
        storeRef.current.flush();
        setTimeout(syncNow, 50);
      }
    });
    const iv = setInterval(() => AppState.currentState === 'active' && syncNow(), 120000);
    return () => {
      sub.remove();
      clearInterval(iv);
    };
  }, [syncNow]);

  const unlock = useCallback(async ({ password, code }) => {
    const r = await connect({ password: password || pendingPassword, code });
    if (r === 'ok') {
      pendingPassword = null;
      setFirstCheck('done');
    }
    return r;
  }, [connect]);

  const turnOn = useCallback((password) => connect({ password }), [connect]);
  const startNew = useCallback(async (password) => {
    const r = await connect({ password: password || pendingPassword, startNew: true });
    if (r === 'ok') setFirstCheck('done');
    return r;
  }, [connect]);

  const newCode = useCallback(async () => {
    const v = vaultRef.current;
    if (!v || !keysRef.current) return;
    const code = V.newRecoveryCode();
    pendingKeys.current = { ...keysRef.current, rc: (await V.lockKey(V.fromB64(v.dk), uid, { code })).rc };
    await setVault({ ...v, code, codeSaved: false });
    await syncNow();
  }, [uid, setVault, syncNow]);

  const markCodeSaved = useCallback(() => vaultRef.current && setVault({ ...vaultRef.current, codeSaved: true }), [setVault]);
  const stop = useCallback(() => {
    stopped.current = true;
  }, []);
  useEffect(() => {
    beforeWipe.current = () => {
      stop();
      storeRef.current.stopSaving();
    };
    return () => { beforeWipe.current = null; };
  }, [stop, beforeWipe]);
  const skipFirstCheck = useCallback(() => setFirstCheck('skipped'), []);
  const retryFirstCheck = useCallback(async () => {
    setFirstCheck('waiting');
    try {
      const row = await cloud.get(uid);
      if (row) keysRef.current = row.keys;
      if (vaultRef.current) await syncNow();
      else if (pendingPassword) {
        if ((await connect({ password: pendingPassword })) === 'ok') pendingPassword = null;
        else setStatus({ state: 'locked', at: 0 });
      } else setStatus({ state: row ? 'locked' : 'off', at: 0 });
      setFirstCheck('done');
    } catch (e) {
      setFirstCheck('offline');
    }
  }, [uid, connect, syncNow]);

  const value = useMemo(
    () => ({
      status,
      on: !!vault,
      code: vault ? vault.code : null,
      codeSaved: vault ? !!vault.codeSaved : true,
      firstCheck,
      hasPendingPassword: () => !!pendingPassword,
      syncNow,
      unlock,
      turnOn,
      startNew,
      newCode,
      markCodeSaved,
      stop,
      skipFirstCheck,
      retryFirstCheck,
    }),
    [status, vault, firstCheck, syncNow, unlock, turnOn, startNew, newCode, markCodeSaved, stop, skipFirstCheck, retryFirstCheck]
  );
  return <SyncCtx.Provider value={value}>{children}</SyncCtx.Provider>;
}

export function useSync() {
  return useContext(SyncCtx);
}

// "Backed up 5 minutes ago" and friends.
export function since(at, now = Date.now()) {
  if (!at) return '';
  const m = Math.round((now - at) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} minute${m === 1 ? '' : 's'} ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
}

export function statusLine(s) {
  const last = s.at ? ` Last backup ${since(s.at)}.` : '';
  switch (s.state) {
    case 'ok':
      return `Backed up ${since(s.at)}.`;
    case 'syncing':
      return 'Backing up…';
    case 'offline':
      return `Waiting for a connection.${last}`;
    case 'error':
      return `The last backup didn’t go through. It will try again.${last}`;
    case 'locked':
      return 'Your backup is locked on this phone.';
    case 'off':
      return 'Backup is off.';
    default:
      return 'Checking your backup…';
  }
}
