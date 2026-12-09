import { esc } from './sheet.js';
import { isDifficult } from '../core/srs.js';
import { dailyCounts, accuracyByKind, hardestWords, streak, memorizedCount, eta, GOAL } from '../core/stats.js';

const fmt = (n) => n.toLocaleString('ko-KR');
const pct = ({ right, total }) => (total ? `${Math.round((right / total) * 100)}%` : '-');
const dateKo = (key) => { const [y, m, d] = key.split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };

function chart(days) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const W = 300, H = 90, bw = W / days.length;
  const bars = days.map((d, i) => {
    const h = Math.round((d.count / max) * (H - 18));
    return `<rect x="${i * bw + 1.5}" y="${H - 14 - h}" width="${bw - 3}" height="${Math.max(h, d.count ? 2 : 0)}" rx="2"><title>${d.date}: ${d.count}개</title></rect>`;
  }).join('');
  const md = (key) => `${Number(key.slice(5, 7))}/${Number(key.slice(8))}`;
  const label = (i, x, anchor) => `<text x="${x}" y="${H - 2}" text-anchor="${anchor}">${md(days[i].date)}</text>`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="최근 30일 공부량, 최대 하루 ${max}개">${bars}${label(0, 1, 'start')}${label(days.length - 1, W - 1, 'end')}</svg>`;
}

export function render(root, ctx) {
  const { state } = ctx;
  const today = ctx.today();
  const mem = memorizedCount(state.cards);
  const when = eta(state.cards, state.log, today);
  const acc = accuracyByKind(state.log);
  const hard = hardestWords(state.cards, 20);
  const levelRows = ctx.manifest.wordLevels.map((lv) => {
    const ids = ctx.pool.filter((w) => w.level === lv).map((w) => w.id);
    const seen = ids.filter((id) => state.cards[id]).length;
    const done = ids.filter((id) => state.cards[id]?.memorized).length;
    const name = ctx.levels.find((l) => l.level === lv)?.name ?? '';
    return `<li><span>${lv}단계 ${esc(name)}</span><span class="muted small">배움 ${fmt(seen)} · 외움 ${fmt(done)} / ${fmt(ids.length)}</span></li>`;
  }).join('');

  root.innerHTML = `
    <h1>통계</h1>
    <section class="card stack">
      <div class="row between"><h2>외운 단어</h2><span class="chip">🔥 ${streak(state.log, today)}일 연속</span></div>
      <p class="big">${fmt(mem)} <span class="muted small">/ ${fmt(GOAL)}</span></p>
      <p class="muted small">남은 단어 ${fmt(GOAL - mem)}개</p>
      <p>${when ? `지금 속도라면 <b>${dateKo(when)}</b>에 1만 개를 달성해요.` : '달성 예상일은 공부 기록이 조금 쌓이면 보여 드릴게요.'}</p>
    </section>
    <section class="card stack">
      <h2>최근 30일 공부량</h2>
      ${chart(dailyCounts(state.log, 30, today))}
    </section>
    <section class="card stack">
      <h2>방식별 정답률</h2>
      <div class="stat-grid">
        <div class="stat"><span class="muted small">고르기</span><b>${pct(acc.choice)}</b></div>
        <div class="stat"><span class="muted small">쓰기</span><b>${pct(acc.write)}</b></div>
        <div class="stat"><span class="muted small">듣기</span><b>${pct(acc.listen)}</b></div>
        <div class="stat"><span class="muted small">푼 문제</span><b>${fmt(state.log.length)}</b></div>
      </div>
    </section>
    <section class="card stack">
      <h2>많이 틀린 단어</h2>
      ${hard.length ? `<ul class="list">${hard.map((id) => {
        const w = ctx.words.get(id); const c = state.cards[id];
        return `<li><span><b>${esc(w?.word ?? `#${id}`)}</b> <span class="muted small">${esc(w?.meaning ?? '')}</span></span><span class="small">${isDifficult(c) ? '🍯 어려운 단어 · ' : ''}${c.wrong}번 틀림</span></li>`;
      }).join('')}</ul>` : '<p class="muted">아직 틀린 단어가 없어요.</p>'}
      <p class="muted small">🍯 어려운 단어는 더 자주 복습해요.</p>
    </section>
    <section class="card stack">
      <h2>단계별 진도</h2>
      <ul class="list">${levelRows}</ul>
    </section>`;
}
