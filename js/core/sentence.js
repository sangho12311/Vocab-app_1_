// Split a sentence around the first whole-word match of `answer` (for the blank).
export function splitSentence(sentence, answer) {
  const re = new RegExp(`(^|[^A-Za-z'-])(${answer.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')})(?=$|[^A-Za-z'-])`);
  const m = sentence.match(re);
  if (!m) return [sentence, ''];
  const at = m.index + m[1].length;
  return [sentence.slice(0, at), sentence.slice(at + answer.length)];
}
