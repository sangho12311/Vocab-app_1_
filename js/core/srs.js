import { addDays } from './date.js';

export const STEPS = [1, 3, 7, 14, 30, 90];
const MEMORIZED_STEP = STEPS.length - 1; // reaching the 90-day step = memorized

export const isDifficult = (c) => c.lapses >= 3 && !c.memorized;

const interval = (c) => {
  const days = STEPS[c.step];
  return isDifficult(c) ? Math.max(1, Math.round(days / 2)) : days;
};

// card undefined = first quiz of a new word.
export function applyAnswer(card, { correct, hintUsed, practice = false }, today) {
  const c = card
    ? { ...card }
    : { step: 0, due: today, memorized: false, lapses: 0, wrong: 0, right: 0 };
  if (correct) c.right++; else c.wrong++;
  if (practice) return c; // same-day re-ask: schedule already reset

  if (!correct) {
    if (card) c.lapses++;
    c.step = 0;
    c.memorized = false;
  } else if (card && !hintUsed) {
    c.step = Math.min(c.step + 1, MEMORIZED_STEP);
    if (c.step === MEMORIZED_STEP) c.memorized = true;
  }
  c.due = addDays(today, interval(c));
  return c;
}
