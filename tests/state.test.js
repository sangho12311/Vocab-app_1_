import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMA_VERSION, defaultState, migrate, toBackup, parseBackup } from '../js/core/state.js';

test('default state shape', () => {
  const s = defaultState();
  assert.equal(s.version, SCHEMA_VERSION);
  assert.deepEqual(s.settings, { dailyGoal: 30, startLevel: null, theme: 'auto', silent: false, modes: 'auto' });
  assert.deepEqual(s.cards, {});
  assert.deepEqual(s.log, []);
  assert.deepEqual(s.reports, []);
  assert.deepEqual(s.day, { date: null, queue: [], newDone: 0, extraNew: 0 });
  assert.equal(s.lastBackup, null);
  assert.equal(s.onboarded, false);
});

test('default state is a fresh object each time', () => {
  defaultState().cards.x = 1;
  assert.deepEqual(defaultState().cards, {});
});

test('migrate fills missing fields', () => {
  const s = migrate({ version: 1, settings: { dailyGoal: 50 }, cards: { 3: { step: 1 } } });
  assert.equal(s.settings.dailyGoal, 50);
  assert.equal(s.settings.silent, false);
  assert.deepEqual(s.cards, { 3: { step: 1 } });
  assert.deepEqual(s.log, []);
});

test('backup round trip', () => {
  const s = { ...defaultState(), cards: { 7: { step: 2 } }, log: [[1, 7, 0, 0, 1, 900, -1, 0]] };
  const b = toBackup(s, new Date(2026, 11, 9));
  assert.equal(b.filename, 'vocab-backup-2026-12-09.json');
  assert.match(b.json, /\n  "version"/);
  const r = parseBackup(b.json);
  assert.equal(r.ok, true);
  assert.deepEqual(r.state, s);
});

test('rejects invalid backup', () => {
  for (const bad of ['abc', '{}', '[]', 'null', '{"version":1,"cards":"x"}', '{"version":1,"cards":{},"log":{}}']) {
    const r = parseBackup(bad);
    assert.equal(r.ok, false, bad);
    assert.ok(r.error.length > 0);
  }
});

test('rejects newer schema', () => {
  const r = parseBackup(JSON.stringify({ ...defaultState(), version: SCHEMA_VERSION + 1 }));
  assert.equal(r.ok, false);
  assert.match(r.error, /앱을 먼저 업데이트/);
});
