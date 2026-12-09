import { markKnown } from './srs.js';
import { shuffle } from './choices.js';

// The day's study queue. Items: { id, isNew, practice }. All functions return new state.
export const BACKLOG_LIMIT = 100;
export const MORE_STEP = 10;

// Cards in same-day review (c.learn set) come in through pullDue, by the minute.
const dueIds = (state, today) =>
  Object.entries(state.cards)
    .filter(([, c]) => c.learn === undefined && c.due <= today)
    .sort(([a, x], [b, y]) => (x.due < y.due ? -1 : x.due > y.due ? 1 : a - b))
    .map(([id]) => Number(id));

export const newWordsPaused = (state, today) => dueIds(state, today).length > BACKLOG_LIMIT;

const freshIds = (state, availableIds) => {
  const queued = new Set(state.day.queue.map((x) => x.id));
  return availableIds.filter((id) => !(id in state.cards) && !queued.has(id));
};

export function ensureDay(state, availableIds, today) {
  if (state.day.date === today) return state;
  const reviews = dueIds(state, today);
  const empty = { ...state, day: { date: today, queue: [], newDone: 0, extraNew: 0 } };
  const goal = reviews.length > BACKLOG_LIMIT ? 0 : state.settings.dailyGoal;
  const fresh = freshIds(empty, availableIds).slice(0, goal);
  empty.day.queue = [
    ...reviews.map((id) => ({ id, isNew: false, practice: false })),
    ...fresh.map((id) => ({ id, isNew: true, practice: false })),
  ];
  return empty;
}

export function addMore(state, availableIds, n = MORE_STEP) {
  const fresh = freshIds(state, availableIds).slice(0, n);
  return {
    ...state,
    day: {
      ...state.day,
      queue: [...state.day.queue, ...fresh.map((id) => ({ id, isNew: true, practice: false }))],
      extraNew: state.day.extraNew + fresh.length,
    },
  };
}

export const requeue = (state, id) => ({
  ...state, day: { ...state.day, queue: [...state.day.queue, { id, isNew: false, practice: true }] },
});

export const nextItem = (state) => state.day.queue[0] ?? null;

// Removes the item that was answered (not blindly the head: the day may have been rebuilt meanwhile).
export function popItem(state, item = state.day.queue[0]) {
  const i = item ? state.day.queue.findIndex((x) => x.id === item.id && x.practice === item.practice) : -1;
  if (i < 0) return state;
  const removed = state.day.queue[i];
  const counted = removed.isNew && !removed.practice ? 1 : 0;
  return { ...state, day: { ...state.day, queue: state.day.queue.filter((_, j) => j !== i), newDone: state.day.newDone + counted } };
}

const learningCards = (state) => Object.entries(state.cards).filter(([, c]) => c.learn !== undefined);

export function pullDue(state, now) {
  const queued = new Set(state.day.queue.map((x) => x.id));
  const due = learningCards(state)
    .filter(([id, c]) => c.dueAt <= now && !queued.has(Number(id)))
    .sort(([, a], [, b]) => a.dueAt - b.dueAt)
    .map(([id]) => ({ id: Number(id), isNew: false, practice: false }));
  return due.length ? { ...state, day: { ...state.day, queue: [...due, ...state.day.queue] } } : state;
}

// Same-day reviews still waiting: how many, and when the first one is due.
export function nextLearn(state) {
  const times = learningCards(state).map(([, c]) => c.dueAt);
  return times.length ? { count: times.length, at: Math.min(...times) } : null;
}

// "알아요": the word skips ahead, doesn't count toward the goal, and a fresh word takes its place.
export function skipKnown(state, item, availableIds, today) {
  const s = { ...state, cards: { ...state.cards, [item.id]: markKnown(today) },
    day: { ...state.day, queue: state.day.queue.filter((x) => x !== item) } };
  const fresh = freshIds(s, availableIds).slice(0, 1);
  return { ...s, day: { ...s.day, queue: [...s.day.queue, ...fresh.map((id) => ({ id, isNew: true, practice: false }))] } };
}

export const BATCH = 5;
export function newBatch(queue, seen, n = BATCH) {
  const ids = [];
  for (const x of queue) {
    if (ids.length === n || !x.isNew || x.practice || seen.has(x.id)) break;
    ids.push(x.id);
  }
  return ids;
}

// Quiz the shown batch in shuffled order, never starting with the word seen last.
export function orderBatch(state, ids) {
  const inBatch = (x) => ids.includes(x.id) && x.isNew && !x.practice;
  const items = shuffle(state.day.queue.filter(inBatch));
  if (items.length > 1 && items[0].id === ids.at(-1)) items.push(items.shift());
  return { ...state, day: { ...state.day, queue: [...items, ...state.day.queue.filter((x) => !inBatch(x))] } };
}

export const remainingNew = (state, availableIds) => freshIds(state, availableIds).length;
