import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyAnswer, isDifficult } from '../js/core/srs.js';
import { addDays, todayKey } from '../js/core/date.js';

const T = '2026-12-09';
const card = (o) => ({ step: 0, due: T, memorized: false, lapses: 0, wrong: 0, right: 0, ...o });

test('new word correct -> step 0, due +1', () => {
  const c = applyAnswer(undefined, { correct: true, hintUsed: false }, T);
  assert.equal(c.step, 0);
  assert.equal(c.due, '2026-12-10');
});

test('new word wrong -> step 0, due +1', () => {
  const c = applyAnswer(undefined, { correct: false, hintUsed: false }, T);
  assert.equal(c.step, 0);
  assert.equal(c.due, '2026-12-10');
  assert.equal(c.wrong, 1);
});

test('correct without hint moves up a step', () => {
  const c = applyAnswer(card({ step: 1, right: 1 }), { correct: true, hintUsed: false }, T);
  assert.equal(c.step, 2);
  assert.equal(c.due, addDays(T, 7));
});

test('correct with hint repeats the same step', () => {
  const c = applyAnswer(card({ step: 2 }), { correct: true, hintUsed: true }, T);
  assert.equal(c.step, 2);
  assert.equal(c.due, addDays(T, 7));
});

test('passing 30-day step memorizes', () => {
  const c = applyAnswer(card({ step: 4, right: 4 }), { correct: true, hintUsed: false }, T);
  assert.equal(c.step, 5);
  assert.equal(c.memorized, true);
  assert.equal(c.due, addDays(T, 90));
});

test('90-day step repeats every 90 days', () => {
  const c = applyAnswer(card({ step: 5, memorized: true, right: 5 }), { correct: true, hintUsed: false }, T);
  assert.equal(c.step, 5);
  assert.equal(c.due, addDays(T, 90));
});

test('wrong resets to step 0 and un-memorizes', () => {
  const c = applyAnswer(card({ step: 5, memorized: true, right: 5 }), { correct: false, hintUsed: false }, T);
  assert.equal(c.step, 0);
  assert.equal(c.memorized, false);
  assert.equal(c.lapses, 1);
  assert.equal(c.due, addDays(T, 1));
});

test('requeued practice does not change schedule', () => {
  const before = card({ step: 0, due: '2026-12-10', lapses: 1, wrong: 1 });
  const c = applyAnswer(before, { correct: true, hintUsed: false, practice: true }, T);
  assert.deepEqual({ ...c, right: before.right }, before);
  assert.equal(c.right, 1);
});

test('difficult words get half interval (min 1)', () => {
  const c = applyAnswer(card({ step: 1, lapses: 3, wrong: 3 }), { correct: true, hintUsed: false }, T);
  assert.equal(isDifficult(c), true);
  assert.equal(c.due, addDays(T, 4));
});

test('difficult flag clears once memorized', () => {
  assert.equal(isDifficult(card({ lapses: 3, memorized: true })), false);
});

test('addDays crosses month/year', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2027-02-28', 1), '2027-03-01');
});

test('todayKey uses local date', () => {
  assert.equal(todayKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});
