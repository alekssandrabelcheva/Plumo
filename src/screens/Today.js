import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, Text, View } from 'react-native';
import { areaColor, F, onColor, useTheme } from '../theme';
import { useNav, useStore } from '../store';
import { BackupNudge } from './Backup';
import { HEALTH_NAME, HEALTH_TRACKERS, useHealth } from '../health';
import { healthShare } from '../healthMath';
import { AreaDot, Btn, Card, Chip, DateNav, Input, LinkBtn, MAX_GROW, NumberField, ProgressBar, Row, Screen, T, Tick } from '../components';
import { activeTrackers, addDays, daysSince, emptyDaysBefore, fmtDay, getDay, fmtShort, habitsFor, habitWeek, habitWeekText, isDue, keepFor, keepSub, lastDays, monday, nextPlanYear, overdue, ruleOn, thousands, today, weekdayName, yearInfo } from '../utils';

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
  const { setWelcomeNewYear, setTab, setWeekMode } = useNav();
  const y = yearInfo(set.year);
  const word = set.word.trim();
  return (
    <View style={{ gap: 8, paddingBottom: 22 }}>
      <Text accessibilityRole="header" style={{ fontFamily: F.serif, fontSize: 36, lineHeight: 40, color: th.ink, fontVariant: ['lining-nums'] }}>
        {word ? (
          <>
            Year of <Text style={{ fontFamily: F.serifItalic, color: th.deep }}>{word}</Text>
          </>
        ) : (
          `Make ${set.year} yours`
        )}
      </Text>
      <Pressable
        onPress={() => { setWeekMode('year'); setTab('Week'); }}
        accessibilityRole="button"
        accessibilityLabel={`${y.before ? `${y.until} days until ${set.year}` : `Day ${y.dayN} of ${y.len}`}. See your year at a glance`}
        style={({ pressed }) => [{ gap: 8 }, pressed && { opacity: 0.6 }]}
      >
        <T v="small">
          {y.before ? `${y.until} ${y.until === 1 ? 'day' : 'days'} until ${set.year}` : `Day ${y.dayN} of ${y.len} · ${Math.round(y.behind * 100)}% behind you`}
        </T>
        <ProgressBar value={y.behind} height={2} />
      </Pressable>
      {today() > `${set.year}-12-31` ? (
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          <T v="small">{set.year} is done.</T>
          <LinkBtn title={`Plan ${nextPlanYear(set)} →`} onPress={() => setWelcomeNewYear(true)} />
        </Row>
      ) : null}
    </View>
  );
}

// Glasses as segments you can tap: tap the 5th for 5 glasses, tap the last full one again for one fewer.
function Segments({ n, of, onSet }) {
  const th = useTheme();
  const total = Math.max(of, n);
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Glasses of water"
      accessibilityValue={{ min: 0, max: total, now: n, text: `${n} of ${of} glasses` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onSet(Math.max(0, n + (e.nativeEvent.actionName === 'increment' ? 1 : -1)))}
      style={{ flexDirection: 'row', gap: 4 }}
    >
      {Array.from({ length: total }, (_, i) => (
        <Pressable
          key={i}
          accessible={false}
          onPress={() => onSet(n === i + 1 ? i : i + 1)}
          hitSlop={{ top: 6, bottom: 6 }}
          style={{ flex: 1, height: 32, justifyContent: 'center' }}
        >
          <View style={{ height: 14, borderRadius: 3, backgroundColor: i < n ? th.water : th.track }} />
        </Pressable>
      ))}
    </View>
  );
}

// A daily target: − [number] +. Tap the number to type it; while typing, "Same as yesterday"
// and "Goal" fill it in one tap. Typing over a number offers Undo for a few seconds.
function Tracker({ t, count, onSet, yesterday }) {
  const th = useTheme();
  const water = t.id === 'water';
  const max = t.max || 1e6;
  const [editing, setEditing] = useState(false);
  const [was, setWas] = useState(null);
  const atFocus = useRef(0);
  const chipAt = useRef(0);
  const hideT = useRef(null);
  const wasT = useRef(null);
  useEffect(() => () => { clearTimeout(hideT.current); clearTimeout(wasT.current); }, []);
  const litres = (n) => thousands(Math.round(n * (t.litresPer || 0) * 100) / 100);
  const name = t.name.toLowerCase();
  // Whole numbers, except sleep (hours, to one decimal).
  const put = (v) => onSet(Math.min(max, Math.max(0, t.dec ? Math.round(v * 10) / 10 : Math.round(v))));
  const offerUndo = (prev, next) => {
    clearTimeout(wasT.current);
    if (prev > 0 && prev !== next) {
      setWas(prev);
      wasT.current = setTimeout(() => setWas(null), 6000);
    } else setWas(null);
  };
  const typed = (v) => {
    if (Date.now() - chipAt.current < 800) return; // a quick button was just used
    put(v);
    offerUndo(atFocus.current, v);
  };
  const quick = (v) => {
    chipAt.current = Date.now();
    put(v);
    offerUndo(count, v);
    setEditing(false);
    Keyboard.dismiss();
  };
  const btn = (label, d, a11y, disabled) => (
    <Pressable
      onPress={() => { put(count + d); setWas(null); }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled }}
      hitSlop={4}
      style={({ pressed }) => [{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.4 }]}
    >
      <Text maxFontSizeMultiplier={MAX_GROW} style={{ fontSize: 22, color: disabled ? th.line : th.mute, fontFamily: F.sans }}>{label}</Text>
    </Pressable>
  );
  const met = count >= t.goal;
  const sub = water
    ? `of ${t.goal} glasses · ${litres(count)} of ${litres(t.goal)} L`
    : `of ${thousands(t.goal)} ${t.unit}`;
  const extra = met ? ' · Goal met' : t.id === 'steps' && count > 0 ? ` · ${Math.floor((count / t.goal) * 100)}%` : '';
  const showYesterday = yesterday > 0 && yesterday !== count;
  return (
    <View style={{ gap: 6 }}>
      <Row gap={4}>
        <View style={{ flex: 1 }}>
          <T v="med">{t.name}</T>
          {was != null ? (
            <Row gap={8}>
              <T v="small">Was {thousands(was)}</T>
              <LinkBtn title="Undo" onPress={() => { put(was); setWas(null); }} style={{ minHeight: 28 }} label={`Undo, back to ${thousands(was)}`} />
            </Row>
          ) : (
            <T v="small">{sub}{extra}</T>
          )}
        </View>
        {btn('−', -t.step, `Less ${name}`, count <= 0)}
        <NumberField
          integer={!t.dec}
          live={false}
          format={thousands}
          max={max}
          value={count}
          onChange={typed}
          onFocus={() => { atFocus.current = count; clearTimeout(hideT.current); setEditing(true); }}
          onBlur={() => { hideT.current = setTimeout(() => setEditing(false), 200); }}
          accessibilityLabel={`${t.name}, in ${t.unit}`}
          accessibilityHint="Type an exact number"
          style={{ width: 80, minWidth: 0, fontFamily: F.sansMed, fontSize: 16, paddingHorizontal: 2 }}
        />
        {btn('+', t.step, `More ${name}`)}
      </Row>
      {editing && (showYesterday || count !== t.goal) ? (
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {showYesterday ? <Chip label={`Same as yesterday · ${thousands(yesterday)}`} onPress={() => quick(yesterday)} /> : null}
          {count !== t.goal ? <Chip label={`Goal · ${thousands(t.goal)}`} onPress={() => quick(t.goal)} /> : null}
        </Row>
      ) : null}
      {water ? <Segments n={count} of={t.goal} onSet={(v) => { put(v); setWas(null); }} /> : <ProgressBar value={count / t.goal} />}
      {water ? (
        <Pressable onPress={() => put(count + t.big)} hitSlop={6} accessibilityRole="button" style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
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
                {n == null ? 'Not yet' : n < 0 ? `On ${fmtShort(p.last)}` : n === 0 ? 'Today' : `${n} ${n === 1 ? 'day' : 'days'} ago`} · every {p.every} days
              </T>
            </View>
            {n < 0 ? null : <Btn
              small
              kind={done ? 'soft' : due ? 'primary' : 'ghost'}
              title={done ? 'Done ✓' : 'Reached out'}
              label={done ? `Reached out to ${p.name}. Tap to undo` : `Reached out to ${p.name}`}
              onPress={() => toggle(p)}
            />}
          </Row>
        );
      })}
    </Section>
  );
}

// "Don't forget": one-offs and daily things, open ones first. Nothing at all while the list is empty.
// A tick stays in place for a moment, then folds into "1 done", where it can be undone.
function Forget({ date }) {
  const th = useTheme();
  const { set, days, updateSet, updateDay } = useStore();
  const { setAdding } = useNav();
  const [recent, setRecent] = useState([]);
  const [all, setAll] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const items = keepFor(set, days, date);
  if (!items.length) return null;
  const open = items.filter((k) => !k.on || recent.includes(k.id));
  const done = items.filter((k) => k.on && !recent.includes(k.id));
  const shown = all ? open : open.slice(0, 3);
  const isToday = date === today();
  const toggle = (k) => {
    if (!k.on) {
      setRecent((r) => [...r, k.id]);
      timers.current.push(setTimeout(() => setRecent((r) => r.filter((x) => x !== k.id)), 1500));
    }
    if (k.every) updateDay(date, (d) => { if (k.on) delete d.k[k.id]; else d.k[k.id] = true; });
    else updateSet((s) => { const x = s.keep.find((q) => q.id === k.id); if (x) x.done = k.on ? null : date; });
  };
  const row = (k) => {
    const sub = keepSub(k, date);
    return (
      <Pressable key={k.id} onPress={() => toggle(k)} accessibilityRole="checkbox" accessibilityState={{ checked: k.on }} aria-checked={k.on} accessibilityLabel={sub ? `${k.t}, ${sub}` : k.t}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
        <Tick on={k.on} />
        <T style={[{ flex: 1 }, k.on && { color: th.mute }]}>{k.t}</T>
        {sub ? <T v="small">{sub}</T> : null}
      </Pressable>
    );
  };
  return (
    <Section title="Don’t forget" right={isToday ? <LinkBtn title="Add" label="Add something not to forget" onPress={() => setAdding('forget')} style={{ minHeight: 26, alignItems: 'flex-end' }} /> : null}>
      {shown.map(row)}
      {open.length > 3 ? <LinkBtn title={all ? 'Show fewer' : `${open.length - 3} more`} onPress={() => setAll(!all)} color={th.mute} /> : null}
      {done.length ? <LinkBtn title={`${done.length} done${showDone ? ' · Hide' : ''}`} label={`${done.length} done. ${showDone ? 'Hide' : 'Show'}`} onPress={() => setShowDone(!showDone)} color={th.mute} /> : null}
      {showDone ? done.map(row) : null}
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
  const health = useHealth();
  const t = today();
  const log = getDay(days, day);
  const isToday = day === t;
  // Said only when it's good news: at least half of the last days.
  const last = lastDays(days);
  const st = last.n > 1 && last.n * 2 >= last.of ? `Something logged on ${last.n} of the last ${last.of} days` : '';
  const habits = habitsFor(set, days, day);
  const upd = (fn) => updateDay(day, fn);
  const setTr = (id, v) =>
    upd((d) => {
      d.tr[id] = Math.max(0, v);
    });
  const before = getDay(days, addDays(day, -1));
  const empties = emptyDaysBefore(days, t);
  const nextEmpty = empties.find((d) => d > day);
  const scrollRef = useRef(null);
  // A new day starts at the top, so catching up never means scrolling back up.
  useEffect(() => {
    if (scrollRef.current && scrollRef.current.scrollTo) scrollRef.current.scrollTo({ y: 0, animated: false });
  }, [day]);
  const names = (ds) => {
    const w = ds.length === 1 && ds[0] === addDays(t, -1) ? ['Yesterday'] : ds.map(weekdayName);
    return w.length === 1 ? w[0] : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`;
  };
  const trackers = activeTrackers(set);
  // Only said when a number on this day really came from Health.
  const fromHealth = health && health.on ? healthShare(health.filled[day], log.tr, trackers.map((x) => x.id).filter((id) => HEALTH_TRACKERS.includes(id))) : '';
  const showAreas = set.today.areas && set.areasOn !== false;

  return (
    <Screen scrollRef={scrollRef}>
      {isToday ? <Year /> : null}
      <DateNav
        label={isToday ? `Today · ${fmtDay(day)}` : day === addDays(t, -1) ? `Yesterday · ${fmtDay(day)}` : fmtDay(day)}
        onPrev={() => setDay(addDays(day, -1))}
        onNext={day < t ? () => setDay(addDays(day, 1)) : null}
        backLabel="Back to today"
        onBack={isToday ? null : () => setDay(t)}
      />
      {/* Only for a short, recent gap. Someone back after a longer break just starts again. */}
      {isToday && empties.length && empties.length <= 3 && empties[empties.length - 1] >= addDays(t, -3) ? (
        <LinkBtn
          title={
            `${names(empties)} ${empties.length === 1 ? 'is' : 'are'} empty · ${empties.length === 1 ? 'Fill it in' : 'Fill them in'} →`
          }
          onPress={() => setDay(empties[0])}
          style={{ alignSelf: 'center', minHeight: 36, marginBottom: 6 }}
        />
      ) : isToday ? (
        // The line keeps its space while there's nothing to say, so the first tick doesn't move the page.
        <T v="small" style={{ textAlign: 'center', marginBottom: 6 }} aria-hidden={!st} accessibilityElementsHidden={!st} importantForAccessibility={st ? 'auto' : 'no-hide-descendants'}>
          {st || '\u00a0'}
        </T>
      ) : null}

      <Section title="Habits" right={set.habits.length && !habits.length ? null : <T v="small">{habits.filter((h) => log.h[h.id]).length} of {habits.length}</T>}>
        {set.habits.length === 0 ? (
          <Pressable onPress={() => open('Edit')} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
            <T v="empty">No habits yet. Tap to add your first.</T>
          </Pressable>
        ) : habits.length === 0 ? <T v="empty">No habits planned for {isToday ? 'today' : 'this day'}.</T> : null}
        {habits.map((h) => {
          const on = !!log.h[h.id];
          const times = ruleOn(h, day).kind === 'times' && monday(day) === monday(t) ? habitWeekText(habitWeek(h, days, monday(day), { counts: (d) => d <= t }), true) : '';
          const toggle = () =>
            upd((d) => {
              if (d.h[h.id]) delete d.h[h.id];
              else d.h[h.id] = true;
            });
          return (
            <Pressable key={h.id} onPress={toggle} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={h.name || 'Habit'} accessibilityHint={times || undefined}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
              <Tick on={on} />
              <View style={{ flex: 1 }}>
                <T style={on && { color: th.mute }}>{h.name || 'Untitled habit'}</T>
                {times ? <T v="small">{times}</T> : null}
              </View>
              <AreaDot set={set} areaId={h.area} size={6} />
            </Pressable>
          );
        })}
      </Section>

      <Forget key={day} date={day} />

      {trackers.length ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="h3">Daily targets</T>
            {fromHealth ? (
              <Pressable onPress={() => open('Account')} accessibilityRole="button" accessibilityLabel={`${fromHealth === 'some' ? 'Some filled' : 'Filled'} in from ${HEALTH_NAME}. Settings`} hitSlop={6}>
                <T v="small">{fromHealth === 'some' ? 'Some from' : 'From'} {HEALTH_NAME}</T>
              </Pressable>
            ) : null}
          </Row>
          {trackers.map((tr) => (
            <Tracker key={`${tr.id}-${day}`} t={tr} count={log.tr[tr.id] || 0} yesterday={before.tr[tr.id] || 0} onSet={(v) => setTr(tr.id, v)} />
          ))}
        </Card>
      ) : null}

      {set.today.energy ? (
        <Section title="Energy" right={<T v="small">{log.en ? `${log.en} of 10` : 'Tap 1 to 10'}</T>}>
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
                  <View style={{ height: 8, borderRadius: 4, backgroundColor: on ? th.rose : th.track }} />
                </Pressable>
              );
            })}
          </View>
          <Row style={{ justifyContent: 'space-between', marginTop: -6 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <T v="small">Low</T>
            <T v="small">High</T>
          </Row>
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
                        <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: on ? 0 : 1, borderColor: th.edge, backgroundColor: on ? col : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                          <Text allowFontScaling={false} style={{ fontFamily: F.sansMed, fontSize: 13, color: on ? onColor(col) : th.mute }}>{n}</Text>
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
            short
            style={{ fontFamily: F.serifItalic, fontSize: 19, lineHeight: 25 }}
            placeholder="One thing, in a few words…"
            value={log.top[0].t}
            accessibilityLabel="The one thing that mattered today"
            onChangeText={(v) => upd((d) => { d.top[0].t = v; })}
          />
          <T v="small" mute>{log.top[0].t.trim() ? 'Saved.' : 'Saves as you type.'}</T>
        </Section>
      ) : null}

      {!isToday ? (
        <Row style={{ justifyContent: 'space-between', paddingTop: 6 }}>
          <LinkBtn title={`‹ ${weekdayName(addDays(day, -1))}`} label={`Previous day, ${fmtDay(addDays(day, -1))}`} onPress={() => setDay(addDays(day, -1))} />
          {nextEmpty ? (
            <LinkBtn title={`Next empty: ${weekdayName(nextEmpty)} →`} onPress={() => setDay(nextEmpty)} />
          ) : (
            <LinkBtn title="Back to today →" onPress={() => setDay(t)} />
          )}
        </Row>
      ) : null}

      {isToday ? <BackupNudge /> : null}

      <Btn kind="ghost" title="Customise Today" onPress={() => open('Customise')} style={{ alignSelf: 'center', marginTop: 8 }} />
    </Screen>
  );
}
