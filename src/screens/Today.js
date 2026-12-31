import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { areaColor, F, mix, useTheme } from '../theme';
import { useNav, useStore } from '../store';
import { AreaDot, Btn, Card, Chip, RemoveBtn, DateNav, Input, LinkBtn, ProgressBar, Row, Screen, T, Tick } from '../components';
import { activeTrackers, activityStreak, addDays, daysSince, fmtDay, getDay, isDue, nid, overdue, thousands, today, yearInfo } from '../utils';

function Section({ title, right, children }) {
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="h3" style={{ flexShrink: 1 }}>{title}</T>
        {right}
      </Row>
      {children}
    </Card>
  );
}

function Year() {
  const th = useTheme();
  const { set } = useStore();
  const y = yearInfo(set.year);
  const word = set.word.trim();
  return (
    <View style={{ gap: 8, paddingBottom: 22 }}>
      <Text style={{ fontFamily: F.serif, fontSize: 36, lineHeight: 40, color: th.ink }}>
        {word ? (
          <>
            Year of <Text style={{ fontFamily: F.serifItalic, color: th.deep }}>{word}</Text>
          </>
        ) : (
          `Make ${set.year} yours`
        )}
      </Text>
      <T v="small">
        {y.before ? `${y.until} ${y.until === 1 ? 'day' : 'days'} until ${set.year}` : `Day ${y.dayN} of ${y.len} · ${Math.round(y.behind * 100)}% behind you`}
      </T>
      <ProgressBar value={y.behind} height={2} />
    </View>
  );
}

// A row of glasses as thin segments: minimal stand-in for the glass drawing.
function Segments({ n, of }) {
  const th = useTheme();
  const total = Math.max(of, n);
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 18, borderRadius: 3, backgroundColor: i < n ? (th.dark ? '#8fb3c4' : '#a7c4d1') : th.cell }} />
      ))}
    </View>
  );
}

function Tracker({ t, count, add }) {
  const th = useTheme();
  const water = t.id === 'water';
  const litres = (n) => String(Math.round(n * (t.litresPer || 0) * 100) / 100);
  const btn = (label, d, a11y) => (
    <Pressable
      onPress={() => add(d)}
      accessibilityLabel={a11y}
      hitSlop={4}
      style={({ pressed }) => [{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.4 }]}
    >
      <Text style={{ fontSize: 22, color: th.mute, fontFamily: F.sans }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ gap: 8 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <T v="med">{t.name}</T>
          <T v="small">
            {water
              ? `${count} of ${t.goal} glasses · ${litres(count)} of ${litres(t.goal)} L`
              : `${thousands(count)} of ${thousands(t.goal)} ${t.unit}`}
            {count >= t.goal ? '  ·  Goal met' : ''}
          </T>
        </View>
        {btn('−', -t.step, `Remove ${thousands(t.step)} ${t.unit}`)}
        {btn('+', t.step, `Add ${thousands(t.step)} ${t.unit}`)}
      </Row>
      {water ? <Segments n={count} of={t.goal} /> : <ProgressBar value={count / t.goal} />}
      {water ? (
        <Pressable onPress={() => add(t.big)} hitSlop={6} style={{ alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.sansMed, fontSize: 13, color: th.deep }}>+ {t.bigLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function People() {
  const th = useTheme();
  const { set, updateSet, remove } = useStore();
  const [name, setName] = useState('');
  const [every, setEvery] = useState(7);
  const t = today();
  const sorted = [...set.people].sort((a, b) => overdue(b, t) - overdue(a, t));
  const add = () => {
    const n = name.trim();
    if (!n) return;
    updateSet((s) => {
      s.people.push({ id: nid('p'), name: n, every, last: null });
    });
    setName('');
  };
  return (
    <Section title="People I love">
      {sorted.length === 0 ? <T v="empty">Who do you want to stay close to?</T> : null}
      {sorted.map((p) => {
        const n = daysSince(p.last, t);
        const due = isDue(p, t);
        return (
          <Row key={p.id}>
            <View style={{ flex: 1 }}>
              <T v="med">{p.name}</T>
              <T v="small" c={due ? th.deep : undefined}>
                {n == null ? 'Not yet' : n === 0 ? 'Today' : `${n} ${n === 1 ? 'day' : 'days'} ago`} · every {p.every} days
              </T>
            </View>
            <Btn
              small
              kind={due ? 'primary' : 'soft'}
              title={p.last === t ? 'Done' : 'Reached out'}
              onPress={() =>
                updateSet((s) => {
                  const x = s.people.find((q) => q.id === p.id);
                  if (x) x.last = t;
                })
              }
            />
            <RemoveBtn compact label="×" name={p.name} onPress={() => remove(`${p.name || 'Person'} removed`, (s) => { s.people = s.people.filter((q) => q.id !== p.id); })} />
          </Row>
        );
      })}
      <Input placeholder="Add someone…" value={name} onChangeText={setName} onSubmitEditing={add} returnKeyType="done" />
      {name.trim() ? (
        <Row style={{ flexWrap: 'wrap' }} gap={8}>
          {[3, 7, 14, 30].map((d) => (
            <Chip key={d} label={`every ${d} days`} active={every === d} onPress={() => setEvery(d)} />
          ))}
          <Btn small title="Add" onPress={add} />
        </Row>
      ) : null}
    </Section>
  );
}

function Calm({ log, date }) {
  const { set, updateSet, updateDay, remove } = useStore();
  const [txt, setTxt] = useState('');
  const done = set.calm.filter((c) => log.calm[c.id]).length;
  const add = () => {
    const v = txt.trim();
    if (!v) return;
    updateSet((s) => {
      s.calm.push({ id: nid('c'), t: v });
    });
    setTxt('');
  };
  return (
    <Section title="Calm mind" right={<T v="small">{done} of {set.calm.length}</T>}>
      {set.calm.map((c) => (
        <Row key={c.id} gap={4}>
          <Tick
            on={!!log.calm[c.id]}
            onPress={() =>
              updateDay(date, (d) => {
                if (d.calm[c.id]) delete d.calm[c.id];
                else d.calm[c.id] = true;
              })
            }
          />
          <T style={{ flex: 1 }}>{c.t}</T>
          <RemoveBtn compact label="×" name={c.t} onPress={() => remove('Calm moment removed', (s) => { s.calm = s.calm.filter((x) => x.id !== c.id); })} />
        </Row>
      ))}
      <Input placeholder="Add a calm task…" value={txt} onChangeText={setTxt} onSubmitEditing={add} returnKeyType="done" />
    </Section>
  );
}

export default function Today() {
  const th = useTheme();
  const { set, days, updateDay } = useStore();
  const { day, setDay, open } = useNav();
  const t = today();
  const log = getDay(days, day);
  const isToday = day === t;
  const st = activityStreak(days);
  const upd = (fn) => updateDay(day, fn);
  const addTr = (id, n) =>
    upd((d) => {
      d.tr[id] = Math.max(0, (d.tr[id] || 0) + n);
    });

  return (
    <Screen>
      {isToday ? <Year /> : null}
      <DateNav
        label={isToday ? `Today · ${fmtDay(day)}` : fmtDay(day)}
        onPrev={() => setDay(addDays(day, -1))}
        onNext={() => setDay(addDays(day, 1))}
        backLabel="Back to today"
        onBack={isToday ? null : () => setDay(t)}
      />
      {isToday ? (
        <T v="small" style={{ textAlign: 'center', marginBottom: 6 }}>
          Streak {st} {st === 1 ? 'day' : 'days'}
        </T>
      ) : null}

      <Section
        title="Habits"
        right={
          <Row gap={12}>
            <T v="small">{set.habits.filter((h) => log.h[h.id]).length} of {set.habits.length}</T>
            <LinkBtn title="Edit" onPress={() => open('Edit')} style={{ minHeight: 32 }} />
          </Row>
        }
      >
        {set.habits.length === 0 ? (
          <Pressable onPress={() => open('Edit')} style={{ minHeight: 44, justifyContent: 'center' }}>
            <T v="empty">No habits yet. Tap to add your first.</T>
          </Pressable>
        ) : null}
        {set.habits.map((h) => {
          const on = !!log.h[h.id];
          const toggle = () =>
            upd((d) => {
              if (d.h[h.id]) delete d.h[h.id];
              else d.h[h.id] = true;
            });
          return (
            <Pressable key={h.id} onPress={toggle} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
              <Tick on={on} />
              <T style={[{ flex: 1 }, on && { color: th.mute }]}>{h.name}</T>
              <AreaDot set={set} areaId={h.area} size={6} />
            </Pressable>
          );
        })}
      </Section>

      {activeTrackers(set).length ? (
        <Card>
          <T v="h3">Trackers</T>
          {activeTrackers(set).map((tr) => (
            <Tracker key={tr.id} t={tr} count={log.tr[tr.id] || 0} add={(n) => addTr(tr.id, n)} />
          ))}
        </Card>
      ) : null}

      {set.today.energy ? (
      <Section title="Energy" right={<T v="small">{log.en ? `${log.en} of 10` : ''}</T>}>
        <Row gap={3}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => {
            const on = log.en != null && n <= log.en;
            return (
              <Pressable
                key={n}
                accessibilityLabel={`Energy ${n}`}
                onPress={() => upd((d) => { d.en = d.en === n ? null : n; })}
                style={{ flex: 1, height: 44, justifyContent: 'center' }}
              >
                <View style={{ height: 6, borderRadius: 3, backgroundColor: on ? th.rose : th.cell }} />
              </Pressable>
            );
          })}
        </Row>
      </Section>
      ) : null}

      {set.today.areas ? (
      <Section title="Life areas" right={<LinkBtn title="Edit" onPress={() => open('Edit')} style={{ minHeight: 32 }} />}>
        {set.areas.length === 0 ? (
          <Pressable onPress={() => open('Edit')} style={{ minHeight: 44, justifyContent: 'center' }}>
            <T v="empty">No life areas yet. Tap to choose yours.</T>
          </Pressable>
        ) : null}
        {set.areas.map((a) => {
          const col = areaColor(a.c, th);
          return (
            <Row key={a.id} style={{ justifyContent: 'space-between' }} gap={2}>
              <T v="label" c={th.ink} style={{ flex: 1 }} numberOfLines={1}>{a.name}</T>
              {[1, 2, 3, 4, 5].map((n) => {
                const on = log.ar[a.id] === n;
                return (
                  <Pressable
                    key={n}
                    accessibilityLabel={`${a.name} ${n} of 5`}
                    onPress={() => upd((d) => { if (d.ar[a.id] === n) delete d.ar[a.id]; else d.ar[a.id] = n; })}
                    style={{ width: 36, height: 44, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: on ? 0 : StyleSheetHair, borderColor: th.line, backgroundColor: on ? col : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontFamily: F.sansMed, fontSize: 12, color: on ? th.onRose : th.mute }}>{n}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </Row>
          );
        })}
      </Section>

      ) : null}

      {set.today.calm ? <Calm log={log} date={day} /> : null}
      {set.today.people ? <People /> : null}

      {set.today.one ? (
        <Section title="The one thing">
          <T v="small">{isToday ? 'Before bed: what mattered most today?' : 'What mattered most that day.'}</T>
          <Input
            multiline
            style={{ fontFamily: F.serifItalic, fontSize: 19, lineHeight: 25 }}
            placeholder="One thing, in a few words…"
            value={log.top[0].t}
            accessibilityLabel="The one thing that mattered today"
            onChangeText={(v) => upd((d) => { d.top[0].t = v; })}
          />
        </Section>
      ) : null}

      <Pressable onPress={() => open('Edit')} style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center', marginTop: 8 }}>
        <T v="small">Choose what shows here →</T>
      </Pressable>
    </Screen>
  );
}

const StyleSheetHair = 1;
