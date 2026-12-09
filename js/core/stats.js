import { MODES, KIND, LISTEN } from './modes.js';
import { todayKey, addDays, daysBetween } from './date.js';

export const GOAL = 10000;
const DAYS_TO_MEMORIZE = 1 + 3 + 7 + 14 + 30; // intro -> passing the 30-day step
const dayOf = (entry) => todayKey(new Date(entry[0]));

export function dailyCounts(log, days = 30, today) {
  const counts = {};
  for (const x of log) counts[dayOf(x)] = (counts[dayOf(x)] || 0) + 1;
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i - days + 1);
    return { date, count: counts[date] || 0 };
  });
}

export function accuracyByKind(log) {
  const r = { choice: { right: 0, total: 0 }, write: { right: 0, total: 0 }, listen: { right: 0, total: 0 } };
  for (const [, , mi, , correct] of log) {
    const m = MODES[mi];
    for (const k of LISTEN.has(m) ? [KIND[m], 'listen'] : [KIND[m]]) {
      r[k].total++;
      r[k].right += correct;
    }
  }
  return r;
}

export const hardestWords = (cards, n = 20) =>
  Object.entries(cards)
    .filter(([, c]) => c.wrong > 0)
    .sort(([, a], [, b]) => b.wrong - a.wrong || b.lapses - a.lapses)
    .slice(0, n)
    .map(([id]) => Number(id));

export function streak(log, today) {
  const days = new Set(log.map(dayOf));
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

export const memorizedCount = (cards) => Object.values(cards).filter((c) => c.memorized).length;

const MIN_DAYS_FOR_ETA = 3;

// Pace = new words per day over the last 14 days (or since the first study day, if more recent).
export function eta(cards, log, today) {
  const from = addDays(today, -13);
  const recent = log.filter((x) => x[6] === -1 && !x[7] && dayOf(x) >= from && dayOf(x) <= today);
  if (new Set(recent.map(dayOf)).size < MIN_DAYS_FOR_ETA) return null;
  const first = log.reduce((m, x) => (dayOf(x) < m ? dayOf(x) : m), today);
  const newPerDay = recent.length / Math.min(14, daysBetween(first, today) + 1);
  const left = Math.max(0, GOAL - Object.keys(cards).length);
  return addDays(today, Math.ceil(left / newPerDay) + DAYS_TO_MEMORIZE);
}

export const daysSinceBackup = (lastBackup, today) => (lastBackup ? daysBetween(lastBackup, today) : null);
