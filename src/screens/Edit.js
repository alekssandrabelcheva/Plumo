import React, { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { areaColor, F, useTheme } from '../theme';
import { useNav } from '../store';
import { useBilling } from '../billing';
import { FREE, freeCount, freeWord } from '../config';
import { HABIT_IDEAS } from '../suggestions';
import { AreasEditor, Btn, Card, Chip, RemoveBtn, Dot, Input, LinkBtn, Locked, Notice, Row, SwitchRow, T, useOneTap } from '../components';
import { SheetPage, useDraft } from '../sheet';
import { clamp, DAY_LETTER, DAY_SHORT, dropExamples, MAX_AREAS, MAX_TIMES, newGoalDue, nextAreaColor, nid, openGoals, readNumber, ruleOn, ruleText, setRule, thousands, today } from '../utils';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// Small colour dots to pick a life area; the chosen one gets a ring, tap it again for none.
function AreaDots({ set, value, onChange }) {
  const th = useTheme();
  if (!set.areasOn || !set.areas.length) return null;
  const cur = set.areas.find((a) => a.id === value);
  return (
    <Row gap={0} style={{ flexWrap: 'wrap' }}>
      {set.areas.map((a) => {
        const on = a.id === value;
        return (
          <Pressable key={a.id} onPress={() => onChange(on ? '' : a.id)} accessibilityRole="radio" accessibilityLabel={`Life area ${a.name || 'untitled'}`} accessibilityState={{ selected: on }}
            style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: on ? 1.5 : 0, borderColor: th.ink, alignItems: 'center', justifyContent: 'center' }}>
              <Dot color={areaColor(a.c, th)} size={on ? 12 : 10} />
            </View>
          </Pressable>
        );
      })}
      <T v="small" style={{ marginLeft: 4, flexShrink: 1, minWidth: 60 }} numberOfLines={1}>{cur ? cur.name : 'No area'}</T>
    </Row>
  );
}

// When a habit is planned: every day, some days or times a week, and a pause. Closed, it's one quiet line.
function HabitPlan({ set, h, open, onToggle, onRule, onArea }) {
  const th = useTheme();
  const rule = ruleOn(h, today());
  const area = set.areasOn && set.areas.find((a) => a.id === h.area);
  const name = h.name.trim() || 'this habit';
  const step = (by, label) => (
    <Pressable onPress={() => onRule({ n: clamp(rule.n + by, 1, MAX_TIMES) })} disabled={by < 0 ? rule.n <= 1 : rule.n >= MAX_TIMES} accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled: by < 0 ? rule.n <= 1 : rule.n >= MAX_TIMES }} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: F.sans, fontSize: 22, color: (by < 0 ? rule.n <= 1 : rule.n >= MAX_TIMES) ? th.line : th.deep }}>{by < 0 ? '−' : '+'}</Text>
    </Pressable>
  );
  return (
    <View>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${ruleText(rule)}${area ? `, ${area.name}` : ''}. Change when ${name} is planned`}
        style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Row gap={8} style={{ flex: 1 }}>
          {area ? <Dot color={areaColor(area.c, th)} size={8} /> : null}
          <T v="small" style={{ flexShrink: 1 }}>{ruleText(rule)}{area ? ` · ${area.name || 'Untitled'}` : ''}</T>
        </Row>
        <Text style={{ fontFamily: F.sans, fontSize: 18, color: th.mute }}>{open ? '−' : '+'}</Text>
      </Pressable>
      {open ? (
        <View style={{ gap: 8, paddingBottom: 8 }}>
          {rule.off ? (
            <T v="small">Paused. It’s off your Today page and the days in between don’t count. Your history stays.</T>
          ) : (
            <>
              <Row gap={8} style={{ flexWrap: 'wrap' }}>
                {[['every', 'Every day'], ['days', 'Some days'], ['times', 'Times a week']].map(([kind, label]) => (
                  <Chip key={kind} label={label} active={rule.kind === kind} onPress={() => onRule({ kind })} />
                ))}
              </Row>
              {rule.kind === 'days' ? (
                <Row gap={0} style={{ justifyContent: 'space-between' }}>
                  {DAY_LETTER.map((l, i) => {
                    const on = rule.days.includes(i);
                    return (
                      <Pressable key={DAY_SHORT[i]} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={DAY_NAMES[i]}
                        onPress={() => { const next = on ? rule.days.filter((x) => x !== i) : [...rule.days, i].sort(); if (next.length) onRule({ days: next }); }}
                        style={{ flex: 1, maxWidth: 48, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                        <View style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: on ? th.fill : th.edge, backgroundColor: on ? th.fill : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                          <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: F.sansMed, fontSize: 13, color: on ? th.onRose : th.mute }}>{l}</Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </Row>
              ) : null}
              {rule.kind === 'times' ? (
                <Row gap={4}>
                  {step(-1, 'Fewer times')}
                  <T accessibilityLiveRegion="polite">{ruleText(rule)}</T>
                  {step(1, 'More times')}
                </Row>
              ) : null}
            </>
          )}
          <AreaDots set={set} value={h.area} onChange={onArea} />
          <LinkBtn title={rule.off ? 'Start again' : 'Pause'} label={`${rule.off ? 'Start again' : 'Pause'}: ${name}`} onPress={() => onRule({ off: !rule.off })} style={{ alignSelf: 'flex-start' }} />
        </View>
      ) : null}
    </View>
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

// A simple list editor for calm moments and people: rename, remove, add.
function ListRows({ items, field, placeholder, onRename, onRemove, removedLabel }) {
  const th = useTheme();
  return items.map((it) => (
    <Row key={it.id} gap={4} style={{ borderBottomWidth: 0.5, borderBottomColor: th.line }}>
      <Input style={{ flex: 1, minWidth: 0, borderBottomWidth: 0 }} value={it[field]} placeholder={placeholder} accessibilityLabel={placeholder} onChangeText={(v) => onRename(it.id, v)} />
      <RemoveBtn compact label="×" name={it[field]} onPress={() => onRemove(it, removedLabel(it))} />
    </Row>
  ));
}

export default function Edit() {
  const th = useTheme();
  const d = useDraft();
  const s = d.draft;
  const { premium } = useBilling();
  const { open, setTab, setWelcomeAgain } = useNav();
  const [openHabit, setOpenHabit] = useState(null);
  const [hName, setHName] = useState('');
  const [hArea, setHArea] = useState('');
  const [gTitle, setGTitle] = useState('');
  const [gTarget, setGTarget] = useState('');
  const [gUnit, setGUnit] = useState('');
  const [gMsg, setGMsg] = useState('');
  const targetRef = useRef(null);
  const [areaTxt, setAreaTxt] = useState('');
  const oneTap = useOneTap();
  const [calmTxt, setCalmTxt] = useState('');
  const [person, setPerson] = useState('');
  const [every, setEvery] = useState(7);
  const realGoals = openGoals(s).length; // reached ones don't count
  const habitsFull = !premium && s.habits.length >= FREE.habits;
  const goalsFull = !premium && realGoals >= FREE.goals;
  const gT = readNumber(gTarget);

  // A new goal needs its number before it can be saved: stay here, say so, and go to that field.
  const ready = () => {
    if (!gTitle.trim() || gT > 0 || goalsFull) return true;
    setGMsg('Add a target number for this goal, or clear it to carry on.');
    if (targetRef.current) targetRef.current.focus();
    return false;
  };
  // Leaving for another page keeps what was changed here.
  const keep = () => {
    if (!ready()) return false;
    if (d.dirty || pending) d.save(undefined, pending || undefined);
    return true;
  };
  const go = (fn) => {
    if (keep()) fn();
  };
  const editIn = (list, id, fn) => d.edit((x) => { const it = x[list].find((q) => q.id === id); if (it) fn(it); });
  // Removed and added again before saving: the same habit, with its history.
  const habitNamed = (x, name, area) => {
    const was = d.start.habits.find((h) => h.name.trim().toLowerCase() === name.toLowerCase());
    if (was && !x.habits.some((h) => h.id === was.id)) return { ...was, name, area: x.areas.some((a) => a.id === area) ? area : was.area };
    return { id: nid('h'), from: today(), name, area: x.areas.some((a) => a.id === area) ? area : '' };
  };
  const addHabit = (name = hName, area = hArea) => {
    const n = name.trim();
    if (!n || habitsFull) return;
    d.edit((x) => { x.habits.push(habitNamed(x, n, area)); });
    setHName('');
  };
  const addGoal = () => {
    if (!gTitle.trim() || !(gT > 0) || goalsFull || !oneTap()) return;
    d.edit((x) => {
      dropExamples(x);
      x.goals.push({ id: nid('g'), title: gTitle.trim(), area: '', cur: 0, target: gT, unit: gUnit.trim(), due: newGoalDue(x), from: today(), ms: [] });
    });
    setGTitle(''); setGTarget(''); setGUnit(''); setGMsg('');
  };
  const addCalm = () => {
    const v = calmTxt.trim();
    if (!v) return;
    d.edit((x) => { x.calm.push({ id: nid('c'), t: v }); });
    setCalmTxt('');
  };
  const addPerson = () => {
    const n = person.trim();
    if (!n) return;
    d.edit((x) => { x.people.push({ id: nid('p'), name: n, every, last: null }); });
    setPerson('');
    setEvery(7);
  };
  // Typed into an "add" field but not added yet: Save adds it too.
  const newArea = (x) => {
    const n = areaTxt.trim();
    if (n && x.areasOn && x.areas.length < MAX_AREAS && !x.areas.some((a) => a.name.trim().toLowerCase() === n.toLowerCase())) x.areas.push({ id: nid('a'), name: n, c: nextAreaColor(x.areas) });
  };
  const typed = [hName.trim(), s.areasOn ? areaTxt.trim() : '', calmTxt.trim(), person.trim(), goalsFull ? '' : gTitle.trim()].some(Boolean);
  const pending = typed
    ? (x) => {
        if (hName.trim() && (premium || x.habits.length < FREE.habits)) x.habits.push(habitNamed(x, hName.trim(), hArea));
        newArea(x);
        if (calmTxt.trim()) x.calm.push({ id: nid('c'), t: calmTxt.trim() });
        if (person.trim()) x.people.push({ id: nid('p'), name: person.trim(), every, last: null });
        if (gTitle.trim() && gT > 0 && !goalsFull) {
          dropExamples(x);
          x.goals.push({ id: nid('g'), title: gTitle.trim(), area: '', cur: 0, target: gT, unit: gUnit.trim(), due: newGoalDue(x), from: today(), ms: [] });
        }
      }
    : null;
  const unused = HABIT_IDEAS.filter((i) => !s.habits.some((h) => h.name === i.name)).slice(0, 4);

  return (
    <SheetPage title="Edit your plan" d={d} pending={pending} ready={ready}>
      <Pressable onPress={() => go(() => open('Customise'))} accessibilityRole="button" style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 0.5, borderBottomColor: th.line }}>
        <View style={{ flex: 1 }}>
          <T v="med">Customise Today</T>
          <T v="small">Choose what shows on your Today page and your daily targets.</T>
        </View>
        <Text style={{ fontFamily: F.sans, fontSize: 20, color: th.mute }}>›</Text>
      </Pressable>

      <Section title="Habits" sub={premium ? 'As many as you like.' : freeCount(s.habits.length, 'habits')}>
        {s.habits.length === 0 ? <T v="empty">No habits yet.</T> : null}
        {s.habits.map((h) => (
          <View key={h.id} style={{ borderBottomWidth: 0.5, borderBottomColor: th.line, paddingBottom: 4 }}>
            <Row gap={4}>
              <Input style={{ flex: 1, minWidth: 0, borderBottomWidth: 0 }} value={h.name} placeholder="Habit name" accessibilityLabel="Habit name" onChangeText={(v) => editIn('habits', h.id, (x) => (x.name = v))} />
              <RemoveBtn compact label="×" name={h.name} onPress={() => d.drop(`“${h.name || 'Habit'}” will be removed`, (x) => { x.habits = x.habits.filter((q) => q.id !== h.id); })} />
            </Row>
            <HabitPlan set={s} h={h} open={openHabit === h.id} onToggle={() => setOpenHabit(openHabit === h.id ? null : h.id)}
              onRule={(change) => editIn('habits', h.id, (x) => setRule(x, change))} onArea={(a) => editIn('habits', h.id, (x) => (x.area = a))} />
          </View>
        ))}
        {habitsFull ? (
          <Locked text={`The free plan has room for ${freeWord('habits')}. Remove one, or go Premium for more.`} reason="Track as many habits as you like with Premium." onLeave={keep} />
        ) : (
          <View style={{ gap: 8 }}>
            <Input placeholder="New habit…" value={hName} onChangeText={setHName} onSubmitEditing={() => addHabit()} adds />
            {hName.trim() ? (
              <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <AreaDots set={s} value={hArea} onChange={setHArea} />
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

      <Section title="Goals" sub={premium ? 'As many as you like.' : freeCount(realGoals, 'goals')}>
        {s.sample && s.goals.length ? <T v="small">These are examples. Your first own goal replaces them, except any you’ve started.</T> : null}
        {s.goals.map((g) => (
          <View key={g.id} style={{ borderBottomWidth: 0.5, borderBottomColor: th.line, paddingBottom: 4 }}>
            <Row gap={4}>
              <Input style={{ flex: 1, minWidth: 0, borderBottomWidth: 0 }} value={g.title} placeholder="Goal" accessibilityLabel="Goal title" onChangeText={(v) => editIn('goals', g.id, (x) => (x.title = v))} />
              <RemoveBtn compact label="×" name={g.title} onPress={() => d.drop(`“${g.title || 'Goal'}” will be removed`, (x) => { x.goals = x.goals.filter((q) => q.id !== g.id); })} />
            </Row>
            <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <AreaDots set={s} value={g.area} onChange={(a) => editIn('goals', g.id, (x) => (x.area = a))} />
              <T v="small">{thousands(g.target)} {g.unit}</T>
            </Row>
          </View>
        ))}
        {goalsFull ? (
          <Locked text={`The free plan has room for ${freeWord('goals')}. Remove one, or go Premium for more.`} reason="Set as many goals as you like with Premium." onLeave={keep} />
        ) : (
          <View style={{ gap: 8 }}>
            <Input placeholder="New goal…" next={gTitle.trim() ? targetRef : undefined} value={gTitle} onChangeText={(v) => { setGTitle(v); setGMsg(''); }} />
            {gMsg ? <Notice>{gMsg}</Notice> : null}
            {gTitle.trim() ? (
              <Row gap={12}>
                <Input ref={targetRef} style={{ flex: 1, minWidth: 0 }} placeholder="Target" value={gTarget} onChangeText={(v) => { setGTarget(v); setGMsg(''); }} keyboardType="decimal-pad" />
                <Input style={{ flex: 1, minWidth: 0 }} placeholder="Unit" value={gUnit} onChangeText={setGUnit} onSubmitEditing={addGoal} />
                <Btn small kind="primary" title="Add" onPress={addGoal} disabled={!(gT > 0)} />
              </Row>
            ) : null}
          </View>
        )}
        <LinkBtn title="Progress, milestones and due dates are on Goals →" onPress={() => go(() => setTab('Goals'))} color={th.mute} />
      </Section>

      <Section title="Calm mind" sub={s.today.calm ? 'Small moments of calm to tick off on Today.' : 'Turned off on Today. Switch it on in Customise Today.'}>
        <ListRows items={s.calm} field="t" placeholder="Calm moment" removedLabel={() => 'Calm moment will be removed'}
          onRename={(id, v) => editIn('calm', id, (x) => (x.t = v))}
          onRemove={(it, label) => d.drop(label, (x) => { x.calm = x.calm.filter((q) => q.id !== it.id); })} />
        <Input placeholder="Add a calm moment…" value={calmTxt} onChangeText={setCalmTxt} onSubmitEditing={addCalm} adds />
      </Section>

      <Section title="People I love" sub={s.today.people ? 'A nudge on Today when it’s been a while.' : 'Turned off on Today. Switch it on in Customise Today.'}>
        {s.people.length === 0 ? <T v="empty">Who do you want to stay close to?</T> : null}
        {s.people.map((p) => (
          <View key={p.id} style={{ borderBottomWidth: 0.5, borderBottomColor: th.line, paddingBottom: 4 }}>
            <Row gap={4}>
              <Input style={{ flex: 1, minWidth: 0, borderBottomWidth: 0 }} value={p.name} placeholder="Name" accessibilityLabel="Name" onChangeText={(v) => editIn('people', p.id, (x) => (x.name = v))} />
              <RemoveBtn compact label="×" name={p.name} onPress={() => d.drop(`${p.name || 'Person'} will be removed`, (x) => { x.people = x.people.filter((q) => q.id !== p.id); })} />
            </Row>
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              {[3, 7, 14, 30].map((n) => (
                <Chip key={n} label={`every ${n} days`} active={p.every === n} onPress={() => editIn('people', p.id, (x) => (x.every = n))} />
              ))}
            </Row>
          </View>
        ))}
        <Input placeholder="Add someone…" value={person} onChangeText={setPerson} onSubmitEditing={addPerson} adds />
        {person.trim() ? (
          <Row style={{ flexWrap: 'wrap' }} gap={8}>
            {[3, 7, 14, 30].map((n) => (
              <Chip key={n} label={`every ${n} days`} active={every === n} onPress={() => setEvery(n)} />
            ))}
            <Btn small title="Add" onPress={addPerson} />
          </Row>
        ) : null}
      </Section>

      <Section title="Life areas" sub="The parts of your life your habits and goals belong to. Use the ideas, make your own, or go without.">
        <SwitchRow label="Use life areas" sub={s.areasOn ? 'Colour-code habits and goals by area.' : 'No areas anywhere in the app. Your list is kept if you turn this back on.'} value={!!s.areasOn} onValueChange={(v) => d.edit((x) => { x.areasOn = v; })} />
        {s.areasOn ? (
          <AreasEditor
            areas={s.areas}
            typed={areaTxt}
            setTyped={setAreaTxt}
            onRename={(id, v) => editIn('areas', id, (x) => (x.name = v))}
            onAdd={(n) => d.edit((x) => { x.areas.push({ id: nid('a'), name: n, c: nextAreaColor(x.areas) }); })}
            onRemove={(a) => d.drop(`“${a.name || 'Life area'}” will be removed`, (x) => {
              x.areas = x.areas.filter((q) => q.id !== a.id);
              x.habits.forEach((h) => { if (h.area === a.id) h.area = ''; });
              x.goals.forEach((g) => { if (g.area === a.id) g.area = ''; });
            })}
          />
        ) : null}
        {s.areasOn ? <T v="small">{s.areas.length} of {MAX_AREAS}</T> : null}
      </Section>

      <View style={{ alignItems: 'center', marginTop: 4 }}>
        <LinkBtn title="Start over with the welcome setup" onPress={() => go(() => setWelcomeAgain(true))} color={th.mute} />
        <T v="small">Your past days and journal stay.</T>
      </View>
    </SheetPage>
  );
}
