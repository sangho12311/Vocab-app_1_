import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyCounts, accuracyByKind, hardestWords, streak, memorizedCount, eta, daysSinceBackup, GOAL } from '../js/core/stats.js';
import { addDays } from '../js/core/date.js';

const T = '2026-12-09';
const ts = (key, h = 12) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, h).getTime(); };
// [ts, id, mode, hint, correct, ms, stepBefore, practice]
const e = (key, o = {}) => [ts(key), o.id ?? 1, o.mode ?? 0, 0, o.correct ?? 1, 1000, o.step ?? 0, o.practice ?? 0];

test('goal is 10,000', () => assert.equal(GOAL, 10000));

test('dailyCounts covers last N days ending today', () => {
  const r = dailyCounts([e(T), e(T), e('2026-12-08'), e('2026-11-01')], 3, T);
  assert.deepEqual(r, [{ date: '2026-12-07', count: 0 }, { date: '2026-12-08', count: 1 }, { date: T, count: 2 }]);
});

test('accuracyByKind splits choice/write and counts listening separately', () => {
  const r = accuracyByKind([e(T, { mode: 0 }), e(T, { mode: 0, correct: 0 }), e(T, { mode: 3 }), e(T, { mode: 2 }), e(T, { mode: 5, correct: 0 })]);
  assert.deepEqual(r.choice, { right: 2, total: 3 });
  assert.deepEqual(r.write, { right: 1, total: 2 });
  assert.deepEqual(r.listen, { right: 1, total: 2 });
});

test('hardestWords: most wrong first, ties by lapses, skips never-wrong', () => {
  const c = (wrong, lapses) => ({ step: 0, due: T, memorized: false, lapses, wrong, right: 0 });
  assert.deepEqual(hardestWords({ 1: c(2, 0), 2: c(5, 1), 3: c(2, 3), 4: c(0, 0) }, 20), [2, 3, 1]);
  assert.deepEqual(hardestWords({ 1: c(2, 0), 2: c(5, 1) }, 1), [2]);
});

test('streak counts consecutive days through today', () => {
  assert.equal(streak([e(T), e('2026-12-08'), e('2026-12-07'), e('2026-12-05')], T), 3);
});

test('streak through yesterday when today not studied yet', () => {
  assert.equal(streak([e('2026-12-08'), e('2026-12-07'), e('2026-12-06')], T), 3);
});

test('streak broken two days ago is 0', () => {
  assert.equal(streak([e('2026-12-07')], T), 0);
  assert.equal(streak([], T), 0);
});

test('memorizedCount', () => {
  assert.equal(memorizedCount({ 1: { memorized: true }, 2: { memorized: false }, 3: { memorized: true } }), 2);
});

test('eta from 14-day new-word pace', () => {
  const log = [];
  for (let d = 0; d < 14; d++) for (let i = 0; i < 30; i++) log.push(e(addDays(T, -d), { step: -1 }));
  log.push(e(T, { step: -1, practice: 1 })); // practice does not count
  log.push(e(addDays(T, -20), { step: -1 })); // outside window
  const cards = Object.fromEntries(Array.from({ length: 420 }, (_, i) => [i + 1, {}]));
  assert.equal(eta(cards, log, T), addDays(T, 320 + 55));
});

test('eta is null with fewer than 3 study days of new words', () => {
  const log = [e(T, { step: -1 }), e(T, { step: -1 }), e(addDays(T, -1), { step: -1 })];
  assert.equal(eta({ 1: {}, 2: {}, 3: {} }, log, T), null);
});

test('eta is null without recent new words', () => {
  assert.equal(eta({}, [], T), null);
});

test('daysSinceBackup', () => {
  assert.equal(daysSinceBackup(null, T), null);
  assert.equal(daysSinceBackup('2026-12-01', T), 8);
});
