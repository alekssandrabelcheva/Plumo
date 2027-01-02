import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { areaColor, areaColorOf, F, mix, useTheme } from '../theme';
import { useNav, useStore } from '../store';
import { Bars, Card, DateNav, Dot, Input, LinkBtn, Locked, MedalRow, Ring, Row, Screen, Seg, T } from '../components';
import YearView from './Year';
import { useBilling } from '../billing';
import { FREE } from '../config';
import {
  addDays, checkinInsights, checkinWeek, DAY_LETTER, DAY_SHORT, fmtDay, fmtShort, fmtWeek, getDay, habitWeekText, monday, MOODS, mood, nid, parse, plannedInWeek, rate,
  thousands, today, weekDates, weekMedals, weekStats,
} from '../utils';

function HabitWeek({ dates, weeks }) { // weeks: habit id -> its week (see habitWeek)
  const th = useTheme();
  const { set, days, updateDay } = useStore();
  const t = today();
  if (!set.habits.length) return <T v="empty">No habits yet.</T>;
  const thisWeek = dates[0] === monday();
  const header = (
    <Row style={{ justifyContent: 'space-between' }} gap={0} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {dates.map((d, i) => (
        <View key={d} style={{ flex: 1, maxWidth: 48, alignItems: 'center' }}>
          <Text style={{ fontFamily: d === t ? F.sansMed : F.sans, fontSize: 11, color: d === t ? th.ink : th.mute }}>{DAY_LETTER[i]}</Text>
          <Text style={{ fontFamily: d === t ? F.sansMed : F.sans, fontSize: 11, color: d === t ? th.ink : th.mute }}>{parse(d).getDate()}</Text>
        </View>
      ))}
    </Row>
  );
  return [<View key="head">{header}</View>, ...set.habits.map((h) => {
    const col = areaColorOf(set, h.area, th);
    return (
      <View key={h.id} style={{ gap: 4 }}>
        <Row>
          <T style={{ flex: 1 }}>{h.name}</T>
          <T v="small">{habitWeekText(weeks[h.id], thisWeek)}</T>
        </Row>
        <Row style={{ justifyContent: 'space-between' }} gap={0}>
          {dates.map((d, i) => {
            const on = !!getDay(days, d).h[h.id];
            const future = d > t;
            const off = !on && !plannedInWeek(h, d, t); // a day it isn't planned for: a dot, which can still be ticked
            return (
              <Pressable
                key={d}
                disabled={future}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on, disabled: future }}
                accessibilityLabel={`${h.name}, ${fmtDay(d)}${off ? ', not planned' : ''}`}
                onPress={() =>
                  updateDay(d, (x) => {
                    if (x.h[h.id]) delete x.h[h.id];
                    else x.h[h.id] = true;
                  })
                }
                style={{ flex: 1, maxWidth: 48, height: 44, alignItems: 'center', justifyContent: 'center', opacity: future ? 0.3 : 1 }}
              >
                <View
                  style={{
                    width: off ? 5 : 22,
                    height: off ? 5 : 22,
                    borderRadius: 11,
                    backgroundColor: on ? col : off ? th.edge : 'transparent',
                    borderWidth: on || off ? 0 : 1,
                    borderColor: d === t ? th.ink : th.edge,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                </View>
              </Pressable>
            );
          })}
        </Row>
      </View>
    );
  })];
}

function AreaChart({ set, logs }) {
  const th = useTheme();
  const [w, setW] = useState(0);
  const h = 150;
  const padL = 16;
  const padR = 8;
  const padT = 8;
  const padB = 22;
  const x = (i) => padL + ((w - padL - padR) * i) / 6;
  const y = (v) => padT + ((h - padT - padB) * (5 - v)) / 4;
  if (!logs.some((l) => Object.keys(l.ar).length)) return <T v="empty">Rate your life areas on Today to see them here.</T>;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ gap: 10 }} accessible accessibilityRole="image"
      accessibilityLabel={`Life areas, average this week: ${set.areas.map((a) => { const v = logs.map((l) => l.ar[a.id]).filter(Boolean); return `${a.name} ${v.length ? Math.round((v.reduce((p, q) => p + q, 0) / v.length) * 10) / 10 : 'not rated'}`; }).join(', ')}`}>
      {w > 0 ? (
        <Svg width={w} height={h}>
          {[1, 3, 5].map((v) => (
            <React.Fragment key={v}>
              <Line x1={padL} x2={w - padR} y1={y(v)} y2={y(v)} stroke={th.line} strokeWidth={0.5} />
              <SvgText x={0} y={y(v) + 4} fontSize={11} fill={th.mute}>{v}</SvgText>
            </React.Fragment>
          ))}
          {DAY_SHORT.map((d, i) => (
            <SvgText key={d} x={x(i)} y={h - 4} fontSize={11} fill={th.mute} textAnchor="middle">{d[0]}</SvgText>
          ))}
          {set.areas.map((a) => {
            const col = areaColor(a.c, th);
            const pts = logs.map((l, i) => (l.ar[a.id] ? [x(i), y(l.ar[a.id])] : null));
            const segs = [];
            let cur = [];
            pts.forEach((p) => {
              if (p) cur.push(p);
              else {
                if (cur.length > 1) segs.push(cur);
                cur = [];
              }
            });
            if (cur.length > 1) segs.push(cur);
            return (
              <React.Fragment key={a.id}>
                {segs.map((s, j) => (
                  <Polyline key={j} points={s.map((p) => p.join(',')).join(' ')} fill="none" stroke={col} strokeWidth={1.5} strokeLinejoin="round" />
                ))}
                {pts.map((p, i) => (p ? <Circle key={i} cx={p[0]} cy={p[1]} r={2.5} fill={col} /> : null))}
              </React.Fragment>
            );
          })}
        </Svg>
      ) : (
        <View style={{ height: h }} />
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 }}>
        {set.areas.map((a) => (
          <Row key={a.id} gap={6}>
            <Dot color={areaColor(a.c, th)} size={6} />
            <T v="small">{a.name}</T>
          </Row>
        ))}
      </View>
    </View>
  );
}

function Checkin({ week }) {
  const th = useTheme();
  const { set, days, updateSet } = useStore();
  // Chosen once, so it doesn't jump to this week while last week's is being filled in.
  const [mon] = useState(() => (week === monday() ? checkinWeek(set, days) : week));
  const last = week === monday() && mon < week;
  const early = mon === monday() && today() <= addDays(mon, 1);
  const { open, setCoach } = useNav();
  const locked = mon > monday();
  const c = set.checkins[mon] || { mood: 0, good: '', hard: '', next: '' };
  const edit = (k, v) =>
    updateSet((s) => {
      const cur = s.checkins[mon] || { mood: 0, good: '', hard: '', next: '' };
      cur[k] = v;
      s.checkins[mon] = cur;
    });
  const hardRef = useRef(null);
  const nextRef = useRef(null);
  const ins = checkinInsights(set, days);
  const { premium } = useBilling();
  return (
    <Card>
      <T v="h3">{last ? 'How was last week?' : early ? 'How is your week going?' : mon === monday() ? 'How was your week?' : `How was the week of ${fmtShort(mon)}?`}</T>
      {locked ? (
        <T v="empty">This week hasn't happened yet.</T>
      ) : (
        <>
          <Row gap={6} style={{ justifyContent: 'space-between' }} accessibilityRole="radiogroup">
            {MOODS.map((m, i) => {
              const on = c.mood === i + 1;
              return (
                <Pressable key={m} onPress={() => edit('mood', on ? 0 : i + 1)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                  style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, borderWidth: 1, borderColor: on ? th.fill : th.edge, backgroundColor: on ? th.fill : 'transparent' }}>
                  <Text maxFontSizeMultiplier={1.15} numberOfLines={1} style={{ fontFamily: F.sansMed, fontSize: 13, color: on ? th.onRose : th.mute }}>{m}</Text>
                </Pressable>
              );
            })}
          </Row>
          <T v="small">If you use a coach, it can read your check-in to help with your week.</T>
          <Input short next={hardRef} placeholder="What went well?" value={c.good} onChangeText={(v) => edit('good', v)} />
          <Input ref={hardRef} short next={nextRef} placeholder="What was hard?" value={c.hard} onChangeText={(v) => edit('hard', v)} />
          <Input ref={nextRef} short placeholder={last ? 'One focus for this week' : 'One focus for next week'} value={c.next} onChangeText={(v) => edit('next', v)} />
        </>
      )}
      {!premium ? (
        <Locked text="Premium turns your weekly check-ins into insights: mood trends, habit changes and what your best week looked like." reason="Let your weeks talk: insights from every check-in." />
      ) : (
      <View style={{ gap: 6, paddingTop: 4 }}>
        {ins.lines.map((l, i) => <T key={i} v="label" c={th.ink}>{l}</T>)}
        <LinkBtn title="Talk it through with the Week coach →" onPress={() => { setCoach('week'); open('Coaches'); }} />
      </View>
      )}
    </Card>
  );
}

export default function Week() {
  const { set, days } = useStore();
  const { premium } = useBilling();
  const { week, setWeek, open, weekMode, setWeekMode } = useNav();
  const thisMon = monday();
  const scrollRef = useRef(null);
  // Switching Week/Year or opening a week from the year view starts at the top.
  useEffect(() => {
    if (scrollRef.current && scrollRef.current.scrollTo) scrollRef.current.scrollTo({ y: 0, animated: false });
  }, [weekMode, week]);
  // A week that hasn't started can't be shown (only reachable from an old state).
  useEffect(() => {
    if (week > thisMon) setWeek(thisMon);
  }, [week, thisMon]);
  const modeSwitch = (
    <Seg
      label="Show a week or the whole year"
      options={[{ value: 'week', label: 'Week', a11y: 'One week' }, { value: 'year', label: 'Year', a11y: 'Whole year' }]}
      value={weekMode}
      onChange={setWeekMode}
      small
      style={{ width: 200, alignSelf: 'center', marginBottom: 4 }}
    />
  );
  if (weekMode === 'year') {
    return (
      <Screen scrollRef={scrollRef}>
        {modeSwitch}
        <YearView />
      </Screen>
    );
  }
  const dates = weekDates(week);
  const logs = dates.map((d) => getDay(days, d));
  const ws = weekStats(set, days, week);
  const ens = logs.map((l) => l.en).filter((v) => v != null);
  const avg = ens.length ? ens.reduce((a, b) => a + b, 0) / ens.length : 0;

  return (
    <Screen scrollRef={scrollRef}>
      {modeSwitch}
      <DateNav
        label={fmtWeek(week)}
        onPrev={() => setWeek(addDays(week, -7))}
        unit="week"
        onNext={week < monday() ? () => setWeek(addDays(week, 7)) : null}
        backLabel="Back to this week"
        onBack={week === thisMon ? null : () => setWeek(thisMon)}
      />

      <Card>
        <Row gap={18}>
          <Ring value={rate(ws)} />
          <View style={{ flex: 1, gap: 2 }}>
            <T v="h3">{mood(rate(ws))}</T>
            <T v="small">
              {!set.habits.length
                ? 'No habits to tick yet'
                : ws.total
                  ? `${ws.done} of ${ws.total} ticks${week === thisMon ? ' so far' : ''}`
                  : week === thisMon ? 'Nothing ticked yet this week' : 'Nothing ticked that week'}{ws.best >= 0 ? ` · best day ${DAY_SHORT[ws.best]}` : ''}
            </T>
          </View>
        </Row>
      </Card>

      <Card>
        <T v="h3">Habits</T>
        <HabitWeek dates={dates} weeks={ws.habits} />
        <LinkBtn title="Add or edit habits →" onPress={() => open('Edit')} />
      </Card>

      {premium ? (
        <>
          <Card>
            <T v="h3">Medals</T>
            <MedalRow result={weekMedals(set, days, week)} />
          </Card>

          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="h3">Energy</T>
              <T v="small">{ens.length ? `Average ${Math.round(avg * 10) / 10} of 10` : ''}</T>
            </Row>
            <Bars values={logs.map((l) => (l.en || 0) / 10)} labels={DAY_SHORT.map((d) => d[0])} highlight={dates.indexOf(today())} height={60}
              summary={`Energy: ${logs.map((l, i) => `${DAY_SHORT[i]} ${l.en || 'not set'}`).join(', ')}`} />
          </Card>

          {set.areasOn !== false && set.areas.length && (set.today.areas || logs.some((l) => Object.keys(l.ar).length)) ? (
            <Card>
              <T v="h3">Life areas</T>
              <AreaChart set={set} logs={logs} />
            </Card>
          ) : null}
        </>
      ) : (
        <Card>
          <T v="h3">Week analysis</T>
          <Locked
            text="Medals, your energy across the week, and how each life area felt, day by day."
            reason="See how your weeks are really going."
          />
        </Card>
      )}

      <Checkin key={`${week} ${today()}`} week={week} />

      <LinkBtn title={`See ${today().slice(0, 4)} at a glance →`} onPress={() => setWeekMode('year')} style={{ alignSelf: 'center' }} />

    </Screen>
  );
}
