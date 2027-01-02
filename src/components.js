import React, { useContext, useEffect, useId, useRef, useState } from 'react';
import { InputAccessoryView, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { areaColor, F, mix, PALETTES, setPalette, usePalette, useTheme } from './theme';
import { useNav } from './store';
import { announce, readerOn } from './reader';
import { AREA_PRESETS, DAY_LETTER, fmtDay, iso, MAX_AREAS, MONTHS, parse, readNumber, today } from './utils';

// ---------- Layout ----------

// Lets a text box that grows while you type ask its page to scroll, so the new line stays
// above the keyboard (iPhone; Android shrinks the page itself).
const RevealCtx = React.createContext(null);

export function Screen({ children, scrollRef }) {
  const th = useTheme();
  const own = useRef(null);
  const ref = scrollRef || own;
  const offset = useRef(0);
  const reveal = useRef((bottom) => {
    const kb = Keyboard.metrics && Keyboard.metrics();
    if (!kb || !ref.current) return;
    const hidden = bottom + 12 - kb.screenY;
    if (hidden > 0) ref.current.scrollTo({ y: offset.current + hidden, animated: true });
  }).current;
  return (
    <RevealCtx.Provider value={reveal}>
    <ScrollView
      ref={ref}
      onScroll={(e) => { offset.current = e.nativeEvent.contentOffset.y; }}
      scrollEventThrottle={16}
      style={{ flex: 1, backgroundColor: th.bg }}
      contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 64 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : Platform.OS === 'android' ? 'on-drag' : 'none'}
      automaticallyAdjustKeyboardInsets
    >
      {children}
    </ScrollView>
    </RevealCtx.Provider>
  );
}

export function Card({ children, onPress, style }) {
  const th = useTheme();
  const base = [styles.card, { borderTopColor: th.line }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [base, pressed && { opacity: 0.85 }]}>
      {children}
    </Pressable>
  );
}

export function Row({ children, style, gap = 10, ...rest }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]} {...rest}>{children}</View>;
}

// ---------- Text ----------

const VARIANTS = {
  // Cormorant draws old-style numbers by default ("10K" reads "1oK"): ask for lining ones.
  hero: { fontFamily: F.serif, fontSize: 36, lineHeight: 40, fontVariant: ['lining-nums'] },
  h2: { fontFamily: F.serif, fontSize: 34, lineHeight: 38, fontVariant: ['lining-nums'] },
  h3: { fontFamily: F.serif, fontSize: 21, lineHeight: 26, fontVariant: ['lining-nums'] },
  big: { fontFamily: F.serif, fontSize: 28, lineHeight: 32, fontVariant: ['lining-nums'] },
  body: { fontFamily: F.sans, fontSize: 16, lineHeight: 22 },
  med: { fontFamily: F.sansMed, fontSize: 16, lineHeight: 22 },
  label: { fontFamily: F.sansMed, fontSize: 14, lineHeight: 19 },
  small: { fontFamily: F.sans, fontSize: 13, lineHeight: 18 },
  empty: { fontFamily: F.serifItalic, fontSize: 18, lineHeight: 23 },
};

export function T({ v = 'body', c, mute, style, children, ...rest }) {
  const th = useTheme();
  const color = c || (mute || v === 'label' || v === 'small' || v === 'empty' ? th.mute : th.ink);
  return (
    <Text style={[VARIANTS[v], { color }, style]} accessibilityRole={v === 'hero' || v === 'h2' || v === 'h3' ? 'header' : undefined} {...rest}>
      {children}
    </Text>
  );
}

// Small text in tight places (tabs, pills, rings) still grows with the phone's text size, up to this much.
export const MAX_GROW = 1.3;

// A short message that appears after something happened. Screen readers say it aloud.
export function Notice({ children, c, style }) {
  const th = useTheme();
  const text = React.Children.toArray(children).join('');
  useEffect(() => { announce(text); }, [text]);
  return <T v="label" c={c || th.danger} style={style} accessibilityLiveRegion="polite">{children}</T>;
}

// False for a second tap that comes right after the first, so a double tap counts once.
// (Only on phones: the browser tests tap faster than people do.)
export function useOneTap() {
  const last = useRef(0);
  return () => {
    const now = Date.now();
    const ok = Platform.OS === 'web' || now - last.current > 400;
    if (ok) last.current = now;
    return ok;
  };
}

// ---------- Inputs ----------

// short: a few words or a sentence. The box grows, but Enter finishes instead of starting a new line.
// next: a ref to the box Enter moves on to. adds: Enter adds what's typed and stays for another;
// on an empty box it closes the keyboard. Long boxes (multiline) get a Done button above the iPhone
// keyboard, because Enter starts a new line there; ownDone: the page has its own button for that.
export const Input = React.forwardRef(function Input({ style, multiline: long, short, next, adds, ownDone, big, onSubmitEditing, ...rest }, ref) {
  const th = useTheme();
  const multiline = long || short;
  const doneBar = long && !ownDone && Platform.OS === 'ios';
  const barId = `done-${useId()}`;
  const stay = !!next || rest.blurOnSubmit === false || !!adds;
  const submit = useRef(null);
  submit.current = onSubmitEditing;
  const enter = long ? null : {
    returnKeyType: next ? 'next' : 'done',
    submitBehavior: stay ? 'submit' : 'blurAndSubmit',
    blurOnSubmit: !!short || !stay, // for the web build, where a growing box needs it or Enter adds a line
    onSubmitEditing: (e) => {
      const typed = e.nativeEvent.text || '';
      if (adds && !typed.trim()) { Keyboard.dismiss(); return; }
      // After fast typing the page can be a few letters behind the box: let it catch up, then add.
      if (adds && typed !== (rest.value || '')) { setTimeout(() => submit.current && submit.current(e), 50); return; }
      if (onSubmitEditing) onSubmitEditing(e);
      if (next && next.current) next.current.focus();
    },
  };
  const reveal = useContext(RevealCtx);
  const box = useRef(null);
  const atEnd = useRef(true);
  // While writing at the end of a longer text, keep its last line in view.
  const follow = multiline && reveal && Platform.OS === 'ios' ? {
    onSelectionChange: (e) => { atEnd.current = e.nativeEvent.selection.end >= (rest.value || '').length; },
    onContentSizeChange: (e) => {
      const textHeight = e.nativeEvent.contentSize.height;
      requestAnimationFrame(() => {
        if (!atEnd.current || !box.current || !box.current.isFocused()) return;
        box.current.measureInWindow((x, y, w, h) => reveal(y + Math.min(h, textHeight + 20)));
      });
    },
  } : null;
  return (
    <>
    <TextInput
      ref={(el) => {
        box.current = el;
        if (typeof ref === 'function') ref(el);
        else if (ref) ref.current = el;
      }}
      placeholderTextColor={th.mute}
      multiline={multiline}
      textAlignVertical={multiline ? 'top' : 'center'}
      style={[
        styles.input,
        { color: th.ink, borderBottomColor: th.edge },
        multiline && { minHeight: short ? 48 : 88, paddingTop: 10, paddingBottom: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: th.edge, borderRadius: 10, paddingHorizontal: 12 },
        big && { fontFamily: F.serif, fontSize: 34, lineHeight: 46, paddingVertical: 0, minHeight: 60 },
        style,
      ]}
      inputAccessoryViewID={doneBar ? barId : undefined}
      accessibilityLabel={rest.placeholder}
      {...enter}
      {...follow}
      {...rest}
    />
    {doneBar ? (
      // iOS sometimes shows this bar's empty outer view on the page when it's used again, covering
      // what's there. So that view has no colour, takes no room and no taps; the row inside has the colour.
      <View pointerEvents="none" collapsable={false} style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}>
      <InputAccessoryView nativeID={barId}>
        <View style={{ backgroundColor: th.bg, flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: th.line }}>
          <Pressable onPress={() => Keyboard.dismiss()} accessibilityRole="button" accessibilityLabel="Done" style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.sansBold, fontSize: 16, color: th.deep }}>Done</Text>
          </Pressable>
        </View>
      </InputAccessoryView>
      </View>
    ) : null}
    </>
  );
});

// The Plumo mark: a tick whose long stroke is a feather (a plume, and a quill). Same drawing as assets/logo.svg.
export function Logo({ size = 26 }) {
  const th = useTheme();
  return (
    <Svg width={size} height={size} viewBox="176 156 682 682" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Path d="M418 790 C388 570 470 300 838 176 C852 306 830 410 774 490 L690 498 L736 540 C662 636 556 708 418 790Z" fill={th.rose} />
      <Path d="M196 560 C178 530 200 496 234 506 C310 540 370 610 418 700 C486 570 580 440 716 322 C610 450 520 600 452 786 C442 816 400 818 388 788 C346 690 276 606 196 560Z" fill={th.deep} />
    </Svg>
  );
}

// Keeps whatever is typed (empty, "1.", "1,5") and saves a number on blur.
// integer: whole numbers only ("7,342" and "7 342" paste fine); an empty field saves 0.
// format: how the value reads when not being edited (e.g. 7,342). max: upper limit.
// live: save on every valid keystroke (default) or only when leaving the field.
export function NumberField({ value, onChange, style, min = 0, max = Infinity, integer, format, live = true, onFocus, onBlur, keyboardType, ...rest }) {
  const shown = (v) => (v == null ? '' : format ? format(v) : String(v));
  const [text, setText] = useState(shown(value));
  const focused = useRef(false);
  const [isFocused, setIsFocused] = useState(false);
  useEffect(() => {
    if (!focused.current) setText(shown(value));
  }, [value, isFocused]);
  const read = (t) => (integer ? parseInt(String(t).replace(/[^\d]/g, ''), 10) : readNumber(t));
  const clampV = (n) => Math.min(max, Math.max(min, n));
  const save = () => {
    focused.current = false;
    setIsFocused(false);
    const n = read(text);
    if (isFinite(n)) {
      const v = clampV(n);
      if (v !== value) onChange(v);
      setText(shown(v));
    } else if (integer && String(text).trim() === '') {
      if (value !== 0) onChange(0);
      setText(shown(0));
    } else setText(shown(value));
    if (onBlur) onBlur();
  };
  // Going to another page with the box still open counts as finishing.
  const leave = useRef(null);
  leave.current = () => {
    const n = read(text);
    if (focused.current && isFinite(n) && clampV(n) !== value) onChange(clampV(n));
  };
  useEffect(() => () => leave.current(), []);
  // Valid numbers count straight away, so tapping Save right after typing keeps them.
  const change = (t) => {
    setText(t);
    if (!live) return;
    const n = read(t);
    if (isFinite(n) && n >= min) onChange(clampV(n));
  };
  return (
    <Input
      value={text}
      onChangeText={change}
      onFocus={() => {
        focused.current = true;
        setIsFocused(true);
        if (integer) {
          setText(value ? String(value) : '');
          // Typing replaces the number (phones do this with selectTextOnFocus).
          // (web: select the focused box; again once the click has finished.)
          if (Platform.OS === 'web' && typeof document !== 'undefined') {
            const start = value ? String(value) : '';
            const pick = () => {
              const d = document.activeElement;
              // Only while the box still holds the number: once typing starts, leave it alone.
              if (d && d.tagName === 'INPUT' && start && d.value === start) d.select();
            };
            [0, 150].forEach((ms) => setTimeout(pick, ms));
          }
        }
        if (onFocus) onFocus();
      }}
      onBlur={save}
      onSubmitEditing={save}
      keyboardType={keyboardType || (integer ? 'number-pad' : 'decimal-pad')}
      returnKeyType="done"
      selectTextOnFocus={Platform.OS !== 'web'}
      style={[{ minWidth: 64, textAlign: 'center' }, style]}
      {...rest}
    />
  );
}

// Two or three options in a pill (Week | Year, Days | Weeks).
export function Seg({ options, value, onChange, small, style, label }) {
  const th = useTheme();
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={[{ flexDirection: 'row', borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, borderColor: th.edge, padding: 2, minHeight: small ? 34 : 38 }, style]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.a11y || o.label}
            aria-selected={on}
            hitSlop={{ top: 5, bottom: 5 }}
            style={{ flex: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? th.cell : 'transparent', borderWidth: on ? StyleSheet.hairlineWidth : 0, borderColor: th.track }}
          >
            <Text maxFontSizeMultiplier={MAX_GROW} numberOfLines={1} style={{ fontFamily: on ? F.sansMed : F.sans, fontSize: small ? 13 : 14, color: on ? th.ink : th.mute }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- Buttons ----------

export function Btn({ title, onPress, kind = 'primary', small, style, disabled, textStyle, label }) {
  const th = useTheme();
  const bg = kind === 'fill' ? th.fill : 'transparent';
  const fg = kind === 'fill' ? th.onRose : kind === 'primary' ? th.deep : kind === 'danger' ? th.danger : kind === 'soft' ? th.mute : th.ink;
  const bc = kind === 'fill' ? th.fill : kind === 'primary' ? th.rose : kind === 'soft' ? 'transparent' : th.edge;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, borderColor: bc },
        small && { paddingHorizontal: 14 },
        (pressed || disabled) && { opacity: disabled ? 0.45 : 0.75 },
        style,
      ]}
    >
      <Text style={[{ fontFamily: F.sansMed, fontSize: 14, color: fg }, textStyle]}>{title}</Text>
    </Pressable>
  );
}

export function LinkBtn({ title, onPress, color, style, label }) {
  const th = useTheme();
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={label} style={[{ minHeight: 44, minWidth: 44, justifyContent: 'center' }, style]}>
      <Text style={{ fontFamily: F.sansMed, fontSize: 14, color: color || th.deep }}>
        {title}
      </Text>
    </Pressable>
  );
}

export function Chip({ label, active, onPress, color }) {
  const th = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={[
        styles.chip,
        { borderColor: active ? th.ink : th.edge, backgroundColor: 'transparent' },
      ]}
    >
      {color ? <Dot color={color} /> : null}
      <Text style={{ fontFamily: F.sansMed, fontSize: 14, color: active ? th.ink : th.mute }}>{label}</Text>
    </Pressable>
  );
}

export function Tick({ on, onPress, size = 24, color, label }) {
  const th = useTheme();
  const col = color || th.rose;
  const box = (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 1.5,
        borderColor: on ? col : th.edge,
        backgroundColor: on ? col : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {on ? (
        <Svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24">
          <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={th.onRose} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      ) : null}
    </View>
  );
  if (!onPress) return box;
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="checkbox" accessibilityState={{ checked: !!on }} accessibilityLabel={label} aria-checked={!!on}
      style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
      {box}
    </Pressable>
  );
}

export function Dot({ color, size = 10 }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

export function AreaDot({ set, areaId, size }) {
  const th = useTheme();
  const a = set.areasOn === false ? null : set.areas.find((x) => x.id === areaId);
  return a ? <Dot color={areaColor(a.c, th)} size={size} /> : null;
}

// ---------- Charts ----------

export function ProgressBar({ value, color, height = 4, style }) {
  const th = useTheme();
  const p = Math.max(0, Math.min(1, value || 0));
  return (
    <View style={[{ height, borderRadius: height / 2, backgroundColor: th.track, overflow: 'hidden' }, style]}>
      <View style={{ width: `${p * 100}%`, height: '100%', borderRadius: height / 2, backgroundColor: color || th.rose }} />
    </View>
  );
}

// Text sits over the SVG (custom fonts don't render reliably inside SvgText).
export function Ring({ value, size = 84, stroke = 4, label, sub, color }) {
  const th = useTheme();
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, value || 0));
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={th.cell} strokeWidth={stroke} fill="none" />
        {p > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color || th.rose}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${circ} ${circ}`}
            strokeDashoffset={circ * (1 - p)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
        <Text maxFontSizeMultiplier={MAX_GROW} style={{ fontFamily: F.serif, fontSize: size > 70 ? 26 : 15, color: th.ink, fontVariant: ['lining-nums'] }}>
          {label ?? `${Math.round(p * 100)}%`}
        </Text>
        {sub ? <Text maxFontSizeMultiplier={MAX_GROW} style={{ fontFamily: F.sans, fontSize: 11, color: th.mute }}>{sub}</Text> : null}
      </View>
    </View>
  );
}

// values: 0..1. Heights are computed in pixels so they always scale.
// summary: the chart in words, for screen readers.
export function Bars({ values, labels, highlight = -1, height = 90, colors, valueLabels, summary }) {
  const th = useTheme();
  return (
    <View accessible={!!summary} accessibilityRole={summary ? 'image' : undefined} accessibilityLabel={summary} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
      {values.map((v, i) => {
        const h = Math.max(3, Math.round(Math.max(0, Math.min(1, v || 0)) * height));
        const col = colors ? colors[i] : i === highlight ? th.rose : mix(th.rose, th.card, 0.5);
        return (
          <View key={i} style={{ flex: 1, alignItems: 'center', minWidth: 0 }}>
            {valueLabels ? (
              <Text numberOfLines={1} style={{ fontFamily: F.sans, fontSize: 12, color: th.mute, marginBottom: 4 }}>
                {valueLabels[i]}
              </Text>
            ) : null}
            <View style={{ height, width: '100%', justifyContent: 'flex-end' }}>
              <View
                style={{
                  height: v ? h : 2,
                  backgroundColor: v ? col : th.cell,
                  borderRadius: 3,
                  width: '100%',
                  maxWidth: 12,
                  alignSelf: 'center',
                }}
              />
            </View>
            {labels ? (
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: i === highlight ? F.sansBold : F.sans,
                  fontSize: 12,
                  color: i === highlight ? th.ink : th.mute,
                  marginTop: 6,
                }}
              >
                {labels[i]}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

export function MedalRow({ result }) {
  const th = useTheme();
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {result.medals.map((m) => (
          <View key={m.id} accessible accessibilityLabel={`${m.name}, ${m.earned ? 'earned' : 'not yet'}`} style={{ alignItems: 'center', flex: 1, gap: 6 }}>
            <View
              style={{
                width: 14,
                height: 14,
                borderRadius: 7,
                borderWidth: 1.5,
                borderColor: m.earned ? th.rose : th.edge,
                backgroundColor: m.earned ? th.rose : 'transparent',
              }}
            />
            <Text numberOfLines={2} style={{ fontFamily: F.sans, fontSize: 11, color: m.earned ? th.ink : th.mute, textAlign: 'center' }}>
              {m.name}
            </Text>
          </View>
        ))}
      </View>
      <T v="small">
        {result.next
          ? `Next: ${result.next.name}, ${result.next.how} (${result.next.progress})`
          : 'Every medal earned this week.'}
      </T>
    </View>
  );
}

// ---------- Navigation & small controls ----------

export function DateNav({ label, onPrev, onNext, backLabel, onBack, unit = 'day' }) {
  const th = useTheme();
  const arrow = (txt, fn, a11y) => (
    <Pressable onPress={fn} disabled={!fn} accessibilityRole="button" accessibilityLabel={a11y} accessibilityState={{ disabled: !fn }} hitSlop={6}
      style={({ pressed }) => [styles.arrow, pressed && { opacity: 0.5 }]}>
      <Text maxFontSizeMultiplier={MAX_GROW} style={{ fontSize: 26, color: fn ? th.mute : th.line, marginTop: -3 }}>{txt}</Text>
    </Pressable>
  );
  return (
    <View style={{ gap: 2 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        {arrow('‹', onPrev, `Previous ${unit}`)}
        <T v="med" style={{ flex: 1, textAlign: 'center' }} numberOfLines={1} adjustsFontSizeToFit>
          {label}
        </T>
        {arrow('›', onNext, `Next ${unit}`)}
      </Row>
      {onBack ? <LinkBtn title={backLabel} onPress={onBack} style={{ alignSelf: 'center', minHeight: 36 }} /> : null}
    </View>
  );
}

// Two-tap remove. Resets after 3 s. Never uses Alert.
// The person's own life areas: rename, remove, add from ideas or write their own.
// typed, setTyped: the area being written, kept by the page so Continue or Save can add it too.
export function AreasEditor({ areas, onRename, onRemove, onAdd, typed: name, setTyped: setName }) {
  const th = useTheme();
  const full = areas.length >= MAX_AREAS;
  const ideas = AREA_PRESETS.filter((p) => !areas.some((a) => a.name.trim().toLowerCase() === p.toLowerCase()));
  const add = (n) => {
    const v = n.trim();
    if (!v || full || areas.some((a) => a.name.trim().toLowerCase() === v.toLowerCase())) return;
    onAdd(v);
    setName('');
  };
  return (
    <View style={{ gap: 10 }}>
      {areas.length === 0 ? <T v="empty">No life areas yet. Pick some below or write your own.</T> : null}
      {areas.map((a) => (
        <Row key={a.id} gap={10}>
          <Dot color={areaColor(a.c, th)} size={8} />
          <Input style={{ flex: 1, minWidth: 0 }} value={a.name} placeholder="Life area" accessibilityLabel="Life area name" onChangeText={(v) => onRename(a.id, v)} />
          <RemoveBtn compact label="×" name={a.name || 'life area'} onPress={() => onRemove(a)} />
        </Row>
      ))}
      {full ? (
        <T v="small">That’s {MAX_AREAS}, the most you can have. Remove one to add another.</T>
      ) : (
        <View style={{ gap: 10 }}>
          <Row gap={10}>
            <Input style={{ flex: 1, minWidth: 0 }} placeholder="Your own life area…" value={name} onChangeText={setName} onSubmitEditing={() => add(name)} adds />
            {name.trim() ? <Btn small kind="primary" title="Add" onPress={() => add(name)} /> : null}
          </Row>
          {ideas.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {ideas.map((p) => (
                <Chip key={p} label={`+ ${p}`} onPress={() => add(p)} />
              ))}
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

// A labelled on/off switch, used for the optional parts of the app.
export function SwitchRow({ label, sub, value, onValueChange }) {
  const th = useTheme();
  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      aria-checked={value}
      accessibilityLabel={label}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52 }}
    >
      <View style={{ flex: 1 }}>
        <T c={value ? th.ink : th.mute}>{label}</T>
        {sub ? <T v="small">{sub}</T> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        tabIndex={-1}
        trackColor={{ false: th.track, true: th.fill }}
        thumbColor={value && th.dark ? (Platform.OS === 'ios' ? th.bg : th.ink) : th.thumb}
        activeThumbColor={th.dark ? th.ink : th.thumb}
        ios_backgroundColor={th.track}
        style={{ alignSelf: 'center' }} // iPhone switches sit at the top of the row otherwise
      />
    </Pressable>
  );
}

// Removes on the first tap. Callers pass the change to useStore().remove so it can be undone.
export function RemoveBtn({ onPress, label = 'Remove', compact, name }) {
  const th = useTheme();
  return (
    <Pressable
      hitSlop={8}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={name ? `Remove ${name}` : 'Remove'}
      style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: compact ? 'center' : 'flex-start' }}
    >
      <Text style={{ fontFamily: F.sansMed, fontSize: compact ? 20 : 14, color: th.mute }}>{label}</Text>
    </Pressable>
  );
}

// Two taps, for things that can't be undone (deleting the account).
export function ConfirmLink({ onConfirm, label = 'Remove', compact, name }) {
  const th = useTheme();
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return undefined;
    const t = setTimeout(() => setArmed(false), readerOn() ? 12000 : 3000);
    return () => clearTimeout(t);
  }, [armed]);
  useEffect(() => { if (armed) announce('Tap again to confirm'); }, [armed]);
  return (
    <Pressable
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={armed ? 'Tap again to confirm' : name ? `Remove ${name}` : undefined}
      onPress={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}
      style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: compact ? 'center' : 'flex-start' }}
    >
      <Text style={{ fontFamily: F.sansMed, fontSize: compact && !armed ? 20 : 14, color: armed ? th.danger : th.mute }}>
        {armed ? 'Tap again to confirm' : label}
      </Text>
    </Pressable>
  );
}

export function AreaPicker({ set, value, onChange }) {
  const th = useTheme();
  if (set.areasOn === false || !set.areas.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {set.areas.length ? <Chip label="No area" active={!set.areas.some((a) => a.id === value)} onPress={() => onChange('')} /> : null}
      {set.areas.map((a) => (
        <Chip key={a.id} label={a.name || 'Untitled'} active={value === a.id} color={areaColor(a.c, th)} onPress={() => onChange(a.id)} />
      ))}
    </View>
  );
}

export function Fold({ title, children, initial = false }) {
  const th = useTheme();
  const [open, setOpen] = useState(initial);
  return (
    <View style={{ gap: 12 }}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <T v="label" style={{ flexShrink: 1 }}>{title}</T>
        <Text style={{ fontFamily: F.sans, fontSize: 18, color: th.mute }}>{open ? '−' : '+'}</Text>
      </Pressable>
      {open ? children : null}
    </View>
  );
}

// A quiet teaser for a Premium feature, with a way to unlock it.
// onLeave runs first, so a page with unsaved changes can keep them. It returns false to stay.
export function Locked({ text, reason, onLeave }) {
  const th = useTheme();
  const { openPaywall } = useNav();
  return (
    <Pressable onPress={() => { if (onLeave && onLeave() === false) return; openPaywall(reason); }} style={{ gap: 4, minHeight: 44, justifyContent: 'center' }} accessibilityRole="button">
      <T v="small">{text}</T>
      <Text style={{ fontFamily: F.sansMed, fontSize: 14, color: th.deep }}>Unlock with Premium →</Text>
    </Pressable>
  );
}

// The three colour palettes, shown in their own colours. Tapping one changes the app at once.
export function PalettePicker() {
  const th = useTheme();
  const chosen = usePalette();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Colours" style={{ flexDirection: 'row', gap: 10 }}>
      {Object.keys(PALETTES).map((id) => {
        const p = PALETTES[id];
        const c = p[th.dark ? 'dark' : 'light'];
        const on = id === chosen;
        return (
          <Pressable key={id} onPress={() => setPalette(id)} accessibilityRole="radio" accessibilityLabel={p.name} accessibilityState={{ checked: on }} aria-checked={on}
            style={({ pressed }) => [{ flex: 1, alignItems: 'center', gap: 8, paddingVertical: 14, borderRadius: 14, borderWidth: 1.5, borderColor: on ? c.deep : c.edge, backgroundColor: c.bg }, pressed && { opacity: 0.8 }]}>
            <View style={{ flexDirection: 'row' }}>
              {[c.fill, c.rose, c.track].map((x, i) => (
                <View key={x + i} style={{ width: 24, height: 24, borderRadius: 12, marginLeft: i ? -7 : 0, backgroundColor: x, borderWidth: 1.5, borderColor: c.bg }} />
              ))}
            </View>
            <Text style={{ fontFamily: on ? F.sansBold : F.sans, fontSize: 14, color: on ? c.deep : c.mute }}>{p.name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// A date shown as a button; tapping it opens a month to pick from, tapping a day closes it.
// Only days from min (today unless given) to max (no limit unless given) can be picked.
export function DatePicker({ value, onChange, label = 'Due', min = today(), max = '' }) {
  const th = useTheme();
  const [openCal, setOpenCal] = useState(false);
  const [month, setMonth] = useState(value.slice(0, 7));
  const now = today();
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7)) - 1;
  const move = (n) => setMonth(iso(new Date(y, m + n, 1, 12)).slice(0, 7));
  const lead = (new Date(y, m, 1, 12).getDay() + 6) % 7;
  const count = new Date(y, m + 1, 0, 12).getDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => iso(new Date(y, m, i + 1, 12)))];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const d = parse(value);
  const text = `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  return (
    <View style={{ gap: 8 }}>
      <Pressable
        onPress={() => { Keyboard.dismiss(); setMonth((value < min ? min : max && value > max ? max : value).slice(0, 7)); setOpenCal(!openCal); }}
        accessibilityRole="button" accessibilityLabel={`${label} ${text}. Change the date`} accessibilityState={{ expanded: openCal }}
        style={({ pressed }) => [{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 0.5, borderBottomColor: th.edge }, pressed && { opacity: 0.5 }]}>
        <T style={{ flexShrink: 1 }}>{label} {text}</T>
        <T v="label" c={th.deep}>{openCal ? 'Close' : 'Change'}</T>
      </Pressable>
      {openCal ? (
        <View>
          <DateNav label={`${MONTHS[m]} ${y}`} unit="month" onPrev={month > min.slice(0, 7) ? () => move(-1) : null} onNext={!max || month < max.slice(0, 7) ? () => move(1) : null} />
          <Row gap={0}>{DAY_LETTER.map((l, i) => <T key={i} v="small" style={{ flex: 1, textAlign: 'center' }}>{l}</T>)}</Row>
          {weeks.map((w, k) => (
            <Row key={k} gap={0}>
              {w.map((day, i) => {
                if (!day) return <View key={i} style={{ flex: 1, height: 44 }} />;
                const on = day === value;
                const off = day < min || (!!max && day > max);
                return (
                  <Pressable key={i} disabled={off} onPress={() => { onChange(day); setOpenCal(false); }}
                    accessibilityRole="button" accessibilityLabel={fmtDay(day)} accessibilityState={{ selected: on, disabled: off }}
                    style={{ flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? th.fill : 'transparent', borderWidth: day === now && !on ? 1 : 0, borderColor: th.rose }}>
                      <Text allowFontScaling={false} style={{ fontFamily: on ? F.sansBold : F.sans, fontSize: 15, color: on ? th.onRose : off ? th.track : th.ink }}>{Number(day.slice(8))}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </Row>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function Divider() {
  const th = useTheme();
  return <View style={{ height: 1, backgroundColor: th.line }} />;
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: 22,
    gap: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    fontFamily: F.sans,
    fontSize: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 0,
    paddingVertical: 8,
    minHeight: 44,
  },
  btn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  arrow: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
