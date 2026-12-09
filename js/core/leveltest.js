export const PER_LEVEL = 5;
export const PASS = 4;
export const LEVELS = 10;

export const createTest = () => ({ level: 1, index: 0, correct: 0, done: false, result: null });

// Climb level by level; stop at the first level that can no longer be passed.
export function answerTest(t, correct) {
  const n = { ...t, index: t.index + 1, correct: t.correct + (correct ? 1 : 0) };
  const wrong = n.index - n.correct;
  if (wrong > PER_LEVEL - PASS) return { ...n, done: true, result: n.level };
  if (n.index < PER_LEVEL) return n;
  if (n.level === LEVELS) return { ...n, done: true, result: LEVELS };
  return { level: n.level + 1, index: 0, correct: 0, done: false, result: null };
}
