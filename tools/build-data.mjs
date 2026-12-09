// Dev tool: converts pipe-separated tables into data/*.json.
//   node tools/build-data.mjs words <table.txt> <level>   -> data/words-L<level>.json
//   node tools/build-data.mjs leveltest <table.txt>       -> data/leveltest.json
// words table:     word|pos|meaning|sentence|answer|translation|emoji(optional)
// leveltest table: level|word|meaning
import { readFileSync, writeFileSync } from 'node:fs';
const [kind, src, lvl] = process.argv.slice(2);
const list = readFileSync('data/wordlist.txt', 'utf8').trim().split(/\r?\n/);
const rows = readFileSync(src, 'utf8').trim().split(/\r?\n/).map((l) => l.split('|').map((x) => x.trim()));

if (kind === 'words') {
  const out = rows.map(([word, pos, meaning, sentence, answer, translation, emoji]) => {
    const id = list.indexOf(word) + 1;
    if (!id) throw new Error(`not in wordlist: ${word}`);
    return { id, level: Math.ceil(id / 1000), word, pos, meaning, sentence, answer, translation, ...(emoji ? { emoji } : {}) };
  });
  writeFileSync(`data/words-L${lvl}.json`, JSON.stringify(out, null, 1) + '\n');
  console.log(`words-L${lvl}.json: ${out.length}`);
} else if (kind === 'leveltest') {
  const levels = [...new Set(rows.map((r) => Number(r[0])))];
  const out = levels.map((level) => {
    const items = rows.filter((r) => Number(r[0]) === level);
    return {
      level,
      items: items.map(([, word, meaning], i) => {
        const others = items.filter((_, j) => j !== i).map((r) => r[2]).slice(0, 3);
        const options = [meaning, ...others];
        const k = i % 4; [options[0], options[k]] = [options[k], options[0]]; // vary answer position
        return { word, meaning, options };
      }),
    };
  });
  writeFileSync('data/leveltest.json', JSON.stringify(out, null, 1) + '\n');
  console.log('leveltest.json written');
}
