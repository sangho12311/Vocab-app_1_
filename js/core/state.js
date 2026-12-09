import { todayKey } from './date.js';

export const SCHEMA_VERSION = 1;

export const defaultState = () => ({
  version: SCHEMA_VERSION,
  settings: { dailyGoal: 30, startLevel: null, theme: 'auto', silent: false, modes: 'auto' },
  cards: {},
  log: [],      // [ts, id, modeIndex, hintLevel, correct 0|1, ms, stepBefore (-1 new), practice 0|1]
  reports: [],  // { id, reason, note, ts }
  day: { date: null, queue: [], newDone: 0, extraNew: 0 },
  lastBackup: null,
  onboarded: false,
});

// version -> function(state) returning the next version. Add an entry when SCHEMA_VERSION goes up.
const MIGRATIONS = {};

export function migrate(raw) {
  let s = raw;
  while (s.version < SCHEMA_VERSION) s = { ...MIGRATIONS[s.version](s), version: s.version + 1 };
  const d = defaultState();
  return {
    ...d, ...s,
    settings: { ...d.settings, ...s.settings },
    day: { ...d.day, ...s.day },
  };
}

export const toBackup = (state, now = new Date()) => ({
  filename: `vocab-backup-${todayKey(now)}.json`,
  json: JSON.stringify(state, null, 2),
});

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);

export function parseBackup(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { return { ok: false, error: '백업 파일을 읽을 수 없어요. 파일이 손상됐거나 다른 파일이에요.' }; }
  if (!isObj(raw) || typeof raw.version !== 'number' || !isObj(raw.cards)
      || (raw.log !== undefined && !Array.isArray(raw.log))) {
    return { ok: false, error: '이 앱의 백업 파일이 아니에요.' };
  }
  if (raw.version > SCHEMA_VERSION) {
    return { ok: false, error: '더 새로운 버전에서 만든 백업이에요. 앱을 먼저 업데이트해 주세요.' };
  }
  return { ok: true, state: migrate(raw) };
}
