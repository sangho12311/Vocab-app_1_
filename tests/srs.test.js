import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyAnswer, isDifficult, markKnown, LEARN_MIN } from '../js/core/srs.js';
import { addDays, todayKey } from '../js/core/date.js';

const T = '2026-12-09';
const NOW = new Date(2026, 11, 9, 12, 0).getTime();
const MIN = 60000;
const card = (o) => ({ step: 0, due: T, memorized: false, lapses: 0, wrong: 0, right: 0, ...o });

test('new word correct -> same-day review in 10 minutes', () => {
  const c = applyAnswer(undefined, { correct: true, hintUsed: false }, T, NOW);
  assert.equal(c.step, 0);
  assert.equal(c.learn, 0);
  assert.equal(c.dueAt, NOW + LEARN_MIN[0] * MIN);
  assert.equal(LEARN_MIN[0], 10);
});

test('new word wrong -> also back in 10 minutes', () => {
  const c = applyAnswer(undefined, { correct: false, hintUsed: false }, T, NOW);
  assert.equal(c.learn, 0);
  assert.equal(c.dueAt, NOW + 10 * MIN);
  assert.equal(c.wrong, 1);
});

test('10-minute review correct -> next review a few hours later', () => {
  const c = applyAnswer(card({ learn: 0, dueAt: NOW }), { correct: true, hintUsed: false }, T, NOW);
  assert.equal(c.learn, 1);
  assert.equal(c.dueAt, NOW + LEARN_MIN[1] * MIN);
  assert.equal(LEARN_MIN[1], 180);
});

test('last same-day review correct -> graduates to the 1-day step', () => {
  const c = applyAnswer(card({ learn: 1, dueAt: NOW }), { correct: true, hintUsed: false }, T, NOW);
  assert.equal('learn' in c, false);
  assert.equal('dueAt' in c, false);
  assert.equal(c.step, 0);
  assert.equal(c.due, addDays(T, 1));
});

test('same-day review with hint repeats the same stage', () => {
  const c = applyAnswer(card({ learn: 1, dueAt: NOW }), { correct: true, hintUsed: true }, T, NOW);
  assert.equal(c.learn, 1);
  assert.equal(c.dueAt, NOW + 180 * MIN);
});

test('same-day review wrong -> back to 10 minutes, no lapse', () => {
  const c = applyAnswer(card({ learn: 1, dueAt: NOW }), { correct: false, hintUsed: false }, T, NOW);
  assert.equal(c.learn, 0);
  assert.equal(c.dueAt, NOW + 10 * MIN);
  assert.equal(c.lapses, 0);
});

test('known word skips ahead to the 14-day step', () => {
  const c = markKnown(T);
  assert.equal(c.step, 3);
  assert.equal(c.due, addDays(T, 14));
  assert.equal(c.known, true);
  assert.equal(c.memorized, false);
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

test('wrong resets to step 0, un-memorizes and relearns in 10 minutes', () => {
  const c = applyAnswer(card({ step: 5, memorized: true, right: 5 }), { correct: false, hintUsed: false }, T, NOW);
  assert.equal(c.step, 0);
  assert.equal(c.memorized, false);
  assert.equal(c.lapses, 1);
  assert.equal(c.learn, 0);
  assert.equal(c.dueAt, NOW + 10 * MIN);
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
