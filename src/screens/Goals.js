import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { areaColor, areaColorOf, F, useTheme } from '../theme';
import { useNav, useStore } from '../store';
import { AreaPicker, Btn, Card, RemoveBtn, Dot, Fold, Input, LinkBtn, Locked, NumberField, ProgressBar, Row, Screen, T, Tick } from '../components';
import { useBilling } from '../billing';
import { FREE } from '../config';
import { fmtDate, goalPace, goalStatus, isValidIso, nid, pct, REVIEW_OPENS, reviewOpen } from '../utils';

function Vision() {
  const th = useTheme();
  const { set, updateSet } = useStore();
  const { open } = useNav();
  return (
    <View style={{ gap: 10, paddingBottom: 22 }}>
      <T v="small">Word of the year</T>
      <Input
        big
        style={{ borderBottomWidth: 0, color: th.deep, fontFamily: F.serifItalic }}
        placeholder="Bloom"
        value={set.word}
        onChangeText={(v) => updateSet((s) => (s.word = v))}
        autoCapitalize="words"
      />
      <Input
        multiline
        style={{ fontFamily: F.serifItalic, fontSize: 19, lineHeight: 25, borderWidth: 0, paddingHorizontal: 0, minHeight: 50 }}
        placeholder={`By December ${set.year}…`}
        value={set.statement}
        onChangeText={(v) => updateSet((s) => (s.statement = v))}
      />
      {set.areasOn !== false && set.areas.length ? <Fold title="Vision for each life area">
        {set.areas.map((a) => (
          <View key={a.id} style={{ gap: 2 }}>
            <Row gap={8}>
              <Dot color={areaColor(a.c, th)} size={6} />
              <T v="med" style={{ flex: 1 }}>{a.name || 'Untitled area'}</T>
            </Row>
            <Input
              multiline
              style={{ minHeight: 60 }}
              placeholder={`A great ${set.year} for ${a.name || 'this area'} looks like…`}
              value={set.vision[a.id] || ''}
              onChangeText={(v) => updateSet((s) => (s.vision[a.id] = v))}
            />
          </View>
        ))}
        <LinkBtn title="Rename, add or remove life areas in Edit →" onPress={() => open('Edit')} color={th.mute} />
      </Fold> : null}
    </View>
  );
}

function DueField({ value, onChange }) {
  const { set } = useStore();
  const th = useTheme();
  const [txt, setTxt] = useState(value);
  const [bad, setBad] = useState(false);
  useEffect(() => setTxt(value), [value]);
  const save = () => {
    if (isValidIso(txt)) {
      setBad(false);
      onChange(txt);
    } else setBad(true);
  };
  return (
    <View style={{ gap: 2, flex: 1 }}>
      <Input value={txt} onChangeText={(v) => { setTxt(v); setBad(false); }} onBlur={save} onSubmitEditing={save}
        placeholder="YYYY-MM-DD" autoCapitalize="none" autoCorrect={false} keyboardType="numbers-and-punctuation" />
      {bad ? <T v="small" c={th.danger}>Use YYYY-MM-DD, e.g. {set.year}-06-30</T> : null}
    </View>
  );
}

function Step({ label, onPress, name }) {
  const th = useTheme();
  return (
    <Pressable onPress={onPress} hitSlop={4} accessibilityRole="button" accessibilityLabel={`${label === '−' ? 'Less' : 'More'} ${name || ''}`.trim()}
      style={({ pressed }) => [{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.4 }]}>
      <Text style={{ fontSize: 22, color: th.mute, fontFamily: F.sans }}>{label}</Text>
    </Pressable>
  );
}

function GoalCard({ g }) {
  const th = useTheme();
  const { set, updateSet, remove } = useStore();
  const [ms, setMs] = useState('');
  const col = areaColorOf(set, g.area, th);
  const p = pct(g);
  const edit = (fn) =>
    updateSet((s) => {
      const x = s.goals.find((q) => q.id === g.id);
      if (x) fn(x);
    });
  const stepBy = g.target >= 1000 ? Math.round(g.target / 100) : 1;
  const addMs = () => {
    const v = ms.trim();
    if (!v) return;
    edit((x) => x.ms.push({ id: nid('m'), t: v, d: false }));
    setMs('');
  };
  return (
    <Card style={{ gap: 6 }}>
      <Row gap={8}>
        <Dot color={col} size={6} />
        <Input style={{ flex: 1, minWidth: 0, borderBottomWidth: 0, fontFamily: F.serif, fontSize: 21 }} value={g.title} placeholder="Goal title" onChangeText={(v) => edit((x) => (x.title = v))} />
        <T v="small">{Math.round(p * 100)}%</T>
      </Row>
      {/* The small mark is an even pace from 1 January to the due date. */}
      <View accessibilityLabel={`${Math.round(p * 100)}%. ${goalStatus(g, set.year)}.`} accessible>
        <ProgressBar value={p} color={col} />
        {!set.sample && p < 1 ? <View style={{ position: 'absolute', left: `${goalPace(g, set.year) * 100}%`, top: -3, width: 1.5, height: 10, backgroundColor: th.mute }} /> : null}
      </View>
      {!set.sample ? <T v="small">{goalStatus(g, set.year)}</T> : null}
      <Row gap={4}>
        <Step label="−" name={g.title} onPress={() => edit((x) => (x.cur = Math.max(0, Math.round((x.cur - stepBy) * 100) / 100)))} />
        <NumberField value={g.cur} onChange={(v) => edit((x) => (x.cur = v))} style={{ width: 72 }} accessibilityLabel="Current" />
        <T v="small">of</T>
        <NumberField value={g.target} min={0.01} onChange={(v) => edit((x) => (x.target = v))} style={{ width: 72 }} accessibilityLabel="Target" />
        <T v="small" style={{ flex: 1 }} numberOfLines={1}>{g.unit}</T>
        <Step label="+" name={g.title} onPress={() => edit((x) => (x.cur = Math.round((x.cur + stepBy) * 100) / 100))} />
      </Row>
      <Fold title={`Details · milestones ${g.ms.filter((m) => m.d).length}/${g.ms.length} · due ${fmtDate(g.due)}`}>
        <Row gap={16} style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <T v="small">Unit</T>
            <Input value={g.unit} placeholder="books, km, €" onChangeText={(v) => edit((x) => (x.unit = v))} />
          </View>
          <View style={{ flex: 1 }}>
            <T v="small">Due</T>
            <DueField value={g.due} onChange={(v) => edit((x) => (x.due = v))} />
          </View>
        </Row>
        <AreaPicker set={set} value={g.area} onChange={(id) => edit((x) => (x.area = id))} />
        {g.ms.map((m) => (
          <Row key={m.id} gap={2}>
            <Tick on={m.d} color={col} label={m.t || 'Milestone'} onPress={() => edit((x) => { const y = x.ms.find((q) => q.id === m.id); if (y) y.d = !y.d; })} />
            <Input
              style={[{ flex: 1, borderBottomWidth: 0 }, m.d && { textDecorationLine: 'line-through', color: th.mute }]}
              value={m.t}
              onChangeText={(v) => edit((x) => { const y = x.ms.find((q) => q.id === m.id); if (y) y.t = v; })}
            />
            <RemoveBtn compact label="×" name={m.t} onPress={() => remove('Milestone removed', (s) => { const x = s.goals.find((q) => q.id === g.id); if (x) x.ms = x.ms.filter((q) => q.id !== m.id); })} />
          </Row>
        ))}
        <Input placeholder="Add a milestone…" value={ms} onChangeText={setMs} onSubmitEditing={addMs} returnKeyType="done" />
        <RemoveBtn label="Remove goal" name={g.title} onPress={() => remove(`“${g.title || 'Goal'}” removed`, (s) => { s.goals = s.goals.filter((q) => q.id !== g.id); })} />
      </Fold>
    </Card>
  );
}

function NewGoal() {
  const { set, updateSet } = useStore();
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [unit, setUnit] = useState('');
  const [area, setArea] = useState('');
  const tNum = parseFloat(String(target).replace(',', '.'));
  const ok = title.trim() && isFinite(tNum) && tNum > 0;
  const add = () => {
    if (!ok) return;
    updateSet((s) => {
      // The first goal of your own replaces the examples.
      if (s.sample) { s.goals = []; s.sample = false; }
      s.goals.push({ id: nid('g'), title: title.trim(), area: s.areas.some((a) => a.id === area) ? area : '', cur: 0, target: tNum, unit: unit.trim(), due: `${set.year}-12-31`, ms: [] });
    });
    setTitle('');
    setTarget('');
    setUnit('');
  };
  return (
    <View style={{ gap: 12 }}>
      <Input placeholder="Goal, e.g. Learn to swim" value={title} onChangeText={setTitle} />
      <Row gap={16}>
        <Input style={{ flex: 1, minWidth: 0 }} placeholder="Target (e.g. 12)" value={target} onChangeText={setTarget} keyboardType="decimal-pad" />
        <Input style={{ flex: 1, minWidth: 0 }} placeholder="Unit (e.g. lessons)" value={unit} onChangeText={setUnit} />
      </Row>
      <AreaPicker set={set} value={area} onChange={setArea} />
      <T v="small">Due 31 December {set.year}. You can change it after adding.</T>
      <Btn title="Add goal" kind="primary" onPress={add} disabled={!ok} style={{ alignSelf: 'flex-start' }} />
    </View>
  );
}

export default function Goals() {
  const { set, updateSet } = useStore();
  const { open, setTab, setWeekMode } = useNav();
  const { premium } = useBilling();
  // Example goals don't count towards the free limit.
  const atLimit = !premium && !set.sample && set.goals.length >= FREE.goals;
  return (
    <Screen>
      <Vision />
      {set.sample && set.goals.length ? (
        <Row style={{ flexWrap: 'wrap' }} gap={6}>
          <T v="small">These are example goals. Your first own goal replaces them.</T>
          <LinkBtn title="Clear the examples" onPress={() => updateSet((s) => { s.goals = []; s.sample = false; })} />
        </Row>
      ) : null}
      {set.goals.length === 0 ? (
        <Card>
          <T v="empty">What would make {set.year} feel like your year?</T>
        </Card>
      ) : null}
      {set.goals.map((g) => (
        <GoalCard key={g.id} g={g} />
      ))}
      <Card>
        {atLimit ? (
          <Locked text={`The free plan includes ${FREE.goals} goals.`} reason="Set as many goals as you like with Premium." />
        ) : (
          <Fold key={set.goals.length ? 'has' : 'none'} title="New goal" initial={set.goals.length === 0}>
            <NewGoal />
          </Fold>
        )}
      </Card>
      <LinkBtn title="See your year in colour →" onPress={() => { setWeekMode('year'); setTab('Week'); }} style={{ alignSelf: 'center' }} />
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="h3">{set.year} in review</T>
            <T v="small">
              {reviewOpen(set)
                ? 'Your year in numbers, and a few questions to look back on.'
                : `Opens on ${REVIEW_OPENS.label}, when there’s a year to look back on.`}
            </T>
          </View>
          {reviewOpen(set) ? <LinkBtn title="Open →" onPress={() => open('Review')} /> : null}
        </Row>
      </Card>
    </Screen>
  );
}
