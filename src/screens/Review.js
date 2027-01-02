import React from 'react';
import { Text, View } from 'react-native';
import { areaColorOf, F, useTheme } from '../theme';
import { useNav, useStore } from '../store';
import { useBilling } from '../billing';
import { Bars, Btn, Card, Dot, Input, LinkBtn, Locked, ProgressBar, Row, Screen, T } from '../components';
import { keepYear, MONTHS, MOODS, nextPlanYear, REVIEW_OPENS, REVIEW_QUESTIONS, reviewOpen, thousands, today, yearInfo, yearStats } from '../utils';

function Num({ n, label }) {
  const th = useTheme();
  return (
    <View style={{ width: '50%', paddingVertical: 12, paddingRight: 12 }}>
      <Text style={{ fontFamily: F.serif, fontSize: 34, lineHeight: 38, color: th.ink, fontVariant: ['lining-nums'] }}>{n}</Text>
      <T v="small">{label}</T>
    </View>
  );
}

const big = (n) => (n >= 1e6 ? `${Math.round(n / 1e5) / 10}M` : thousands(Math.round(n)));

// What was planned for a year that has ended: its statement, the visions and each goal's milestones.
function YearPlan({ year, r }) {
  const th = useTheme();
  const goals = (r.goals || []).filter((g) => (g.ms || []).some((m) => m.t && m.t.trim()));
  if (!(r.statement || '').trim() && !(r.vision || []).length && !goals.length) return null;
  const list = (g, d) => g.ms.filter((m) => !!m.d === d && m.t && m.t.trim()).map((m) => m.t.trim()).join(', ');
  return (
    <Card>
      <T v="h3">What you planned for {year}</T>
      {(r.statement || '').trim() ? <Text style={{ fontFamily: F.serifItalic, fontSize: 19, lineHeight: 26, color: th.ink }}>{r.statement.trim()}</Text> : null}
      {(r.vision || []).map((v) => (
        <View key={v.id} style={{ gap: 2 }}>
          {v.name ? <T v="med">{v.name}</T> : null}
          <T mute>{v.t.trim()}</T>
        </View>
      ))}
      {goals.map((g, i) => (
        <View key={i} style={{ gap: 2 }}>
          <T v="med">{g.title}</T>
          {list(g, true) ? <T v="small">Milestones reached: {list(g, true)}</T> : null}
          {list(g, false) ? <T v="small">Not reached: {list(g, false)}</T> : null}
        </View>
      ))}
    </Card>
  );
}

// A look back at the plan year: numbers, then private reflection questions.
// The answers stay on the phone with the journal and are never sent to the coaches.
export default function Review() {
  const th = useTheme();
  const { set, days, updateSet } = useStore();
  const { premium } = useBilling();
  const { setWelcomeNewYear, reviewYear } = useNav();
  // A past year opens as it ended; otherwise it's the plan year.
  const year = reviewYear && reviewYear < set.year ? reviewYear : set.year;
  const past = year < set.year;
  const st = yearStats(set, days, year);
  const info = yearInfo(year);
  const r = set.reviews[year] || { answers: {}, word: '', done: false };
  const over = past || reviewOpen(set);
  const word = (past ? r.planWord || '' : set.word).trim();
  const goals = past ? r.goals || [] : set.goals;
  const edit = (fn) =>
    updateSet((s) => {
      const cur = s.reviews[year] || { answers: {}, word: '', snooze: null, done: false, goals: [], planWord: '' };
      fn(cur);
      s.reviews[year] = cur;
    });
  // Reached before it opens (say, from an old link): say when it opens instead.
  if (!over) {
    return (
      <Screen>
        <View style={{ gap: 10, paddingTop: 12 }}>
          <T v="hero">{year} in review</T>
          <T mute>Your year review opens on {REVIEW_OPENS.label}, when there’s a year to look back on. Until then, keep living it.</T>
        </View>
      </Screen>
    );
  }
  const finish = () =>
    updateSet((s) => {
      keepYear(s);
      s.reviews[year].done = true;
    });
  // A past year shows the habits it ended with; one kept before they were saved shows those that were ticked.
  const kept = past && r.habits && r.habits.length ? r.habits : null;
  const habitRows = (kept || set.habits)
    .map((h) => ({ h, n: st.habits[h.id] || 0 }))
    .filter(({ n }) => !past || kept || n > 0)
    .sort((a, b) => b.n - a.n);
  const maxMonth = Math.max(1, ...st.months.map((m) => m.active));
  const nextYear = past ? year + 1 : nextPlanYear(set);

  return (
    <Screen>
      <View style={{ gap: 8, paddingBottom: 20 }}>
        <Text accessibilityRole="header" style={{ fontFamily: F.serif, fontSize: 40, lineHeight: 44, color: th.ink, fontVariant: ['lining-nums'] }}>
          {year} <Text style={{ fontFamily: F.serifItalic, color: th.deep }}>in review</Text>
        </Text>
        <T mute>
          {word ? `Your year of ${word}. ` : ''}
          {info.before ? `${year} hasn’t started yet, so this fills in as you go.` : past ? 'Here’s how it went.' : over ? 'Take ten quiet minutes to look back.' : `So far: day ${info.dayN} of ${info.len}.`}
        </T>
      </View>

      <Card>
        <T v="h3">Your year in numbers</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          <Num n={st.active} label={st.active === 1 ? 'day you showed up' : 'days you showed up'} />
          <Num n={thousands(st.ticks)} label="habits ticked" />
          <Num n={st.bestStreak} label="longest streak, in days" />
          <Num n={`${st.goalsDone} of ${st.goals}`} label="goals reached" />
          <Num n={big(st.water)} label="litres of water" />
          {(set.trackers.find((t) => t.id === 'reading') || {}).on !== false || st.reading > 0 ? <Num n={big(st.reading)} label="pages read" /> : null}
          <Num n={big(st.steps)} label="steps" />
          <Num n={st.journal} label={st.journal === 1 ? 'journal entry' : 'journal entries'} />
        </View>
      </Card>

      {premium ? (
        <>
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="h3">Month by month</T>
              {st.bestMonth ? <T v="small">Best: {st.bestMonth}</T> : null}
            </Row>
            <Bars
              values={st.months.map((m) => m.active / maxMonth)}
              labels={MONTHS.map((m) => m[0])}
              highlight={st.bestMonth ? MONTHS.indexOf(st.bestMonth) : -1}
              height={80}
              summary={`Days with something logged: ${MONTHS.map((m, i) => `${m} ${st.months[i].active}`).join(', ')}`}
            />
            <T v="small">Days with something logged, each month.</T>
          </Card>
          <Card>
            <T v="h3">Your habits</T>
            {habitRows.length === 0 ? <T v="empty">No habits this year.</T> : null}
            {habitRows.map(({ h, n }) => {
              const col = areaColorOf(set, h.area, th);
              return (
                <View key={h.id} style={{ gap: 6 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Row gap={8} style={{ flex: 1 }}><Dot color={col} size={6} /><T numberOfLines={1} style={{ flexShrink: 1 }}>{h.name}</T></Row>
                    <T v="small">{n} {n === 1 ? 'day' : 'days'}</T>
                  </Row>
                  <ProgressBar value={info.dayN ? n / info.dayN : 0} color={col} />
                </View>
              );
            })}
          </Card>
          <Card>
            <T v="h3">How it felt</T>
            <T mute>
              {st.energy != null ? `Average energy ${Math.round(st.energy * 10) / 10} out of 10. ` : ''}
              {st.checkins ? `${st.checkins} weekly ${st.checkins === 1 ? 'check-in' : 'check-ins'}; most often “${MOODS[st.moods.indexOf(Math.max(...st.moods))]}”.` : 'No weekly check-ins yet.'}
            </T>
            {st.goals ? (
              <View style={{ gap: 6 }}>
                {goals.map((g, i) => (
                  <Row key={g.id || i} style={{ justifyContent: 'space-between' }}>
                    <T numberOfLines={1} style={{ flex: 1 }}>{g.title}</T>
                    <T v="small" c={g.cur >= g.target ? th.deep : th.mute}>{g.cur >= g.target ? 'Done' : `${thousands(g.cur)} of ${thousands(g.target)}`}</T>
                  </Row>
                ))}
              </View>
            ) : null}
          </Card>
        </>
      ) : (
        <Card>
          <Locked text="Month by month, every habit, your energy and moods across the year." reason="See your whole year in detail with Premium." />
        </Card>
      )}

      <Card>
        <View style={{ gap: 4 }}>
          <T v="h3">Reflect</T>
          <T v="small">Private, like your journal: never sent to a coach, and locked in your backup.</T>
        </View>
        {REVIEW_QUESTIONS.map((q) => (
          <View key={q.id} style={{ gap: 6 }}>
            <T>{q.id === 'carry' ? `What do you want to carry into ${nextYear}?` : q.id === 'leave' ? `What will you leave behind in ${year}?` : q.q}</T>
            <Input
              multiline
              accessibilityLabel={q.q}
              placeholder="Write a few lines…"
              value={r.answers[q.id] || ''}
              onChangeText={(v) => edit((c) => { c.answers[q.id] = v; })}
            />
          </View>
        ))}
        <View style={{ gap: 6 }}>
          <T>{year} in one word</T>
          <Input big style={{ color: th.deep, fontFamily: F.serifItalic }} placeholder="e.g. Growth" value={r.word} onChangeText={(v) => edit((c) => { c.word = v; })} accessibilityLabel={`${year} in one word`} />
        </View>
      </Card>

      {past ? <YearPlan year={year} r={r} /> : null}

      {past ? null : <Card>
        {r.done ? (
          <>
            <T v="h3">Ready for {nextYear}?</T>
            <T mute>Choose a new word, keep the habits that worked and carry over unfinished goals. Your {year} data stays.</T>
            <Btn kind="fill" title={`Plan ${nextYear}`} onPress={() => setWelcomeNewYear(true)} style={{ alignSelf: 'flex-start' }} textStyle={{ fontFamily: F.sansBold }} />
          </>
        ) : (
          <>
            <T mute>Finished looking back? Mark your review done, then plan {nextYear}.</T>
            <Btn kind="fill" title="Finish my review" onPress={finish} style={{ alignSelf: 'flex-start' }} />
            {today() > `${year}-12-31` ? <LinkBtn title={`Or skip the review and plan ${nextYear} →`} onPress={() => setWelcomeNewYear(true)} color={th.mute} /> : null}
          </>
        )}
      </Card>}
    </Screen>
  );
}
