// "Your year at a glance": every day (or week) of the year in colour, by habits, one habit,
// energy, a daily target, or days you logged anything. Lives on the Week tab (Week | Year).
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { areaColorOf, F, ramp, useTheme } from '../theme';
import { useNav, useStore } from '../store';
import { useBilling } from '../billing';
import { Card, DateNav, Dot, LinkBtn, Locked, ProgressBar, Row, Seg, T, Tick } from '../components';
import {
  addDays, byKey, colourOptions, DAY_LETTER, firstLoggedDay, fmtDay, fmtShort, fmtWeek, getDay, goalPace, goalStatus,
  LEGENDS, MONTHS, parse, pct, thousands, today, tracker, WEEK_LEGENDS, yearModel, yearWeekModel,
} from '../utils';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad = (n) => String(n).padStart(2, '0');
const dayIso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const monthLen = (y, m) => new Date(y, m + 1, 0).getDate();
const offsetOf = (y, m) => (new Date(y, m, 1).getDay() + 6) % 7; // Monday first

function cellStyle(c, colours, th, { isSel, isToday, size, radius }) {
  const base = { width: size, height: size, borderRadius: radius };
  if (c.state === 'b') return base;
  if (c.state === 'f') return { ...base, borderWidth: 1, borderColor: th.track };
  return {
    ...base,
    backgroundColor: colours[c.lvl],
    borderWidth: isSel ? 2 : isToday ? 1.5 : 0,
    borderColor: isSel ? th.deep : th.ink,
  };
}

function monthLabel(kind, name, cells) {
  let n = 0;
  let top = 0;
  let some = 0;
  cells.forEach((c) => {
    if (c.state !== 'p' && !(c.state === 't' && c.lvl > 0)) return;
    n += 1;
    if (c.lvl === 4) top += 1;
    else if (c.lvl > 0) some += 1;
  });
  if (!n) return `${name}: ${cells.some((c) => c.state === 'f') ? 'still to come' : 'before you started'}.`;
  const of = `of ${n} ${n === 1 ? 'day' : 'days'}`;
  const dd = (k) => `${k} ${k === 1 ? 'day' : 'days'}`;
  if (kind === 'habits') return `${name}: all habits done on ${dd(top)}, some on ${some}, ${of} so far.`;
  if (kind === 'habit') return `${name}: done on ${top} ${of}.`;
  if (kind === 'energy') return `${name}: energy logged on ${top + some} ${of}.`;
  if (kind === 'tracker') return `${name}: goal met on ${top} ${of}.`;
  return `${name}: something logged on ${top} ${of}.`;
}

// One month. Small in the year grid (one accessible element per month), large for the free month.
const MonthBlock = React.memo(function MonthBlock({ year, m, pitch, model, colours, sel, onSelect, big, due, kind, t }) {
  const th = useTheme();
  const len = monthLen(year, m);
  const off = offsetOf(year, m);
  const size = pitch - (big ? 6 : 2);
  const radius = big ? 8 : 2.5;
  const dates = Array.from({ length: len }, (_, i) => dayIso(year, m, i + 1));
  const cells = dates.map((d) => model.cells[d]);
  const pickable = (d) => {
    const c = model.cells[d];
    return c && (c.state === 'p' || c.state === 't');
  };
  const slots = [];
  for (let i = 0; i < off; i++) slots.push(<View key={`o${i}`} style={{ width: pitch, height: pitch }} />);
  dates.forEach((d, i) => {
    const c = cells[i];
    const isSel = sel === d;
    const isToday = d === t;
    slots.push(
      <Pressable
        key={d}
        accessible={big}
        focusable={big}
        accessibilityRole={big ? 'button' : undefined}
        accessibilityLabel={big ? `${fmtDay(d)}${c.state === 'f' ? ', still to come' : ''}` : undefined}
        disabled={!pickable(d)}
        onPress={() => onSelect(isSel ? null : d)}
        style={{ width: pitch, height: pitch, alignItems: 'center', justifyContent: 'center' }}
      >
        <View style={[cellStyle(c, colours, th, { isSel, isToday, size, radius }), { alignItems: 'center', justifyContent: 'center' }]}>
          {big && c.state !== 'b' ? (
            <Text allowFontScaling={false} style={{ fontFamily: F.sans, fontSize: 12, color: c.state !== 'f' && c.lvl >= 3 ? th.bg : th.ink }}>{i + 1}</Text>
          ) : null}
          {!big && due && due.has(d) ? <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: th.ink }} /> : null}
        </View>
      </Pressable>
    );
  });
  const current = t.slice(0, 7) === `${year}-${pad(m + 1)}`;
  const focusDay = current ? t : dates.find(pickable);
  return (
    <View
      accessible={!big}
      accessibilityRole={big ? undefined : 'button'}
      accessibilityLabel={big ? undefined : monthLabel(kind, MONTH_NAMES[m], cells)}
      accessibilityHint={big ? undefined : 'Shows the days of this month one by one.'}
      accessibilityActions={big ? undefined : [{ name: 'activate' }]}
      onAccessibilityAction={big ? undefined : () => focusDay && onSelect(focusDay)}
      style={{ width: pitch * 7 }}
    >
      <Text style={{ fontFamily: F.sansMed, fontSize: big ? 14 : 12, color: current ? th.ink : th.mute, height: big ? 22 : 18, marginBottom: 4 }}>
        {big ? `${MONTH_NAMES[m]} ${year}` : MONTHS[m]}
      </Text>
      {big ? (
        <View style={{ flexDirection: 'row' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {DAY_LETTER.map((l, i) => (
            <Text key={i} style={{ width: pitch, textAlign: 'center', fontFamily: F.sans, fontSize: 12, color: th.mute, marginBottom: 4 }}>{l}</Text>
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{slots}</View>
    </View>
  );
});

function Legend({ kind, weekly, colours }) {
  const th = useTheme();
  const items = (weekly ? WEEK_LEGENDS : LEGENDS)[kind] || LEGENDS.habits;
  const sw = (style) => <View style={[{ width: 10, height: 10, borderRadius: 2 }, style]} />;
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 }}>
      {items.map(([lvl, label]) => (
        <Row key={label} gap={6}>{sw({ backgroundColor: colours[lvl] })}<T v="small">{label}</T></Row>
      ))}
      <Row gap={6}>{sw({ borderWidth: 1, borderColor: th.track })}<T v="small">Still to come</T></Row>
      {!weekly ? <Row gap={6}>{sw({ backgroundColor: colours[0], borderWidth: 1.5, borderColor: th.ink })}<T v="small">Today</T></Row> : null}
    </View>
  );
}

function ColourBy({ options, value, onChange, premium, openPaywall }) {
  const th = useTheme();
  const [openList, setOpenList] = useState(false);
  const groups = ['Habits', 'Daily'];
  return (
    <View>
      <Pressable
        onPress={() => setOpenList(!openList)}
        accessibilityRole="button"
        accessibilityState={{ expanded: openList }}
        accessibilityLabel={`Colour by: ${value.label}`}
        style={{ minHeight: 44, justifyContent: 'center' }}
      >
        <Text numberOfLines={1} style={{ fontFamily: F.sansMed, fontSize: 14, color: th.deep }}>Colour by: {value.label} {openList ? '▴' : '▾'}</Text>
      </Pressable>
      {openList ? (
        <View accessibilityRole="radiogroup" style={{ paddingBottom: 6 }}>
          {groups.map((g) => (
            <View key={g}>
              <T v="small" style={{ paddingTop: 6 }}>{g}</T>
              {options.filter((o) => o.group === g).map((o) => {
                const on = byKey(o) === byKey(value);
                const locked = !premium && o.kind !== 'habits';
                return (
                  <Pressable
                    key={byKey(o)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    aria-checked={on}
                    accessibilityLabel={locked ? `${o.label}, Premium` : o.label}
                    onPress={() => {
                      if (locked) return openPaywall('See your year by any habit, energy or steps.');
                      onChange(o);
                      setOpenList(false);
                    }}
                    style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                  >
                    <T style={{ flex: 1 }} c={locked ? th.mute : th.ink} numberOfLines={1}>{o.label}</T>
                    {locked ? <T v="small">Premium</T> : on ? <Text style={{ color: th.deep, fontSize: 16 }}>✓</Text> : null}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function DayPanel({ d, set, days, first, t, onMove, onOpen, year }) {
  const th = useTheme();
  const log = getDay(days, d);
  const prev = addDays(d, -1);
  const next = addDays(d, 1);
  const canPrev = prev >= first && prev.startsWith(`${year}-`);
  const canNext = next <= t && next.startsWith(`${year}-`);
  const label = d === t ? `Today · ${fmtDay(d)}` : d === addDays(t, -1) ? `Yesterday · ${fmtDay(d)}` : fmtDay(d);
  const parts = [];
  if (set.habits.length) parts.push(`Habits ${set.habits.filter((h) => log.h[h.id]).length} of ${set.habits.length}`);
  if (log.en != null) parts.push(`Energy ${log.en}`);
  set.trackers.forEach((tr) => {
    const v = log.tr[tr.id] || 0;
    if (v > 0) parts.push(`${tr.name} ${thousands(v)}`);
  });
  const dueGoals = set.sample ? [] : set.goals.filter((g) => g.due === d);
  const empty = !Object.values(log.h).some(Boolean) && !Object.values(log.tr).some((v) => v > 0) && log.en == null && !log.top[0].t.trim() && !log.jr.trim() && !log.gr.trim() && !Object.values(log.calm).some(Boolean) && !Object.keys(log.ar).length;
  return (
    <View style={{ borderTopWidth: 0.5, borderTopColor: th.line, paddingTop: 10, gap: 6 }} accessibilityLiveRegion="polite">
      <DateNav label={label} onPrev={canPrev ? () => onMove(prev) : null} onNext={canNext ? () => onMove(next) : null} />
      {empty ? (
        <T v="small">Nothing logged this day.</T>
      ) : (
        <>
          <T v="small" c={th.ink}>{parts.join(' · ')}</T>
          {set.habits.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4 }}>
              {set.habits.map((h) => (
                <Row key={h.id} gap={6}>
                  <Tick on={!!log.h[h.id]} size={14} />
                  <T v="small">{h.name}</T>
                </Row>
              ))}
            </View>
          ) : null}
        </>
      )}
      {dueGoals.map((g) => <T key={g.id} v="small">Due: {g.title}</T>)}
      <LinkBtn title={empty ? 'Fill it in →' : 'Open this day →'} onPress={() => onOpen(d)} />
    </View>
  );
}

function WeeksGrid({ rows, colours, sel, onSelect, after }) {
  const th = useTheme();
  return (
    <View style={{ gap: 8 }}>
      {rows.map((r, m) => (
        <React.Fragment key={m}>
        <Row gap={8}>
          <Text style={{ width: 30, fontFamily: F.sansMed, fontSize: 12, color: th.mute }}>{MONTHS[m]}</Text>
          {Array.from({ length: 5 }, (_, i) => {
            const w = r[i];
            if (!w) return <View key={i} style={{ flex: 1, maxWidth: 56 }} />;
            const isSel = sel === w.mon;
            const c = { state: w.state, lvl: w.lvl };
            const disabled = w.state !== 'p';
            return (
              <Pressable
                key={w.mon}
                disabled={disabled}
                onPress={() => onSelect(isSel ? null : w.mon)}
                accessibilityRole="button"
                accessibilityState={{ disabled, selected: isSel }}
                accessibilityLabel={`Week of ${fmtShort(w.mon)}: ${w.state === 'f' ? 'still to come' : w.state === 'b' ? 'before you started' : w.text}`}
                hitSlop={{ top: 7, bottom: 7 }}
                style={[{ flex: 1, maxWidth: 56, height: 30 }, cellStyle(c, colours, th, { isSel, isToday: false, size: undefined, radius: 6 }), { width: undefined, height: 30 }]}
              />
            );
          })}
        </Row>
        {after(m)}
        </React.Fragment>
      ))}
    </View>
  );
}

function GoalsYear({ set }) {
  const th = useTheme();
  const { setTab } = useNav();
  if (set.sample || !set.goals.length) return null;
  const t = today();
  return (
    <Card>
      <T v="h3">Goals this year</T>
      <T v="small">Goals keep one running total, so they show as progress, not as coloured days.</T>
      {set.goals.map((g) => {
        const col = areaColorOf(set, g.area, th);
        const pace = goalPace(g, set.year, t);
        return (
          <Pressable key={g.id} onPress={() => setTab('Goals')} accessibilityRole="button"
            accessibilityLabel={`${g.title}: ${thousands(g.cur)} of ${thousands(g.target)} ${g.unit}. ${goalStatus(g, set.year, t)}.`}
            style={{ gap: 6, paddingVertical: 4 }}>
            <Row gap={8}>
              <Dot color={col} size={8} />
              <T v="med" style={{ flex: 1 }} numberOfLines={1}>{g.title}</T>
              <T v="small">{thousands(g.cur)} of {thousands(g.target)} {g.unit}</T>
            </Row>
            <View>
              <ProgressBar value={pct(g)} color={col} />
              <View style={{ position: 'absolute', left: `${pace * 100}%`, top: -3, width: 2, height: 10, backgroundColor: th.ink }} />
            </View>
            <T v="small">{goalStatus(g, set.year, t)} · due {fmtShort(g.due)}</T>
          </Pressable>
        );
      })}
      <T v="small">The small mark shows an even pace from 1 January to the due date.</T>
    </Card>
  );
}

export default function YearView() {
  const th = useTheme();
  const { set, days } = useStore();
  const { premium } = useBilling();
  const { yearBy, setYearBy, yearView, setYearView, yearShown, setYearShown, setDay, setTab, setWeek, setWeekMode, openPaywall, open } = useNav();
  const [w, setW] = useState(0);
  const [sel, setSel] = useState(null);
  const t = today();
  const calYear = Number(t.slice(0, 4));
  const firstKey = useMemo(() => firstLoggedDay(days), [days]);
  const firstYear = firstKey ? Math.min(Number(firstKey.slice(0, 4)), calYear) : calYear;
  const maxYear = Math.max(calYear, set.year);
  const year = premium && yearShown ? Math.min(maxYear, Math.max(firstYear, yearShown)) : calYear;
  const options = useMemo(() => colourOptions(set, days, year), [set, days, year]);
  let by = options.find((o) => byKey(o) === byKey(yearBy)) || options[0];
  if (!premium) by = options[0];
  const view = premium ? yearView : 'days';
  const model = useMemo(() => yearModel(set, days, year, by, t), [set, days, year, byKey(by), t]);
  const rows = useMemo(() => (view === 'weeks' ? yearWeekModel(set, days, year, by, t) : null), [set, days, year, byKey(by), view, t]);
  const habit = by.kind === 'habit' ? set.habits.find((h) => h.id === by.id) : null;
  const colours = useMemo(() => ramp(th, habit ? areaColorOf(set, habit.area, th) : th.rose), [th, habit && habit.area, set.areas]);
  const due = useMemo(() => new Set(set.sample ? [] : set.goals.map((g) => g.due)), [set.goals, set.sample]);
  const openDay = (d) => { setDay(d); setTab('Today'); };
  const selDay = sel && view === 'days' && model.cells[sel] ? sel : null;
  const allWeeks = rows ? rows.flat() : [];
  const selWeek = sel && view === 'weeks' ? allWeeks.find((x) => x.mon === sel) : null;
  const pickWeeks = allWeeks.filter((x) => x.state === 'p');
  const wi = selWeek ? pickWeeks.findIndex((x) => x.mon === selWeek.mon) : -1;
  const dayPanel = selDay ? (
    <DayPanel d={selDay} set={set} days={days} first={model.first} t={t} year={year} onMove={setSel} onOpen={openDay} />
  ) : null;
  const weekPanel = selWeek ? (
    <View style={{ borderTopWidth: 0.5, borderTopColor: th.line, borderBottomWidth: 0.5, borderBottomColor: th.line, paddingVertical: 10, gap: 6 }} accessibilityLiveRegion="polite">
      <DateNav
        label={fmtWeek(selWeek.mon)}
        unit="week"
        onPrev={wi > 0 ? () => setSel(pickWeeks[wi - 1].mon) : null}
        onNext={wi >= 0 && wi < pickWeeks.length - 1 ? () => setSel(pickWeeks[wi + 1].mon) : null}
      />
      <T v="small" c={th.ink}>{selWeek.text.charAt(0).toUpperCase() + selWeek.text.slice(1)}</T>
      <LinkBtn title="Open this week →" onPress={() => { setWeek(selWeek.mon); setWeekMode('week'); }} />
    </View>
  ) : null;
  // Free: the summary is about this month only.
  const monthSummary = () => {
    const pre = `${calYear}-${String(parse(t).getMonth() + 1).padStart(2, '0')}-`;
    const cs = Object.keys(model.cells).filter((d) => d.startsWith(pre)).map((d) => model.cells[d]).filter((c) => c.state === 'p' || (c.state === 't' && c.lvl > 0));
    if (!set.habits.length) return model.summary;
    if (!cs.length) return 'This month fills in as you tick your habits.';
    const all = cs.filter((c) => c.lvl === 4).length;
    const some = cs.filter((c) => c.lvl > 0 && c.lvl < 4).length;
    return `This month: all habits done on ${all} ${all === 1 ? 'day' : 'days'}, some on ${some}.`;
  };

  // Always three months across; cells shrink a little on small phones.
  const gap = w && w < 320 ? 10 : 16;
  const mw = w ? (w - gap * 2) / 3 : 0;
  const pitch = Math.max(9, Math.min(20, Math.floor(mw / 7)));

  const thisMonth = parse(t).getMonth();
  const grid = !w ? null : !premium ? (
    <MonthBlock year={calYear} m={thisMonth} pitch={Math.floor(w / 7)} model={model} colours={colours} sel={selDay} onSelect={setSel} big kind={by.kind} t={t} />
  ) : view === 'days' ? (
    // Three months per row; a tapped day's details open right under its row.
    <View style={{ gap: 14 }}>
      {[0, 1, 2, 3].map((r) => (
        <React.Fragment key={r}>
          <View style={{ flexDirection: 'row', columnGap: gap }}>
            {[0, 1, 2].map((c) => {
              const m = r * 3 + c;
              return <MonthBlock key={m} year={year} m={m} pitch={pitch} model={model} colours={colours} sel={selDay} onSelect={setSel} due={due} kind={by.kind} t={t} />;
            })}
          </View>
          {selDay && Math.floor(parse(selDay).getMonth() / 3) === r ? dayPanel : null}
        </React.Fragment>
      ))}
    </View>
  ) : (
    <WeeksGrid rows={rows} colours={colours} sel={sel} onSelect={setSel} after={(m) => (selWeek && rows[m].some((x) => x.mon === selWeek.mon) ? weekPanel : null)} />
  );

  return (
    <>
      {premium ? (
        <DateNav
          label={String(year)}
          unit="year"
          onPrev={year > firstYear ? () => { setSel(null); setYearShown(year - 1); } : null}
          onNext={year < maxYear ? () => { setSel(null); setYearShown(year + 1); } : null}
          backLabel="Back to this year"
          onBack={year === calYear ? null : () => { setSel(null); setYearShown(null); }}
        />
      ) : null}
      <Card>
        <T v="h3">{premium ? 'Your year at a glance' : 'This month at a glance'}</T>
        {premium ? (
          <Seg small label="Show days or weeks" options={[{ value: 'days', label: 'Days' }, { value: 'weeks', label: 'Weeks' }]} value={view} onChange={(v) => { setSel(null); setYearView(v); }} style={{ width: 150 }} />
        ) : null}
        <ColourBy options={options} value={by} onChange={(o) => { setYearBy({ kind: o.kind, id: o.id }); }} premium={premium} openPaywall={openPaywall} />
        <T v="small" c={th.ink}>{premium ? model.summary : monthSummary()}</T>
        {by.kind === 'habits' && !set.habits.length ? <LinkBtn title="Add a habit →" onPress={() => open('Edit')} /> : null}
        <Legend kind={by.kind} weekly={view === 'weeks'} colours={colours} />
        <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>{grid}</View>
        {!premium ? dayPanel : null}
        {premium ? <T v="small">Tap a {view === 'days' ? 'day' : 'week'} to see it.{view === 'days' ? ` Weeks start on Monday.${due.size ? ' A dot marks a goal’s due date.' : ''}` : ''}</T> : <T v="small">Tap a day to see it.</T>}
        {!premium ? (
          <Locked text="See every day and week of your year in colour, by habit, energy or steps." reason="See your whole year in colour." />
        ) : null}
      </Card>
      {premium && year === set.year ? <GoalsYear set={set} /> : null}
      {premium && year !== set.year && !set.sample && set.goals.length ? <T v="small" style={{ textAlign: 'center' }}>Goals are kept for your current plan year.</T> : null}
    </>
  );
}
