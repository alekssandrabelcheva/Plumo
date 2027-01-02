// Pages where you set things up (Edit your plan, Customise Today) work on a draft:
// nothing changes until "Save changes", and Cancel leaves everything as it was.
// Logging (ticks, counters, journal) still saves the moment you tap or type.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { F, useTheme } from './theme';
import { useNav, useStore } from './store';
import { announce, readerOn } from './reader';
import { Btn, Screen } from './components';
import { merge3 } from './merge';

const clone = (v) => JSON.parse(JSON.stringify(v));

// A name that was cleared goes back to what it was; something new that never got a name is left out.
const NAMES = { habits: 'name', goals: 'title', people: 'name', calm: 't', areas: 'name' };
function keepNames(s, before) {
  Object.entries(NAMES).forEach(([list, field]) => {
    s[list] = s[list].map((x) => {
      if (x[field].trim()) return x;
      const old = before[list].find((y) => y.id === x.id);
      return old && old[field].trim() ? { ...x, [field]: old[field] } : x;
    }).filter((x) => x[field].trim() || before[list].some((y) => y.id === x.id));
  });
}

export function useDraft() {
  const { set, remove } = useStore();
  const start = useRef(clone(set));
  const [draft, setDraft] = useState(() => clone(set));
  const [undo, setUndo] = useState(null);
  const undoTimer = useRef(null);
  useEffect(() => () => undoTimer.current && clearTimeout(undoTimer.current), []);

  const edit = useCallback((fn) => {
    setUndo(null);
    setDraft((d) => {
      const c = clone(d);
      fn(c);
      return c;
    });
  }, []);

  // Remove from the draft at once, with an Undo for a few seconds.
  const drop = useCallback((label, fn) => {
    setDraft((d) => {
      const before = d;
      const c = clone(d);
      fn(c);
      setUndo({ label, before });
      return c;
    });
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setUndo(null), readerOn() ? 20000 : 6000);
    announce(`${label}. Undo is at the bottom of the page.`);
  }, []);
  const undoDrop = useCallback(() => {
    if (undo) setDraft(undo.before);
    setUndo(null);
  }, [undo]);

  const changed = Object.keys(draft).filter((k) => JSON.stringify(draft[k]) !== JSON.stringify(start.current[k]));
  const dirty = changed.length > 0;
  // Writes only what changed on this page, with a "Saved · Undo" bar.
  // `extra` adds anything typed but not yet added (a new habit name, say).
  const save = useCallback(
    (label = 'Changes saved', extra) => {
      if (!changed.length && !extra) return;
      remove(label, (s) => {
        changed.forEach((k) => {
          // Only the changes made here: what another phone changed while this page was open stays.
          s[k] = clone(merge3(start.current[k], draft[k], s[k], true, k));
        });
        if (extra) extra(s);
        keepNames(s, start.current);
      });
    },
    [changed.join(','), draft, remove]
  );
  return { start: start.current, draft, edit, drop, undo, undoDrop, dirty, save };
}

// The frame around a draft page: a top bar with Cancel, the page, and one button at the bottom
// that reads "Done" until something changes, then "Save changes".
export function SheetPage({ title, d, saveLabel, children, pending, ready }) {
  const th = useTheme();
  const insets = useSafeAreaInsets();
  const { back } = useNav();
  const [asking, setAsking] = useState(false);
  // pending: a function that adds what's typed in an "add" field, or null.
  const dirty = d.dirty || !!pending;
  const leave = useCallback(() => {
    if (dirty) setAsking(true);
    else back();
  }, [dirty, back]);
  // ready: returns false when something typed isn't complete yet, to stay on the page.
  const finish = () => {
    if (ready && !ready()) return;
    if (dirty) d.save(saveLabel, pending || undefined);
    back();
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      leave();
      return true;
    });
    return () => sub.remove();
  }, [leave]);

  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 20, paddingBottom: 6, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 0.5, borderBottomColor: th.line }}>
        <Pressable onPress={leave} accessibilityRole="button" hitSlop={10} style={{ minHeight: 44, minWidth: 64, justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.sansMed, fontSize: 15, color: th.deep }}>{dirty ? 'Cancel' : 'Close'}</Text>
        </Pressable>
        <Text accessibilityRole="header" style={{ flex: 1, textAlign: 'center', fontFamily: F.serif, fontSize: 22, color: th.ink }} numberOfLines={1}>{title}</Text>
        <View style={{ minWidth: 64 }} />
      </View>

      <Screen>{children}</Screen>

      <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 12) + 4, borderTopWidth: 0.5, borderTopColor: th.line, backgroundColor: th.bg, gap: 10 }}>
        {asking ? (
          <View accessibilityLiveRegion="polite" style={{ gap: 10 }}>
            <Text style={{ fontFamily: F.sans, fontSize: 15, color: th.ink, textAlign: 'center' }}>Leave without saving your changes?</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Btn kind="ghost" title="Discard" onPress={() => { setAsking(false); back(); }} style={{ flex: 1 }} />
              <Btn kind="fill" title="Keep editing" onPress={() => setAsking(false)} style={{ flex: 1 }} />
            </View>
          </View>
        ) : d.undo ? (
          <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.sans, fontSize: 15, color: th.ink }}>{d.undo.label}</Text>
            <Btn kind="ghost" small title="Undo" onPress={d.undoDrop} />
          </View>
        ) : null}
        {asking ? null : (
          <Btn kind={dirty ? 'fill' : 'ghost'} title={dirty ? 'Save changes' : 'Done'} onPress={finish} style={{ alignSelf: 'stretch' }} />
        )}
      </View>
    </View>
  );
}
