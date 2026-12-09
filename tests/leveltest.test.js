import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTest, answerTest, PER_LEVEL, PASS } from '../js/core/leveltest.js';

const run = (answers) => answers.reduce((t, a) => (t.done ? t : answerTest(t, a)), createTest());
const level = (right) => [...Array(right).fill(true), ...Array(PER_LEVEL - right).fill(false)];

test('constants', () => { assert.equal(PER_LEVEL, 5); assert.equal(PASS, 4); });

test('fails level 1 -> start 1', () => {
  const t = run(level(0));
  assert.equal(t.done, true);
  assert.equal(t.result, 1);
});

test('passes 1-3 fails 4 -> start 4', () => {
  const t = run([...level(5), ...level(4), ...level(4), ...level(3)]);
  assert.equal(t.result, 4);
});

test('passes all -> start 10', () => {
  const t = run(Array(50).fill(true));
  assert.equal(t.result, 10);
});

test('stops early after 2 wrong in a level', () => {
  const t = run([false, false]);
  assert.equal(t.done, true);
  assert.equal(t.result, 1);
});

test('level names', () => {
  const levels = JSON.parse(readFileSync(new URL('../data/levels.json', import.meta.url)));
  assert.equal(levels.length, 10);
  assert.deepEqual(levels[4], { level: 5, name: '수능' });
});
