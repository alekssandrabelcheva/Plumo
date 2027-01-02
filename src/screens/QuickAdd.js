// The + in the tab bar: a small sheet for the things you want to jot down from anywhere.
// A thought goes to today's journal, gratitude to today's gratitude; both stay on this phone
// (and in the encrypted backup), never sent to a coach.
import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { F, useTheme } from '../theme';
import { useNav, useStore } from '../store';
import { Chip, ConfirmLink, DatePicker, Input, LinkBtn, Notice, T, Tick } from '../components';
import { addDays, fmtDate, getDay, habitsFor, keepFor, keepSub, monthsFrom, nid, thousands, today, tracker } from '../utils';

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
      {kind === 'forget' ? <Path d="M6 17h12l-1.5-2.5V10a4.5 4.5 0 0 0-9 0v4.5L6 17zM10.3 20h3.4" {...p} /> : null}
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

const SPANS = [[1, '1 month'], [2, '2 months'], [3, '3 months'], [0, 'No end']];

// Don't forget: type it, Enter adds it and stays for another. "Every day" is for things like
// supplements: the end is counted from the start, which may be weeks ago.
// Tapping something on the list opens it here to change it.
// f is the whole form, kept by App while the sheet is closed, so leaving never loses it.
export const freshForget = () => ({ id: null, t: '', every: false, from: today(), span: 0, until: null });
function Forget({ f, setF, flash, done }) {
  const th = useTheme();
  const { set, days, updateSet } = useStore();
  const t = today();
  const change = (x) => setF((v) => ({ ...v, ...x }));
  const editing = !!f.id;
  const words = f.t;
  // span: whole months from the start; null: a date picked by hand.
  const until = !f.every ? null : f.span === null ? f.until : f.span ? monthsFrom(f.from, f.span) : null;
  const over = !!until && until < t;
  const ok = !!words.trim() && !over;
  const edit = (k) => {
    const span = k.until ? SPANS.map(([n]) => n).find((n) => n && monthsFrom(k.from, n) === k.until) || null : 0;
    setF({ id: k.id, t: k.t, every: k.every, from: k.from, span, until: k.until, draft: f.t.trim() ? f : null });
  };
  const save = () => {
    if (!ok) return;
    const item = { t: words.trim(), every: f.every, from: f.every ? f.from : t, until };
    updateSet((s) => {
      // One-offs ticked before today are finished with.
      s.keep = s.keep.filter((k) => k.every || !k.done || k.done >= t);
      const old = editing && s.keep.find((k) => k.id === f.id);
      if (old) Object.assign(old, item, { done: null });
      else s.keep.push({ id: nid('k'), ...item, done: null });
    });
    setF(f.draft || null);
    flash(editing ? 'Changed.' : 'Added. It’s on Today.');
  };
  const open = keepFor(set, days, t).filter((k) => k.every || !k.on);
  return (
    <>
      <Input autoFocus adds value={words} onChangeText={(v) => change({ t: v })} onSubmitEditing={save} placeholder="e.g. Call the dentist" accessibilityLabel="Something not to forget" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 8 }}>
        <Chip label="Just once" active={!f.every} onPress={() => change({ every: false })} />
        <Chip label="Every day" active={f.every} onPress={() => change({ every: true })} />
      </View>
      {f.every ? (
        <View style={{ gap: 8 }}>
          <DatePicker key={`from-${f.id}`} label={f.from === t ? 'Starts today,' : 'Started'} value={f.from} min={addDays(t, -365)} max={t} onChange={(from) => change({ from })} />
          <T v="small">For how long?</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {SPANS.map(([n, label]) => <Chip key={label} label={label} active={f.span === n} onPress={() => change({ span: n })} />)}
          </View>
          {until ? <DatePicker key={`until-${f.id}`} label="Last day" value={until} onChange={(d) => change({ span: null, until: d })} /> : null}
          {over ? <Notice>That has already ended. Pick a longer time or a later start.</Notice>
            : until ? <T v="small">Today is {until === t ? 'the last day' : keepSub({ every: true, from: f.from, until }, t)}.</T> : null}
        </View>
      ) : null}
      <Pressable onPress={save} disabled={!ok} accessibilityRole="button" accessibilityLabel={editing ? 'Save' : 'Add'} accessibilityState={{ disabled: !ok }}
        style={{ minHeight: 48, borderRadius: 24, marginTop: 6, backgroundColor: ok ? th.fill : th.cell, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: F.sansBold, fontSize: 15, color: ok ? th.onRose : th.mute }}>{editing ? 'Save' : 'Add'}</Text>
      </Pressable>
      {editing ? <LinkBtn title="Cancel" onPress={() => setF(f.draft || null)} color={th.mute} style={{ alignSelf: 'center' }} /> : null}
      {done ? <Notice c={th.deep}>{done}</Notice> : null}
      {open.length && !editing ? <T v="label" style={{ paddingTop: 8 }}>On your list · tap to change</T> : null}
      {editing ? null : open.map((k) => (
        <View key={k.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
          <Pressable onPress={() => edit(k)} accessibilityRole="button" accessibilityLabel={`Change ${k.t}`} style={({ pressed }) => [{ flex: 1, minHeight: 44, justifyContent: 'center' }, pressed && { opacity: 0.5 }]}>
            <T>{k.t}</T>
            {k.every ? <T v="small">{k.until ? `Every day until ${fmtDate(k.until)}` : 'Every day'}</T> : null}
          </Pressable>
          <ConfirmLink compact label="×" name={k.t} onConfirm={() => updateSet((s) => { s.keep = s.keep.filter((x) => x.id !== k.id); })} />
        </View>
      ))}
    </>
  );
}

// drafts: what was started here but not saved yet, { thought, grateful, forget (the whole form, or null) }. Kept until it is saved or
// the app closes, so leaving the sheet never loses it.
// backRef: where App finds this sheet's own Back, for Android's back button.
export default function QuickAdd({ start = null, onClose, drafts, setDrafts, backRef }) {
  const th = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { set, days, updateDay } = useStore();
  const { setTab, setJournalDay } = useNav();
  const habits = habitsFor(set, days, today());
  const [mode, setMode] = useState(start); // null | 'forget' | 'thought' | 'grateful' | 'habits'
  const text = mode === 'thought' || mode === 'grateful' ? drafts[mode] || '' : '';
  const form = drafts.forget || freshForget();
  // Changing one that's already on the list: Back leaves it as it was.
  const setForm = (x) => setDrafts((d) => ({ ...d, forget: typeof x === 'function' ? x(d.forget || freshForget()) : x }));
  // Closing with an emptied item open leaves that item alone; the next thing typed is a new one.
  const close = () => { if (form.id && !form.t.trim()) setForm(form.draft || null); onClose(); };
  const back = () => { if (mode === 'forget' && form.id) setForm(form.draft || null); else setMode(null); };
  const setText = (v) => setDrafts((d) => ({ ...d, [mode]: v }));
  const [done, setDone] = useState('');
  const [kb, setKb] = useState(0);
  const t = today();
  const log = getDay(days, t);
  const water = tracker(set, 'water');
  const waterOn = water && water.on !== false;

  // Keep the sheet above the keyboard. (Android draws the app behind it, like iPhone.)
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    const ios = Platform.OS === 'ios';
    const a = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setKb(e.endCoordinates.height + (ios ? 0 : insets.bottom)));
    const b = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setKb(0));
    return () => { a.remove(); b.remove(); };
  }, [insets.bottom]);
  useEffect(() => {
    if (backRef) backRef.current = mode && !(mode === start && !form.id) ? back : close;
    return () => { if (backRef) backRef.current = null; };
  });

  const flashT = useRef(null);
  const [wrote, setWrote] = useState(false); // the way to the journal stays until the sheet closes
  useEffect(() => () => clearTimeout(flashT.current), []);
  const flash = (msg) => { setDone(msg); clearTimeout(flashT.current); flashT.current = setTimeout(() => setDone(''), 2500); };
  const saveText = () => {
    const v = text.trim();
    if (!v) return;
    if (mode === 'thought') updateDay(t, (d) => { d.jr = appendText(d.jr, v); });
    else updateDay(t, (d) => { d.gr = appendText(d.gr, v); });
    flash(mode === 'thought' ? 'Saved to today’s journal.' : 'Saved to today’s gratitude.');
    setText('');
    setWrote(true);
    setMode(null);
    Keyboard.dismiss();
  };

  const header = (title) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text accessibilityRole="header" style={{ fontFamily: F.serif, fontSize: 26, color: th.ink }}>{title}</Text>
      <Pressable onPress={mode ? back : close} accessibilityRole="button" hitSlop={10} style={{ minHeight: 44, justifyContent: 'center' }}>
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
  } else if (mode === 'forget') {
    body = (
      <>
        {header('Don’t forget')}
        <Forget f={form} setF={setForm} flash={flash} done={done} />
      </>
    );
  } else if (mode === 'habits') {
    body = (
      <>
        {header('Today’s habits')}
        {habits.map((h) => {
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
    const ticked = habits.filter((h) => log.h[h.id]).length;
    body = (
      <>
        {header('Add')}
        <Row icon="forget" title="Don’t forget" sub={drafts.forget && drafts.forget.t.trim() ? 'Started, not added yet' : 'Something to do, or to take every day'} onPress={() => setMode('forget')} />
        <Row icon="thought" title="A thought" sub={(drafts.thought || '').trim() ? 'Started, not saved yet' : 'Goes to today’s journal'} onPress={() => setMode('thought')} />
        <Row icon="grateful" title="Something I’m grateful for" sub={(drafts.grateful || '').trim() ? 'Started, not saved yet' : 'Goes to today’s gratitude'} onPress={() => setMode('grateful')} />
        {habits.length ? <Row icon="habit" title="Tick a habit" sub={`${ticked} of ${habits.length} done today`} onPress={() => setMode('habits')} /> : null}
        {waterOn ? (
          <Row icon="water" title="A glass of water" sub={`${thousands(log.tr.water || 0)} of ${water.goal} today`} label={`Add a glass of water, ${log.tr.water || 0} of ${water.goal} today`}
            onPress={() => { updateDay(t, (d) => { d.tr.water = Math.min(water.max || 40, (d.tr.water || 0) + 1); }); flash('One more glass.'); }} />
        ) : null}
        {done ? <Notice c={th.deep}>{done}</Notice> : null}
        {wrote ? (
          <Pressable onPress={() => { onClose(); setJournalDay(t); setTab('Journal'); }} accessibilityRole="button" style={{ minHeight: 36, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.sansMed, fontSize: 14, color: th.deep }}>Open the journal →</Text>
          </Pressable>
        ) : null}
      </>
    );
  }

  // A tap outside closes the sheet, but never while something is being written.
  const outside = () => (text.trim() || (mode === 'forget' && form.t.trim()) ? Keyboard.dismiss() : close());

  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: th.dark ? 'rgba(0,0,0,0.55)' : 'rgba(45,36,32,0.28)', justifyContent: 'flex-end' }}>
      <Pressable style={{ flex: 1 }} onPress={outside} accessibilityLabel="Close" accessibilityRole="button" />
      <View accessibilityViewIsModal
        style={{ backgroundColor: th.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: kb || 0 }}>
        {/* Scrolls when a long list or the calendar doesn't fit above the keyboard. */}
        <ScrollView keyboardShouldPersistTaps="handled" bounces={false} style={{ flexGrow: 0, maxHeight: height - insets.top - kb - 24 }}
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 18, paddingBottom: (kb ? 0 : Math.max(insets.bottom, 14)) + 10, gap: 8 }}>
          {body}
        </ScrollView>
      </View>
    </View>
  );
}
