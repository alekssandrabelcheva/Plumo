import React, { useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../theme';
import { useNav, useStore } from '../store';
import { Card, DateNav, Input, Screen, T } from '../components';
import { addDays, fmtDay, getDay, today } from '../utils';

export default function Journal() {
  const th = useTheme();
  const { days, updateDay } = useStore();
  const { journalDay, setJournalDay } = useNav();
  const [q, setQ] = useState('');
  const scrollRef = useRef(null);
  const t = today();
  const log = getDay(days, journalDay);

  const entries = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return Object.keys(days)
      .map((d) => getDay(days, d))
      .filter((l) => (l.jr.trim() || l.gr.trim() || l.top[0].t.trim()) && (!needle || (l.jr + ' ' + l.gr + ' ' + l.top[0].t).toLowerCase().includes(needle)))
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [days, q]);

  return (
    <Screen scrollRef={scrollRef}>
      <DateNav
        label={journalDay === t ? 'Today' : fmtDay(journalDay)}
        onPrev={() => setJournalDay(addDays(journalDay, -1))}
        onNext={journalDay < today() ? () => setJournalDay(addDays(journalDay, 1)) : null}
        backLabel="Back to today"
        onBack={journalDay === t ? null : () => setJournalDay(t)}
      />
      <Card>
        <T v="h3">Gratitude</T>
        <Input multiline placeholder="Three small things I’m grateful for…" value={log.gr} onChangeText={(v) => updateDay(journalDay, (d) => (d.gr = v))} />
        <T v="h3">Journal</T>
        <Input multiline style={{ minHeight: 160 }} placeholder="Write freely. Only you can read this." value={log.jr} onChangeText={(v) => updateDay(journalDay, (d) => (d.jr = v))} />
        <T v="small" mute>Saves as you type.</T>
      </Card>

      <Card>
        <T v="h3">Past entries</T>
        <Input placeholder="Search your journal…" value={q} onChangeText={setQ} autoCorrect={false} clearButtonMode="while-editing" returnKeyType="search" />
        {entries.length === 0 ? (
          <T v="empty">{q.trim() ? 'Nothing matches that search.' : 'Your entries will gather here.'}</T>
        ) : (
          entries.map((l) => (
            <Pressable
              key={l.date}
              accessibilityRole="button"
              accessibilityHint="Opens this day at the top"
              onPress={() => {
                setJournalDay(l.date);
                scrollRef.current && scrollRef.current.scrollTo({ y: 0, animated: true });
              }}
              style={({ pressed }) => [{ borderTopWidth: 1, borderTopColor: th.line, paddingTop: 12, gap: 4 }, pressed && { opacity: 0.6 }]}
            >
              <T v="label" c={l.date === journalDay ? th.deep : th.ink}>{fmtDay(l.date)}</T>
              {l.top[0].t.trim() ? <T v="empty" numberOfLines={2} style={{ fontSize: 17 }}>“{l.top[0].t.trim()}”</T> : null}
              {l.jr.trim() ? <T numberOfLines={3}>{l.jr.trim()}</T> : null}
              {l.gr.trim() ? <T v="label" numberOfLines={3}>Grateful for: {l.gr.trim()}</T> : null}
            </Pressable>
          ))
        )}
      </Card>
      <View style={{ height: 8 }} />
    </Screen>
  );
}
