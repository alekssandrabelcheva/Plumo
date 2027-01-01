import React, { useEffect } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { CormorantGaramond_500Medium_Italic } from '@expo-google-fonts/cormorant-garamond/500Medium_Italic';
import { CormorantGaramond_600SemiBold } from '@expo-google-fonts/cormorant-garamond/600SemiBold';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';

import { F, useTheme } from './src/theme';
import { NavProvider, StoreProvider, TABS, useNav, useStore } from './src/store';
import Today from './src/screens/Today';
import Week from './src/screens/Week';
import Goals from './src/screens/Goals';
import Journal from './src/screens/Journal';
import Coaches from './src/screens/Coaches';
import Account from './src/screens/Account';
import Paywall from './src/screens/Paywall';
import Auth from './src/screens/Auth';
import Edit from './src/screens/Edit';
import Customise from './src/screens/Customise';
import Backup, { SyncGate } from './src/screens/Backup';
import { SyncProvider } from './src/sync';
import Welcome from './src/screens/Welcome';
import Review from './src/screens/Review';
import { addDays, reviewDue, today } from './src/utils';
import { AUTH_MODE, AuthProvider, useAuth } from './src/auth';
import { BILLING_MODE, BillingProvider } from './src/billing';
import { PREVIEW_ALLOWED } from './src/config';

const SCREENS = { Today, Week, Goals, Journal, Coaches, Account, Premium: Paywall, Edit, Customise, Review, Backup };
// Pages with their own top bar and Save button.
const SHEETS = ['Edit', 'Customise'];

function Header() {
  const th = useTheme();
  const { tab, setTab, open, back } = useNav();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const inTabs = TABS.includes(tab);
  const initial = (user.name || user.email || '?').trim().charAt(0).toUpperCase();
  return (
    <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 20, backgroundColor: th.bg, borderBottomWidth: 0.5, borderBottomColor: th.line }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: F.serif, fontSize: 24, color: th.ink }}>Plumo</Text>
        {inTabs ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Pressable onPress={() => open('Edit')} accessibilityRole="button" accessibilityLabel="Edit your plan: habits, goals, people and life areas" hitSlop={6} style={{ minHeight: 44, paddingHorizontal: 6, justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.sansMed, fontSize: 14, color: th.mute }}>Edit</Text>
            </Pressable>
            <Pressable onPress={() => open('Coaches')} accessibilityRole="button" hitSlop={6} style={{ minHeight: 44, paddingHorizontal: 6, justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.sansMed, fontSize: 14, color: th.mute }}>Coach</Text>
            </Pressable>
            <Pressable onPress={() => open('Account')} accessibilityRole="button" accessibilityLabel="Account" hitSlop={8} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: th.line, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: F.sansMed, fontSize: 13, color: th.ink }}>{initial}</Text>
              </View>
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={back} accessibilityRole="button" hitSlop={10} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.sansMed, fontSize: 14, color: th.deep }}>Close</Text>
          </Pressable>
        )}
      </View>
      {inTabs ? <View style={{ flexDirection: 'row', gap: 22 }} accessibilityRole="tablist">
        {TABS.map((t) => {
          const on = t === tab;
          return (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              aria-selected={on}
              style={{ minHeight: 44, justifyContent: 'center', borderBottomWidth: 1.5, borderBottomColor: on ? th.ink : 'transparent' }}
            >
              <Text style={{ fontFamily: F.sansMed, fontSize: 15, color: on ? th.ink : th.mute }}>{t}</Text>
            </Pressable>
          );
        })}
      </View> : null}
    </View>
  );
}

function Shell() {
  const th = useTheme();
  const { tab, setTab, back, welcomeAgain, setWelcomeAgain, welcomeNewYear, setWelcomeNewYear, promptSeen } = useNav();
  const { set } = useStore();
  // Android back: close an open page, then go to Today, then leave the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!set.onboarded || welcomeAgain || welcomeNewYear) return false;
      if (SHEETS.includes(tab)) return false; // the page asks about unsaved changes itself
      if (!TABS.includes(tab)) { back(); return true; }
      if (tab !== 'Today') { setTab('Today'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [tab, set.onboarded, welcomeAgain, welcomeNewYear, back, setTab]);
  if (!set.onboarded) return <Welcome />;
  if (welcomeAgain) return <Welcome again onClose={() => { setWelcomeAgain(false); setTab('Today'); }} />;
  if (welcomeNewYear) return <Welcome newYear onClose={() => { setWelcomeNewYear(false); setTab('Today'); }} />;
  const Active = SCREENS[tab] || Today;
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <StatusBar style={th.dark ? 'light' : 'dark'} />
      {SHEETS.includes(tab) ? null : <Header />}
      {/* iOS: screens handle the keyboard themselves (ScrollView insets / Coaches' own KAV).
          Android (edge-to-edge): shrink the content area above the keyboard. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="height" enabled={Platform.OS === 'android'}>
        <Active />
      </KeyboardAvoidingView>
      {SHEETS.includes(tab) ? null : <UndoBar />}
      {!promptSeen && reviewDue(set) && tab !== 'Review' ? <ReviewPrompt /> : null}
    </View>
  );
}

// After a removal: a small bar with Undo, for 5 seconds.
function UndoBar() {
  const th = useTheme();
  const insets = useSafeAreaInsets();
  const { undo, undoRemove } = useStore();
  if (!undo) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, 12) + 8, alignItems: 'center', paddingHorizontal: 16 }}>
      <View
        accessibilityLiveRegion="polite"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 16, maxWidth: 420, width: '100%', backgroundColor: th.ink, borderRadius: 14, paddingLeft: 18, paddingRight: 6, minHeight: 50 }}
      >
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.sans, fontSize: 15, color: th.bg }}>{undo.label}</Text>
        <Pressable onPress={undoRemove} accessibilityRole="button" accessibilityLabel="Undo" style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.sansBold, fontSize: 15, color: th.dark ? '#7c4434' : '#f1c3b4' }}>Undo</Text>
        </Pressable>
      </View>
    </View>
  );
}

// Shown once per app start from 15 December of the plan year until the year's review is done.
function ReviewPrompt() {
  const th = useTheme();
  const insets = useSafeAreaInsets();
  const { set, updateSet } = useStore();
  const { open, setPromptSeen } = useNav();
  const y = set.year;
  const ended = today() > `${y}-12-31`;
  const later = () => {
    updateSet((s) => {
      const r = s.reviews[y] || { answers: {}, word: '', snooze: null, done: false, goals: [] };
      r.snooze = addDays(today(), 7);
      s.reviews[y] = r;
    });
    setPromptSeen(true);
  };
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: th.dark ? 'rgba(0,0,0,0.55)' : 'rgba(45,36,32,0.28)', justifyContent: 'flex-end' }}>
      <View
        accessibilityViewIsModal
        style={{ backgroundColor: th.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 26, paddingBottom: Math.max(insets.bottom, 18) + 8, gap: 14 }}
      >
        <Text style={{ fontFamily: F.serif, fontSize: 34, lineHeight: 38, color: th.ink }}>
          {ended ? `${y} is done.` : `${y} is almost done.`}
        </Text>
        <Text style={{ fontFamily: F.sans, fontSize: 16, lineHeight: 23, color: th.mute }}>
          Take ten quiet minutes to look back: your year in numbers, what you’re proud of, what you learned, and what you’ll carry into {y + 1}.
        </Text>
        <Pressable
          onPress={() => { setPromptSeen(true); open('Review'); }}
          accessibilityRole="button"
          style={{ minHeight: 50, borderRadius: 25, backgroundColor: th.fill, alignItems: 'center', justifyContent: 'center', marginTop: 4 }}
        >
          <Text style={{ fontFamily: F.sansBold, fontSize: 16, color: th.onRose }}>Start my year review</Text>
        </Pressable>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Pressable onPress={later} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.sans, fontSize: 15, color: th.mute }}>Remind me in a week</Text>
          </Pressable>
          <Pressable onPress={() => setPromptSeen(true)} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.sans, fontSize: 15, color: th.mute }}>Not now</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

// An account is required: signed-out people see the sign-up screen.
// One broken screen shouldn't blank the whole app: show a calm message and a way back.
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14, backgroundColor: this.props.bg }}>
        <Text style={{ fontFamily: F.serif, fontSize: 26, color: this.props.ink, textAlign: 'center' }}>Something went wrong on this page</Text>
        <Text style={{ fontFamily: F.sans, fontSize: 15, color: this.props.mute, textAlign: 'center' }}>Your planner is safe. Go back to Today and carry on.</Text>
        <Pressable accessibilityRole="button" onPress={() => { this.props.onReset(); this.setState({ failed: false }); }} style={{ minHeight: 48, paddingHorizontal: 24, borderRadius: 24, backgroundColor: this.props.deep, justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.sansMed, color: this.props.onDeep, fontSize: 15 }}>Back to Today</Text>
        </Pressable>
      </View>
    );
  }
}

function SafeShell() {
  const th = useTheme();
  const { setTab } = useNav();
  return (
    <ErrorBoundary bg={th.bg} ink={th.ink} mute={th.mute} deep={th.deep} onDeep={th.onRose} onReset={() => setTab('Today')}>
      <Shell />
    </ErrorBoundary>
  );
}

function Gate() {
  const th = useTheme();
  const { user, ready } = useAuth();
  if (!PREVIEW_ALLOWED && (AUTH_MODE === 'preview' || BILLING_MODE === 'preview')) {
    return (
      <View style={{ flex: 1, backgroundColor: th.bg, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 }}>
        <Text style={{ fontFamily: F.serif, fontSize: 28, color: th.ink, textAlign: 'center' }}>Plumo isn’t set up yet</Text>
        <Text style={{ fontFamily: F.sans, fontSize: 15, color: th.mute, textAlign: 'center' }}>
          This build is missing its account or subscription keys. Please update the app.
        </Text>
      </View>
    );
  }
  if (!ready) return <View style={{ flex: 1, backgroundColor: th.bg }} />;
  if (!user) return <Auth />;
  return (
    <StoreProvider key={user.id} uid={user.id}>
      <SyncProvider>
        <SyncGate>
          <NavProvider>
            <SafeShell />
          </NavProvider>
        </SyncGate>
      </SyncProvider>
    </StoreProvider>
  );
}

export default function App() {
  const [loaded, error] = useFonts({
    CormorantGaramond_500Medium_Italic,
    CormorantGaramond_600SemiBold,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
  });
  if (!loaded && !error) return null;
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <BillingProvider>
          <Gate />
        </BillingProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
