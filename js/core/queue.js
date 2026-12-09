// The day's study queue. Items: { id, isNew, practice }. All functions return new state.
export const BACKLOG_LIMIT = 100;
export const MORE_STEP = 10;

const dueIds = (state, today) =>
  Object.entries(state.cards)
    .filter(([, c]) => c.due <= today)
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

export function popItem(state) {
  const [head, ...rest] = state.day.queue;
  const counted = head && head.isNew && !head.practice ? 1 : 0;
  return { ...state, day: { ...state.day, queue: rest, newDone: state.day.newDone + counted } };
}

export const remainingNew = (state, availableIds) => freshIds(state, availableIds).length;
