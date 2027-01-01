// The + in the tab bar: a small sheet for the things you want to jot down from anywhere.
// A thought goes to today's journal, gratitude to today's gratitude; both stay on this phone
// (and in the encrypted backup), never sent to a coach.
import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { F, useTheme } from '../theme';
import { useNav, useStore } from '../store';
import { Input, T, Tick } from '../components';
import { getDay, thousands, today, tracker } from '../utils';

// Adds a new paragraph to existing text.
export function appendText(prev, add) {
  const a = (prev || '').replace(/\s+$/, '');
  const b = (add || '').trim();
  if (!b) return prev || '';
  return a ? `${a}\n\n${b}` : b;
}

function Icon({ kind, color }) {
  const p = { stroke: color, strokeWidth: 1.6, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      {kind === 'thought' ? <Path d="M4 20l1.2-3.6A8 8 0 1 1 8 19.2L4 20z" {...p} /> : null}
      {kind === 'grateful' ? <Path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" {...p} /> : null}
      {kind === 'habit' ? <><Circle cx="12" cy="12" r="8" {...p} /><Path d="M8.5 12.2l2.4 2.4 4.6-5" {...p} /></> : null}
      {kind === 'water' ? <Path d="M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5z" {...p} /> : null}
      {kind === 'plan' ? <><Path d="M12 5v14M5 12h14" {...p} /></> : null}
    </Svg>
  );
}

function Row({ icon, title, sub, onPress, label }) {
  const th = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label || title}
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 }, pressed && { opacity: 0.55 }]}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: th.cell, alignItems: 'center', justifyContent: 'center' }}>
        <Icon kind={icon} color={th.deep} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.sansMed, fontSize: 16, color: th.ink }}>{title}</Text>
        {sub ? <Text numberOfLines={1} style={{ fontFamily: F.sans, fontSize: 13, color: th.mute }}>{sub}</Text> : null}
      </View>
    </Pressable>
  );
}

// drafts: text started here but not saved yet, { thought, grateful }. Kept until it is saved or
// the app closes, so leaving the sheet never loses it.
export default function QuickAdd({ onClose, drafts, setDrafts }) {
  const th = useTheme();
  const insets = useSafeAreaInsets();
  const { set, days, updateDay } = useStore();
  const { open, setTab, setJournalDay } = useNav();
  const [mode, setMode] = useState(null); // null | 'thought' | 'grateful' | 'habits'
  const text = drafts[mode] || '';
  const setText = (v) => setDrafts((d) => ({ ...d, [mode]: v }));
  const [done, setDone] = useState('');
  const [kb, setKb] = useState(0);
  const t = today();
  const log = getDay(days, t);
  const water = tracker(set, 'water');
  const waterOn = water && water.on !== false;

  // Keep the sheet above the keyboard on iPhone (Android resizes the window itself).
  useEffect(() => {
    if (Platform.OS !== 'ios') return undefined;
    const a = Keyboard.addListener('keyboardWillShow', (e) => setKb(e.endCoordinates.height));
    const b = Keyboard.addListener('keyboardWillHide', () => setKb(0));
    return () => { a.remove(); b.remove(); };
  }, []);

  const flash = (msg) => { setDone(msg); setTimeout(() => setDone(''), 2500); };
  const saveText = () => {
    const v = text.trim();
    if (!v) return;
    if (mode === 'thought') updateDay(t, (d) => { d.jr = appendText(d.jr, v); });
    else updateDay(t, (d) => { d.gr = appendText(d.gr, v); });
    flash(mode === 'thought' ? 'Saved to today’s journal.' : 'Saved to today’s gratitude.');
    setText('');
    setMode(null);
    Keyboard.dismiss();
  };

  const header = (title) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text accessibilityRole="header" style={{ fontFamily: F.serif, fontSize: 26, color: th.ink }}>{title}</Text>
      <Pressable onPress={mode ? () => setMode(null) : onClose} accessibilityRole="button" hitSlop={10} style={{ minHeight: 44, justifyContent: 'center' }}>
        <Text style={{ fontFamily: F.sansMed, fontSize: 14, color: th.deep }}>{mode ? 'Back' : 'Close'}</Text>
      </Pressable>
    </View>
  );

  let body;
  if (mode === 'thought' || mode === 'grateful') {
    body = (
      <>
        {header(mode === 'thought' ? 'A thought' : 'Grateful for')}
        <Input multiline ownDone autoFocus value={text} onChangeText={setText} style={{ minHeight: 110 }}
          placeholder={mode === 'thought' ? 'Whatever is on your mind. Only you can read this.' : 'Something small from today…'}
          accessibilityLabel={mode === 'thought' ? 'A thought' : 'Something you’re grateful for'} />
        <Pressable onPress={saveText} disabled={!text.trim()} accessibilityRole="button" accessibilityState={{ disabled: !text.trim() }}
          style={{ minHeight: 48, borderRadius: 24, backgroundColor: text.trim() ? th.fill : th.cell, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.sansBold, fontSize: 15, color: text.trim() ? th.onRose : th.mute }}>Save</Text>
        </Pressable>
      </>
    );
  } else if (mode === 'habits') {
    body = (
      <>
        {header('Today’s habits')}
        {set.habits.map((h) => {
          const on = !!log.h[h.id];
          return (
            <Pressable key={h.id} onPress={() => updateDay(t, (d) => { if (d.h[h.id]) delete d.h[h.id]; else d.h[h.id] = true; })}
              accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={h.name}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
              <Tick on={on} />
              <T style={{ flex: 1 }} c={on ? th.mute : th.ink}>{h.name}</T>
            </Pressable>
          );
        })}
      </>
    );
  } else {
    const ticked = set.habits.filter((h) => log.h[h.id]).length;
    body = (
      <>
        {header('Add')}
        <Row icon="thought" title="A thought" sub={(drafts.thought || '').trim() ? 'Started, not saved yet' : 'Goes to today’s journal'} onPress={() => setMode('thought')} />
        <Row icon="grateful" title="Something I’m grateful for" sub={(drafts.grateful || '').trim() ? 'Started, not saved yet' : 'Goes to today’s gratitude'} onPress={() => setMode('grateful')} />
        {set.habits.length ? <Row icon="habit" title="Tick a habit" sub={`${ticked} of ${set.habits.length} done today`} onPress={() => setMode('habits')} /> : null}
        {waterOn ? (
          <Row icon="water" title="A glass of water" sub={`${thousands(log.tr.water || 0)} of ${water.goal} today`} label={`Add a glass of water, ${log.tr.water || 0} of ${water.goal} today`}
            onPress={() => { updateDay(t, (d) => { d.tr.water = Math.min(water.max || 40, (d.tr.water || 0) + 1); }); flash('One more glass.'); }} />
        ) : null}
        <Row icon="plan" title="A habit or goal" sub="Opens Edit your plan" onPress={() => { onClose(); open('Edit'); }} />
        {done ? <T v="label" c={th.deep} accessibilityLiveRegion="polite">{done}</T> : null}
        {done.startsWith('Saved') ? (
          <Pressable onPress={() => { onClose(); setJournalDay(t); setTab('Journal'); }} accessibilityRole="button" style={{ minHeight: 36, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.sansMed, fontSize: 14, color: th.deep }}>Open the journal →</Text>
          </Pressable>
        ) : null}
      </>
    );
  }

  // A tap outside closes the sheet, but never while something is being written.
  const outside = () => (text.trim() ? Keyboard.dismiss() : onClose());

  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: th.dark ? 'rgba(0,0,0,0.55)' : 'rgba(45,36,32,0.28)', justifyContent: 'flex-end' }}>
      <Pressable style={{ flex: 1 }} onPress={outside} accessibilityLabel="Close" accessibilityRole="button" />
      <View accessibilityViewIsModal
        style={{ backgroundColor: th.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 24, paddingTop: 18, paddingBottom: (kb || Math.max(insets.bottom, 14)) + 10, gap: 8 }}>
        {body}
      </View>
    </View>
  );
}
