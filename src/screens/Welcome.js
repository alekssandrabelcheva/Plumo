import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { areaColor, areaColorOf, F, useTheme } from '../theme';
import { useStore } from '../store';
import { merge3 } from '../merge';
import { useAuth } from '../auth';
import { useBilling } from '../billing';
import { FREE, freeCount, freeWord } from '../config';
import { GOAL_IDEAS, HABIT_IDEAS, WORDS } from '../suggestions';
import { AreaPicker, AreasEditor, Btn, Chip, Dot, Input, LinkBtn, Notice, NumberField, PalettePicker, Row, SwitchRow, T, Tick, useOneTap } from '../components';
import { goalReached, isReading, wholeGoal, keepYear, MAX_AREAS, newGoalDue, nextAreaColor, nextPlanYear, nid, ownGoals as ownGoalsOf, readNumber, thousands, today, TODAY_SECTIONS } from '../utils';

const STEPS = ['hello', 'word', 'areas', 'habits', 'goals', 'today', 'done'];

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
      accessibilityState={{ checked: on, disabled: !!(disabled && !on) }}
      accessibilityLabel={sub ? `${label}, ${sub}` : label}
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
  const { set, updateSet, remove } = useStore();
  const { user } = useAuth();
  const { premium, } = useBilling();
  const [i, setI] = useState(0);
  const start = useRef(set); // the plan as it was when this opened
  const YEAR = newYear ? nextPlanYear(set) : set.year;
  const due = newYear ? `${YEAR}-12-31` : newGoalDue(set);
  const oneTap = useOneTap();
  const [word, setWord] = useState(newYear ? '' : set.word);
  const [habits, setHabits] = useState(again || newYear ? set.habits.map((h) => ({ ...h })) : []);
  const [goals, setGoals] = useState(again && !set.sample ? set.goals.map((g) => ({ ...g })) : []);
  // Unfinished goals from the year that's ending, offered first with their progress kept.
  const carry = newYear ? ownGoalsOf(set).filter((g) => !goalReached(g)) : [];
  // Everything of your own stays in the lists when it's unticked, so it can be ticked again.
  const [ownHabits, setOwnHabits] = useState(habits);
  const [ownGoals, setOwnGoals] = useState(newYear ? carry : goals);
  const [areaTxt, setAreaTxt] = useState('');
  const [trackers, setTrackers] = useState(set.trackers.map((t) => ({ ...t })));
  const [sections, setSections] = useState({ ...set.today });
  const [areas, setAreas] = useState(set.areas.map((a) => ({ ...a })));
  const [areasOn, setAreasOn] = useState(set.areasOn !== false);
  const [readingTouched, setReadingTouched] = useState(false);
  const [custom, setCustom] = useState('');
  const [customArea, setCustomArea] = useState('');
  const [gTitle, setGTitle] = useState('');
  const [gTarget, setGTarget] = useState('');
  const [gUnit, setGUnit] = useState('');
  const targetRef = useRef(null);
  const [gMsg, setGMsg] = useState('');
  const step = STEPS[i];
  // "Write your own" is at the bottom of its page: bring all its fields above the keyboard.
  const scroll = useRef(null);
  const toEnd = () => setTimeout(() => scroll.current && scroll.current.scrollToEnd({ animated: true }), 350);
  const writing = !!gTitle.trim() || !!custom.trim();
  useEffect(() => {
    if (!writing) return undefined;
    const id = toEnd();
    return () => clearTimeout(id);
  }, [writing]);
  // Pages a day only matters to someone who picked a reading habit or goal.
  const wantsReading = [...habits.map((h) => h.name), ...goals.map((g) => `${g.title} ${g.unit}`)].some(isReading);
  // The reading target follows the choices above until it's switched by hand.
  const trackerOn = (t) => (t.id === 'reading' && !readingTouched && !again && !newYear ? wantsReading : t.on !== false);
  // Exercise, Sleep and Mindful minutes stay out of the first setup (they're for Apple Health / Health Connect).
  const shownTrackers = trackers.filter((t) => (t.id !== 'reading' || wantsReading || t.on !== false) && (t.start !== false || t.on === true));
  const onTrackers = shownTrackers.filter(trackerOn);
  const trackerNames = onTrackers.map((t) => t.name.toLowerCase());
  const trackerList = trackerNames.length > 1 ? `${trackerNames.slice(0, -1).join(', ')} and ${trackerNames.at(-1)}` : trackerNames[0] || '';
  const maxH = premium ? Infinity : FREE.habits;
  const maxG = premium ? Infinity : FREE.goals;
  const counted = goals.filter((g) => !goalReached(g)); // reached ones don't count
  const goalsFull = counted.length >= maxG;
  const local = { areas, areasOn };
  const areaCol = (id) => areaColorOf(local, id, th);
  const dotOf = (id) => (areasOn && areas.some((a) => a.id === id) ? areaCol(id) : null);
  const knownArea = (id) => (areasOn && areas.some((a) => a.id === id) ? id : '');

  // A habit you already had comes back as itself, with its history; anything else starts today.
  const habitFor = (name, area) => {
    const had = set.onboarded && set.habits.find((h) => h.name === name);
    return had ? { ...had, area: knownArea(had.area) } : { id: nid('h'), from: today(), name, area: knownArea(area) };
  };
  // What you already had can be ticked again even above the free limit, as long as nothing new was added.
  const room = (list, max, had, x) => list.length < max || (set.onboarded && [...list, x].every(had));
  const hadHabit = (x) => set.habits.some((h) => h.name === x.name);
  const hadGoal = (x) => !set.sample && set.goals.some((g) => g.title === x.title);
  const toggleHabit = (idea) => {
    const on = habits.some((h) => h.name === idea.name);
    if (on) setHabits(habits.filter((h) => h.name !== idea.name));
    else if (room(habits, maxH, hadHabit, idea)) setHabits([...habits, habitFor(idea.name, idea.area)]);
  };
  const addCustomHabit = () => {
    const n = custom.trim();
    if (!n || habits.length >= maxH || habits.some((h) => h.name === n)) return;
    const h = habitFor(n, customArea);
    setHabits([...habits, h]);
    setOwnHabits([...ownHabits.filter((x) => x.name !== n), h]);
    setCustom('');
  };
  const toggleGoal = (idea) => {
    const on = goals.some((g) => g.title === idea.title);
    if (on) setGoals(goals.filter((g) => g.title !== idea.title));
    else if (!room(counted, maxG, hadGoal, idea)) return;
    // One of your own comes back as it was; carried into a new year, it gets that year's end as its date.
    else if (idea.ms) setGoals([...goals, { ...idea, ms: idea.ms.map((m) => ({ ...m })), due: newYear ? due : idea.due }]);
    else setGoals([...goals, { id: nid('g'), title: idea.title, area: knownArea(idea.area), cur: 0, target: idea.target, unit: idea.unit, due, from: today(), ms: [] }]);
  };
  const gT = readNumber(gTarget);
  const addCustomGoal = () => {
    if (!gTitle.trim() || !(gT > 0) || goalsFull) return;
    const g = { id: nid('g'), title: gTitle.trim(), area: '', cur: 0, target: gT, unit: gUnit.trim(), due, from: today(), ms: [] };
    setGoals([...goals, g]);
    setOwnGoals([...ownGoals, g]);
    setGTitle('');
    setGTarget('');
    setGUnit('');
    setGMsg('');
  };

  const finish = () => {
    // Setting up again can be undone for a few seconds; the first time there is nothing to go back to.
    const write = again || newYear ? (fn) => remove(newYear ? `${YEAR} is ready` : 'Plan updated', fn) : updateSet;
    write((s) => {
      // (Unless another phone has just planned that year: then the old one is already kept.)
      if (newYear && s.year !== YEAR) {
        keepYear(s);
        s.year = YEAR;
        s.statement = '';
        s.vision = {};
      }
      // Only the changes made here: what another phone changed meanwhile stays.
      const put = (k, v) => { s[k] = JSON.parse(JSON.stringify(merge3(start.current[k], v, s[k], true, k))); };
      put('word', word.trim());
      put('habits', habits);
      put('goals', goals);
      s.sample = false;
      put('trackers', start.current.trackers.map((t) => {
        const x = trackers.find((q) => q.id === t.id) || t;
        return { ...t, goal: x.goal, on: trackerOn(x) };
      }));
      put('today', sections);
      put('areas', areas);
      put('areasOn', areasOn);
      const ids = s.areasOn ? s.areas.map((a) => a.id) : [];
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

  const addTypedArea = () => {
    const n = areaTxt.trim();
    if (n && areas.length < MAX_AREAS && !areas.some((a) => a.name.trim().toLowerCase() === n.toLowerCase())) setAreas([...areas, { id: nid('a'), name: n, c: nextAreaColor(areas) }]);
    setAreaTxt('');
  };
  // Android back: one step back, and out of a second setup from its first page.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (i > 0) { setI(i - 1); return true; }
      if ((again || newYear) && onClose) { onClose(); return true; }
      return false;
    });
    return () => sub.remove();
  }, [i, again, newYear, onClose]);

  // Typed but not added yet: Continue adds it too. A goal still needs its number first.
  const next = () => {
    if (!oneTap()) return undefined;
    if (step === 'done') return finish();
    if (step === 'areas' && areasOn) addTypedArea();
    if (step === 'habits') addCustomHabit();
    if (step === 'goals' && gTitle.trim() && !goalsFull) {
      if (!(gT > 0)) {
        setGMsg('Add a target number for this goal, or clear it to carry on.');
        toEnd();
        return undefined;
      }
      addCustomGoal();
    }
    return setI(i + 1);
  };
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
            : `Let’s shape your ${YEAR} in about a minute: a word for the year, the parts of life that matter to you, a few habits and goals, and what you’d like to see each day.`}
        </T>
        <T v="small">You can change any of it later with Edit at the top of the app.</T>
        {again || newYear ? null : (
          <View style={{ gap: 10, paddingTop: 12 }}>
            <T v="label">Pick your colours</T>
            <PalettePicker />
            <T v="small">You can change them in Account whenever you like.</T>
          </View>
        )}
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
  } else if (step === 'areas') {
    body = (
      <View style={{ gap: 14 }}>
        <T v="h2">Your life areas</T>
        <T mute>The parts of life your habits and goals belong to. Keep these, rename them, or make your own.</T>
        {areasOn ? (
          <>
            <AreasEditor
              areas={areas}
              typed={areaTxt}
              setTyped={setAreaTxt}
              onRename={(id, v) => setAreas(areas.map((a) => (a.id === id ? { ...a, name: v } : a)))}
              onAdd={(n) => setAreas([...areas, { id: nid('a'), name: n, c: nextAreaColor(areas) }])}
              onRemove={(a) => setAreas(areas.filter((x) => x.id !== a.id))}
            />
            <LinkBtn title="I’d rather not use life areas" onPress={() => { setAreasOn(false); setI(i + 1); }} color={th.mute} />
          </>
        ) : (
          <>
            <T>No life areas, then. Plumo works fine without them.</T>
            <LinkBtn title="Use life areas after all" onPress={() => setAreasOn(true)} />
          </>
        )}
      </View>
    );
  } else if (step === 'habits') {
    const ideas = [...HABIT_IDEAS, ...ownHabits.filter((h) => !HABIT_IDEAS.some((x) => x.name === h.name))];
    body = (
      <View style={{ gap: 12 }}>
        <T v="h2">Pick your habits</T>
        <T mute>Small things you’d like to do most days. {premium ? '' : `The free plan has room for ${freeWord('habits')}.`}</T>
        <T v="small" c={th.deep}>{habits.length}{maxH !== Infinity ? ` of ${maxH}` : ''} chosen</T>
        <View>
          {ideas.map((h) => (
            <Pick key={h.name} label={h.name} on={habits.some((x) => x.name === h.name)} onPress={() => toggleHabit(h)} color={dotOf(h.area)} disabled={!room(habits, maxH, hadHabit, h)} />
          ))}
        </View>
        {habits.length < maxH ? (
          <View style={{ gap: 10, paddingTop: 6 }}>
            <Input placeholder="Or write your own…" value={custom} onChangeText={setCustom} onSubmitEditing={addCustomHabit} adds onFocus={toEnd} />
            {custom.trim() ? (
              <>
                <AreaPicker set={local} value={customArea} onChange={setCustomArea} />
                <Btn small title="Add" kind="primary" onPress={addCustomHabit} style={{ alignSelf: 'flex-start' }} />
              </>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  } else if (step === 'goals') {
    const mine = (x) => ownGoals.find((g) => g.title === x.title);
    const ideas = [...carry, ...GOAL_IDEAS.filter((x) => !carry.some((c) => c.title === x.title)).map((x) => mine(x) || x)];
    ownGoals.forEach((g) => { if (!ideas.some((x) => x.title === g.title)) ideas.push(g); });
    // "Read 24 books" already says 24 books.
    const aim = (g) => (g.title.replace(/[.,\s]/g, '').includes(String(g.target)) ? '' : `${thousands(g.target)} ${g.unit}`);
    body = (
      <View style={{ gap: 12 }}>
        <T v="h2">Choose your goals</T>
        <T mute>Bigger things for the year, with a number to aim for. {premium ? '' : `The free plan has room for ${freeWord('goals')}.`}</T>
        <T v="small" c={th.deep}>{counted.length}{maxG !== Infinity ? ` of ${maxG}` : ''} chosen</T>
        <View>
          {ideas.map((g) => (
            <Pick
              key={g.title}
              label={g.title}
              sub={carry.includes(g) ? `Carry over · ${thousands(g.cur)} of ${thousands(g.target)} ${g.unit}` : aim(g)}
              on={goals.some((x) => x.title === g.title)}
              onPress={() => toggleGoal(g)}
              color={dotOf(g.area)}
              disabled={!room(counted, maxG, hadGoal, g)}
            />
          ))}
        </View>
        {!goalsFull ? (
          <View style={{ gap: 10, paddingTop: 6 }}>
            <Input placeholder="Or write your own goal…" next={gTitle.trim() ? targetRef : undefined} value={gTitle} onChangeText={(v) => { setGTitle(v); setGMsg(''); }} onFocus={toEnd} />
            {gTitle.trim() ? (
              <>
                <Row gap={16}>
                  <Input ref={targetRef} style={{ flex: 1, minWidth: 0 }} placeholder="Target, e.g. 12" value={gTarget} onChangeText={(v) => { setGTarget(v); setGMsg(''); }} keyboardType="decimal-pad" onFocus={toEnd} />
                  <Input style={{ flex: 1, minWidth: 0 }} placeholder="Unit, e.g. lessons" value={gUnit} onChangeText={setGUnit} onSubmitEditing={addCustomGoal} onFocus={toEnd} />
                </Row>
                {gMsg ? <Notice>{gMsg}</Notice> : null}
                <Btn small title="Add" kind="primary" onPress={addCustomGoal} disabled={!(gT > 0)} style={{ alignSelf: 'flex-start' }} />
              </>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  } else if (step === 'today') {
    const extras = ['energy', 'areas', 'calm', 'people', 'one'].map((id) => TODAY_SECTIONS.find((x) => x.id === id)).filter((x) => x.id !== 'areas' || areasOn);
    body = (
      <View style={{ gap: 14 }}>
        <T v="h2">Your Today page</T>
        <T mute>Keep it light: turn on only what helps after a long day. Your habits are always there. You can change this any time.</T>
        <T v="label">Daily targets</T>
        <View>
          {shownTrackers.map((t) => {
            const on = trackerOn(t);
            return (
              <View key={t.id} style={{ borderBottomWidth: 0.5, borderBottomColor: th.line, paddingBottom: on ? 8 : 0 }}>
                <SwitchRow label={t.name} sub={on ? `${t.unit} a day${t.id === 'water' ? ` · ${thousands(t.goal * t.litresPer * 1000)} ml` : ''}` : 'Hidden from Today'} value={on}
                  onValueChange={(v) => { if (t.id === 'reading') setReadingTouched(true); setTrackers(trackers.map((x) => (x.id === t.id ? { ...x, on: v } : x))); }} />
                {on ? (
                  <Row gap={12}>
                    <T v="small" style={{ flex: 1 }}>Daily goal</T>
                    <NumberField value={t.goal} min={1} max={t.max} style={{ width: 96 }} accessibilityLabel={`${t.name} daily goal`}
                      onChange={(v) => setTrackers(trackers.map((x) => (x.id === t.id ? { ...x, goal: wholeGoal(t, v) } : x)))} />
                    <T v="small" style={{ width: 52 }}>{t.unit}</T>
                  </Row>
                ) : null}
              </View>
            );
          })}
        </View>
        <T v="label">Extras</T>
        <View>
          {extras.map((x) => (
            <SwitchRow key={x.id} label={x.name} sub={x.sub} value={!!sections[x.id]} onValueChange={(v) => setSections({ ...sections, [x.id]: v })} />
          ))}
        </View>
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
          {[
            habits.length ? `${habits.length} ${habits.length === 1 ? 'habit' : 'habits'}` : '',
            goals.length ? `${goals.length} ${goals.length === 1 ? 'goal' : 'goals'}` : '',
            trackerList ? `${habits.length || goals.length ? 'daily' : 'Daily'} targets for ${trackerList}` : '',
          ].filter(Boolean).reduce((acc, x, k, all) => (k === 0 ? x : `${acc}${k === all.length - 1 ? ' and ' : ', '}${x}`), '') || 'A clean page to start from'}.
        </T>
        <View style={{ gap: 6 }}>
          {habits.map((h) => (
            <Row key={h.id} gap={10}><Dot color={areaCol(h.area)} size={6} /><T style={{ flexShrink: 1 }}>{h.name}</T></Row>
          ))}
          {goals.map((g) => (
            <Row key={g.id} gap={10}><Dot color={areaCol(g.area)} size={6} /><T style={{ flexShrink: 1 }}>{g.title}</T><T v="small">goal</T></Row>
          ))}
        </View>
        <T v="small">Change anything later with Edit at the top.</T>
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
      {/* A new page for each step, so it always opens at the top. */}
      <ScrollView key={step} ref={scroll} contentContainerStyle={{ padding: 24, paddingTop: 28, paddingBottom: 32, maxWidth: 520, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        {body}
      </ScrollView>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 16), borderTopWidth: 0.5, borderTopColor: th.line }}>
        {i > 0 ? <LinkBtn title="Back" onPress={() => setI(i - 1)} color={th.mute} /> : <View />}
        <Row gap={14}>
          <Btn kind="fill" title={cta} onPress={next} style={{ minWidth: 140 }} textStyle={{ fontFamily: F.sansBold }} />
        </Row>
      </View>
    </KeyboardAvoidingView>
  );
}
