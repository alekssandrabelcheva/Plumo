import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { areaColor, areaColorOf, F, useTheme } from '../theme';
import { useStore } from '../store';
import { useAuth } from '../auth';
import { useBilling } from '../billing';
import { FREE } from '../config';
import { GOAL_IDEAS, HABIT_IDEAS, WORDS } from '../suggestions';
import { AreaPicker, AreasEditor, Btn, Chip, Dot, Input, LinkBtn, NumberField, Row, SwitchRow, T, Tick } from '../components';
import { isReading, nextAreaColor, nid, thousands, TODAY_SECTIONS } from '../utils';

const STEPS = ['hello', 'word', 'habits', 'goals', 'trackers', 'today', 'done'];

function Progress({ i }) {
  const th = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {STEPS.slice(1).map((s, k) => (
        <View key={s} style={{ flex: 1, height: 2, borderRadius: 1, backgroundColor: k < i ? th.rose : th.cell }} />
      ))}
    </View>
  );
}

// A tappable suggestion row with a tick.
function Pick({ label, sub, on, onPress, color, disabled }) {
  const th = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled && !on}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, opacity: disabled && !on ? 0.4 : 1, borderBottomWidth: 0.5, borderBottomColor: th.line }}
    >
      <Tick on={on} />
      <View style={{ flex: 1 }}>
        <T>{label}</T>
        {sub ? <T v="small">{sub}</T> : null}
      </View>
      {color ? <Dot color={color} size={6} /> : null}
    </Pressable>
  );
}

// First-run setup. Choices are kept here and written to the planner in one go at the end.
// again: rerun from the Edit page. newYear: set up the year after the current plan year.
export default function Welcome({ again, newYear, onClose }) {
  const th = useTheme();
  const insets = useSafeAreaInsets();
  const { set, updateSet } = useStore();
  const { user } = useAuth();
  const { premium, } = useBilling();
  const [i, setI] = useState(0);
  const YEAR = newYear ? set.year + 1 : set.year;
  const [word, setWord] = useState(newYear ? '' : set.word);
  const [habits, setHabits] = useState(again || newYear ? set.habits.map((h) => ({ ...h })) : []);
  const [goals, setGoals] = useState(again && !set.sample ? set.goals.map((g) => ({ ...g })) : []);
  // Unfinished goals from the year that's ending, offered first with their progress kept.
  const carry = newYear ? set.goals.filter((g) => !(g.target > 0 && g.cur >= g.target)) : [];
  const [trackers, setTrackers] = useState(set.trackers.map((t) => ({ ...t })));
  const [sections, setSections] = useState({ ...set.today });
  const [areas, setAreas] = useState(set.areas.map((a) => ({ ...a })));
  const [custom, setCustom] = useState('');
  const [customArea, setCustomArea] = useState((set.areas[1] || set.areas[0] || {}).id || '');
  const [gTitle, setGTitle] = useState('');
  const [gTarget, setGTarget] = useState('');
  const [gUnit, setGUnit] = useState('');
  const step = STEPS[i];
  // Pages a day only matters to someone who picked a reading habit or goal.
  const wantsReading = [...habits.map((h) => h.name), ...goals.map((g) => `${g.title} ${g.unit}`)].some(isReading);
  const shownTrackers = trackers.filter((t) => t.id !== 'reading' || wantsReading);
  const trackerNames = shownTrackers.map((t) => t.name.toLowerCase());
  const trackerList = trackerNames.length > 1 ? `${trackerNames.slice(0, -1).join(', ')} and ${trackerNames.at(-1)}` : trackerNames[0] || '';
  const maxH = premium ? Infinity : FREE.habits;
  const maxG = premium ? Infinity : FREE.goals;
  const areaCol = (id) => areaColorOf(set, id, th);
  const knownArea = (id) => (set.areas.some((a) => a.id === id) ? id : '');

  const toggleHabit = (idea) => {
    const on = habits.some((h) => h.name === idea.name);
    if (on) setHabits(habits.filter((h) => h.name !== idea.name));
    else if (habits.length < maxH) setHabits([...habits, { id: nid('h'), name: idea.name, area: knownArea(idea.area) }]);
  };
  const addCustomHabit = () => {
    const n = custom.trim();
    if (!n || habits.length >= maxH || habits.some((h) => h.name === n)) return;
    setHabits([...habits, { id: nid('h'), name: n, area: customArea }]);
    setCustom('');
  };
  const toggleGoal = (idea) => {
    const on = goals.some((g) => g.title === idea.title);
    if (on) setGoals(goals.filter((g) => g.title !== idea.title));
    else if (goals.length < maxG && idea.ms)
      setGoals([...goals, { ...idea, ms: idea.ms.map((m) => ({ ...m })), due: `${YEAR}-12-31` }]);
    else if (goals.length < maxG)
      setGoals([...goals, { id: nid('g'), title: idea.title, area: knownArea(idea.area), cur: 0, target: idea.target, unit: idea.unit, due: `${YEAR}-12-31`, ms: [] }]);
  };
  const gT = parseFloat(String(gTarget).replace(',', '.'));
  const addCustomGoal = () => {
    if (!gTitle.trim() || !(gT > 0) || goals.length >= maxG) return;
    setGoals([...goals, { id: nid('g'), title: gTitle.trim(), area: '', cur: 0, target: gT, unit: gUnit.trim(), due: `${YEAR}-12-31`, ms: [] }]);
    setGTitle('');
    setGTarget('');
    setGUnit('');
  };

  const finish = () => {
    updateSet((s) => {
      s.word = word.trim();
      s.habits = habits;
      s.goals = goals;
      s.sample = false;
      if (newYear) {
        s.year = YEAR;
        s.statement = '';
        s.vision = {};
      }
      s.trackers = s.trackers.map((t) => ({
        ...t,
        goal: (trackers.find((x) => x.id === t.id) || t).goal,
        on: t.id === 'reading' ? wantsReading : t.on !== false,
      }));
      s.today = { ...sections };
      s.areas = areas;
      const ids = areas.map((a) => a.id);
      s.habits.forEach((h) => { if (!ids.includes(h.area)) h.area = ''; });
      s.goals.forEach((g) => { if (!ids.includes(g.area)) g.area = ''; });
      s.onboarded = true;
    });
    onClose && onClose();
  };
  const skipAll = () => {
    updateSet((s) => {
      s.onboarded = true;
    });
    onClose && onClose();
  };

  const next = () => (step === 'done' ? finish() : setI(i + 1));
  const first = (user.name || '').split(' ')[0];

  let body;
  if (step === 'hello') {
    body = (
      <View style={{ gap: 16 }}>
        <Text style={{ fontFamily: F.serif, fontSize: 44, lineHeight: 48, color: th.ink }}>
          {newYear ? `Hello, ${YEAR}.` : again ? 'Set up again' : `Hi${first ? ` ${first}` : ''}.`}
        </Text>
        <T mute style={{ fontSize: 18, lineHeight: 26 }}>
          {newYear
            ? `A fresh year. Keep the habits that worked, carry over what’s unfinished, and choose a new word for ${YEAR}.`
            : `Let’s shape your ${YEAR} in about a minute: a word for the year, a few habits, a couple of goals, and your daily targets.`}
        </T>
        <T v="small">You can change any of it later from the + at the top of the app.</T>
      </View>
    );
  } else if (step === 'word') {
    body = (
      <View style={{ gap: 14 }}>
        <T v="h2">Your word for {YEAR}</T>
        <T mute>One word to come back to when you’re deciding what matters.</T>
        <Input big style={{ color: th.deep, fontFamily: F.serifItalic }} placeholder="Type a word" value={word} onChangeText={setWord} autoCapitalize="words" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {WORDS.map((w) => (
            <Chip key={w} label={w} active={word === w} onPress={() => setWord(w)} />
          ))}
        </View>
      </View>
    );
  } else if (step === 'habits') {
    const ideas = [...HABIT_IDEAS, ...habits.filter((h) => !HABIT_IDEAS.some((x) => x.name === h.name))];
    body = (
      <View style={{ gap: 12 }}>
        <T v="h2">Pick your habits</T>
        <T mute>Small things you’d like to do most days. {premium ? '' : `The free plan has room for ${FREE.habits}.`}</T>
        <T v="small" c={th.deep}>{habits.length}{maxH !== Infinity ? ` of ${maxH}` : ''} chosen</T>
        <View>
          {ideas.map((h) => (
            <Pick key={h.name} label={h.name} on={habits.some((x) => x.name === h.name)} onPress={() => toggleHabit(h)} color={areaCol(h.area)} disabled={habits.length >= maxH} />
          ))}
        </View>
        {habits.length < maxH ? (
          <View style={{ gap: 10, paddingTop: 6 }}>
            <Input placeholder="Or write your own…" value={custom} onChangeText={setCustom} onSubmitEditing={addCustomHabit} returnKeyType="done" />
            {custom.trim() ? (
              <>
                <AreaPicker set={set} value={customArea} onChange={setCustomArea} />
                <Btn small title="Add" kind="primary" onPress={addCustomHabit} style={{ alignSelf: 'flex-start' }} />
              </>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  } else if (step === 'goals') {
    const ideas = [...carry, ...GOAL_IDEAS.filter((x) => !carry.some((c) => c.title === x.title))];
    for (const g of goals) if (!ideas.some((x) => x.title === g.title)) ideas.push(g);
    body = (
      <View style={{ gap: 12 }}>
        <T v="h2">Choose your goals</T>
        <T mute>Bigger things for the year, with a number to aim for. {premium ? '' : `The free plan has room for ${FREE.goals}.`}</T>
        <T v="small" c={th.deep}>{goals.length}{maxG !== Infinity ? ` of ${maxG}` : ''} chosen</T>
        <View>
          {ideas.map((g) => (
            <Pick
              key={g.title}
              label={g.title}
              sub={carry.includes(g) ? `Carry over · ${thousands(g.cur)} of ${thousands(g.target)} ${g.unit}` : `${thousands(g.target)} ${g.unit}`}
              on={goals.some((x) => x.title === g.title)}
              onPress={() => toggleGoal(g)}
              color={areaCol(g.area)}
              disabled={goals.length >= maxG}
            />
          ))}
        </View>
        {goals.length < maxG ? (
          <View style={{ gap: 10, paddingTop: 6 }}>
            <Input placeholder="Or write your own goal…" value={gTitle} onChangeText={setGTitle} />
            {gTitle.trim() ? (
              <>
                <Row gap={16}>
                  <Input style={{ flex: 1 }} placeholder="Target, e.g. 12" value={gTarget} onChangeText={setGTarget} keyboardType="decimal-pad" />
                  <Input style={{ flex: 1 }} placeholder="Unit, e.g. lessons" value={gUnit} onChangeText={setGUnit} />
                </Row>
                <Btn small title="Add" kind="primary" onPress={addCustomGoal} disabled={!(gT > 0)} style={{ alignSelf: 'flex-start' }} />
              </>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  } else if (step === 'trackers') {
    body = (
      <View style={{ gap: 14 }}>
        <T v="h2">Daily targets</T>
        <T mute>What counts as a good day? You’ll tap these up on Today.</T>
        {shownTrackers.map((t) => (
          <Row key={t.id} style={{ justifyContent: 'space-between', borderBottomWidth: 0.5, borderBottomColor: th.line, paddingVertical: 6 }}>
            <View style={{ flex: 1 }}>
              <T>{t.name}</T>
              <T v="small">{t.unit} a day{t.id === 'water' ? ` · ${thousands(t.goal * t.litresPer * 1000)} ml` : ''}</T>
            </View>
            <NumberField
              value={t.goal}
              min={1}
              style={{ width: 90 }}
              accessibilityLabel={`${t.name} target`}
              onChange={(v) => setTrackers(trackers.map((x) => (x.id === t.id ? { ...x, goal: Math.max(1, Math.round(v)) } : x)))}
            />
          </Row>
        ))}
      </View>
    );
  } else if (step === 'today') {
    body = (
      <View style={{ gap: 14 }}>
        <T v="h2">Your Today page</T>
        <T mute>Keep it light. Turn on only what helps; you can change this any time.</T>
        <View>
          {TODAY_SECTIONS.map((x) => (
            <View key={x.id}>
              <SwitchRow label={x.name} sub={x.sub} value={!!sections[x.id]} onValueChange={(v) => setSections({ ...sections, [x.id]: v })} />
              {x.id === 'areas' && sections.areas ? (
                <View style={{ paddingVertical: 10, paddingLeft: 12, borderLeftWidth: 1.5, borderLeftColor: th.cell, marginBottom: 6, gap: 8 }}>
                  <T v="small">Keep these, rename them, or make your own.</T>
                  <AreasEditor
                    areas={areas}
                    onRename={(id, v) => setAreas(areas.map((a) => (a.id === id ? { ...a, name: v } : a)))}
                    onAdd={(n) => setAreas([...areas, { id: nid('a'), name: n, c: nextAreaColor(areas) }])}
                    onRemove={(a) => setAreas(areas.filter((x) => x.id !== a.id))}
                  />
                </View>
              ) : null}
            </View>
          ))}
        </View>
        <T v="small">Habits and your daily targets are always there.</T>
      </View>
    );
  } else {
    body = (
      <View style={{ gap: 16 }}>
        <Text style={{ fontFamily: F.serif, fontSize: 40, lineHeight: 44, color: th.ink }}>
          {word.trim() ? (
            <>
              Your year of <Text style={{ fontFamily: F.serifItalic, color: th.deep }}>{word.trim()}</Text>
            </>
          ) : (
            'You’re all set'
          )}
        </Text>
        <T mute style={{ fontSize: 17 }}>
          {habits.length} {habits.length === 1 ? 'habit' : 'habits'}, {goals.length} {goals.length === 1 ? 'goal' : 'goals'}, and daily targets for {trackerList}.
        </T>
        <View style={{ gap: 6 }}>
          {habits.map((h) => (
            <Row key={h.id} gap={10}><Dot color={areaCol(h.area)} size={6} /><T>{h.name}</T></Row>
          ))}
          {goals.map((g) => (
            <Row key={g.id} gap={10}><Dot color={areaCol(g.area)} size={6} /><T>{g.title}</T><T v="small">goal</T></Row>
          ))}
        </View>
        <T v="small">Change anything later with the + at the top.</T>
      </View>
    );
  }

  const cta = { hello: 'Let’s begin', done: newYear ? `Start ${YEAR}` : 'Start planning' }[step] || 'Continue';

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: th.bg }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 24, gap: 14 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ fontFamily: F.serif, fontSize: 22, color: th.ink }}>Plumo</Text>
          {step !== 'done' ? <LinkBtn title={again || newYear ? 'Cancel' : 'Skip setup'} onPress={again || newYear ? onClose : skipAll} color={th.mute} /> : null}
        </Row>
        {i > 0 ? <Progress i={i} /> : null}
      </View>
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 28, paddingBottom: 32, maxWidth: 520, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        {body}
      </ScrollView>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 16), borderTopWidth: 0.5, borderTopColor: th.line }}>
        {i > 0 ? <LinkBtn title="Back" onPress={() => setI(i - 1)} color={th.mute} /> : <View />}
        <Row gap={14}>
          {['word', 'habits', 'goals'].includes(step) ? <LinkBtn title="Skip" onPress={() => setI(i + 1)} color={th.mute} /> : null}
          <Btn title={cta} onPress={next} style={{ backgroundColor: th.rose, borderColor: th.rose, minWidth: 140 }} textStyle={{ color: th.onRose, fontFamily: F.sansBold }} />
        </Row>
      </View>
    </KeyboardAvoidingView>
  );
}
