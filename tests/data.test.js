import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../data/${p}`, import.meta.url), 'utf8');
const wordlist = read('wordlist.txt').trim().split(/\r?\n/);
const HANGUL = /[가-힣]/;

test('wordlist: 10,000 unique lowercase headwords', () => {
  assert.equal(wordlist.length, 10000);
  const bad = wordlist.filter((w) => !/^[a-z][a-z'-]*[a-z]$|^[a-z]$/.test(w));
  assert.deepEqual(bad, []);
  const seen = new Set(); const dup = [];
  for (const w of wordlist) { if (seen.has(w)) dup.push(w); seen.add(w); }
  assert.deepEqual(dup, []);
});

const wordFiles = readdirSync(new URL('../data/', import.meta.url)).filter((f) => /^words-L\d+\.json$/.test(f));

test('at least one word file exists', () => assert.ok(wordFiles.length > 0));

for (const f of wordFiles) {
  test(`${f}: entries match wordlist and are complete`, () => {
    const lvl = Number(f.match(/\d+/)[0]);
    const words = JSON.parse(read(f));
    const ids = new Set();
    for (const w of words) {
      const where = `${f} id ${w.id} (${w.word})`;
      assert.ok(!ids.has(w.id), `duplicate ${where}`); ids.add(w.id);
      assert.equal(wordlist[w.id - 1], w.word, `wordlist mismatch ${where}`);
      assert.equal(w.level, Math.ceil(w.id / 1000), `level ${where}`);
      assert.equal(w.level, lvl, `file level ${where}`);
      for (const k of ['pos', 'meaning', 'sentence', 'answer', 'translation']) assert.ok(w[k]?.trim(), `${k} empty ${where}`);
      const re = new RegExp(`(^|[^A-Za-z'-])${w.answer.replace(/[-']/g, '\\$&')}(?=$|[^A-Za-z'-])`, 'g');
      assert.equal(w.sentence.match(re)?.length ?? 0, 1, `answer must appear exactly once ${where}: ${w.sentence}`);
      assert.match(w.meaning, HANGUL, `meaning ${where}`);
      assert.match(w.translation, HANGUL, `translation ${where}`);
    }
  });
}

test('leveltest: 10 levels x 5 items, 4 distinct options incl. the answer', () => {
  const lt = JSON.parse(read('leveltest.json'));
  assert.deepEqual(lt.map((x) => x.level), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  for (const { level, items } of lt) {
    assert.equal(items.length, 5, `level ${level}`);
    for (const it of items) {
      assert.ok(wordlist.indexOf(it.word) >= (level - 1) * 1000 && wordlist.indexOf(it.word) < level * 1000, `${it.word} not in level ${level}`);
      assert.equal(it.options.length, 4);
      assert.equal(new Set(it.options).size, 4, it.word);
      assert.ok(it.options.includes(it.meaning), it.word);
    }
  }
});
