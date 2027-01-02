// Backup and sync. The planner is encrypted on the phone (see vault.js) and kept in one
// row per account on the server (Supabase table `backups`, see supabase/backups.sql).
// Every phone merges what it has with the backup field by field (see merge.js), so changes made
// on two phones are both kept. Days are only removed when a whole planner is restored from a file.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AUTH_MODE, getSupabase, useAuth } from './auth';
import { useStore } from './store';
import * as V from './vault';
import { adoptPlan, mergeSnaps, replaceSnap } from './merge';
import { DATA_VERSION } from './utils';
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

const payload = (s) => ({ v: DATA_VERSION, gen: s.gen || 0, set: s.set, setT: s.setT, days: s.days, dayT: s.dayT });
const isOffline = (e) => /network|fetch|timed? ?out|connection|offline/i.test(String((e && e.message) || e));

const SyncCtx = createContext(null);

export function SyncProvider({ children }) {
  const store = useStore();
  const { removeDeleted, beforeWipe } = useAuth();
  const uid = store.uid;
  const storeRef = useRef(store);
  storeRef.current = store;

  // vault: { dk (base64), code (or null if unknown on this phone), codeSaved } and, until the next upload
  // has worked: pend (new locked copies of the key), replace ("start a new backup": overwrite, don't merge)
  // adopt (first unlock on this phone: the backup's plan is the real one) and join (this phone was locked out by a
  // new backup made on another one: keep everything from both). They are saved with the key,
  // because closing the app in between would otherwise leave a backup nobody can open.
  const [vault, setVaultState] = useState(undefined);
  const vaultRef = useRef(undefined);
  const [status, setStatus] = useState({ state: 'starting' });
  // First visit on this phone: hold the planner back until the backup has been checked,
  // so setup isn't shown to someone whose planner is on its way.
  const [firstCheck, setFirstCheck] = useState(store.fresh ? 'waiting' : 'done');
  const meta = useRef({ rev: null, at: 0 });
  const keysRef = useRef(null); // the locked copies of the data key, as last seen
  const codeChecked = useRef(null); // the locked copy this phone's recovery code was last tried on
  const busy = useRef(false);
  const again = useRef(false);
  const stopped = useRef(false);
  const running = useRef(null); // the check that's under way, so a second caller can wait for its answer

  const setVault = useCallback(
    async (v) => {
      vaultRef.current = v;
      setVaultState(v);
      if (v) await AsyncStorage.setItem(vaultKey(uid), JSON.stringify(v));
      else {
        await AsyncStorage.removeItem(vaultKey(uid));
        storeRef.current.setAgreed(null);
      }
    },
    [uid]
  );
  const patchVault = useCallback((x) => (vaultRef.current ? setVault({ ...vaultRef.current, ...x }) : null), [setVault]);
  const saveMeta = useCallback((m) => {
    meta.current = { ...meta.current, ...m };
    AsyncStorage.setItem(metaKey(uid), JSON.stringify(meta.current)).catch(() => {});
  }, [uid]);

  // Returns true when the backup couldn't be reached or saved.
  const runSync = useCallback(async () => {
    setStatus((s) => ({ ...s, state: 'syncing' }));
    try {
      for (let tries = 0; tries < 4; tries++) {
        const row = await cloud.get(uid);
        if (row) keysRef.current = row.keys;
        const flags = vaultRef.current;
        if (!flags) return false;
        const dk = V.fromB64(flags.dk);
        const local = storeRef.current.snapshot();
        // A file was restored while this was waiting for the backup, and that can still be undone.
        // Nothing may be uploaded yet: it runs again when Undo goes away.
        if (local.held) {
          setStatus({ state: meta.current.at ? 'ok' : 'starting', at: meta.current.at });
          return false;
        }
        let merged = local;
        let toRemote = true;
        if (row && !flags.replace) {
          let remote;
          try {
            remote = V.decryptData(dk, uid, row.data);
          } catch (e) {
            // Locked with another key (a new backup was started on another phone).
            await setVault(null);
            setStatus({ state: 'locked', at: meta.current.at });
            return false;
          }
          // Written by a newer Plumo on another phone: this one would drop what it doesn't know. Leave it alone.
          if (Number(remote.v) > DATA_VERSION) {
            setStatus({ state: 'update', at: meta.current.at });
            return false;
          }
          // A planner restored here replaces the backup once, and only if the backup was open at the time.
          if (local.replace && !flags.adopt && (remote.gen || 0) < local.gen) {
            merged = replaceSnap(local, remote);
            if (merged !== local) storeRef.current.applyMerged(merged);
          } else {
            storeRef.current.replaceDone();
            const first = !!(flags.adopt || flags.join);
            const m = mergeSnaps(first ? adoptPlan(local, remote, !flags.adopt) : local, remote);
            merged = m.merged;
            toRemote = m.toRemote;
            if (m.toLocal || first) storeRef.current.applyMerged(merged);
            storeRef.current.setAgreed(remote);
            if (first) await patchVault({ adopt: undefined, join: undefined });
          }
          // A new code made on another phone: this phone's old one no longer works, so stop showing it.
          const rc = JSON.stringify(row.keys && row.keys.rc);
          if (flags.code && !(flags.pend && flags.pend.rc) && codeChecked.current !== rc) {
            if (V.unlockWithCode(row.keys, uid, flags.code)) codeChecked.current = rc;
            else await patchVault({ code: null, codeSaved: true });
          }
        }
        if (!toRemote && !flags.pend) {
          saveMeta({ rev: row.rev, at: Date.now() });
          setStatus({ state: 'ok', at: Date.now() });
          return false;
        }
        const keys = { ...((row && row.keys) || {}), ...(flags.pend || {}) };
        if (!keys.pw && !keys.rc) {
          // Nothing could ever open this backup: don't pretend it's safe. Ask to set it up again.
          await setVault(null);
          setStatus({ state: 'off', at: 0 });
          return false;
        }
        try {
          const rev = await cloud.put(uid, { keys, data: V.encryptData(dk, uid, payload(merged)) }, row ? row.rev : null);
          keysRef.current = keys;
          storeRef.current.setAgreed(merged);
          // Unless something newer was set while this was uploading.
          const now = vaultRef.current;
          if (now && (now.pend || now.replace || now.adopt || now.join) && now.pend === flags.pend) await patchVault({ pend: undefined, replace: undefined, adopt: undefined, join: undefined });
          if (local.replace && storeRef.current.snapshot().gen === local.gen) storeRef.current.replaceDone();
          saveMeta({ rev, at: Date.now() });
          setStatus({ state: 'ok', at: Date.now() });
          return false;
        } catch (e) {
          if (e !== CONFLICT) throw e;
        }
      }
      throw new Error('busy');
    } catch (e) {
      setStatus({ state: isOffline(e) ? 'offline' : 'error', at: meta.current.at, why: String((e && e.message) || e) });
      // The server refused: perhaps the account was deleted on another phone.
      if (!isOffline(e)) removeDeleted();
      return true;
    }
  }, [uid, setVault, patchVault, saveMeta, removeDeleted]);

  const syncNow = useCallback(async () => {
    if (!vaultRef.current || stopped.current) return false;
    // A planner was just restored from a file: wait while that can still be undone.
    if (storeRef.current.snapshot().held) return false;
    if (busy.current) {
      again.current = true;
      return running.current;
    }
    busy.current = true;
    running.current = runSync();
    try {
      const failed = await running.current;
      failedRef.current = failed;
      return failed;
    } finally {
      busy.current = false;
      if (again.current) {
        again.current = false;
        setTimeout(() => syncNow(), 0);
      }
    }
  }, [runSync]);

  // Hold a phone without a planner back from setup while its backup is there but hasn't arrived.
  const failedRef = useRef(false);
  const settle = useCallback(() => {
    const v = vaultRef.current;
    const known = meta.current.rev != null || !!keysRef.current || !!(v && v.adopt);
    setFirstCheck(storeRef.current.fresh && v && known && failedRef.current ? 'offline' : 'done');
  }, []);

  // Opens the backup with a password or recovery code, or starts one if there is none.
  // Returns 'ok', 'wrong' (doesn't unlock it) or throws when the server can't be reached.
  const connect = useCallback(
    async ({ password, code, startNew }) => {
      const row = await cloud.get(uid);
      if (row && (row.keys && (row.keys.pw || row.keys.rc)) && !startNew) {
        let dk = password ? await V.unlockWithPassword(row.keys, uid, password) : null;
        const byCode = !dk && code ? V.unlockWithCode(row.keys, uid, code) : null;
        if (!dk && !byCode) return 'wrong';
        keysRef.current = row.keys;
        let pend;
        if (byCode) {
          dk = byCode;
          // Unlocked with the code (say, after a password reset): lock it with the
          // current password too, so the code isn't needed next time.
          if (password) pend = { pw: (await V.lockKey(dk, uid, { password })).pw };
        }
        const typed = byCode ? V.normaliseCode(code).match(/.{5}/g).join('-') : null;
        // A phone that has never synced has at most a fresh setup made while the backup was locked.
        // It must not replace the real habits and goals. One that has synced keeps its own too: see adoptPlan.
        const adopt = meta.current.rev == null || storeRef.current.snapshot().replace || undefined;
        await setVault({ dk: V.toB64(dk), code: typed, codeSaved: true, pend, adopt, join: !adopt || undefined });
      } else {
        if (!password) return 'wrong';
        const dk = V.newDataKey();
        const newCode = V.newRecoveryCode();
        const pend = await V.lockKey(dk, uid, { password, code: newCode });
        await setVault({ dk: V.toB64(dk), code: newCode, codeSaved: false, pend, replace: !!row || undefined });
      }
      if (password && password === pendingPassword) pendingPassword = null;
      await syncNow();
      return 'ok';
    },
    [uid, setVault, syncNow]
  );

  // Signed in again after a password reset, on a phone that still has the key: lock the key with the
  // new password. The password stays in memory until that is saved here; the upload can come later.
  const relocking = useRef(false);
  const relock = useCallback(async () => {
    const pw = pendingPassword;
    if (!pw || !keysRef.current || !vaultRef.current || relocking.current) return;
    relocking.current = true;
    try {
      if (!(await V.unlockWithPassword(keysRef.current, uid, pw)) && vaultRef.current) {
        const key = (await V.lockKey(V.fromB64(vaultRef.current.dk), uid, { password: pw })).pw;
        await patchVault({ pend: { ...(vaultRef.current.pend || {}), pw: key } });
        if (pendingPassword === pw) pendingPassword = null;
        await syncNow();
      } else if (pendingPassword === pw) pendingPassword = null;
    } finally {
      relocking.current = false;
    }
  }, [uid, patchVault, syncNow]);
  useEffect(() => { if (status.state === 'ok' && pendingPassword) relock().catch(() => {}); }, [status, relock]);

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
          await relock();
        } else if (pendingPassword) {
          const pw = pendingPassword;
          const r = await connect({ password: pw });
          if (r === 'ok') pendingPassword = null;
          else setStatus({ state: 'locked', at: 0 });
        } else {
          const row = await cloud.get(uid);
          if (row) keysRef.current = row.keys;
          setStatus({ state: row && row.keys ? 'locked' : 'off', at: 0 });
        }
        if (alive) settle();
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
    if (store.undo && store.snapshot().held) return undefined; // runs again when Undo goes away
    const t = setTimeout(syncNow, 4000);
    return () => clearTimeout(t);
  }, [store.saves, store.undo, syncNow]);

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
      settle();
    }
    return r;
  }, [connect, settle]);

  const turnOn = useCallback((password) => connect({ password }), [connect]);
  const startNew = useCallback(async (password) => {
    const r = await connect({ password: password || pendingPassword, startNew: true });
    if (r === 'ok') setFirstCheck('done');
    return r;
  }, [connect]);

  const newCode = useCallback(async () => {
    const v = vaultRef.current;
    if (!v) return;
    const code = V.newRecoveryCode();
    const { rc } = await V.lockKey(V.fromB64(v.dk), uid, { code });
    await patchVault({ code, codeSaved: false, pend: { ...((vaultRef.current || {}).pend || {}), rc } });
    await syncNow();
  }, [uid, patchVault, syncNow]);

  const markCodeSaved = useCallback(() => patchVault({ codeSaved: true }), [patchVault]);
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
      } else setStatus({ state: row && row.keys ? 'locked' : 'off', at: 0 });
      settle();
    } catch (e) {
      setFirstCheck('offline');
    }
  }, [uid, connect, syncNow, settle]);

  const value = useMemo(
    () => ({
      status,
      on: !!vault,
      code: vault ? vault.code : null,
      // A new code only opens the backup once it has been uploaded.
      codeWaiting: !!(vault && vault.pend && vault.pend.rc),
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
    case 'update':
      return `Your backup was saved by a newer Plumo. Update the app on this phone to keep backing up.${last}`;
    case 'locked':
      return 'Your backup is locked on this phone.';
    case 'off':
      return 'Backup is off.';
    default:
      return 'Checking your backup…';
  }
}
