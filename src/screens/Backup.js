import React, { useRef, useState } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';
import { F, useTheme } from '../theme';
import { useAuth } from '../auth';
import { useNav, useStore } from '../store';
import { since, statusLine, useSync } from '../sync';
import { pickBackupFile, readBackupFile, saveBackupFile } from '../backupFile';
import { fmtDate } from '../utils';
import { Btn, Card, ConfirmLink, Input, LinkBtn, Notice, Row, Screen, T } from '../components';

const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, Menlo, monospace' });

// Unlocks the backup on this phone with the password, or the recovery code after a reset.
export function UnlockForm({ onSkip }) {
  const th = useTheme();
  const sync = useSync();
  const { checkPassword } = useAuth();
  const { fresh } = useStore();
  // Just signed in and still locked: that password was tried and doesn't open it, so a reset came between.
  const [useCode, setUseCode] = useState(() => sync.hasPendingPassword());
  const [pw, setPw] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const needPw = !sync.hasPendingPassword();
  const pwRef = useRef(null);

  const run = async (fn) => {
    if (busy) return;
    setBusy(true);
    setMsg('');
    try {
      await fn();
    } catch (e) {
      setMsg('Can’t reach your backup right now. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const unlock = () =>
    run(async () => {
      if (useCode) {
        if (needPw && !(await checkPassword(pw))) return setMsg('That isn’t your current password.');
        const r = await sync.unlock({ code, password: needPw ? pw : undefined });
        if (r !== 'ok') setMsg('That recovery code doesn’t unlock this backup. Check it and try again.');
      } else {
        const r = await sync.unlock({ password: pw });
        if (r !== 'ok') setMsg('That password doesn’t unlock your backup. If you reset your password since, use your recovery code instead.');
      }
    });

  const startNew = () =>
    run(async () => {
      if (needPw && !(await checkPassword(pw))) return setMsg('Enter your current password above first.');
      await sync.startNew(needPw ? pw : undefined);
    });

  return (
    <View style={{ gap: 12 }}>
      <T mute>
        {useCode
          ? 'Your planner is backed up and locked. If you’ve reset your password, enter the recovery code you saved when you turned on backup.'
          : 'Your planner is backed up and locked with your password. Enter it to bring everything to this phone.'}
      </T>
      {useCode ? (
        <Input
          value={code}
          onChangeText={setCode}
          placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel="Recovery code"
          next={needPw ? pwRef : undefined}
          onSubmitEditing={needPw ? undefined : unlock}
          style={{ fontFamily: mono, letterSpacing: 1 }}
        />
      ) : null}
      {!useCode || needPw ? (
        <Input
          ref={pwRef}
          value={pw}
          onChangeText={setPw}
          placeholder={useCode ? 'Your current password' : 'Password'}
          secureTextEntry
          autoCapitalize="none"
          accessibilityLabel={useCode ? 'Your current password' : 'Password'}
          onSubmitEditing={unlock}
        />
      ) : null}
      {msg ? <Notice>{msg}</Notice> : null}
      <Row gap={16} style={{ flexWrap: 'wrap' }}>
        <Btn kind="fill" title={busy ? 'Unlocking…' : 'Unlock'} onPress={unlock} disabled={busy} />
        {busy ? <ActivityIndicator color={th.mute} /> : null}
      </Row>
      <LinkBtn title={useCode ? 'Use a password instead' : 'I reset my password: use my recovery code'} onPress={() => { setUseCode(!useCode); setMsg(''); }} />
      <View style={{ gap: 2, paddingTop: 8 }}>
        <T v="small">{fresh
          ? 'Lost your recovery code too? You can begin again with an empty planner. The old backup is replaced and can’t be opened again.'
          : 'Lost your recovery code too? You can start a new backup from what’s on this phone. The old backup is replaced and can’t be opened again.'}</T>
        <ConfirmLink label="Start a new backup" onConfirm={startNew} />
      </View>
      {onSkip ? <LinkBtn title="Not now" color={th.mute} onPress={onSkip} /> : null}
    </View>
  );
}

// Shown before the planner on a phone that has no planner yet: brings the backup back.
export function SyncGate({ children }) {
  const th = useTheme();
  const sync = useSync();
  const store = useStore();
  const full = (body) => (
    <View style={{ flex: 1, backgroundColor: th.bg, justifyContent: 'center', padding: 28, gap: 14 }}>{body}</View>
  );
  if (sync.firstCheck === 'waiting') {
    return full(
      <View style={{ alignItems: 'center', gap: 14 }}>
        <ActivityIndicator color={th.mute} />
        <T mute>Opening your planner…</T>
      </View>
    );
  }
  if (sync.firstCheck === 'offline') {
    return full(
      <>
        <Text style={{ fontFamily: F.serif, fontSize: 30, color: th.ink }}>Can’t reach your backup</Text>
        <T mute>Connect to the internet to bring your planner to this phone.</T>
        <Btn kind="fill" title="Try again" onPress={sync.retryFirstCheck} style={{ alignSelf: 'flex-start' }} />
        <LinkBtn title="Start without it for now" color={th.mute} onPress={sync.skipFirstCheck} />
      </>
    );
  }
  if (sync.firstCheck === 'done' && store.fresh && sync.status.state === 'update') {
    return full(
      <>
        <Text style={{ fontFamily: F.serif, fontSize: 30, color: th.ink }}>Update Plumo first</Text>
        <T mute>Your planner was saved by a newer version of the app. Update Plumo on this phone, then open it again.</T>
        <Btn kind="fill" title="Try again" onPress={sync.retryFirstCheck} style={{ alignSelf: 'flex-start' }} />
        <LinkBtn title="Start without it for now" color={th.mute} onPress={sync.skipFirstCheck} />
      </>
    );
  }
  if (sync.firstCheck === 'done' && store.fresh && sync.status.state === 'locked') {
    return (
      <Screen>
        <View style={{ paddingTop: 48, gap: 14 }}>
          <Text style={{ fontFamily: F.serif, fontSize: 34, color: th.ink }}>Welcome back</Text>
          <UnlockForm onSkip={sync.skipFirstCheck} />
        </View>
      </Screen>
    );
  }
  return children;
}

// A quiet reminder at the end of Today when nothing is being backed up. "Not now" hides it until next
// launch. The recovery code is never brought up here: it lives in Account.
let hiddenThisLaunch = false;
export function BackupNudge() {
  const th = useTheme();
  const sync = useSync();
  const { open } = useNav();
  const [hidden, setHidden] = useState(hiddenThisLaunch);
  if (hidden || !sync) return null;
  const st = sync.status.state;
  let text = '';
  let action = '';
  if (st === 'locked') {
    text = 'Your backup is locked on this phone, so changes here aren’t backed up.';
    action = 'Unlock';
  } else if (st === 'off') {
    text = 'Back up your planner, so it’s safe if you lose or change your phone.';
    action = 'Turn on backup';
  } else if (st === 'update') {
    text = 'Your backup was saved by a newer Plumo. Update the app on this phone to keep backing up.';
    action = 'See backup';
  } else if ((st === 'error' || st === 'offline') && sync.status.at && Date.now() - sync.status.at > 3 * 86400000) {
    text = `Your last backup was ${since(sync.status.at)}. Plumo keeps trying.`;
    action = 'See backup';
  } else return null;
  return (
    <Card style={{ gap: 6 }}>
      <T v="small" c={th.ink}>{text}</T>
      <Row gap={20}>
        <LinkBtn title={`${action} →`} onPress={() => open('Backup')} />
        <LinkBtn title="Not now" color={th.mute} onPress={() => { hiddenThisLaunch = true; setHidden(true); }} />
      </Row>
    </Card>
  );
}

export default function Backup() {
  const th = useTheme();
  const sync = useSync();
  const store = useStore();
  const { checkPassword } = useAuth();
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [fileMsg, setFileMsg] = useState('');
  const [picked, setPicked] = useState(null);
  const st = sync.status.state;

  const turnOn = async () => {
    if (busy) return;
    setBusy(true);
    setMsg('');
    try {
      if (!(await checkPassword(pw))) setMsg('That isn’t your password.');
      else if ((await sync.turnOn(pw)) !== 'ok') setMsg('That password doesn’t unlock your backup.');
      else setPw('');
    } catch (e) {
      setMsg('Can’t reach the server right now. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    setFileMsg('');
    setPicked(null);
    try {
      const text = await pickBackupFile();
      if (text == null) return;
      setPicked(readBackupFile(text));
    } catch (e) {
      setFileMsg(e.message || 'That file couldn’t be opened.');
    }
  };

  return (
    <Screen>
      <View style={{ gap: 6, paddingBottom: 18 }}>
        <T v="hero">Backup and sync</T>
        <T mute>
          Your planner, journal and gratitude are locked on this phone with your password before they’re uploaded. What’s
          stored on our server can’t be read without your password or your recovery code. Sign in on another phone and
          everything comes back; changes on one phone appear on the others.
        </T>
      </View>

      <Card>
        {sync.on ? (
          <>
            <T v="h3">Backup is on</T>
            <T v="small" accessibilityLiveRegion="polite">{statusLine(sync.status)}</T>
            <LinkBtn title="Back up now" onPress={sync.syncNow} />
          </>
        ) : st === 'locked' ? (
          <>
            <T v="h3">Unlock your backup</T>
            <UnlockForm />
          </>
        ) : st === 'off' ? (
          <>
            <T v="h3">Turn on backup</T>
            <T v="small">Enter your password. It locks your backup, so only you can open it.</T>
            <Input value={pw} onChangeText={setPw} placeholder="Password" secureTextEntry autoCapitalize="none" accessibilityLabel="Password" onSubmitEditing={turnOn} />
            {msg ? <Notice>{msg}</Notice> : null}
            <Btn kind="fill" title={busy ? 'Turning on…' : 'Turn on backup'} onPress={turnOn} disabled={busy || !pw} style={{ alignSelf: 'flex-start' }} />
          </>
        ) : (
          <>
            <T v="h3">Backup</T>
            <T v="small">{statusLine(sync.status)}</T>
            <LinkBtn title="Try again" onPress={sync.retryFirstCheck} />
          </>
        )}
      </Card>

      {sync.on ? (
        <Card>
          <T v="h3">Recovery code</T>
          {sync.code ? (
            <>
              <Text selectable accessibilityLabel={`Recovery code ${sync.code.split('').join(' ')}`} style={{ fontFamily: mono, fontSize: 19, letterSpacing: 1, color: th.ink, paddingVertical: 6 }}>
                {sync.code}
              </Text>
              <T v="small">
                If you ever reset your password, this code unlocks your backup. Keep it somewhere safe away from this phone, like a password manager or on paper. We can’t recover it for you.
              </T>
              {sync.codeWaiting ? <T v="small" c={th.deep}>This code works once your next backup has gone through.</T> : null}
              {sync.codeSaved ? (
                <T v="small" c={th.deep}>Saved. Thank you.</T>
              ) : (
                <Btn kind="fill" title="I’ve saved it" onPress={sync.markCodeSaved} style={{ alignSelf: 'flex-start' }} />
              )}
            </>
          ) : (
            <T v="small">Your recovery code was shown on the phone where it was last made. If you don’t have it, make a new one.</T>
          )}
          <ConfirmLink label={sync.code ? 'Make a new code (the old one stops working)' : 'Make a new recovery code'} onConfirm={sync.newCode} />
        </Card>
      ) : null}

      <Card>
        <T v="h3">Backup file</T>
        <T v="small">Save a copy of everything as a file to keep wherever you like. The file isn’t locked, so keep it somewhere private.</T>
        <Row gap={16} style={{ flexWrap: 'wrap' }}>
          <Btn
            title="Save a backup file"
            onPress={async () => {
              setFileMsg('');
              try {
                store.flush();
                await saveBackupFile(store.set, store.days);
              } catch (e) {
                setFileMsg('The file couldn’t be saved. Try again.');
              }
            }}
          />
          <LinkBtn title="Restore from a file" onPress={restore} />
        </Row>
        {picked ? (
          <View style={{ gap: 8, paddingTop: 6 }}>
            <T v="small" c={th.ink}>
              Backup file{picked.saved ? ` from ${fmtDate(picked.saved)}` : ''} with {Object.keys(picked.days).length} days. Restoring replaces everything in your planner on this phone
              {sync.on ? ' and in your backup' : ''}. You can undo it straight after.
            </T>
            <Row gap={16} style={{ flexWrap: 'wrap' }}>
              <Btn
                kind="fill"
                title="Replace my planner"
                onPress={() => {
                  store.replaceAll('Planner restored from the file', { set: picked.set, days: picked.days });
                  setPicked(null);
                }}
              />
              <LinkBtn title="Cancel" color={th.mute} onPress={() => setPicked(null)} />
            </Row>
          </View>
        ) : null}
        {fileMsg ? <Notice>{fileMsg}</Notice> : null}
      </Card>
    </Screen>
  );
}
