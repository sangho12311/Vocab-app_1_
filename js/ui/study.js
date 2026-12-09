// Study session: new words are shown 5 at a time, then quizzed shuffled (six modes) -> feedback -> next.
// Correct answers move on by themselves; same-day reviews are pulled in as they come due.
import { mascot } from './bear.js';
import { openSheet, esc } from './sheet.js';
import { speak } from '../tts.js';
import { applyAnswer, isDifficult } from '../core/srs.js';
import { MODES, KIND, LISTEN, pickMode } from '../core/modes.js';
import { writeHint, CHOICE_HINT_MAX, WRITE_HINT_MAX } from '../core/hints.js';
import { gradeTyped, expectedAnswer } from '../core/grade.js';
import { pickDistractors, shuffle, matchCase } from '../core/choices.js';
import { nextItem, popItem, requeue, addMore, remainingNew, pullDue, skipKnown, newBatch, orderBatch } from '../core/queue.js';
import { laterNote } from './home.js';
import { splitSentence } from '../core/sentence.js';
import { fit } from './fit.js';

const POS_KO = { noun: '명사', verb: '동사', adj: '형용사', adv: '부사', prep: '전치사', conj: '접속사', pron: '대명사', int: '감탄사' };
const OPTION_FIELD = { blankChoice: 'answer', meaningChoice: 'meaning', listenChoice: 'word' };
const REPORT_REASONS = [
  { value: 'meaning', label: '뜻이 틀렸어요' },
  { value: 'sentence', label: '예문이 어색해요' },
  { value: 'translation', label: '번역이 틀렸어요' },
  { value: 'other', label: '기타' },
];
const CHEERS = ['괜찮아요, 다음엔 맞힐 거예요!', '틀려도 괜찮아요. 다시 나올 때 기억날 거예요!', '아깝다! 한 번 더 보면 기억나요.'];
const PRAISES = ['정답이에요! 🍯', '잘했어요! 🍯', '완벽해요! 🍯'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const AUTO_NEXT_MS = 700;

export function render(root, ctx, params = {}) {
  let s = null; // current item view-state
  const seen = new Set(); // new words already introduced this session
  let batch = null; // { ids, i }: new words being introduced

  const blank = (answer, content, filled = false) =>
    `<span class="blank fit${filled ? ' filled' : ''}" style="--w:${answer.length + 1}ch">${content ? esc(content) : '&nbsp;'}</span>`;
  const sentenceHTML = (w, content, filled) => {
    const [a, b] = splitSentence(w.sentence, w.answer);
    return `<p class="sentence fit">${esc(a)}${blank(w.answer, content, filled)}${esc(b)}</p>`;
  };
  const progress = () => {
    const done = s.doneCount;
    const total = done + ctx.state.day.queue.length;
    return `<div class="bar">
      <button class="chip" data-home aria-label="그만하고 홈으로">✕</button>
      <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><i style="width:${total ? (done / total) * 100 : 100}%"></i></div>
      <span>${done}/${total}</span></div>`;
  };
  const reportBtn = '<button class="chip" data-report>🚩 이상해요</button>';

  function bind() {
    root.querySelector('[data-home]')?.addEventListener('click', () => ctx.go('home'));
    root.querySelector('[data-report]')?.addEventListener('click', report);
    root.querySelectorAll('[data-say]').forEach((b) => b.addEventListener('click', () => {
      const ok = speak(b.dataset.say === 'word' ? s.word.word : s.word.sentence, { slow: 'slow' in b.dataset });
      if (!ok) b.replaceWith(Object.assign(document.createElement('span'), { className: 'small muted', textContent: '이 기기에서 음성을 쓸 수 없어요' }));
    }));
  }

  async function report() {
    const r = await openSheet({ title: '무엇이 이상한가요?', text: `<b>${esc(s.word.word)}</b> — 다음 업데이트 때 고칠게요.`, options: REPORT_REASONS, note: true });
    if (!r) return;
    await ctx.commit({ ...ctx.state, reports: [...ctx.state.reports, { id: s.word.id, reason: r.value, note: r.note, ts: Date.now() }] });
    const bubble = root.querySelector('.bubble');
    if (bubble) bubble.textContent = '고마워요! 다음 업데이트 때 고칠게요.';
  }

  async function showNext() {
    const pulled = pullDue(ctx.state, Date.now());
    if (pulled !== ctx.state) await ctx.commit(pulled);
    const item = nextItem(ctx.state);
    if (!item) return renderDone();
    const word = ctx.words.get(item.id);
    if (!word) { await ctx.commit(popItem(ctx.state)); return showNext(); } // word data removed: skip
    s = { item, word, card: ctx.state.cards[item.id], doneCount: s?.doneCount ?? 0, hint: 0, result: null };
    if (item.isNew && !item.practice && !seen.has(item.id)) {
      batch = { ids: newBatch(ctx.state.day.queue, seen), i: 0 };
      return renderIntro();
    }
    startQuiz();
  }

  async function nextIntro() {
    if (batch.i < batch.ids.length) {
      const id = batch.ids[batch.i];
      s = { ...s, item: ctx.state.day.queue.find((x) => x.id === id && x.isNew && !x.practice), word: ctx.words.get(id), card: undefined };
      return renderIntro();
    }
    const ids = batch.ids;
    batch = null;
    await ctx.commit(orderBatch(ctx.state, ids));
    showNext();
  }

  async function knowIt() {
    await ctx.commit(skipKnown(ctx.state, s.item, ctx.available(), ctx.today()));
    batch.ids.splice(batch.i, 1);
    nextIntro();
  }

  function renderIntro() {
    const w = s.word;
    const { i, ids } = batch;
    const last = i === ids.length - 1;
    root.innerHTML = `
      ${progress()}
      ${mascot('happy', i === 0 && ids.length > 1 ? `새 단어 ${ids.length}개를 먼저 보고, 섞어서 퀴즈를 풀어요!` : '소리 내어 읽어 봐요.')}
      <section class="card stack">
        <div class="row between"><span class="chip">새 단어 ${i + 1}/${ids.length}</span>${reportBtn}</div>
        <p class="word-title fit">${w.emoji ? `${w.emoji} ` : ''}${esc(w.word)}</p>
        <p><span class="muted small">${POS_KO[w.pos] || esc(w.pos)}</span> <b>${esc(w.meaning)}</b></p>
        <p class="sentence fit">${esc(w.sentence)}</p>
        <p class="translation">${esc(w.translation)}</p>
        <div class="tools">
          <button class="chip" data-say="word">🔊 단어</button>
          <button class="chip" data-say="sentence">🔊 문장</button>
          <button class="chip" data-say="sentence" data-slow>🐢 느리게</button>
        </div>
      </section>
      <div class="grow"></div>
      <button class="btn block" data-known>👍 이미 알아요</button>
      <button class="btn primary block" data-intro-next>${last ? '퀴즈 시작' : '다음 단어'}</button>`;
    bind();
    fit(root);
    root.querySelector('[data-known]').onclick = knowIt;
    root.querySelector('[data-intro-next]').onclick = () => { seen.add(w.id); batch.i++; nextIntro(); };
  }

  function startQuiz(forceMode) {
    const { word, card } = s;
    s.mode = forceMode || params.mode || pickMode(card, ctx.state.settings);
    s.hint = 0;
    s.disabled = null;
    s.started = Date.now();
    if (KIND[s.mode] === 'choice') {
      const field = OPTION_FIELD[s.mode];
      const correct = word[field];
      s.options = shuffle([correct, ...pickDistractors(word, ctx.pool, field, 3).map((o) => (field === 'answer' ? matchCase(o, correct) : o))]);
      s.correctOption = correct;
    }
    renderQuiz();
    if (LISTEN.has(s.mode)) speak(s.mode === 'listenChoice' ? word.word : word.sentence);
  }

  function promptHTML() {
    const w = s.word;
    // Letter hints stay visible once given: first letter in the blank, the letter-count pattern on its own
    // line (it can be long, so it may wrap between letters but never sits inside the one-line blank).
    const write = KIND[s.mode] === 'write';
    const ans = expectedAnswer(w, s.mode);
    const first = write && s.hint >= 1 ? writeHint(ans, 1, w.meaning).text : '';
    const pattern = write && s.hint >= 2 ? writeHint(ans, 2, w.meaning).text : '';
    const patternRow = pattern ? `<p>힌트: <span class="hint-text">${esc(pattern)}</span></p>` : '';
    switch (s.mode) {
      case 'blankChoice':
        return `${sentenceHTML(w, '')}<p class="translation">${esc(w.translation)}</p>`;
      case 'blankWrite':
        return `${sentenceHTML(w, first)}${patternRow}<p class="translation">${esc(w.translation)}</p>`;
      case 'meaningChoice':
        return `<p class="word-title fit">${esc(w.word)}</p><div class="tools"><button class="chip" data-say="word">🔊 단어 듣기</button></div>`;
      case 'listenChoice':
        return `<p class="muted">소리를 듣고 알맞은 단어를 골라요.</p><div class="tools"><button class="chip" data-say="word">🔊 다시 듣기</button><button class="chip" data-say="word" data-slow>🐢 느리게</button></div>`;
      case 'meaningWrite':
        return `<p class="muted small">이 뜻의 영어 단어를 써요 (${POS_KO[w.pos] || esc(w.pos)})</p><p class="big">${esc(w.meaning)}</p>${patternRow || (first ? `<p>힌트: <span class="hint-text">${esc(first)}</span></p>` : '')}`;
      case 'dictation':
        return `<p class="muted small">문장을 듣고 빈칸을 채워요.</p>${sentenceHTML(w, first)}${patternRow}<div class="tools"><button class="chip" data-say="sentence">🔊 다시 듣기</button><button class="chip" data-say="sentence" data-slow>🐢 느리게</button></div>`;
    }
    return '';
  }

  function renderQuiz() {
    const choice = KIND[s.mode] === 'choice';
    const maxHint = choice ? CHOICE_HINT_MAX : WRITE_HINT_MAX;
    const meaningHint = !choice && s.hint >= 3 ? `<p class="notice">뜻: <b>${esc(s.word.meaning)}</b></p>` : '';
    const silent = ctx.state.settings.silent;
    root.innerHTML = `
      ${progress()}
      ${mascot('idle', s.item.practice ? '아까 틀린 단어예요. 다시 해 봐요!' : isDifficult(s.card || { lapses: 0 }) ? '🍯 어려운 단어예요. 천천히!' : '할 수 있어요!')}
      <section class="card stack">
        <div class="row between"><span class="chip">${s.item.practice ? '다시 풀기' : s.item.isNew ? '새 단어' : '복습'}</span>${reportBtn}</div>
        ${promptHTML()}
        ${meaningHint}
      </section>
      ${choice
        ? `<div class="choices">${s.options.map((o, i) => `<button class="opt fit" data-opt="${i}" ${s.disabled?.has(o) ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>`
        : `<form class="stack" data-form>
             <input class="answer-input" name="a" aria-label="정답 입력" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done">
             <button class="btn primary block" type="submit">확인</button>
           </form>`}
      <div class="tools">
        <button class="chip" data-hint>💡 ${s.hint + 1 >= maxHint ? '정답 보기' : `힌트 ${s.hint + 1}`}</button>
        <button class="chip" data-silent aria-pressed="${silent}">${silent ? '🔇 소리 없이 켜짐' : '🔈 소리 없이'}</button>
      </div>`;
    bind();
    fit(root);
    if (choice) {
      root.querySelectorAll('[data-opt]').forEach((b) => b.addEventListener('click', () => answer(s.options[b.dataset.opt] === s.correctOption, s.options[b.dataset.opt])));
    } else {
      const form = root.querySelector('[data-form]');
      const input = form.elements.a;
      input.addEventListener('focus', () => setTimeout(() => input.scrollIntoView({ block: 'center' }), 300));
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!input.value.trim()) return input.focus();
        answer(gradeTyped(input.value, expectedAnswer(s.word, s.mode)), input.value.trim());
      });
    }
    root.querySelector('[data-hint]').onclick = useHint;
    root.querySelector('[data-silent]').onclick = toggleSilent;
  }

  function useHint() {
    const choice = KIND[s.mode] === 'choice';
    s.hint++;
    if (s.hint >= (choice ? CHOICE_HINT_MAX : WRITE_HINT_MAX)) return answer(false, null, true);
    if (choice) s.disabled = new Set(s.options.filter((o) => o !== s.correctOption).slice(0, 2));
    const typed = root.querySelector('.answer-input')?.value;
    renderQuiz();
    if (typed) root.querySelector('.answer-input').value = typed;
  }

  async function toggleSilent() {
    const silent = !ctx.state.settings.silent;
    await ctx.commit({ ...ctx.state, settings: { ...ctx.state.settings, silent } });
    if (silent && LISTEN.has(s.mode)) { s.disabled = null; return startQuiz(); }
    renderQuiz();
  }

  async function answer(correct, given, revealed = false) {
    if (s.result) return;
    const { item, card, word } = s;
    s.result = { correct, given, revealed };
    const entry = [Date.now(), item.id, MODES.indexOf(s.mode), s.hint, correct ? 1 : 0, Date.now() - s.started, card ? card.step : -1, item.practice ? 1 : 0];
    let next = {
      ...ctx.state,
      log: [...ctx.state.log, entry],
      cards: { ...ctx.state.cards, [item.id]: applyAnswer(card, { correct, hintUsed: s.hint > 0, practice: item.practice }, ctx.today(), Date.now()) },
    };
    next = popItem(next, item);
    if (!correct) next = requeue(next, item.id);
    s.doneCount++;
    await ctx.commit(next);
    renderFeedback(word);
  }

  function renderFeedback(w) {
    const { correct, given, revealed } = s.result;
    const target = expectedAnswer(w, s.mode);
    if (correct) { // quick flash, then on to the next question by itself
      root.innerHTML = `
        ${progress()}
        ${mascot('happy', pick(PRAISES))}
        <section class="feedback good stack" role="status" data-auto>
          <p class="big fit">${esc(w.word)}</p>
          <p>${esc(w.meaning)}</p>
        </section>`;
      fit(root);
      setTimeout(() => { if (root.querySelector('[data-auto]')) { s.disabled = null; showNext(); } }, AUTO_NEXT_MS);
      return;
    }
    root.innerHTML = `
      ${progress()}
      ${mascot('cheer', pick(CHEERS))}
      <section class="feedback bad stack" role="status">
        <p class="big">${revealed ? '정답을 확인해요' : '아쉬워요'}</p>
        ${given ? `<p>내 답: <s>${esc(given)}</s></p>` : ''}
        <p>정답: <b class="hint-text">${esc(target)}</b></p>
      </section>
      <section class="card stack">
        <div class="row" style="justify-content:flex-end">${reportBtn}</div><p class="word-title fit">${w.emoji ? `${w.emoji} ` : ''}${esc(w.word)}</p>
        <p><span class="muted small">${POS_KO[w.pos] || esc(w.pos)}</span> <b>${esc(w.meaning)}</b></p>
        ${sentenceHTML(w, w.answer, true)}
        <p class="translation">${esc(w.translation)}</p>
        <div class="tools">
          <button class="chip" data-say="word">🔊 단어</button>
          <button class="chip" data-say="sentence">🔊 문장</button>
          <button class="chip" data-say="sentence" data-slow>🐢 느리게</button>
        </div>
      </section>
      <div class="grow"></div>
      <button class="btn primary block" data-next>다음</button>`;
    bind();
    fit(root);
    const nextBtn = root.querySelector('[data-next]');
    nextBtn.onclick = () => { s.disabled = null; showNext(); };
    nextBtn.focus();
  }

  function renderDone() {
    const st = ctx.state;
    const left = remainingNew(st, ctx.available());
    const goalMet = st.day.newDone >= st.settings.dailyGoal;
    root.innerHTML = `
      ${mascot('proud', goalMet ? '오늘 목표 달성! 정말 대단해요! 🎉' : '오늘 할 일을 다 했어요! 🎉')}
      <section class="card stack center">
        <p class="big">${goalMet ? '목표 달성!' : '오늘 할 일 끝!'}</p>
        <p class="muted">오늘 새 단어 ${st.day.newDone}개를 배웠어요.</p>
        ${laterNote(st)}
        ${left === 0 ? '<p class="notice small">새 단어 묶음을 기다리는 중이에요. 다음 업데이트 때 추가돼요.</p>' : ''}
      </section>
      <div class="grow"></div>
      <button class="btn primary block" data-more ${left === 0 ? 'disabled' : ''}>새 단어 10개 더</button>
      <button class="btn block" data-home>홈으로</button>`;
    root.querySelector('[data-home]').onclick = () => ctx.go('home');
    root.querySelector('[data-more]').onclick = async () => {
      await ctx.commit(addMore(ctx.state, ctx.available()));
      showNext();
    };
  }

  // --- start ---
  (async () => {
    if (params.more) await ctx.commit(addMore(ctx.state, ctx.available()));
    if (params.id) { // layout-check: put a given word first
      const id = Number(params.id);
      const q = ctx.state.day.queue.filter((x) => x.id !== id);
      await ctx.commit({ ...ctx.state, day: { ...ctx.state.day, queue: [{ id, isNew: params.phase === 'intro', practice: false }, ...q] } });
    }
    if (params.phase === 'done') return renderDone();
    await showNext();
    if (params.phase && params.phase !== 'intro' && s?.item.isNew && !s.result && !s.mode) startQuiz();
    for (let i = 0; i < Number(params.hint || 0); i++) useHint();
    if (params.phase === 'feedback') answer(params.correct === '1', params.correct === '1' ? null : 'wrong');
  })();
}
