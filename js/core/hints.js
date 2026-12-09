export const CHOICE_HINT_MAX = 2; // 1: grey out two wrong options, 2: reveal
export const WRITE_HINT_MAX = 4;  // 1: first letter, 2: letter count, 3: meaning, 4: reveal

export function writeHint(answer, level, meaning) {
  if (level === 1) return { text: answer[0], reveal: false };
  if (level === 2) return { text: [answer[0], ...Array(answer.length - 1).fill('_')].join(' '), reveal: false };
  if (level === 3) return { text: meaning, reveal: false };
  return { text: answer, reveal: true };
}
