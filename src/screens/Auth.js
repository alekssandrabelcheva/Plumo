import React, { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { F, useTheme } from '../theme';
import { friendlyAuthError, needsConfirm, useAuth } from '../auth';
import { rememberPassword } from '../sync';
import { LINKS } from '../config';
import { Btn, Input, LinkBtn, Logo, T } from '../components';

export default function Auth() {
  const th = useTheme();
  const insets = useSafeAreaInsets();
  const { signUp, signIn, resetPassword, confirmEmail, resendCode, finishReset, cancelReset, mode, notice, setNotice } = useAuth();
  const [view, setView] = useState('signup'); // signup | signin | reset | confirm (code after sign-up) | newpass (code and new password)
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  // Someone who already has a planner on this phone most likely wants to sign in.
  useEffect(() => {
    AsyncStorage.getAllKeys()
      .then((keys) => { if (keys.some((k) => k.startsWith('plumo.data.'))) setView((v) => (v === 'signup' ? 'signin' : v)); })
      .catch(() => {});
  }, []);

  const go = (v) => {
    if (view === 'newpass') cancelReset();
    if (view === 'newpass' || v === 'newpass') setPassword('');
    setView(v);
    setCode('');
    setErr('');
    setInfo('');
  };

  const again = async () => {
    if (busy) return;
    setBusy(true);
    setErr('');
    setInfo('');
    try {
      if (view === 'confirm') await resendCode(email);
      else {
        await cancelReset();
        await resetPassword(email);
      }
      setCode('');
      setInfo('A new code is on its way.');
    } catch (e) {
      setErr(friendlyAuthError(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setNotice('');
    setErr('');
    setInfo('');
    try {
      // Kept in memory for a moment so the backup can be unlocked without asking again.
      if (view !== 'reset') rememberPassword(password);
      if (view === 'signup') {
        const r = await signUp({ name, email, password });
        if (r && r.needsConfirm) go('confirm');
      } else if (view === 'signin') await signIn({ email, password });
      else if (view === 'confirm') await confirmEmail({ email, code });
      else if (view === 'newpass') await finishReset({ email, code, password });
      else {
        await resetPassword(email);
        if (mode === 'live') go('newpass');
        else setInfo('Preview mode: no email is sent.');
      }
    } catch (e) {
      if (view === 'signin' && needsConfirm(e)) {
        // Signed up earlier without entering the code: send a fresh one and ask for it.
        go('confirm');
        resendCode(email).catch(() => {});
        return;
      }
      if (view === 'confirm') { // the password still belongs to this sign-up
        setErr(friendlyAuthError(e));
        return;
      }
      rememberPassword(null);
      setErr(friendlyAuthError(e));
    } finally {
      setBusy(false);
    }
  };

  const title = { signup: 'Create your account', signin: 'Welcome back', reset: 'Reset your password', confirm: 'Check your email', newpass: 'Choose a new password' }[view];
  const cta = { signup: 'Create account', signin: 'Sign in', reset: 'Send a code', confirm: 'Confirm', newpass: 'Save and sign in' }[view];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: th.bg }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 28, paddingTop: insets.top + 56, paddingBottom: insets.bottom + 32, gap: 14, maxWidth: 480, width: '100%', alignSelf: 'center' }}
        keyboardShouldPersistTaps="handled"
      >
        <Logo size={56} />
        <Text style={{ fontFamily: F.serif, fontSize: 52, lineHeight: 56, color: th.ink }}>Plumo</Text>
        <Text style={{ fontFamily: F.serifItalic, fontSize: 22, lineHeight: 28, color: th.deep, marginBottom: 28 }}>
          A quiet place for a big year.
        </Text>

        {notice ? <T accessibilityLiveRegion="polite" style={{ marginBottom: 14 }}>{notice}</T> : null}
        <T v="h3">{title}</T>
        {view === 'signup' ? (
          <Input placeholder="Your name" value={name} onChangeText={setName} autoCapitalize="words" textContentType="name" autoComplete="name" returnKeyType="next"
            blurOnSubmit={false} onSubmitEditing={() => emailRef.current && emailRef.current.focus()} />
        ) : null}
        {view === 'confirm' || view === 'newpass' ? (
          <>
            <T mute>
              {view === 'confirm' ? `We sent a code to ${email.trim()}. Enter it here to finish.` : `If there’s an account for ${email.trim()}, a code is on its way. Enter it with your new password.`}
            </T>
            <Input
              placeholder="Code from the email"
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              maxLength={12}
              returnKeyType={view === 'confirm' ? 'go' : 'next'}
              blurOnSubmit={false}
              onSubmitEditing={view === 'confirm' ? submit : () => passwordRef.current && passwordRef.current.focus()}
            />
          </>
        ) : (
        <Input
          ref={emailRef}
          placeholder="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
          returnKeyType={view === 'reset' ? 'send' : 'next'}
          blurOnSubmit={view === 'reset'}
          onSubmitEditing={view === 'reset' ? submit : () => passwordRef.current && passwordRef.current.focus()}
        />
        )}
        {view !== 'reset' && view !== 'confirm' ? (
          <Input
            ref={passwordRef}
            placeholder={view === 'signup' ? 'Password (8+ characters)' : view === 'newpass' ? 'New password (8+ characters)' : 'Password'}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            textContentType={view === 'signin' ? 'password' : 'newPassword'}
            autoComplete={view === 'signin' ? 'current-password' : 'new-password'}
            returnKeyType="go"
            onSubmitEditing={submit}
          />
        ) : null}

        {err ? <T v="label" c={th.danger}>{err}</T> : null}
        {info ? <T v="label" c={th.deep}>{info}</T> : null}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 }}>
          <Btn title={cta} kind="fill" onPress={submit} disabled={busy || ((view === 'confirm' || view === 'newpass') && code.replace(/\D/g, '').length < 6)} />
          {busy ? <ActivityIndicator color={th.rose} /> : null}
        </View>

        {view === 'signup' ? (
          <>
            <LinkBtn title="I already have an account" onPress={() => go('signin')} />
            <Text style={{ fontFamily: F.sans, fontSize: 12, lineHeight: 17, color: th.mute }}>
              By creating an account you agree to the{' '}
              <Text style={{ color: th.deep }} onPress={() => Linking.openURL(LINKS.terms)}>Terms</Text> and{' '}
              <Text style={{ color: th.deep }} onPress={() => Linking.openURL(LINKS.privacy)}>Privacy Policy</Text>. Your planner is
              locked before it’s backed up, and can’t be read without your password or recovery code.
            </Text>
          </>
        ) : view === 'signin' ? (
          <View style={{ flexDirection: 'row', gap: 20, flexWrap: 'wrap' }}>
            <LinkBtn title="Create an account" onPress={() => go('signup')} />
            <LinkBtn title="Forgot password?" onPress={() => go('reset')} color={th.mute} />
          </View>
        ) : view === 'confirm' || view === 'newpass' ? (
          <View style={{ flexDirection: 'row', gap: 20, flexWrap: 'wrap' }}>
            <LinkBtn title="Send a new code" onPress={again} />
            <LinkBtn title="Back to sign in" onPress={() => go('signin')} color={th.mute} />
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
