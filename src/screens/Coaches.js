import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { F, mix, useTheme } from '../theme';
import { useNav, useStore } from '../store';
import { Btn, Card, Chip, LinkBtn, Notice, Screen, SwitchRow, T } from '../components';
import { CoachFacts, NUMBERS_LABEL } from './Connected';
import { askCoach, buildContext, COACH_URL, COACHES } from '../coach';
import { useBilling } from '../billing';
import { useAuth } from '../auth';
import { announce } from '../reader';
import { HEALTH_TRACKERS, useHealth } from '../health';
import { Locked } from '../components';

// No coach server configured. Developers get the steps; everyone else a calm note.
function Setup() {
  const th = useTheme();
  const dev = typeof __DEV__ !== 'undefined' && __DEV__;
  const steps = [
    'In the server folder, run: ALLOW_OPEN=1 OPENAI_API_KEY=your-key node coach-server.js',
    'Copy .env.example to .env in the app folder.',
    'Set EXPO_PUBLIC_SERVER_URL to http://YOUR-COMPUTER-IP:8787 (your LAN IP, not localhost, when using a phone).',
    'Restart Expo with npx expo start -c.',
  ];
  return (
    <Screen>
      <Card>
        <T v="h3">{dev ? 'Coaches need their server' : 'Coaches are on their way'}</T>
        {dev ? (
          <>
            <T>The coaches use a small server that keeps the OpenAI API key safe, so it never lives inside the app.</T>
            {steps.map((st, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
                <Text style={{ fontFamily: F.sansMed, color: th.mute, fontSize: 14, width: 18 }}>{i + 1}.</Text>
                <T style={{ flex: 1 }}>{st}</T>
              </View>
            ))}
          </>
        ) : (
          <T>Your coaches aren’t available in this version yet. Everything else in Plumo works as usual.</T>
        )}
      </Card>
    </Screen>
  );
}

function Bubble({ m }) {
  const th = useTheme();
  const me = m.role === 'user';
  return (
    <View
      style={{
        alignSelf: me ? 'flex-end' : 'flex-start',
        maxWidth: '86%',
        backgroundColor: me ? th.cell : 'transparent',
        borderColor: th.line,
        borderWidth: me ? 0 : StyleSheet.hairlineWidth,
        borderRadius: 18,
        borderBottomRightRadius: me ? 6 : 18,
        borderBottomLeftRadius: me ? 18 : 6,
        paddingHorizontal: 14,
        paddingVertical: 10,
      }}
    >
      <Text selectable style={{ fontFamily: F.sans, fontSize: 16, lineHeight: 22, color: th.ink }}>{m.content}</Text>
    </View>
  );
}

export default function Coaches() {
  const th = useTheme();
  const insets = useSafeAreaInsets();
  const { set, days } = useStore();
  const health = useHealth();
  // Steps, sleep and the like stay on the phone unless the person allowed coaches to see them,
  // wherever the numbers came from.
  const hide = health && health.coach ? [] : HEALTH_TRACKERS;
  const { coach, setCoach, back } = useNav();
  const [chats, setChats] = useState({ goals: [], food: [], week: [] }); // in memory only
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const scroll = useRef(null);
  const info = COACHES.find((c) => c.id === coach) || COACHES[0];
  const msgs = chats[coach] || [];

  const { premium } = useBilling();
  const { token } = useAuth();
  useEffect(() => {
    setErr('');
  }, [coach]);

  if (!premium) {
    return (
      <Screen>
        <View style={{ gap: 8, paddingBottom: 18 }}>
          <T v="hero">Coaches</T>
          <T mute>Three gentle AI coaches who know your plan: one for your goals, one for food and water, one for your week.</T>
        </View>
        {COACHES.map((c) => (
          <Card key={c.id}>
            <T v="med">{c.name}</T>
            <T v="small">{c.hello}</T>
          </Card>
        ))}
        <Card>
          <Locked text="Coaches are part of Premium." reason="Talk your plan through with your coaches." />
        </Card>
      </Screen>
    );
  }
  if (!COACH_URL) return <Setup />;
  if (!health || !health.ready) return null;
  // Before the first message on this phone: say what is sent and where, and ask.
  if (!health.asked) {
    return (
      <Screen>
        <View style={{ gap: 14, paddingTop: 12 }}>
          <T v="hero">Before you start</T>
          <CoachFacts />
          <SwitchRow label={NUMBERS_LABEL} sub="Off unless you turn it on" value={health.coach} onValueChange={health.setCoach} />
          <T v="small">You can change both in Account at any time.</T>
          <Btn kind="fill" title="Allow and start" onPress={() => health.setAsked(true)} style={{ alignSelf: 'stretch' }} />
          <LinkBtn title="Not now" onPress={back} color={th.mute} style={{ alignSelf: 'center' }} />
        </View>
      </Screen>
    );
  }

  const send = async () => {
    const v = text.trim();
    if (!v || busy) return;
    const id = coach;
    const next = [...(chats[id] || []), { role: 'user', content: v }];
    setChats((c) => ({ ...c, [id]: next }));
    setText('');
    setErr('');
    setBusy(true);
    try {
      const reply = await askCoach(id, next, buildContext(set, days, hide), await token());
      setChats((c) => ({ ...c, [id]: [...(c[id] || []), { role: 'assistant', content: reply }] }));
      announce(reply);
    } catch (e) {
      setErr(e.friendly ? e.message : 'Can’t reach the coach. Check your connection and try again.');
      // Put the message back so it isn't lost.
      setChats((c) => ({ ...c, [id]: (c[id] || []).slice(0, -1) }));
      setText(v);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" enabled={Platform.OS === 'ios'} keyboardVerticalOffset={insets.top + 51}>
      <View style={{ flex: 1, backgroundColor: th.bg }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 16, paddingBottom: 8 }}>
          {COACHES.map((c) => (
            <Chip key={c.id} label={c.name} active={c.id === coach} onPress={() => setCoach(c.id)} />
          ))}
        </View>
        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : Platform.OS === 'android' ? 'on-drag' : 'none'}
          onContentSizeChange={() => scroll.current && scroll.current.scrollToEnd({ animated: true })}
        >
          {info.note ? <T v="small" style={{ textAlign: 'center' }}>{info.note}</T> : null}
          <Bubble m={{ role: 'assistant', content: info.hello }} />
          {msgs.map((m, i) => (
            <Bubble key={i} m={m} />
          ))}
          {busy ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 4 }}>
              <ActivityIndicator color={th.rose} />
              <T v="label">Thinking…</T>
            </View>
          ) : null}
          {err ? <Notice>{err}</Notice> : null}
        </ScrollView>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            gap: 8,
            paddingHorizontal: 12,
            paddingTop: 10,
            paddingBottom: Math.max(insets.bottom, 10),
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: th.line,
            backgroundColor: th.bg,
          }}
        >
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={`Message your ${info.name.toLowerCase()}…`}
            placeholderTextColor={th.mute}
            accessibilityLabel={`Message your ${info.name.toLowerCase()}`}
            multiline
            maxLength={2000}
            style={{
              flex: 1,
              minHeight: 44,
              maxHeight: 120,
              fontFamily: F.sans,
              fontSize: 16,
              color: th.ink,
              backgroundColor: th.cell,
              borderRadius: 22,
              paddingHorizontal: 16,
              paddingTop: 12,
              paddingBottom: 12,
            }}
          />
          <Pressable
            onPress={send}
            disabled={!text.trim() || busy}
            accessibilityRole="button"
            accessibilityState={{ disabled: !text.trim() || busy }}
            accessibilityLabel="Send"
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: th.fill, alignItems: 'center', justifyContent: 'center', opacity: !text.trim() || busy ? 0.45 : 1 }}
          >
            <Svg width={20} height={20} viewBox="0 0 24 24">
              <Path d="M12 19V5M5 12l7-7 7 7" stroke={th.onRose} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
