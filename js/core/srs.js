import { addDays } from './date.js';

export const STEPS = [1, 3, 7, 14, 30, 90];
const MEMORIZED_STEP = STEPS.length - 1; // reaching the 90-day step = memorized

// Same-day reviews (minutes) before a new or forgotten word goes on the day steps.
export const LEARN_MIN = [10, 180];
const KNOWN_STEP = 3; // "알아요": first check after STEPS[3] = 14 days

export const markKnown = (today) =>
  ({ step: KNOWN_STEP, due: addDays(today, STEPS[KNOWN_STEP]), memorized: false, lapses: 0, wrong: 0, right: 0, known: true });

const learnAt = (c, stage, now) => { c.learn = stage; c.dueAt = now + LEARN_MIN[stage] * 60000; return c; };

export const isDifficult = (c) => c.lapses >= 3 && !c.memorized;

const interval = (c) => {
  const days = STEPS[c.step];
  return isDifficult(c) ? Math.max(1, Math.round(days / 2)) : days;
};

// card undefined = first quiz of a new word.
export function applyAnswer(card, { correct, hintUsed, practice = false }, today, now = Date.now()) {
  const c = card
    ? { ...card }
    : { step: 0, due: today, memorized: false, lapses: 0, wrong: 0, right: 0 };
  if (correct) c.right++; else c.wrong++;
  if (practice) return c; // same-day re-ask: schedule already reset

  const learning = card && card.learn !== undefined;
  c.due = today;
  if (!correct) {
    if (card && !learning) c.lapses++;
    c.step = 0;
    c.memorized = false;
    return learnAt(c, 0, now);
  }
  if (!card) return learnAt(c, 0, now);
  if (learning) {
    if (hintUsed) return learnAt(c, c.learn, now);
    if (c.learn + 1 < LEARN_MIN.length) return learnAt(c, c.learn + 1, now);
    delete c.learn;
    delete c.dueAt;
  } else if (!hintUsed) {
    c.step = Math.min(c.step + 1, MEMORIZED_STEP);
    if (c.step === MEMORIZED_STEP) c.memorized = true;
  }
  c.due = addDays(today, interval(c));
  return c;
}
