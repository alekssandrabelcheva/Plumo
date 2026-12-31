import { addDays, DAY_SHORT, getDay, monday, MOODS, parse, pct, today, weekDates } from './utils';

import { SERVER_URL } from './config';

// EXPO_PUBLIC_COACH_URL still works; otherwise the coach lives on your server at /coach.
export const COACH_URL = (process.env.EXPO_PUBLIC_COACH_URL || '').trim() || (SERVER_URL ? `${SERVER_URL}/coach` : '');

export const COACHES = [
  { id: 'goals', name: 'Goals coach', hello: 'Hi! Want to look at your goals together? Tell me which one feels stuck, or ask me to help you plan this week.' },
  { id: 'food', name: 'Food & water coach', hello: 'Hi! I can share simple, general ideas for eating well and drinking enough water. What would you like help with?', note: 'General tips only, not medical or dietary advice.' },
  { id: 'week', name: 'Week coach', hello: 'Hi! How did your week feel? I can help you reflect on it and pick one focus for the next one.' },
];

// A plain-text summary of the planner. Journal and gratitude text are NEVER included.
export function buildContext(set, days) {
  const t = today();
  const mon = monday(t);
  const area = (id) => (set.areas.find((a) => a.id === id) || {}).name || '';
  const lines = [];
  lines.push(`Today is ${t}.`);
  if (set.word.trim()) lines.push(`Word of the year: ${set.word.trim()}`);

  if (set.goals.length) {
    lines.push('Goals:');
    set.goals.forEach((g) => {
      const ms = g.ms.length ? `, milestones ${g.ms.filter((m) => m.d).length}/${g.ms.length}` : '';
      lines.push(`- ${g.title} (${area(g.area)}): ${g.cur} of ${g.target} ${g.unit} (${Math.round(pct(g) * 100)}%), due ${g.due}${ms}`);
    });
  }

  const dates = weekDates(mon).filter((d) => d <= t);
  if (set.habits.length) {
    lines.push('Habits this week (days done so far):');
    set.habits.forEach((h) => {
      const n = dates.filter((d) => getDay(days, d).h[h.id]).length;
      lines.push(`- ${h.name}: ${n}/${dates.length}`);
    });
  }

  const log = getDay(days, t);
  const trs = set.trackers.filter((tr) => tr.on !== false).map((tr) => `${tr.name} ${log.tr[tr.id] || 0}/${tr.goal} ${tr.unit}`);
  if (trs.length) lines.push(`Today's trackers: ${trs.join(', ')}`);
  const tops = log.top.filter((x) => x.t.trim()).map((x) => `${x.t.trim()}${x.d ? ' (done)' : ''}`);
  if (tops.length) lines.push(`Today's top three: ${tops.join('; ')}`);

  const en = [6, 5, 4, 3, 2, 1, 0].map((i) => {
    const d = addDays(t, -i);
    const v = getDay(days, d).en;
    return `${DAY_SHORT[(parse(d).getDay() + 6) % 7]} ${v == null ? '-' : v}`;
  });
  lines.push(`Energy last 7 days (1-10): ${en.join(', ')}`);

  const keys = Object.keys(set.checkins).filter((k) => set.checkins[k] && set.checkins[k].mood).sort();
  if (keys.length) {
    const c = set.checkins[keys[keys.length - 1]];
    lines.push(`Latest weekly check-in (week of ${keys[keys.length - 1]}): mood ${MOODS[c.mood - 1]}`);
    if (c.good) lines.push(`  Went well: ${c.good}`);
    if (c.hard) lines.push(`  Was hard: ${c.hard}`);
    if (c.next) lines.push(`  Focus for next week: ${c.next}`);
  }
  return lines.join('\n').slice(0, 4000);
}

export async function askCoach(coach, messages, context, token) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 45000);
  try {
    const res = await fetch(COACH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ coach, messages: messages.slice(-12), context }),
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.reply) throw new Error(data.error || `HTTP ${res.status}`);
    return data.reply;
  } finally {
    clearTimeout(timer);
  }
}
