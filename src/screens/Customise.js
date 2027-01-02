import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme';
import { Card, NumberField, Row, SwitchRow, T } from '../components';
import { SheetPage, useDraft } from '../sheet';
import { thousands, TODAY_SECTIONS, wholeGoal } from '../utils';
import { HEALTH_NAME, HEALTH_TRACKERS, useHealth } from '../health';

// What shows on Today, and how much of each daily target. Opened from Today and from Edit.
export default function Customise() {
  const th = useTheme();
  const d = useDraft();
  const s = d.draft;
  const health = useHealth();
  const setTracker = (id, fn) => d.edit((x) => { const t = x.trackers.find((q) => q.id === id); if (t) fn(t); });
  // Today's order, top to bottom.
  const extras = ['energy', 'areas', 'calm', 'people', 'one'].map((id) => TODAY_SECTIONS.find((x) => x.id === id));

  return (
    <SheetPage title="Customise Today" d={d} saveLabel="Today page updated">
      <T mute>Keep it light: turn on only what helps after a long day. You can change this any time.</T>

      <Card>
        <T v="h3">Every day</T>
        <Row style={{ justifyContent: 'space-between', minHeight: 44 }}>
          <T>Habits</T>
          <T v="small">Always on</T>
        </Row>
      </Card>

      <Card>
        <T v="h3">Daily targets</T>
        {s.trackers.map((tr) => {
          const on = tr.on !== false;
          return (
            <View key={tr.id} style={{ borderBottomWidth: 0.5, borderBottomColor: th.line, paddingBottom: on ? 8 : 0 }}>
              <SwitchRow label={tr.name} sub={on ? `${tr.unit} a day${health && health.on && HEALTH_TRACKERS.includes(tr.id) ? ` · from ${HEALTH_NAME}` : ''}` : 'Hidden from Today'} value={on} onValueChange={(v) => setTracker(tr.id, (x) => (x.on = v))} />
              {on ? (
                <Row gap={12}>
                  <T v="small" style={{ flex: 1 }}>
                    Daily goal{tr.id === 'water' ? ` · ${thousands(tr.goal * tr.litresPer * 1000)} ml` : ''}
                  </T>
                  <NumberField value={tr.goal} min={1} max={tr.max} style={{ width: 96 }} accessibilityLabel={`${tr.name} daily goal`}
                    onChange={(v) => setTracker(tr.id, (x) => (x.goal = wholeGoal(tr, v)))} />
                  <T v="small" style={{ width: 52 }}>{tr.unit}</T>
                </Row>
              ) : null}
            </View>
          );
        })}
      </Card>

      <Card>
        <T v="h3">Extras</T>
        {extras.map((x) => {
          const blocked = x.id === 'areas' && !s.areasOn;
          return (
            <SwitchRow
              key={x.id}
              label={x.name}
              sub={blocked ? 'Life areas are turned off in Edit your plan.' : x.sub}
              value={!blocked && !!s.today[x.id]}
              onValueChange={(v) => !blocked && d.edit((q) => { q.today[x.id] = v; })}
            />
          );
        })}
      </Card>
    </SheetPage>
  );
}
