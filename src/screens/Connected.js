// Account page cards: Reminders (morning and evening), the app lock and Apple Health / Health Connect.
import React, { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { F, useTheme } from '../theme';
import { useStore } from '../store';
import { Btn, Card, Chip, LinkBtn, Notice, Row, SwitchRow, T } from '../components';
import { shiftTime, timeLabel, useReminders } from '../reminders';
import { useLock } from '../lock';
import { useWidget } from '../widget';
import { LOCK_AFTER } from '../lockRules';
import { HEALTH_NAME, HEALTH_TRACKERS, useHealth } from '../health';
import { since } from '../sync';
import { COACH_URL } from '../coach';

function TimeStepper({ h, m, onChange, label }) {
  const th = useTheme();
  const step = (by) => onChange(shiftTime(h, m, by));
  const b = (sym, by, a11y) => (
    <Pressable onPress={() => step(by)} accessibilityRole="button" accessibilityLabel={a11y} hitSlop={4}
      style={({ pressed }) => [{ width: 44, height: 40, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.4 }]}>
      <Text style={{ fontSize: 20, color: th.mute, fontFamily: F.sans }}>{sym}</Text>
    </Pressable>
  );
  return (
    <Row gap={4} style={{ paddingBottom: 6 }}>
      <T v="small" style={{ flex: 1 }}>Time</T>
      {b('−', -15, `${label} 15 minutes earlier`)}
      <Text accessibilityLiveRegion="polite" style={{ minWidth: 76, textAlign: 'center', fontFamily: F.sansMed, fontSize: 16, color: th.ink }}>{timeLabel(h, m)}</Text>
      {b('+', 15, `${label} 15 minutes later`)}
    </Row>
  );
}

export function RemindersCard() {
  const th = useTheme();
  const r = useReminders();
  if (!r || !r.settings) return null;
  const { morning, evening } = r.settings;
  return (
    <Card>
      <T v="h3">Reminders</T>
      <View style={{ borderBottomWidth: 0.5, borderBottomColor: th.line }}>
        <SwitchRow label="Morning" sub={morning.on ? `${timeLabel(morning.h, morning.m)} · one short line to start the day` : 'A gentle start to the day'}
          value={morning.on} onValueChange={(v) => r.update('morning', { on: v })} />
        {morning.on ? <TimeStepper label="Morning reminder" h={morning.h} m={morning.m} onChange={(t) => r.update('morning', t)} /> : null}
      </View>
      <View>
        <SwitchRow label="Evening" sub={evening.on ? `${timeLabel(evening.h, evening.m)} · stays quiet if today is already filled in` : 'A minute to fill in your day'}
          value={evening.on} onValueChange={(v) => r.update('evening', { on: v })} />
        {evening.on ? <TimeStepper label="Evening reminder" h={evening.h} m={evening.m} onChange={(t) => r.update('evening', t)} /> : null}
      </View>
      {r.denied === 'ask' ? (
        <>
          <Notice>Plumo may not send notifications on this phone yet.</Notice>
          <LinkBtn title="Allow notifications" onPress={r.allow} />
        </>
      ) : r.denied ? (
        <>
          <Notice>Notifications are turned off for Plumo on this phone.</Notice>
          <LinkBtn title="Open Settings →" onPress={() => Linking.openSettings()} />
        </>
      ) : null}
      {!r.available ? <T v="small">In this preview nothing is sent. Reminders work in the phone app.</T> : null}
    </Card>
  );
}

export function LockCard() {
  const l = useLock();
  const [msg, setMsg] = useState('');
  if (!l || !l.lock || !l.available) return null;
  const { on, after } = l.lock;
  const turn = async (v) => {
    setMsg('');
    const r = await l.turn(v);
    if (r === 'none') setMsg('Set a passcode or screen lock on your phone first. Plumo uses the same one.');
    else if (r === 'failed') setMsg('That didn’t work, so nothing changed. Try again.');
  };
  return (
    <Card>
      <T v="h3">App lock</T>
      <SwitchRow label="Lock Plumo" sub={on ? `Asks for ${l.name} when Plumo starts.` : `Ask for ${l.name} when Plumo starts.`} value={on} onValueChange={turn} />
      {on ? (
        <View style={{ gap: 8 }}>
          <T v="small">Ask again after time away</T>
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {LOCK_AFTER.map((m) => <Chip key={m} label={m ? `${m} minutes` : 'Only when it starts'} active={after === m} onPress={() => l.setAfter(m)} />)}
          </Row>
        </View>
      ) : null}
      {msg ? <Notice>{msg}</Notice> : null}
      {l.pretend ? <T v="small">In this preview, Unlock opens Plumo without asking. The phone app really asks.</T> : null}
    </Card>
  );
}

export function WidgetCard() {
  const w = useWidget();
  const l = useLock();
  if (!w || !w.available) return null;
  const locked = l.lock.on;
  return (
    <Card>
      <T v="h3">Home screen widget</T>
      <T v="small">Today’s habits and Don’t forget, ready to tick. To add it, hold a finger on an empty part of your home screen, then tap Edit, Add Widget and Plumo.</T>
      <SwitchRow label="Show names" sub={w.names ? (locked ? 'Anyone who sees your home screen can read them, even with the lock on.' : 'Anyone who sees your home screen can read them.') : 'The widget only shows how many are left.'} value={w.names} onValueChange={w.setNames} />
    </Card>
  );
}

// What goes to the coaches, and where. Shown once before the first message, and here to read again.
export function CoachFacts() {
  return (
    <>
      <T>Your coach gets your messages and a short summary of your plan: your word of the year, goals, habits, daily targets, energy, today’s one thing and your weekly check-in.</T>
      <T>They go through Plumo’s server to OpenAI, the company that runs the AI.</T>
      <T>Your journal, gratitude, Don’t forget list and year review are never sent.</T>
    </>
  );
}
export const NUMBERS_LABEL = 'Include steps, water, exercise, sleep and mindful minutes';

export function CoachCard() {
  const h = useHealth();
  if (!COACH_URL || !h || !h.ready || !h.asked) return null;
  return (
    <Card>
      <T v="h3">Coaches</T>
      <SwitchRow label="Let coaches see my messages and plan" sub="Needed to talk to a coach. Goes to OpenAI." value onValueChange={() => h.setAsked(false)} />
      {h.on ? null : <SwitchRow label={NUMBERS_LABEL} value={h.coach} onValueChange={h.setCoach} sub={h.coach ? 'Sent with your coach messages' : 'Kept on this phone'} />}
    </Card>
  );
}

export function HealthCard() {
  const th = useTheme();
  const h = useHealth();
  const { set, updateSet } = useStore();
  if (!h || !h.ready) return null;
  const trackers = set.trackers.filter((t) => HEALTH_TRACKERS.includes(t.id));
  const toggle = (id, v) => updateSet((s) => { const t = s.trackers.find((x) => x.id === id); if (t) t.on = v; });
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="h3">{HEALTH_NAME}</T>
        {h.on ? <T v="med" c={th.deep}>Connected</T> : null}
      </Row>
      {!h.on ? (
        <>
          <T v="small">Fill in steps, water, exercise, sleep and mindful minutes from {HEALTH_NAME}. Plumo only reads; nothing is written back.</T>
          {h.available ? (
            <Btn title={h.busy ? 'Connecting…' : `Connect ${HEALTH_NAME}`} kind="primary" onPress={h.connect} disabled={h.busy} style={{ alignSelf: 'flex-start' }} />
          ) : h.expoGo ? (
            <T v="small">This needs Plumo’s own app build. Expo Go can’t read health data.</T>
          ) : (
            <T v="small">{HEALTH_NAME} isn’t available on this phone.</T>
          )}
        </>
      ) : (
        <>
          <T v="small">
            {h.last ? `Updated ${since(h.last)}. ` : ''}When {HEALTH_NAME} has a higher number for a day, it fills in; a higher number you typed stays.
          </T>
          <T v="label">Fill in on Today</T>
          {trackers.map((t) => (
            <SwitchRow key={t.id} label={t.name} value={t.on !== false} onValueChange={(v) => toggle(t.id, v)}
              sub={t.on !== false ? null : 'Hidden from Today'} />
          ))}
          <View style={{ borderTopWidth: 0.5, borderTopColor: th.line, marginTop: 4 }}>
            <SwitchRow label="Coaches can see these numbers" value={h.coach} onValueChange={h.setCoach}
              sub={h.coach ? 'Sent with your coach messages' : 'Kept on this phone'} />
          </View>
          <Row gap={18} style={{ flexWrap: 'wrap' }}>
            <LinkBtn title={h.busy ? 'Updating…' : 'Update now'} onPress={h.refresh} />
            {!h.preview ? <LinkBtn title={`Open ${HEALTH_NAME}`} onPress={h.openSettings} color={th.mute} /> : null}
            <LinkBtn title="Disconnect" onPress={h.disconnect} color={th.mute} />
          </Row>
        </>
      )}
      {h.note ? <Notice c={th.ink}>{h.note}</Notice> : null}
      {h.preview ? <T v="small">Preview: these are made-up sample numbers, not real health data.</T> : null}
    </Card>
  );
}
