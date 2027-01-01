// Account page cards: Reminders (morning and evening) and Apple Health / Health Connect.
import React from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { F, useTheme } from '../theme';
import { useStore } from '../store';
import { Btn, Card, LinkBtn, Row, SwitchRow, T } from '../components';
import { shiftTime, timeLabel, useReminders } from '../reminders';
import { HEALTH_NAME, HEALTH_TRACKERS, useHealth } from '../health';
import { since } from '../sync';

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
        <SwitchRow label="Morning" sub={morning.on ? `${timeLabel(morning.h, morning.m)} · your habits and the one thing for today` : 'A gentle start to the day'}
          value={morning.on} onValueChange={(v) => r.update('morning', { on: v })} />
        {morning.on ? <TimeStepper label="Morning reminder" h={morning.h} m={morning.m} onChange={(t) => r.update('morning', t)} /> : null}
      </View>
      <View>
        <SwitchRow label="Evening" sub={evening.on ? `${timeLabel(evening.h, evening.m)} · stays quiet if today is already filled in` : 'A minute to fill in your day'}
          value={evening.on} onValueChange={(v) => r.update('evening', { on: v })} />
        {evening.on ? <TimeStepper label="Evening reminder" h={evening.h} m={evening.m} onChange={(t) => r.update('evening', t)} /> : null}
      </View>
      {r.denied ? (
        <>
          <T v="label" c={th.danger}>Notifications are turned off for Plumo on this phone.</T>
          <LinkBtn title="Open Settings →" onPress={() => Linking.openSettings()} />
        </>
      ) : null}
      {!r.available ? <T v="small">In this preview nothing is sent. Reminders work in the phone app.</T> : null}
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
      {h.note ? <T v="label" c={th.ink} accessibilityLiveRegion="polite">{h.note}</T> : null}
      {h.preview ? <T v="small">Preview: these are made-up sample numbers, not real health data.</T> : null}
    </Card>
  );
}
