// "Your year at a glance": every day (or week) of the year in colour, by habits, one habit,
// energy, a daily target, or days you logged anything. Lives on the Week tab (Week | Year).
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { areaColorOf, F, mix, onColor, ramp, useTheme } from '../theme';
import { useNav, useStore } from '../store';
import { useBilling } from '../billing';
import { Card, DateNav, MAX_GROW, Dot, LinkBtn, Locked, ProgressBar, Row, Seg, T, Tick } from '../components';
import {
  active, addDays, byKey, colourOptions, DAY_LETTER, firstLoggedDay, fmtDay, fmtShort, fmtWeek, getDay, goalPace, goalStatus, habitsFor,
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
  if (c.state === 'f') return { ...base, backgroundColor: mix(colours[0], th.bg, th.dark ? 0.72 : 0.6) };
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
          {big ? (
            <Text allowFontScaling={false} style={{ fontFamily: F.sans, fontSize: 12, color: c.state === 'b' ? th.mute : c.state !== 'f' && c.lvl > 0 ? onColor(colours[c.lvl]) : th.ink }}>{i + 1}</Text>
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
      <Text maxFontSizeMultiplier={big ? MAX_GROW : 1.1} style={{ fontFamily: F.sansMed, fontSize: big ? 14 : 12, color: current ? th.ink : th.mute, height: big ? 22 : 18, marginBottom: 4 }}>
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
  // One quiet line: the summary above says what the colours mean.
  const items = (weekly ? WEEK_LEGENDS : LEGENDS)[kind] || LEGENDS.habits;
  const sw = (lvl) => <View key={lvl} style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: colours[lvl] }} />;
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
      <T v="small" style={{ marginRight: 2 }}>{items[0][1]}</T>
      {items.map(([lvl]) => sw(lvl))}
      <T v="small" style={{ marginLeft: 2 }}>{items[items.length - 1][1]}</T>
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
  const habits = habitsFor(set, days, d);
  const prev = addDays(d, -1);
  const next = addDays(d, 1);
  const canPrev = prev >= first && prev.startsWith(`${year}-`);
  const canNext = next <= t && next.startsWith(`${year}-`);
  const label = d === t ? `Today · ${fmtDay(d)}` : d === addDays(t, -1) ? `Yesterday · ${fmtDay(d)}` : fmtDay(d);
  const parts = [];
  if (habits.length) parts.push(`Habits ${habits.filter((h) => log.h[h.id]).length} of ${habits.length}`);
  if (log.en != null) parts.push(`Energy ${log.en}`);
  set.trackers.forEach((tr) => {
    const v = log.tr[tr.id] || 0;
    if (v > 0) parts.push(`${tr.name} ${thousands(v)}`);
  });
  const dueGoals = set.sample ? [] : set.goals.filter((g) => g.due === d);
  const empty = !active(log) && !set.trackers.some((tr) => log.tr[tr.id] > 0);
  return (
    <View style={{ borderTopWidth: 0.5, borderTopColor: th.line, paddingTop: 10, gap: 6 }} accessibilityLiveRegion="polite">
      <DateNav label={label} onPrev={canPrev ? () => onMove(prev) : null} onNext={canNext ? () => onMove(next) : null} />
      {empty ? (
        <T v="small">Nothing logged this day.</T>
      ) : (
        <>
          <T v="small" c={th.ink}>{parts.join(' · ')}</T>
          {habits.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4 }}>
              {habits.map((h) => (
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
          <Text maxFontSizeMultiplier={1.1} style={{ width: 30, fontFamily: F.sansMed, fontSize: 12, color: th.mute }}>{MONTHS[m]}</Text>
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

  const arrow = (dir, on, go) => (
    <Pressable onPress={on ? go : undefined} disabled={!on} accessibilityRole="button" accessibilityState={{ disabled: !on }}
      accessibilityLabel={dir < 0 ? 'Previous year' : 'Next year'} hitSlop={8}
      style={{ width: 32, height: 44, alignItems: 'center', justifyContent: 'center', opacity: on ? 1 : 0.25 }}>
      <Text style={{ fontFamily: F.sans, fontSize: 22, color: th.ink }}>{dir < 0 ? '‹' : '›'}</Text>
    </Pressable>
  );
  return (
    <>
      <View style={{ gap: 10 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          {premium ? (
            <Row gap={0}>
              {arrow(-1, year > firstYear, () => { setSel(null); setYearShown(year - 1); })}
              <Text accessibilityRole="header" style={{ fontFamily: F.serif, fontSize: 24, color: th.ink, minWidth: 64, textAlign: 'center', fontVariant: ['lining-nums'] }}>{year}</Text>
              {arrow(1, year < maxYear, () => { setSel(null); setYearShown(year + 1); })}
            </Row>
          ) : null}
          {premium ? (
            <Seg small label="Show days or weeks" options={[{ value: 'days', label: 'Days' }, { value: 'weeks', label: 'Weeks' }]} value={view} onChange={(v) => { setSel(null); setYearView(v); }} style={{ width: 136 }} />
          ) : null}
        </Row>
        {premium && year !== calYear ? <LinkBtn title="Back to this year" onPress={() => { setSel(null); setYearShown(null); }} /> : null}
        <View>
          <ColourBy options={options} value={by} onChange={(o) => { setYearBy({ kind: o.kind, id: o.id }); }} premium={premium} openPaywall={openPaywall} />
          <T v="small">{premium ? model.summary : monthSummary()}</T>
        </View>
        {by.kind === 'habits' && !set.habits.length ? <LinkBtn title="Add a habit →" onPress={() => open('Edit')} /> : null}
        <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ paddingTop: 4 }}>{grid}</View>
        <Legend kind={by.kind} weekly={view === 'weeks'} colours={colours} />
        {!premium ? dayPanel : null}
      </View>
      {!premium ? (
        <View style={{ paddingTop: 12 }}>
          <Locked text="See every day and week of your year in colour, by habit, energy or steps." reason="See your whole year in colour." />
        </View>
      ) : null}
    </>
  );
}
