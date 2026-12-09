export const gradeTyped = (input, expected) =>
  input.trim().toLowerCase() === expected.trim().toLowerCase();

export const expectedAnswer = (word, mode) => (mode === 'meaningWrite' ? word.word : word.answer);
