import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native';
import { F, mix, useTheme } from '../theme';
import { useBilling } from '../billing';
import { useNav } from '../store';
import { FREE, freeWord, LINKS, PREMIUM_FEATURES } from '../config';
import { Btn, Card, LinkBtn, Notice, Row, Screen, T } from '../components';

function PlanOption({ p, on, onPress }) {
  const th = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      style={{ borderWidth: on ? 1.5 : 0.5, borderColor: on ? th.rose : th.line, borderRadius: 14, padding: 16, gap: 2, opacity: p.available ? 1 : 0.5 }}
    >
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="med">{p.title}</T>
        <Text style={{ fontFamily: F.serif, fontSize: 22, color: th.ink }}>
          {p.price}
          <Text style={{ fontFamily: F.sans, fontSize: 13, color: th.mute }}> / {p.per}</Text>
        </Text>
      </Row>
      <T v="small" c={on ? th.deep : undefined}>{[p.trial, p.note].filter(Boolean).join(' · ')}</T>
    </Pressable>
  );
}

export default function Paywall() {
  const th = useTheme();
  const { plans, purchase, restore, loadPlans, mode, premium } = useBilling();
  const { back, paywallReason } = useNav();
  const [pick, setPick] = useState('yearly');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const p = plans[pick];
  const closed = !plans.yearly.available && !plans.monthly.available;
  // Opened while offline, say: ask the store again each time this page opens.
  useEffect(() => { if (closed) loadPlans(); }, []);
  const retry = async () => {
    setBusy(true);
    setMsg('');
    if (!(await loadPlans())) setMsg('Still can’t reach the store. Check your connection and try again.');
    setBusy(false);
  };

  const buy = async () => {
    setBusy(true);
    setMsg('');
    try {
      const ok = await purchase(pick);
      if (ok) back();
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };
  const doRestore = async () => {
    setBusy(true);
    setMsg('');
    try {
      const ok = await restore();
      if (ok) back();
      else setMsg('No active subscription found for this account.');
    } catch (e) {
      setMsg('Couldn’t restore right now. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (premium) {
    return (
      <Screen>
        <T v="hero">You’re Premium</T>
        <T>Thank you for supporting Plumo. Everything is unlocked.</T>
        <Btn title="Back" onPress={back} style={{ alignSelf: 'flex-start' }} />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={{ gap: 8, paddingBottom: 18 }}>
        <Text style={{ fontFamily: F.serif, fontSize: 36, lineHeight: 40, color: th.ink }}>
          Plumo <Text style={{ fontFamily: F.serifItalic, color: th.deep }}>Premium</Text>
        </Text>
        <T mute>{paywallReason || 'See how your weeks are really going, and plan without limits.'}</T>
      </View>

      <Card>
        {PREMIUM_FEATURES.map((f) => (
          <Row key={f} gap={12} style={{ alignItems: 'flex-start' }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: th.rose, marginTop: 8 }} />
            <T style={{ flex: 1 }}>{f}</T>
          </Row>
        ))}
        <T v="small">
          Free always includes Today, your journal, {freeWord('habits')} and {freeWord('goals')}.
        </T>
      </Card>

      <Card>
        <PlanOption p={plans.yearly} on={pick === 'yearly'} onPress={() => setPick('yearly')} />
        <PlanOption p={plans.monthly} on={pick === 'monthly'} onPress={() => setPick('monthly')} />
        <Row>
          <Btn
            title={p.trial ? 'Start free trial' : `Subscribe for ${p.price} / ${p.per}`}
            kind="primary"
            onPress={buy}
            disabled={busy || !p.available}
            style={{ flex: 1, backgroundColor: th.fill, borderColor: th.fill }}
            textStyle={{ color: th.onRose, fontFamily: F.sansBold }}
          />
          {busy ? <ActivityIndicator color={th.rose} /> : null}
        </Row>
        <T v="small" style={{ textAlign: 'center' }}>
          {p.trial
            ? `Free for ${p.trialDays}, then ${p.price} a ${p.per}, renewed automatically. Cancel at least 24 hours before the trial ends and you won’t be charged.`
            : `${p.price} a ${p.per}, renewed automatically until you cancel. Cancel any time in your store account.`}
        </T>
        {closed ? (
          <Row style={{ justifyContent: 'center', flexWrap: 'wrap' }} gap={8}>
            <T v="small">The store can’t be reached right now.</T>
            <LinkBtn title="Try again" onPress={retry} />
          </Row>
        ) : null}
        {msg ? <Notice style={{ textAlign: 'center' }}>{msg}</Notice> : null}
        <Row style={{ justifyContent: 'center', flexWrap: 'wrap' }} gap={18}>
          <LinkBtn title="Restore purchases" onPress={doRestore} color={th.mute} />
          <LinkBtn title="Terms" onPress={() => Linking.openURL(LINKS.terms)} color={th.mute} />
          <LinkBtn title="Privacy" onPress={() => Linking.openURL(LINKS.privacy)} color={th.mute} />
        </Row>
        {mode === 'preview' ? (
          <View style={{ backgroundColor: mix(th.rose, th.bg, 0.88), borderRadius: 10, padding: 12 }}>
            <T v="small" c={th.ink}>Preview mode: no payment is taken. Subscribing just unlocks Premium on this device so you can try it.</T>
          </View>
        ) : null}
      </Card>
      <LinkBtn title="Not now" onPress={back} color={th.mute} style={{ alignSelf: 'center' }} />
    </Screen>
  );
}
