import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { areaColor, F, mix, useTheme } from '../theme';
import { useNav, useStore } from '../store';
import { BackupNudge } from './Backup';
import { AreaDot, Btn, Card, DateNav, Input, LinkBtn, ProgressBar, Row, Screen, T, Tick } from '../components';
import { activeTrackers, activityStreak, addDays, daysSince, fmtDay, getDay, isDue, overdue, thousands, today, yearInfo } from '../utils';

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
  const { setWelcomeNewYear } = useNav();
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
      {today() > `${set.year}-12-31` ? (
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          <T v="small">{set.year} is done.</T>
          <LinkBtn title={`Plan ${set.year + 1} →`} onPress={() => setWelcomeNewYear(true)} />
        </Row>
      ) : null}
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
      accessibilityRole="button"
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
        {btn('−', -t.step, `Less ${t.name.toLowerCase()}`)}
        {btn('+', t.step, `More ${t.name.toLowerCase()}`)}
      </Row>
      {water ? <Segments n={count} of={t.goal} /> : <ProgressBar value={count / t.goal} />}
      {water ? (
        <Pressable onPress={() => add(t.big)} hitSlop={6} accessibilityRole="button" style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.sansMed, fontSize: 13, color: th.deep }}>+ {t.bigLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// People to stay close to. The list itself is edited on Edit your plan.
function People({ date }) {
  const th = useTheme();
  const { set, updateSet } = useStore();
  const { open } = useNav();
  const sorted = [...set.people].sort((a, b) => overdue(b, date) - overdue(a, date));
  const toggle = (p) =>
    updateSet((s) => {
      const x = s.people.find((q) => q.id === p.id);
      if (!x) return;
      if (x.last === date) {
        // Tapped by mistake: put back the date from before.
        x.last = x.prev || null;
        x.prev = null;
      } else if (!x.last || date > x.last) {
        x.prev = x.last;
        x.last = date;
      }
    });
  return (
    <Section title="People I love">
      {sorted.length === 0 ? (
        <Pressable onPress={() => open('Edit')} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
          <T v="empty">Who do you want to stay close to? Tap to add them.</T>
        </Pressable>
      ) : null}
      {sorted.map((p) => {
        const n = daysSince(p.last, date);
        const due = isDue(p, date);
        const done = p.last === date;
        return (
          <Row key={p.id}>
            <View style={{ flex: 1 }}>
              <T v="med" numberOfLines={1}>{p.name}</T>
              <T v="small" c={due ? th.deep : undefined}>
                {n == null ? 'Not yet' : n === 0 ? 'Today' : `${n} ${n === 1 ? 'day' : 'days'} ago`} · every {p.every} days
              </T>
            </View>
            <Btn
              small
              kind={done ? 'soft' : due ? 'primary' : 'ghost'}
              title={done ? 'Done ✓' : 'Reached out'}
              label={done ? `Reached out to ${p.name}. Tap to undo` : `Reached out to ${p.name}`}
              onPress={() => toggle(p)}
            />
          </Row>
        );
      })}
    </Section>
  );
}

// Small moments of calm to tick off. The list itself is edited on Edit your plan.
function Calm({ log, date }) {
  const { set, updateDay } = useStore();
  const { open } = useNav();
  const done = set.calm.filter((c) => log.calm[c.id]).length;
  return (
    <Section title="Calm mind" right={set.calm.length ? <T v="small">{done} of {set.calm.length}</T> : null}>
      {set.calm.length === 0 ? (
        <Pressable onPress={() => open('Edit')} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
          <T v="empty">Add a few calm moments to tick off.</T>
        </Pressable>
      ) : null}
      {set.calm.map((c) => {
        const on = !!log.calm[c.id];
        const toggle = () =>
          updateDay(date, (d) => {
            if (d.calm[c.id]) delete d.calm[c.id];
            else d.calm[c.id] = true;
          });
        return (
          <Pressable key={c.id} onPress={toggle} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={c.t}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
            <Tick on={on} />
            <T style={{ flex: 1 }}>{c.t}</T>
          </Pressable>
        );
      })}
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
  const trackers = activeTrackers(set);
  const showAreas = set.today.areas && set.areasOn !== false;

  return (
    <Screen>
      {isToday ? <Year /> : null}
      <DateNav
        label={isToday ? `Today · ${fmtDay(day)}` : fmtDay(day)}
        onPrev={() => setDay(addDays(day, -1))}
        onNext={day < t ? () => setDay(addDays(day, 1)) : null}
        backLabel="Back to today"
        onBack={isToday ? null : () => setDay(t)}
      />
      {isToday && st > 0 ? (
        <T v="small" style={{ textAlign: 'center', marginBottom: 6 }}>
          {st} {st === 1 ? 'day' : 'days'} in a row
        </T>
      ) : null}
      {isToday ? <BackupNudge /> : null}

      <Section title="Habits" right={<T v="small">{set.habits.filter((h) => log.h[h.id]).length} of {set.habits.length}</T>}>
        {set.habits.length === 0 ? (
          <Pressable onPress={() => open('Edit')} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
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
            <Pressable key={h.id} onPress={toggle} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={h.name || 'Habit'}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
              <Tick on={on} />
              <T style={[{ flex: 1 }, on && { color: th.mute }]}>{h.name || 'Untitled habit'}</T>
              <AreaDot set={set} areaId={h.area} size={6} />
            </Pressable>
          );
        })}
      </Section>

      {trackers.length ? (
        <Card>
          <T v="h3">Daily targets</T>
          {trackers.map((tr) => (
            <Tracker key={tr.id} t={tr} count={log.tr[tr.id] || 0} add={(n) => addTr(tr.id, n)} />
          ))}
        </Card>
      ) : null}

      {set.today.energy ? (
        <Section title="Energy" right={<T v="small">{log.en ? `${log.en} of 10` : ''}</T>}>
          <View
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel="Energy"
            accessibilityValue={{ min: 0, max: 10, now: log.en || 0, text: log.en ? `${log.en} of 10` : 'Not set' }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) => upd((d) => {
              const cur = d.en || 0;
              const next = e.nativeEvent.actionName === 'increment' ? Math.min(10, cur + 1) : Math.max(0, cur - 1);
              d.en = next || null;
            })}
            style={{ flexDirection: 'row', gap: 2 }}
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => {
              const on = log.en != null && n <= log.en;
              return (
                <Pressable
                  key={n}
                  accessibilityLabel={`Energy ${n}`}
                  onPress={() => upd((d) => { d.en = d.en === n ? null : n; })}
                  style={{ flex: 1, height: 44, justifyContent: 'center' }}
                >
                  <View style={{ height: 8, borderRadius: 4, backgroundColor: on ? th.rose : th.cell }} />
                </Pressable>
              );
            })}
          </View>
        </Section>
      ) : null}

      {showAreas ? (
        <Section title="Life areas" right={<T v="small">How did each feel?</T>}>
          {set.areas.length === 0 ? (
            <Pressable onPress={() => open('Edit')} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
              <T v="empty">No life areas yet. Tap to choose yours.</T>
            </Pressable>
          ) : null}
          {set.areas.map((a) => {
            const col = areaColor(a.c, th);
            return (
              <View key={a.id} accessibilityRole="radiogroup" accessibilityLabel={a.name} style={{ gap: 2 }}>
                <T v="label" c={th.ink} numberOfLines={1}>{a.name || 'Untitled area'}</T>
                <Row gap={0} style={{ justifyContent: 'space-between' }}>
                  {[1, 2, 3, 4, 5].map((n) => {
                    const on = log.ar[a.id] === n;
                    return (
                      <Pressable
                        key={n}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: on }}
                        accessibilityLabel={`${a.name} ${n} of 5`}
                        onPress={() => upd((d) => { if (d.ar[a.id] === n) delete d.ar[a.id]; else d.ar[a.id] = n; })}
                        style={{ flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' }}
                      >
                        <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: on ? 0 : 1, borderColor: th.line, backgroundColor: on ? col : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                          <Text allowFontScaling={false} style={{ fontFamily: F.sansMed, fontSize: 13, color: on ? '#fff' : th.mute }}>{n}</Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </Row>
              </View>
            );
          })}
        </Section>
      ) : null}

      {set.today.calm ? <Calm log={log} date={day} /> : null}
      {set.today.people ? <People date={day} /> : null}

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

      <Btn kind="ghost" title="Customise Today" onPress={() => open('Customise')} style={{ alignSelf: 'center', marginTop: 8 }} />
    </Screen>
  );
}
