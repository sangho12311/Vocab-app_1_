export function shuffle(arr, rng = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Wrong options: same level + pos first, then same level, then anything.
export function pickDistractors(word, pool, field, n = 3, rng = Math.random) {
  const tiers = [
    (w) => w.level === word.level && w.pos === word.pos,
    (w) => w.level === word.level,
    () => true,
  ];
  const out = [];
  const used = new Set([word[field]]);
  for (const ok of tiers) {
    for (const w of shuffle(pool.filter((w) => w.id !== word.id && ok(w)), rng)) {
      if (out.length === n) return out;
      if (used.has(w[field])) continue;
      used.add(w[field]);
      out.push(w[field]);
    }
  }
  return out;
}

// A sentence-start answer is capitalized; give the wrong options the same first letter case so case isn't a clue.
export const matchCase = (option, answer) =>
  /^\p{Lu}/u.test(answer) ? option[0].toUpperCase() + option.slice(1) : option;
