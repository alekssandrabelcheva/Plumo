import React, { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { useTheme } from '../theme';
import { useAuth } from '../auth';
import { useBilling } from '../billing';
import { cleanBackupFiles } from '../backupFile';
import { removeAccountData, useNav, useStore } from '../store';
import { statusLine, useSync } from '../sync';
import { LINKS } from '../config';
import { Btn, Card, ConfirmLink, Input, LinkBtn, Notice, PalettePicker, Row, Screen, T } from '../components';
import { CoachCard, HealthCard, LockCard, RemindersCard, WidgetCard } from './Connected';

export default function Account() {
  const th = useTheme();
  const { user, mode, signOut, updateName, deleteAccount } = useAuth();
  const { premium, plan, plans, restore, manageUrl, mode: billMode, endPreview } = useBilling();
  const { openPaywall, open } = useNav();
  const { stopSaving, flush } = useStore();
  const sync = useSync();
  const [name, setName] = useState(user.name);
  const [msg, setMsg] = useState('');
  useEffect(() => setName(user.name), [user.name]);

  const saveName = async () => {
    const n = name.trim();
    if (n && n !== user.name) {
      try {
        await updateName(n);
      } catch (e) {
        setMsg('Couldn’t save your name. Try again.');
      }
    }
  };

  return (
    <Screen>
      <View style={{ gap: 4, paddingBottom: 18 }}>
        <T v="hero">Account</T>
        <T v="small">{user.email}</T>
      </View>

      <Card>
        <T v="small">Name</T>
        <Input value={name} accessibilityLabel="Your name" onChangeText={setName} onBlur={saveName} onSubmitEditing={saveName} autoCapitalize="words" />
      </Card>

      <Card>
        <T v="h3">Colours</T>
        <PalettePicker />
        <T v="small">Changes on this phone straight away. Light or dark follows your phone’s setting.</T>
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="h3">Plan</T>
          <T v="med" c={premium ? th.deep : th.mute}>{premium ? `Premium · ${plans[plan].title}` : 'Free'}</T>
        </Row>
        {premium ? (
          <>
            <T v="small">
              {plans[plan].price} / {plans[plan].per}. Manage or cancel your subscription in your {manageUrl.includes('apple') ? 'App Store' : 'Google Play'} account.
            </T>
            <Row gap={18} style={{ flexWrap: 'wrap' }}>
              {billMode === 'live' ? <LinkBtn title="Manage subscription" onPress={() => Linking.openURL(manageUrl)} /> : null}
              {billMode === 'preview' ? <LinkBtn title="Back to Free (preview)" onPress={endPreview} color={th.mute} /> : null}
            </Row>
          </>
        ) : (
          <>
            <T v="small">Unlock week insights, unlimited habits and goals, and the AI coaches.</T>
            <Row gap={16} style={{ flexWrap: 'wrap' }}>
              <Btn title="See Premium" kind="primary" onPress={() => openPaywall()} />
              <LinkBtn
                title="Restore purchases"
                color={th.mute}
                onPress={async () => {
                  setMsg('');
                  try {
                    if (!(await restore())) setMsg('No active subscription found.');
                  } catch (e) {
                    setMsg('Couldn’t restore right now.');
                  }
                }}
              />
            </Row>
          </>
        )}
        {msg ? <Notice>{msg}</Notice> : null}
      </Card>

      <Card onPress={() => open('Backup')}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="h3">Backup and sync</T>
          <T v="med" c={th.deep}>Open →</T>
        </Row>
        <T v="small">{statusLine(sync.status)} Locked with your password before it leaves this phone. Save a backup file there too.</T>
        {sync.on ? <T v="small" c={sync.codeSaved ? undefined : th.deep}>{sync.codeSaved ? 'Your recovery code is here.' : 'Your recovery code is here. Keep a copy: it unlocks your backup if you forget your password.'}</T> : null}
      </Card>

      <RemindersCard />
      <LockCard />
      <WidgetCard />
      <HealthCard />
      <CoachCard />

      <Card>
        <T v="h3">Your data</T>
        <T v="small">
          Your planner, journal and gratitude are kept on this phone and, with backup on, in an encrypted copy that can’t be read without your password or recovery code. Your account holds your name, email and plan. When you use a coach, it receives your messages and a short summary: your word of the year, goal, habit and target names and progress, energy, today’s one thing and your weekly check-in. That goes through our server to OpenAI, the company that runs the AI. Steps, water, exercise, sleep and mindful minutes are only included if you allow it. Your journal, gratitude, Don’t forget list and year review are never sent to a coach.
        </T>
        <Row gap={18} style={{ flexWrap: 'wrap' }}>
          <LinkBtn title="Privacy Policy" onPress={() => Linking.openURL(LINKS.privacy)} color={th.mute} />
          <LinkBtn title="Terms" onPress={() => Linking.openURL(LINKS.terms)} color={th.mute} />
        </Row>
      </Card>

      <Card>
        <Btn
          title="Sign out"
          onPress={async () => {
            // Upload the latest changes first (gives up after a few seconds if offline).
            flush();
            await Promise.race([sync.syncNow(), new Promise((r) => setTimeout(r, 4000))]);
            signOut();
          }}
          style={{ alignSelf: 'flex-start' }}
        />
        <T v="small">
          Deleting your account removes your name, email and sign-in, your backup, and this account’s planner on this phone, for good. Other phones remove it the next time Plumo opens there with a connection.
          {premium ? ' It doesn’t cancel your subscription: cancel that in your store account first.' : ''}
        </T>
        <ConfirmLink
          label="Delete account"
          onConfirm={async () => {
            setMsg('');
            try {
              const uid = user.id;
              // Once the account is deleted, wipe its planner from this phone and save nothing more.
              await deleteAccount(async () => {
                sync.stop();
                stopSaving();
                await removeAccountData(uid).catch(() => {});
                cleanBackupFiles();
              });
            } catch (e) {
              setMsg(e.message);
            }
          }}
        />
        {mode === 'preview' ? <T v="small">Preview mode: your account is saved on this device only.</T> : null}
      </Card>
    </Screen>
  );
}
