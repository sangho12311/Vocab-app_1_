import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ensureDay, newWordsPaused, addMore, requeue, nextItem, popItem, remainingNew, BACKLOG_LIMIT, pullDue, nextLearn, skipKnown, newBatch, orderBatch } from '../js/core/queue.js';

const T = '2026-12-09';
const ids = (n, from = 1) => Array.from({ length: n }, (_, i) => from + i);
const card = (due) => ({ step: 1, due, memorized: false, lapses: 0, wrong: 0, right: 0 });
const base = (cards = {}, goal = 30) => ({
  settings: { dailyGoal: goal }, cards,
  day: { date: null, queue: [], newDone: 0, extraNew: 0 },
});

test('daily goal 30 new words', () => {
  const s = ensureDay(base(), ids(100), T);
  assert.equal(s.day.date, T);
  assert.equal(s.day.queue.length, 30);
  assert.deepEqual(s.day.queue[0], { id: 1, isNew: true, practice: false });
});

test('reviews before new words, oldest due first', () => {
  const s = ensureDay(base({ 50: card('2026-12-09'), 60: card('2026-12-01'), 70: card('2026-12-20') }), ids(100), T);
  assert.deepEqual(s.day.queue.slice(0, 2).map((x) => x.id), [60, 50]);
  assert.equal(s.day.queue[2].isNew, true);
  assert.ok(!s.day.queue.some((x) => x.id === 70));
  assert.ok(!s.day.queue.some((x) => x.isNew && [50, 60, 70].includes(x.id)));
});

test('pauses new words when backlog > 100', () => {
  const cards = Object.fromEntries(ids(BACKLOG_LIMIT + 1, 1000).map((i) => [i, card('2026-12-01')]));
  const s = ensureDay(base(cards), ids(100), T);
  assert.equal(s.day.queue.length, 101);
  assert.ok(s.day.queue.every((x) => !x.isNew));
  assert.equal(newWordsPaused(s, T), true);
});

test('exactly 100 backlog does not pause', () => {
  const cards = Object.fromEntries(ids(BACKLOG_LIMIT, 1000).map((i) => [i, card('2026-12-01')]));
  assert.equal(newWordsPaused(base(cards), T), false);
});

test('addMore works even when paused', () => {
  const cards = Object.fromEntries(ids(BACKLOG_LIMIT + 1, 1000).map((i) => [i, card('2026-12-01')]));
  const s = addMore(ensureDay(base(cards), ids(100), T), ids(100));
  assert.equal(s.day.queue.filter((x) => x.isNew).length, 10);
  assert.equal(s.day.extraNew, 10);
});

test('addMore skips words already queued or learned', () => {
  const s = addMore(ensureDay(base({ 31: card('2027-01-01') }), ids(100), T), ids(100));
  const newIds = s.day.queue.filter((x) => x.isNew).map((x) => x.id);
  assert.equal(new Set(newIds).size, 40);
  assert.ok(!newIds.includes(31));
});

test('no new words available', () => {
  const s = ensureDay(base({ 5: card(T) }), [], T);
  assert.deepEqual(s.day.queue.map((x) => x.id), [5]);
  assert.equal(remainingNew(s, []), 0);
  assert.equal(addMore(s, []).day.queue.length, 1);
});

test('requeue puts word at end as practice', () => {
  let s = ensureDay(base(), ids(3), T);
  s = requeue(s, 1);
  assert.deepEqual(s.day.queue.at(-1), { id: 1, isNew: false, practice: true });
});

test('popItem advances and counts new words', () => {
  let s = ensureDay(base(), ids(3), T);
  assert.equal(nextItem(s).id, 1);
  s = popItem(s);
  assert.equal(nextItem(s).id, 2);
  assert.equal(s.day.newDone, 1);
  s = popItem(popItem(s));
  assert.equal(nextItem(s), null);
});

test('same day reopen keeps queue', () => {
  const s = popItem(ensureDay(base(), ids(100), T));
  assert.equal(ensureDay(s, ids(100), T), s);
});

test('rebuilds queue on new local date', () => {
  let s = requeue(ensureDay(base(), ids(100), T), 1);
  s = { ...s, cards: { 1: card('2026-12-10') } };
  const next = ensureDay(s, ids(100), '2026-12-10');
  assert.equal(next.day.date, '2026-12-10');
  assert.equal(next.day.newDone, 0);
  assert.ok(!next.day.queue.some((x) => x.practice));
  assert.deepEqual(next.day.queue[0], { id: 1, isNew: false, practice: false });
});

test('inputs are not mutated', () => {
  const s = base();
  ensureDay(s, ids(10), T);
  assert.equal(s.day.date, null);
});

test('popItem removes the answered item even if the queue was rebuilt in between', () => {
  const Y = '2026-12-08';
  let s = ensureDay(base({ 2: card(Y), 3: card(Y) }, 2), ids(2, 10), Y);
  s = { ...s, day: { ...s.day, queue: [{ id: 99, isNew: false, practice: true }, ...s.day.queue] } };
  const shown = nextItem(s); // practice re-ask of 99, shown before midnight
  s = ensureDay(s, ids(2, 10), T); // midnight: queue rebuilt without yesterday's practice
  const before = s.day.queue;
  s = popItem(s, shown);
  assert.deepEqual(s.day.queue, before, 'no other item is dropped');
  const fresh = nextItem(ensureDay(base({}, 2), ids(2, 10), T));
  let t = ensureDay(base({}, 2), ids(2, 10), Y);
  t = ensureDay({ ...t, day: { ...t.day } }, ids(2, 10), T);
  t = popItem(t, fresh);
  assert.ok(!t.day.queue.some((x) => x.id === fresh.id), 'answered new word leaves the rebuilt queue');
  assert.equal(t.day.queue.length, 1);
});

const NOW = new Date(2026, 11, 9, 12, 0).getTime();
const learning = (dueAt, stage = 0) => ({ ...card(T), step: 0, learn: stage, dueAt });

test('same-day reviews join the front of the queue once due', () => {
  let s = ensureDay(base({}, 2), ids(2), T);
  s = { ...s, cards: { 7: learning(NOW - 1), 8: learning(NOW + 60000), 9: learning(NOW - 5) } };
  s = pullDue(s, NOW);
  assert.deepEqual(s.day.queue.map((x) => x.id), [9, 7, 1, 2]);
  assert.equal(pullDue(s, NOW), s, 'already queued: no change');
});

test('ensureDay leaves same-day reviews to pullDue', () => {
  const s = ensureDay(base({ 7: learning(NOW) }, 0), [], '2026-12-10');
  assert.deepEqual(s.day.queue, []);
  assert.equal(newWordsPaused(s, '2026-12-10'), false);
});

test('nextLearn reports pending same-day reviews', () => {
  const s = { ...base({ 7: learning(NOW + 5000), 8: learning(NOW + 9000), 9: card(T) }) };
  assert.deepEqual(nextLearn(s), { count: 2, at: NOW + 5000 });
  assert.equal(nextLearn(base()), null);
});

test('skipKnown marks the word and brings in a replacement new word', () => {
  let s = ensureDay(base({}, 2), ids(5), T);
  s = skipKnown(s, nextItem(s), ids(5), T);
  assert.equal(s.cards[1].known, true);
  assert.equal(s.day.newDone, 0, 'known words do not count toward the goal');
  assert.deepEqual(s.day.queue.map((x) => x.id), [2, 3]);
  assert.equal(s.day.queue[1].isNew, true);
});

test('newBatch takes up to 5 leading unseen new words', () => {
  const s = ensureDay(base({ 50: card(T) }, 8), ids(8), T);
  assert.deepEqual(newBatch(s.day.queue, new Set()), []);
  const q = s.day.queue.slice(1);
  assert.deepEqual(newBatch(q, new Set()), [1, 2, 3, 4, 5]);
  assert.deepEqual(newBatch(q, new Set([1])), []);
  assert.deepEqual(newBatch(q.slice(6), new Set()), [7, 8]);
});

test('orderBatch shuffles the batch to the front, never quizzing the last shown word first', () => {
  for (let i = 0; i < 50; i++) {
    const s = orderBatch(ensureDay(base({}, 7), ids(7), T), [1, 2, 3, 4, 5]);
    const head = s.day.queue.slice(0, 5).map((x) => x.id);
    assert.notEqual(head[0], 5);
    assert.deepEqual([...head].sort(), [1, 2, 3, 4, 5]);
    assert.deepEqual(s.day.queue.slice(5).map((x) => x.id), [6, 7]);
  }
});
