import React, { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { areaColor, areaColorOf, F, useTheme } from '../theme';
import { useKept, useNav, useStore } from '../store';
import { AreaPicker, Btn, Card, DatePicker, RemoveBtn, Dot, Fold, Input, LinkBtn, Locked, NumberField, ProgressBar, Row, Screen, T, Tick, useOneTap } from '../components';
import { useBilling } from '../billing';
import { FREE, freeCount, freeWord } from '../config';
import { dropExamples, fmtDate, goalPace, goalStatus, newGoalDue, nid, openGoals, ownGoals, pastReviews, pct, readNumber, REVIEW_OPENS, reviewOpen, today } from '../utils';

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
        placeholder="Type a word"
        accessibilityLabel="Word of the year"
        value={set.word}
        onChangeText={(v) => updateSet((s) => (s.word = v))}
        autoCapitalize="words"
      />
      <Input
        multiline
        style={{ fontFamily: F.serifItalic, fontSize: 19, lineHeight: 25, borderWidth: 0, borderBottomWidth: 0, paddingHorizontal: 0, minHeight: 50 }}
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
  const [ms, setMs] = useKept(`milestone-${g.id}`, '');
  const titleWas = useRef(g.title);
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
        {set.areasOn !== false && set.areas.some((a) => a.id === g.area) ? <Dot color={col} size={6} /> : null}
        <Input short style={{ flex: 1, minWidth: 0, borderWidth: 0, borderBottomWidth: 0, paddingHorizontal: 0, fontFamily: F.serif, fontSize: 21, lineHeight: 26, fontVariant: ['lining-nums'] }} value={g.title} placeholder="Goal title"
          onFocus={() => { titleWas.current = g.title; }}
          onBlur={() => { if (!g.title.trim() && titleWas.current.trim()) edit((x) => (x.title = titleWas.current)); }}
          onChangeText={(v) => edit((x) => (x.title = v))} />
        <T v="small">{Math.round(p * 100)}%</T>
      </Row>
      {/* The small mark is an even pace to the due date. */}
      <View accessibilityLabel={`${Math.round(p * 100)}%. ${goalStatus(g, set.year)}.`} accessible>
        <ProgressBar value={p} color={col} />
        {!set.sample && p < 1 ? <View style={{ position: 'absolute', left: `${goalPace(g, set.year) * 100}%`, top: -3, width: 1.5, height: 10, backgroundColor: th.mute }} /> : null}
      </View>
      {!set.sample ? <T v="small">{goalStatus(g, set.year)}</T> : null}
      <Row gap={4}>
        <Step label="−" name={g.title} onPress={() => edit((x) => (x.cur = Math.max(0, Math.round((x.cur - stepBy) * 100) / 100)))} />
        <NumberField value={g.cur} onChange={(v) => edit((x) => (x.cur = v))} style={{ width: 72 }} accessibilityLabel={`${g.title}, so far`} />
        <T v="small">of</T>
        <NumberField value={g.target} min={0.01} onChange={(v) => edit((x) => (x.target = v))} style={{ width: 72 }} accessibilityLabel={`${g.title}, target`} />
        <T v="small" style={{ flex: 1 }} numberOfLines={1}>{g.unit}</T>
        <Step label="+" name={g.title} onPress={() => edit((x) => (x.cur = Math.round((x.cur + stepBy) * 100) / 100))} />
      </Row>
      <Fold title={`Details · milestones ${g.ms.filter((m) => m.d).length}/${g.ms.length} · due ${fmtDate(g.due)}`}>
        <View>
          <T v="small">Unit</T>
          <Input value={g.unit} placeholder="books, km, €" accessibilityLabel="Unit" onChangeText={(v) => edit((x) => (x.unit = v))} />
        </View>
        <DatePicker value={g.due} onChange={(v) => edit((x) => (x.due = v))} />
        <AreaPicker set={set} value={g.area} onChange={(id) => edit((x) => (x.area = id))} />
        {g.ms.map((m) => (
          <Row key={m.id} gap={2}>
            <Tick on={m.d} color={col} label={m.t || 'Milestone'} onPress={() => edit((x) => { const y = x.ms.find((q) => q.id === m.id); if (y) y.d = !y.d; })} />
            <Input
              style={[{ flex: 1, borderBottomWidth: 0 }, m.d && { textDecorationLine: 'line-through', color: th.mute }]}
              value={m.t}
              accessibilityLabel="Milestone"
              onChangeText={(v) => edit((x) => { const y = x.ms.find((q) => q.id === m.id); if (y) y.t = v; })}
            />
            <RemoveBtn compact label="×" name={m.t} onPress={() => remove('Milestone removed', (s) => { const x = s.goals.find((q) => q.id === g.id); if (x) x.ms = x.ms.filter((q) => q.id !== m.id); })} />
          </Row>
        ))}
        <Input placeholder="Add a milestone…" value={ms} onChangeText={setMs} onSubmitEditing={addMs} onBlur={addMs} adds />
        <RemoveBtn label="Remove goal" name={g.title} onPress={() => remove(`“${g.title || 'Goal'}” removed`, (s) => { s.goals = s.goals.filter((q) => q.id !== g.id); })} />
      </Fold>
    </Card>
  );
}

function NewGoal() {
  const targetRef = useRef(null);
  const { set, updateSet } = useStore();
  const [title, setTitle] = useKept('goalTitle', '');
  const [target, setTarget] = useKept('goalTarget', '');
  const [unit, setUnit] = useKept('goalUnit', '');
  const [area, setArea] = useKept('goalArea', '');
  const [due, setDue] = useKept('goalDue', '');
  const oneTap = useOneTap();
  const dueOn = due || newGoalDue(set);
  const tNum = readNumber(target);
  const ok = title.trim() && isFinite(tNum) && tNum > 0;
  const add = () => {
    if (!ok || !oneTap()) return;
    updateSet((s) => {
      // The first goal of your own replaces the examples.
      dropExamples(s);
      s.goals.push({ id: nid('g'), title: title.trim(), area: s.areas.some((a) => a.id === area) ? area : '', cur: 0, target: tNum, unit: unit.trim(), due: dueOn, from: today(), ms: [] });
    });
    setTitle('');
    setTarget('');
    setUnit('');
    setDue('');
  };
  return (
    <View style={{ gap: 12 }}>
      <Input placeholder="Goal, e.g. Learn to swim" value={title} onChangeText={setTitle} next={title.trim() ? targetRef : undefined} />
      <Row gap={16}>
        <Input ref={targetRef} style={{ flex: 1, minWidth: 0 }} placeholder="Target (e.g. 12)" value={target} onChangeText={setTarget} keyboardType="decimal-pad" />
        <Input style={{ flex: 1, minWidth: 0 }} placeholder="Unit (e.g. lessons)" value={unit} onChangeText={setUnit} onSubmitEditing={add} />
      </Row>
      <AreaPicker set={set} value={area} onChange={setArea} />
      <DatePicker value={dueOn} onChange={setDue} />
      <Btn title="Add goal" kind="primary" onPress={add} disabled={!ok} style={{ alignSelf: 'flex-start' }} />
    </View>
  );
}

export default function Goals() {
  const { set, remove } = useStore();
  const { open, setTab, setWeekMode, setReviewYear, kept } = useNav();
  const { premium } = useBilling();
  // Examples and goals you've reached don't count towards the free limit.
  const mine = openGoals(set);
  const atLimit = !premium && mine.length >= FREE.goals;
  const started = set.sample && ownGoals(set).length > 0;
  const clear = (label) => remove(label, (s) => { s.goals = []; s.sample = false; });
  return (
    <Screen>
      <Vision />
      {set.sample && set.goals.length ? (
        <Row style={{ flexWrap: 'wrap' }} gap={6}>
          <T v="small">{started ? 'These are example goals, and you’ve started one.' : 'These are example goals. Your first own goal replaces them, except any you’ve started.'}</T>
          <LinkBtn title="Clear the examples" onPress={() => clear('Examples cleared')} />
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
        {atLimit && set.sample ? (
          <View style={{ gap: 6 }}>
            <T>You’ve started “{mine[0].title}”, so it’s your goal on the free plan.</T>
            <LinkBtn title="Choose my own goal instead →" onPress={() => clear('Examples cleared')} />
          </View>
        ) : null}
        {atLimit ? (
          <Locked text={`The free plan includes ${freeWord('goals')}.`} reason="Set as many goals as you like with Premium." />
        ) : (
          <Fold key={set.goals.length ? 'has' : 'none'} title="New goal" initial={set.goals.length === 0 || !!(kept.current.goalTitle || '').trim()}>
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
          {reviewOpen(set) ? <LinkBtn title="Open →" label={`Open ${set.year} in review`} onPress={() => { setReviewYear(null); open('Review'); }} /> : null}
        </Row>
        {pastReviews(set).map((y) => (
          <LinkBtn key={y} title={`Look back at ${y} →`} onPress={() => { setReviewYear(y); open('Review'); }} style={{ alignSelf: 'flex-start' }} />
        ))}
      </Card>
    </Screen>
  );
}
