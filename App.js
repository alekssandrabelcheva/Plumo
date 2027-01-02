import React, { useEffect } from 'react';
import { BackHandler, Keyboard, KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { CormorantGaramond_500Medium_Italic } from '@expo-google-fonts/cormorant-garamond/500Medium_Italic';
import { CormorantGaramond_600SemiBold } from '@expo-google-fonts/cormorant-garamond/600SemiBold';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';

import { F, usePalette, useTheme } from './src/theme';
import { Logo, MAX_GROW, Notice } from './src/components';
import { announce } from './src/reader';
import { cleanBackupFiles } from './src/backupFile';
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
import { cancelReminders, RemindersProvider } from './src/reminders';
import { HealthProvider } from './src/health';
import { LockProvider } from './src/lock';
import { clearWidget, WidgetProvider } from './src/widget';
import Welcome from './src/screens/Welcome';
import Review from './src/screens/Review';
import QuickAdd from './src/screens/QuickAdd';
import { addDays, monday, nextPlanYear, reviewDue, today } from './src/utils';
import { AUTH_MODE, AuthProvider, useAuth } from './src/auth';
import { BILLING_MODE, BillingProvider } from './src/billing';
import { PREVIEW_ALLOWED } from './src/config';

const SCREENS = { Today, Week, Goals, Journal, Coaches, Account, Premium: Paywall, Edit, Customise, Review, Backup };
// Pages with their own top bar and Save button.
const SHEETS = ['Edit', 'Customise'];

function Header() {
  const th = useTheme();
  const { tab, open, back } = useNav();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const inTabs = TABS.includes(tab);
  const initial = (user.name || user.email || '?').trim().charAt(0).toUpperCase();
  return (
    <View style={{ paddingTop: insets.top + 6, paddingBottom: 4, paddingHorizontal: 20, backgroundColor: th.bg, borderBottomWidth: 0.5, borderBottomColor: th.line }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Logo size={24} />
          <Text maxFontSizeMultiplier={MAX_GROW} style={{ fontFamily: F.serif, fontSize: 24, color: th.ink }}>Plumo</Text>
        </View>
        {inTabs ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Pressable onPress={() => open('Edit')} accessibilityRole="button" accessibilityLabel="Edit your plan: habits, goals, people and life areas" hitSlop={6} style={{ minHeight: 44, paddingHorizontal: 6, justifyContent: 'center' }}>
              <Text maxFontSizeMultiplier={MAX_GROW} style={{ fontFamily: F.sansMed, fontSize: 14, color: th.mute }}>Edit</Text>
            </Pressable>
            <Pressable onPress={() => open('Coaches')} accessibilityRole="button" hitSlop={6} style={{ minHeight: 44, paddingHorizontal: 6, justifyContent: 'center' }}>
              <Text maxFontSizeMultiplier={MAX_GROW} style={{ fontFamily: F.sansMed, fontSize: 14, color: th.mute }}>Coach</Text>
            </Pressable>
            <Pressable onPress={() => open('Account')} accessibilityRole="button" accessibilityLabel="Account" hitSlop={8} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: th.edge, alignItems: 'center', justifyContent: 'center' }}>
                <Text maxFontSizeMultiplier={1.15} style={{ fontFamily: F.sansMed, fontSize: 13, color: th.ink }}>{initial}</Text>
              </View>
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={back} accessibilityRole="button" hitSlop={10} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text maxFontSizeMultiplier={MAX_GROW} style={{ fontFamily: F.sansMed, fontSize: 14, color: th.deep }}>Close</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const TAB_ICON = {
  Today: (c) => <><Circle cx="12" cy="12" r="4" stroke={c} strokeWidth={1.6} fill="none" /><Path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" stroke={c} strokeWidth={1.6} strokeLinecap="round" /></>,
  Week: (c) => <><Rect x="3.5" y="5" width="17" height="15" rx="2.5" stroke={c} strokeWidth={1.6} fill="none" /><Line x1="3.5" y1="9.5" x2="20.5" y2="9.5" stroke={c} strokeWidth={1.6} /><Line x1="8" y1="3" x2="8" y2="6.5" stroke={c} strokeWidth={1.6} strokeLinecap="round" /><Line x1="16" y1="3" x2="16" y2="6.5" stroke={c} strokeWidth={1.6} strokeLinecap="round" /></>,
  Goals: (c) => <><Circle cx="12" cy="12" r="8" stroke={c} strokeWidth={1.6} fill="none" /><Circle cx="12" cy="12" r="4.2" stroke={c} strokeWidth={1.6} fill="none" /><Circle cx="12" cy="12" r="1" fill={c} /></>,
  Journal: (c) => <><Path d="M6 3.5h10.5A1.5 1.5 0 0 1 18 5v15.5H7.5A1.5 1.5 0 0 1 6 19V3.5z" stroke={c} strokeWidth={1.6} fill="none" strokeLinejoin="round" /><Line x1="9.5" y1="8" x2="14.5" y2="8" stroke={c} strokeWidth={1.6} strokeLinecap="round" /><Line x1="9.5" y1="11.5" x2="14.5" y2="11.5" stroke={c} strokeWidth={1.6} strokeLinecap="round" /></>,
};

// Tabs at the bottom, where a thumb reaches them, with + in the middle for quick notes.
function TabBar({ onAdd }) {
  const th = useTheme();
  const insets = useSafeAreaInsets();
  const { tab, setTab, setDay, setJournalDay, setWeek } = useNav();
  // Today always opens on today. Journal and Week do when you tap them again.
  const go = (t) => {
    if (t === 'Today') setDay(today());
    if (t === tab && t === 'Journal') setJournalDay(today());
    if (t === tab && t === 'Week') setWeek(monday());
    setTab(t);
  };
  const item = (t) => {
    const on = t === tab;
    const c = on ? th.ink : th.mute;
    return (
      <Pressable key={t} onPress={() => go(t)} accessibilityRole="tab" accessibilityState={{ selected: on }} aria-selected={on} accessibilityLabel={t}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 52, gap: 2 }}>
        <Svg width={22} height={22} viewBox="0 0 24 24">{TAB_ICON[t](c)}</Svg>
        <Text maxFontSizeMultiplier={MAX_GROW} numberOfLines={1} style={{ fontFamily: on ? F.sansMed : F.sans, fontSize: 11, color: c }}>{t}</Text>
      </Pressable>
    );
  };
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: Math.max(insets.bottom, 6), paddingTop: 4, backgroundColor: th.bg, borderTopWidth: 0.5, borderTopColor: th.line }}>
      {TABS.slice(0, 2).map(item)}
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Pressable onPress={onAdd} accessibilityRole="button" accessibilityLabel="Add: something not to forget, a thought, gratitude, a habit tick or water" hitSlop={6}
          style={({ pressed }) => [{ width: 46, height: 46, borderRadius: 23, backgroundColor: th.fill, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.8 }]}>
          <Svg width={22} height={22} viewBox="0 0 24 24"><Path d="M12 5v14M5 12h14" stroke={th.onRose} strokeWidth={2} strokeLinecap="round" /></Svg>
        </Pressable>
      </View>
      {TABS.slice(2).map(item)}
    </View>
  );
}

// Android: the tab bar steps aside while the keyboard is open.
function useKeyboardOpen() {
  const [openKb, setOpenKb] = React.useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const a = Keyboard.addListener('keyboardDidShow', () => setOpenKb(true));
    const b = Keyboard.addListener('keyboardDidHide', () => setOpenKb(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  return openKb;
}

function Shell() {
  const th = useTheme();
  const { tab, setTab, back, welcomeAgain, setWelcomeAgain, welcomeNewYear, setWelcomeNewYear, promptSeen, setPromptSeen, adding, setAdding } = useNav();
  const { set, saveFailed } = useStore();
  const [drafts, setDrafts] = React.useState({ thought: '', grateful: '', forget: null });
  const sheetBack = React.useRef(null); // the + sheet's own Back, one level at a time
  const kbOpen = useKeyboardOpen();
  // Android back: close the + sheet or an open page, then go to Today, then leave the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (adding) { if (sheetBack.current) sheetBack.current(); else setAdding(false); return true; }
      if (!promptSeen && reviewDue(set) && TABS.includes(tab)) { setPromptSeen(true); return true; }
      if (!set.onboarded || welcomeAgain || welcomeNewYear) return false;
      if (SHEETS.includes(tab)) return false; // the page asks about unsaved changes itself
      if (!TABS.includes(tab)) { back(); return true; }
      if (tab !== 'Today') { setTab('Today'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [tab, set.onboarded, welcomeAgain, welcomeNewYear, back, setTab, adding, promptSeen, set.reviews]);
  if (!set.onboarded) return <Welcome />;
  if (welcomeAgain) return <Welcome again onClose={() => { setWelcomeAgain(false); setTab('Today'); }} />;
  if (welcomeNewYear) return <Welcome newYear onClose={() => { setWelcomeNewYear(false); setTab('Today'); }} />;
  const Active = SCREENS[tab] || Today;
  const prompt = !promptSeen && reviewDue(set) && tab !== 'Review';
  // Screen readers shouldn't wander to the page behind an open sheet.
  const covered = !!adding || prompt;
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <StatusBar style={th.dark ? 'light' : 'dark'} />
      <View style={{ flex: 1 }} aria-hidden={covered} accessibilityElementsHidden={covered} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
      {SHEETS.includes(tab) ? null : <Header />}
      {saveFailed ? (
        <View style={{ paddingHorizontal: 20, paddingVertical: 10, backgroundColor: th.cell }}>
          <Notice c={th.ink}>New changes can’t be saved on this phone right now. It may be full: free up some space and keep Plumo open.</Notice>
        </View>
      ) : null}
      {/* iOS: screens handle the keyboard themselves (ScrollView insets / Coaches' own KAV).
          Android (edge-to-edge): shrink the content area above the keyboard. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="height" enabled={Platform.OS === 'android'}>
        <Active />
      </KeyboardAvoidingView>
      {TABS.includes(tab) && !kbOpen ? <TabBar onAdd={() => setAdding(true)} /> : null}
      {SHEETS.includes(tab) ? null : <UndoBar above={TABS.includes(tab) ? 60 : 0} />}
      </View>
      {adding ? <QuickAdd start={adding === 'forget' ? 'forget' : null} onClose={() => setAdding(false)} drafts={drafts} setDrafts={setDrafts} backRef={sheetBack} /> : null}
      {prompt ? <ReviewPrompt /> : null}
    </View>
  );
}

// After a removal: a small bar with Undo, for 5 seconds.
function UndoBar({ above = 0 }) {
  const th = useTheme();
  const insets = useSafeAreaInsets();
  const { undo, undoRemove } = useStore();
  useEffect(() => { if (undo) announce(`${undo.label}. Undo is at the bottom of the page.`); }, [undo]);
  if (!undo) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, 12) + 8 + above, alignItems: 'center', paddingHorizontal: 16 }}>
      <View
        accessibilityLiveRegion="polite"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 16, maxWidth: 420, width: '100%', backgroundColor: th.ink, borderRadius: 14, paddingLeft: 18, paddingRight: 6, minHeight: 50 }}
      >
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.sans, fontSize: 15, color: th.bg }}>{undo.label}</Text>
        <Pressable onPress={undoRemove} accessibilityRole="button" accessibilityLabel="Undo" hitSlop={8} style={{ minHeight: 48, paddingHorizontal: 16, justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.sansBold, fontSize: 15, color: th.undo }}>Undo</Text>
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
  const { open, setPromptSeen, setReviewYear } = useNav();
  const y = set.year;
  const ended = today() > `${y}-12-31`;
  const later = () => {
    updateSet((s) => {
      const r = s.reviews[y] || { answers: {}, word: '', snooze: null, done: false, goals: [], planWord: '' };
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
        <Text accessibilityRole="header" style={{ fontFamily: F.serif, fontSize: 34, lineHeight: 38, color: th.ink, fontVariant: ['lining-nums'] }}>
          {ended ? `${y} is done.` : `${y} is almost done.`}
        </Text>
        <Text style={{ fontFamily: F.sans, fontSize: 16, lineHeight: 23, color: th.mute }}>
          Take ten quiet minutes to look back: your year in numbers, what you’re proud of, what you learned, and what you’ll carry into {nextPlanYear(set)}.
        </Text>
        <Pressable
          onPress={() => { setPromptSeen(true); setReviewYear(null); open('Review'); }}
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

// One broken screen shouldn't blank the whole app: show a calm message and a way back.
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  componentDidCatch() {
    hideOpening();
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14, backgroundColor: this.props.bg }}>
        <Text style={{ fontFamily: F.serif, fontSize: 26, color: this.props.ink, textAlign: 'center' }}>{this.props.title || 'Something went wrong on this page'}</Text>
        <Text style={{ fontFamily: F.sans, fontSize: 15, color: this.props.mute, textAlign: 'center' }}>{this.props.text || 'Your planner is safe. Go back to Today and carry on.'}</Text>
        <Pressable accessibilityRole="button" onPress={() => { if (this.props.onReset) this.props.onReset(); this.setState({ failed: false }); }} style={{ minHeight: 48, paddingHorizontal: 24, borderRadius: 24, backgroundColor: this.props.deep, justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.sansMed, color: this.props.onDeep, fontSize: 15 }}>{this.props.action || 'Back to Today'}</Text>
        </Pressable>
      </View>
    );
  }
}

function SafeShell() {
  const th = useTheme();
  useEffect(hideOpening, []);
  const { setTab } = useNav();
  return (
    <ErrorBoundary bg={th.bg} ink={th.ink} mute={th.mute} deep={th.deep} onDeep={th.onRose} onReset={() => setTab('Today')}>
      <Shell />
    </ErrorBoundary>
  );
}

// The opening screen stays until the first page is ready, so nothing blank shows in between.
SplashScreen.preventAutoHideAsync().catch(() => {});
const hideOpening = () => { SplashScreen.hideAsync().catch(() => {}); };

// An account is required: signed-out people see the sign-up screen.
function Gate() {
  const th = useTheme();
  const { user, ready, signOut } = useAuth();
  // Signed out or account deleted: that account's reminders and widget stop.
  const signedOut = ready && !user;
  // Already signed in when Plumo started: the app lock asks. Just signed in with a password: it doesn't.
  const wasIn = React.useRef(true);
  if (signedOut) wasIn.current = false;
  const palette = usePalette();
  React.useEffect(() => { if (signedOut) { hideOpening(); cancelReminders(); clearWidget(palette); } }, [signedOut]);
  // Backup files made for sharing aren't locked: none stay behind.
  React.useEffect(cleanBackupFiles, [user && user.id]);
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
    <LockProvider key={user.id} uid={user.id} startLocked={wasIn.current}>
      <StoreProvider uid={user.id} onSignOut={signOut}>
        <SyncProvider>
          <SyncGate>
            <NavProvider>
              <HealthProvider>
                <RemindersProvider>
                  <WidgetProvider>
                    <SafeShell />
                  </WidgetProvider>
                </RemindersProvider>
              </HealthProvider>
            </NavProvider>
          </SyncGate>
        </SyncProvider>
      </StoreProvider>
    </LockProvider>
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
  const palette = usePalette();
  const ready = (loaded || !!error) && !!palette;
  const th = useTheme();
  // Gate and SafeShell hide the opening screen; this is for the rarer pages before them.
  useEffect(() => {
    if (!ready) return undefined;
    const id = setTimeout(hideOpening, 1500);
    return () => clearTimeout(id);
  }, [ready]);
  if (!ready) return null;
  return (
    <SafeAreaProvider style={{ backgroundColor: th.bg }}>
      {/* The last net: something broke outside a page (the inner one has the tabs to go back to). */}
      <ErrorBoundary bg={th.bg} ink={th.ink} mute={th.mute} deep={th.deep} onDeep={th.onRose} title="Something went wrong" text="Your planner is safe on this phone." action="Try again">
        <AuthProvider>
          <BillingProvider>
            <Gate />
          </BillingProvider>
        </AuthProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
