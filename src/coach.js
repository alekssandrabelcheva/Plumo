import { addDays, DAY_SHORT, getDay, monday, MOODS, parse, pct, ruleOn, ruleText, today, weekDates } from './utils';

import { SERVER_URL } from './config';

// EXPO_PUBLIC_COACH_URL still works; otherwise the coach lives on your server at /coach.
export const COACH_URL = (process.env.EXPO_PUBLIC_COACH_URL || '').trim() || (SERVER_URL ? `${SERVER_URL}/coach` : '');

export const COACHES = [
  { id: 'goals', name: 'Goals coach', hello: 'Hi! Want to look at your goals together? Tell me which one feels stuck, or ask me to help you plan this week.' },
  { id: 'food', name: 'Food & water coach', hello: 'Hi! I can share simple, general ideas for eating well and drinking enough water. What would you like help with?', note: 'General tips only, not medical or dietary advice.' },
  { id: 'week', name: 'Week coach', hello: 'Hi! How did your week feel? I can help you reflect on it and pick one focus for the next one.' },
];

// A plain-text summary of the planner. Journal and gratitude text are NEVER included.
// hide: tracker ids to leave out (numbers that may come from Apple Health / Health Connect
// when the person hasn't allowed coaches to see them).
export function buildContext(set, days, hide = []) {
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
      const rule = ruleOn(h, t);
      const n = dates.filter((d) => getDay(days, d).h[h.id]).length;
      const of = rule.kind === 'every' && !rule.off ? `${n}/${dates.length}` : `${n}`;
      lines.push(`- ${h.name}: ${of} (${ruleText(rule).toLowerCase()})`);
    });
  }

  const log = getDay(days, t);
  const trs = set.trackers.filter((tr) => tr.on !== false && !hide.includes(tr.id)).map((tr) => `${tr.name} ${log.tr[tr.id] || 0}/${tr.goal} ${tr.unit}`);
  if (trs.length) lines.push(`Today's trackers: ${trs.join(', ')}`);
  if (log.top[0].t.trim()) lines.push(`The one thing that mattered today: ${log.top[0].t.trim()}`);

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

// Friendly words for the server's error codes (server/coach-server.js).
const COACH_ERRORS = {
  signed_out: 'Please sign in again to talk to your coach.',
  not_premium: 'Coaches are part of Premium.',
  rate_limited: 'That’s a lot of questions for one hour. Your coach will be back shortly.',
  daily_limit: 'That was a lot for one day. Your coach will be back tomorrow.',
  premium_check_unavailable: 'Couldn’t check your subscription just now. Try again in a minute.',
  signin_check_unavailable: 'Couldn’t check your sign-in just now. Try again in a minute.',
  coach_declined: 'Your coach can’t help with that one. Try asking another way.',
  coach_unavailable: 'Your coach is taking a short break. Try again in a moment.',
  too_large: 'That message is a bit long. Try a shorter one.',
  bad_request: 'Something went wrong sending that. Try again.',
};

// An error whose words are meant for the person. Anything else stays out of sight.
const say = (text) => Object.assign(new Error(text), { friendly: true });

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
    if (!res.ok || !data.reply) throw say(COACH_ERRORS[data.error] || COACH_ERRORS.coach_unavailable);
    return data.reply;
  } catch (e) {
    if (e.name === 'AbortError') throw say('The coach took too long to answer. Try again in a moment.');
    if (e.friendly) throw e;
    throw say('Can’t reach the coach. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }
}
