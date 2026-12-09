import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODES, KIND, LISTEN, pickMode } from '../js/core/modes.js';
import { writeHint } from '../js/core/hints.js';
import { gradeTyped, expectedAnswer } from '../js/core/grade.js';
import { pickDistractors, matchCase } from '../js/core/choices.js';

const RNGS = [0, 0.2, 0.4, 0.6, 0.8, 0.99].map((v) => () => v);
const S = { silent: false, modes: 'auto' };
const seen = (card, settings) => new Set(RNGS.map((r) => pickMode(card, settings, r)));
const card = (step) => ({ step, due: 'x', memorized: false, lapses: 0, wrong: 0, right: 0 });

test('mode order is fixed (indexes are stored in the log)', () => {
  assert.deepEqual(MODES, ['blankChoice', 'meaningChoice', 'listenChoice', 'blankWrite', 'meaningWrite', 'dictation']);
});

test('auto mode by step', () => {
  assert.deepEqual([...seen(undefined, S)].sort(), ['blankChoice', 'meaningChoice']);
  assert.deepEqual([...seen(card(0), S)].sort(), ['blankChoice', 'meaningChoice']);
  assert.deepEqual([...seen(card(1), S)].sort(), ['blankWrite', 'meaningWrite']);
  assert.deepEqual([...seen(card(2), S)].sort(), ['blankWrite', 'meaningWrite']);
  assert.equal(seen(card(3), S).size, 6);
});

test('silent mode excludes listening', () => {
  for (const m of seen(card(5), { ...S, silent: true })) assert.ok(!LISTEN.has(m), m);
});

test('manual filter overrides step', () => {
  for (const m of seen(undefined, { ...S, modes: ['write'] })) assert.equal(KIND[m], 'write');
  for (const m of seen(card(5), { ...S, modes: ['listen'] })) assert.ok(LISTEN.has(m));
});

test('manual listen-only filter with silent falls back to non-listening', () => {
  for (const m of seen(card(5), { silent: true, modes: ['listen'] })) assert.ok(!LISTEN.has(m));
});

test('write hints', () => {
  assert.equal(writeHint('delighted', 1, '기쁜').text, 'd');
  assert.equal(writeHint('delighted', 2, '기쁜').text, 'd _ _ _ _ _ _ _ _');
  assert.equal(writeHint('delighted', 3, '기쁜').text, '기쁜');
  assert.equal(writeHint('delighted', 4, '기쁜').reveal, true);
  assert.equal(writeHint('delighted', 4, '기쁜').text, 'delighted');
});

test('grading ignores case and outer spaces', () => {
  assert.equal(gradeTyped('  Delighted ', 'delighted'), true);
  assert.equal(gradeTyped('delight', 'delighted'), false);
  assert.equal(gradeTyped('', 'delighted'), false);
});

test('expected answer per mode', () => {
  const w = { word: 'go', answer: 'went' };
  assert.equal(expectedAnswer(w, 'meaningWrite'), 'go');
  assert.equal(expectedAnswer(w, 'blankWrite'), 'went');
  assert.equal(expectedAnswer(w, 'dictation'), 'went');
});

const W = (id, word, pos, level = 1, meaning = `뜻${id}`) => ({ id, level, word, pos, meaning, answer: word });
const pool = [W(1, 'happy', 'adj'), W(2, 'sad', 'adj'), W(3, 'tall', 'adj'), W(4, 'big', 'adj'),
  W(5, 'run', 'verb'), W(6, 'eat', 'verb'), W(7, 'red', 'adj', 2)];

test('distractors: same level and pos, no duplicates, not the answer', () => {
  for (const r of RNGS) {
    const d = pickDistractors(pool[0], pool, 'answer', 3, r);
    assert.equal(d.length, 3);
    assert.equal(new Set(d).size, 3);
    assert.ok(!d.includes('happy'));
    for (const x of d) assert.ok(['sad', 'tall', 'big'].includes(x), x);
  }
});

test('distractors fall back when pool is small', () => {
  const d = pickDistractors(pool[4], pool, 'answer', 3, RNGS[0]);
  assert.equal(d.length, 3);
  assert.ok(d.includes('eat'));
  assert.ok(!d.includes('run'));
});

test('distractors skip identical values', () => {
  const p = [W(1, 'a', 'n', 1, '같음'), W(2, 'b', 'n', 1, '같음'), W(3, 'c', 'n', 1, '다름'), W(4, 'd', 'n', 1, '셋'), W(5, 'e', 'n', 1, '넷')];
  const d = pickDistractors(p[0], p, 'meaning', 3, RNGS[0]);
  assert.ok(!d.includes('같음'));
  assert.equal(new Set(d).size, 3);
});

test('matchCase capitalizes wrong options when the answer starts a sentence', () => {
  assert.deepEqual(['library', 'Window'].map((o) => matchCase(o, 'Education')), ['Library', 'Window']);
  assert.deepEqual(['library', 'Window'].map((o) => matchCase(o, 'education')), ['library', 'Window']);
});
