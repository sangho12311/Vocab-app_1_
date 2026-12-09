// Index order is stored in the answer log: only ever append.
export const MODES = ['blankChoice', 'meaningChoice', 'listenChoice', 'blankWrite', 'meaningWrite', 'dictation'];
export const KIND = {
  blankChoice: 'choice', meaningChoice: 'choice', listenChoice: 'choice',
  blankWrite: 'write', meaningWrite: 'write', dictation: 'write',
};
export const LISTEN = new Set(['listenChoice', 'dictation']);

function autoModes(card) {
  const step = card ? card.step : -1;
  if (step <= 0) return ['blankChoice', 'meaningChoice'];
  if (step <= 2) return ['blankWrite', 'meaningWrite'];
  return MODES;
}

// settings.modes: 'auto' or an array of kinds: 'choice' | 'write' | 'listen'.
export function pickMode(card, settings, rng = Math.random) {
  let list = settings.modes === 'auto' || !Array.isArray(settings.modes) || !settings.modes.length
    ? autoModes(card)
    : MODES.filter((m) => settings.modes.includes(KIND[m]) || (LISTEN.has(m) && settings.modes.includes('listen')));
  if (Array.isArray(settings.modes) && !settings.modes.includes('listen')) list = list.filter((m) => !LISTEN.has(m));
  if (settings.silent) list = list.filter((m) => !LISTEN.has(m));
  if (!list.length) list = autoModes(card).filter((m) => !LISTEN.has(m));
  return list[Math.floor(rng() * list.length)];
}
