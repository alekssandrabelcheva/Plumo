import React, { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { F, useTheme } from '../theme';
import { friendlyAuthError, useAuth } from '../auth';
import { rememberPassword } from '../sync';
import { LINKS } from '../config';
import { Btn, Input, LinkBtn, T } from '../components';

export default function Auth() {
  const th = useTheme();
  const insets = useSafeAreaInsets();
  const { signUp, signIn, resetPassword, mode } = useAuth();
  const [view, setView] = useState('signup'); // signup | signin | reset
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  // Someone who already has a planner on this phone most likely wants to sign in.
  useEffect(() => {
    AsyncStorage.getAllKeys()
      .then((keys) => { if (keys.some((k) => k.startsWith('plumo.data.'))) setView((v) => (v === 'signup' ? 'signin' : v)); })
      .catch(() => {});
  }, []);

  const go = (v) => {
    setView(v);
    setErr('');
    setInfo('');
  };

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setErr('');
    setInfo('');
    try {
      // Kept in memory for a moment so the backup can be unlocked without asking again.
      if (view !== 'reset') rememberPassword(password);
      if (view === 'signup') {
        const r = await signUp({ name, email, password });
        if (r && r.needsConfirm) {
          setInfo('We sent you an email. Tap the link in it, then sign in.');
          setView('signin');
        }
      } else if (view === 'signin') await signIn({ email, password });
      else {
        await resetPassword(email);
        setInfo(mode === 'live' ? 'If there’s an account for that email, a reset link is on its way.' : 'Preview mode: no email is sent.');
      }
    } catch (e) {
      rememberPassword(null);
      setErr(friendlyAuthError(e));
    } finally {
      setBusy(false);
    }
  };

  const title = { signup: 'Create your account', signin: 'Welcome back', reset: 'Reset your password' }[view];
  const cta = { signup: 'Create account', signin: 'Sign in', reset: 'Send reset link' }[view];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: th.bg }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 28, paddingTop: insets.top + 56, paddingBottom: insets.bottom + 32, gap: 14, maxWidth: 480, width: '100%', alignSelf: 'center' }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={{ fontFamily: F.serif, fontSize: 52, lineHeight: 56, color: th.ink }}>Plumo</Text>
        <Text style={{ fontFamily: F.serifItalic, fontSize: 22, lineHeight: 28, color: th.deep, marginBottom: 28 }}>
          A quiet place for a big year.
        </Text>

        <T v="h3">{title}</T>
        {view === 'signup' ? (
          <Input placeholder="Your name" value={name} onChangeText={setName} autoCapitalize="words" textContentType="name" autoComplete="name" returnKeyType="next" />
        ) : null}
        <Input
          placeholder="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
          returnKeyType={view === 'reset' ? 'send' : 'next'}
          onSubmitEditing={view === 'reset' ? submit : undefined}
        />
        {view !== 'reset' ? (
          <Input
            placeholder={view === 'signup' ? 'Password (8+ characters)' : 'Password'}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            textContentType={view === 'signup' ? 'newPassword' : 'password'}
            autoComplete={view === 'signup' ? 'new-password' : 'current-password'}
            returnKeyType="go"
            onSubmitEditing={submit}
          />
        ) : null}

        {err ? <T v="label" c={th.danger}>{err}</T> : null}
        {info ? <T v="label" c={th.deep}>{info}</T> : null}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 }}>
          <Btn title={cta} kind="fill" onPress={submit} disabled={busy} />
          {busy ? <ActivityIndicator color={th.rose} /> : null}
        </View>

        {view === 'signup' ? (
          <>
            <LinkBtn title="I already have an account" onPress={() => go('signin')} />
            <Text style={{ fontFamily: F.sans, fontSize: 12, lineHeight: 17, color: th.mute }}>
              By creating an account you agree to the{' '}
              <Text style={{ color: th.deep }} onPress={() => Linking.openURL(LINKS.terms)}>Terms</Text> and{' '}
              <Text style={{ color: th.deep }} onPress={() => Linking.openURL(LINKS.privacy)}>Privacy Policy</Text>. Your planner is
              backed up locked with your password, so only you can read it.
            </Text>
          </>
        ) : view === 'signin' ? (
          <View style={{ flexDirection: 'row', gap: 20, flexWrap: 'wrap' }}>
            <LinkBtn title="Create an account" onPress={() => go('signup')} />
            <LinkBtn title="Forgot password?" onPress={() => go('reset')} color={th.mute} />
          </View>
        ) : (
          <LinkBtn title="Back to sign in" onPress={() => go('signin')} />
        )}

        <View style={{ flex: 1 }} />
        {mode === 'preview' ? (
          <T v="small" style={{ textAlign: 'center' }}>Preview mode: this account is saved on this device only.</T>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
