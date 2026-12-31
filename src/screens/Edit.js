import React, { useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { areaColor, F, useTheme } from '../theme';
import { useNav, useStore } from '../store';
import { useBilling } from '../billing';
import { FREE } from '../config';
import { HABIT_IDEAS } from '../suggestions';
import { AreasEditor, Btn, Card, Chip, RemoveBtn, Dot, Input, LinkBtn, Locked, NumberField, Row, Screen, SwitchRow, T } from '../components';
import { MAX_AREAS, nextAreaColor, nid, thousands, TODAY_SECTIONS } from '../utils';

// Five small colour dots to pick a life area; the chosen one gets a ring.
function AreaDots({ set, value, onChange }) {
  const th = useTheme();
  const cur = set.areas.find((a) => a.id === value);
  if (!set.areas.length) return null;
  return (
    <Row gap={0}>
      {set.areas.map((a) => {
        const on = a.id === value;
        return (
          <Pressable key={a.id} onPress={() => onChange(on ? '' : a.id)} accessibilityLabel={`Life area ${a.name}`} accessibilityState={{ selected: on }}
            style={{ width: 34, height: 40, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: on ? 1.5 : 0, borderColor: th.ink, alignItems: 'center', justifyContent: 'center' }}>
              <Dot color={areaColor(a.c, th)} size={on ? 12 : 10} />
            </View>
          </Pressable>
        );
      })}
      <T v="small" style={{ marginLeft: 6, flexShrink: 1 }} numberOfLines={1}>{cur ? cur.name : 'No area'}</T>
    </Row>
  );
}

function Section({ title, sub, children }) {
  return (
    <Card>
      <View style={{ gap: 2 }}>
        <T v="h3">{title}</T>
        {sub ? <T v="small">{sub}</T> : null}
      </View>
      {children}
    </Card>
  );
}

export default function Edit() {
  const th = useTheme();
  const { set, updateSet, remove } = useStore();
  const { premium } = useBilling();
  const { setTab, setWelcomeAgain } = useNav();
  const [hName, setHName] = useState('');
  const [hArea, setHArea] = useState((set.areas[1] || set.areas[0] || {}).id || '');
  const [gTitle, setGTitle] = useState('');
  const [gTarget, setGTarget] = useState('');
  const [gUnit, setGUnit] = useState('');
  const habitsFull = !premium && set.habits.length >= FREE.habits;
  const goalsFull = !premium && set.goals.length >= FREE.goals;
  const gT = parseFloat(String(gTarget).replace(',', '.'));

  const editHabit = (id, fn) => updateSet((s) => { const h = s.habits.find((x) => x.id === id); if (h) fn(h); });
  const editGoal = (id, fn) => updateSet((s) => { const g = s.goals.find((x) => x.id === id); if (g) fn(g); });
  const addHabit = (name = hName, area = hArea) => {
    const n = name.trim();
    if (!n || habitsFull) return;
    updateSet((s) => { s.habits.push({ id: nid('h'), name: n, area: s.areas.some((a) => a.id === area) ? area : '' }); });
    setHName('');
  };
  const addGoal = () => {
    if (!gTitle.trim() || !(gT > 0) || goalsFull) return;
    updateSet((s) => {
      if (s.sample) { s.goals = []; s.sample = false; }
      s.goals.push({ id: nid('g'), title: gTitle.trim(), area: '', cur: 0, target: gT, unit: gUnit.trim(), due: `${set.year}-12-31`, ms: [] });
    });
    setGTitle(''); setGTarget(''); setGUnit('');
  };
  const unused = HABIT_IDEAS.filter((i) => !set.habits.some((h) => h.name === i.name)).slice(0, 4);

  return (
    <Screen>
      <View style={{ gap: 6, paddingBottom: 18 }}>
        <T v="hero">Edit your plan</T>
        <T mute>Choose what’s on your Today page, add or remove habits and goals, and set your daily targets.</T>
      </View>

      <Section title="Your Today page" sub="Keep it light: turn on only what helps.">
        <View>
          {TODAY_SECTIONS.map((x) => (
            <SwitchRow key={x.id} label={x.name} sub={x.sub} value={!!set.today[x.id]} onValueChange={(v) => updateSet((s) => { s.today[x.id] = v; })} />
          ))}
        </View>
      </Section>

      <Section title="Habits" sub={premium ? 'As many as you like.' : `${set.habits.length} of ${FREE.habits} on the free plan.`}>
        {set.habits.length === 0 ? <T v="empty">No habits yet.</T> : null}
        {set.habits.map((h) => (
          <View key={h.id} style={{ borderBottomWidth: 0.5, borderBottomColor: th.line, paddingBottom: 6 }}>
            <Row gap={4}>
              <Input
                style={{ flex: 1, minWidth: 0, borderBottomWidth: 0 }}
                value={h.name}
                accessibilityLabel="Habit name"
                onChangeText={(v) => editHabit(h.id, (x) => (x.name = v))}
              />
              <RemoveBtn compact label="×" name={h.name} onPress={() => remove(`“${h.name || 'Habit'}” removed`, (s) => { s.habits = s.habits.filter((x) => x.id !== h.id); })} />
            </Row>
            <AreaDots set={set} value={h.area} onChange={(a) => editHabit(h.id, (x) => (x.area = a))} />
          </View>
        ))}
        {habitsFull ? (
          <Locked text={`The free plan has room for ${FREE.habits} habits. Remove one, or go Premium for more.`} reason="Track as many habits as you like with Premium." />
        ) : (
          <View style={{ gap: 8 }}>
            <Input placeholder="New habit…" value={hName} onChangeText={setHName} onSubmitEditing={() => addHabit()} returnKeyType="done" />
            {hName.trim() ? (
              <Row style={{ justifyContent: 'space-between' }}>
                <AreaDots set={set} value={hArea} onChange={setHArea} />
                <Btn small kind="primary" title="Add" onPress={() => addHabit()} />
              </Row>
            ) : unused.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {unused.map((i) => (
                  <Chip key={i.name} label={`+ ${i.name}`} onPress={() => addHabit(i.name, i.area)} />
                ))}
              </View>
            ) : null}
          </View>
        )}
      </Section>

      <Section title="Goals" sub={premium ? 'As many as you like.' : `${set.goals.length} of ${FREE.goals} on the free plan.`}>
        {set.sample && set.goals.length ? <T v="small">These are examples. Adding your own goal clears them.</T> : null}
        {set.goals.map((g) => (
          <View key={g.id} style={{ borderBottomWidth: 0.5, borderBottomColor: th.line, paddingBottom: 6 }}>
            <Row gap={4}>
              <Input style={{ flex: 1, minWidth: 0, borderBottomWidth: 0 }} value={g.title} accessibilityLabel="Goal title" onChangeText={(v) => editGoal(g.id, (x) => (x.title = v))} />
              <RemoveBtn compact label="×" name={g.title} onPress={() => remove(`“${g.title || 'Goal'}” removed`, (s) => { s.goals = s.goals.filter((x) => x.id !== g.id); })} />
            </Row>
            <Row style={{ justifyContent: 'space-between' }}>
              <AreaDots set={set} value={g.area} onChange={(a) => editGoal(g.id, (x) => (x.area = a))} />
              <T v="small">{thousands(g.target)} {g.unit}</T>
            </Row>
          </View>
        ))}
        {goalsFull ? (
          <Locked text={`The free plan has room for ${FREE.goals} goals. Remove one, or go Premium for more.`} reason="Set as many goals as you like with Premium." />
        ) : (
          <View style={{ gap: 8 }}>
            <Input placeholder="New goal…" value={gTitle} onChangeText={setGTitle} />
            {gTitle.trim() ? (
              <Row gap={12}>
                <Input style={{ flex: 1 }} placeholder="Target" value={gTarget} onChangeText={setGTarget} keyboardType="decimal-pad" />
                <Input style={{ flex: 1 }} placeholder="Unit" value={gUnit} onChangeText={setGUnit} />
                <Btn small kind="primary" title="Add" onPress={addGoal} disabled={!(gT > 0)} />
              </Row>
            ) : null}
          </View>
        )}
        <LinkBtn title="Progress, milestones and due dates are on Goals →" onPress={() => setTab('Goals')} color={th.mute} />
      </Section>

      <Section title="Daily targets" sub="Switch off any you don’t want on Today.">
        {set.trackers.map((tr) => (
          <Row key={tr.id} gap={12} style={{ justifyContent: 'space-between' }}>
            <Switch
              value={tr.on !== false}
              onValueChange={(v) => updateSet((s) => { const x = s.trackers.find((q) => q.id === tr.id); if (x) x.on = v; })}
              accessibilityLabel={`Show ${tr.name} on Today`}
              trackColor={{ false: th.cell, true: th.rose }}
              thumbColor={th.bg}
              activeThumbColor={th.bg}
            />
            <View style={{ flex: 1, opacity: tr.on === false ? 0.45 : 1 }}>
              <T>{tr.name}</T>
              <T v="small">{tr.on === false ? 'Hidden from Today' : `${tr.unit} a day${tr.id === 'water' ? ` · ${thousands(tr.goal * tr.litresPer * 1000)} ml` : ''}`}</T>
            </View>
            {tr.on === false ? null : <NumberField
              value={tr.goal}
              min={1}
              style={{ width: 90 }}
              accessibilityLabel={`${tr.name} goal`}
              onChange={(v) => updateSet((s) => { const x = s.trackers.find((q) => q.id === tr.id); if (x) x.goal = Math.max(1, Math.round(v)); })}
            />}
          </Row>
        ))}
      </Section>

      <Section title="Life areas" sub={`Your own parts of life, for colour-coding and rating. ${set.areas.length} of ${MAX_AREAS}.`}>
        <AreasEditor
          areas={set.areas}
          onRename={(id, v) => updateSet((s) => { const x = s.areas.find((q) => q.id === id); if (x) x.name = v; })}
          onAdd={(n) => updateSet((s) => { s.areas.push({ id: nid('a'), name: n, c: nextAreaColor(s.areas) }); })}
          onRemove={(a) => remove(`“${a.name || 'Life area'}” removed`, (s) => {
            s.areas = s.areas.filter((x) => x.id !== a.id);
            s.habits.forEach((h) => { if (h.area === a.id) h.area = ''; });
            s.goals.forEach((g) => { if (g.area === a.id) g.area = ''; });
          })}
        />
      </Section>

      <Card>
        <Text style={{ fontFamily: F.sans, fontSize: 14, color: th.mute }}>Want to start fresh with suggestions?</Text>
        <Btn title="Run the welcome setup again" onPress={() => setWelcomeAgain(true)} style={{ alignSelf: 'flex-start' }} />
      </Card>
    </Screen>
  );
}
