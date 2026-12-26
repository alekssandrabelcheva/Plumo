import React, { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { useTheme } from '../theme';
import { useAuth } from '../auth';
import { useBilling } from '../billing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { dataKey, useNav } from '../store';
import { LINKS } from '../config';
import { Btn, Card, ConfirmLink, Input, LinkBtn, Row, Screen, T } from '../components';

export default function Account() {
  const th = useTheme();
  const { user, mode, signOut, updateName, deleteAccount } = useAuth();
  const { premium, plan, plans, restore, manageUrl, mode: billMode, endPreview } = useBilling();
  const { openPaywall } = useNav();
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
        <Input value={name} onChangeText={setName} onBlur={saveName} onSubmitEditing={saveName} autoCapitalize="words" />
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
        {msg ? <T v="label" c={th.danger}>{msg}</T> : null}
      </Card>

      <Card>
        <T v="h3">Your data</T>
        <T v="small">
          Your planner, journal and gratitude are stored on this phone. Your account holds only your name, email and plan. The AI coaches receive a short summary of your goals, habits and week, never your journal.
        </T>
        <Row gap={18} style={{ flexWrap: 'wrap' }}>
          <LinkBtn title="Privacy Policy" onPress={() => Linking.openURL(LINKS.privacy)} color={th.mute} />
          <LinkBtn title="Terms" onPress={() => Linking.openURL(LINKS.terms)} color={th.mute} />
        </Row>
      </Card>

      <Card>
        <Btn title="Sign out" onPress={signOut} style={{ alignSelf: 'flex-start' }} />
        <T v="small">
          Deleting your account removes your name, email and sign-in, and this account’s planner on this phone, for good.
          {premium ? ' It doesn’t cancel your subscription: cancel that in your store account first.' : ''}
        </T>
        <ConfirmLink
          label="Delete account"
          onConfirm={async () => {
            setMsg('');
            try {
              const uid = user.id;
              await deleteAccount();
              // Also wipe this account's planner from the phone (after the last save has run).
              setTimeout(() => {
                AsyncStorage.multiRemove([dataKey(uid), `plumo.previewPremium.${uid}`]).catch(() => {});
              }, 600);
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
