import { openSheet, esc } from './sheet.js';
import { toBackup, parseBackup } from '../core/state.js';
import { ensureDay } from '../core/queue.js';

const KINDS = [['choice', '고르기'], ['write', '쓰기'], ['listen', '듣기']];

export async function exportBackup(ctx) {
  const { filename, json } = toBackup(ctx.state);
  const file = new File([json], filename, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: filename });
    else {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: filename });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
  } catch (e) {
    if (e.name === 'AbortError') return false; // user closed the share sheet
    throw e;
  }
  await ctx.commit({ ...ctx.state, lastBackup: ctx.today() });
  return true;
}

export function render(root, ctx, params = {}) {
  const st = ctx.state.settings;
  const set = (patch) => ctx.commit({ ...ctx.state, settings: { ...ctx.state.settings, ...patch } });
  const modes = st.modes === 'auto' ? [] : st.modes;
  const hasData = new Set(ctx.manifest.wordLevels);

  root.innerHTML = `
    <h1>설정</h1>
    <section class="card stack">
      <h2>공부</h2>
      <label class="field"><span>하루 새 단어 목표</span>
        <input type="number" inputmode="numeric" min="5" max="200" step="5" value="${st.dailyGoal}" data-goal></label>
      <p class="muted small">목표는 상한이 아니에요. 다 하면 [새 단어 10개 더] 버튼으로 계속할 수 있어요.</p>
      <label class="field"><span>시작 단계</span>
        <select data-level>${ctx.levels.map((l) => `<option value="${l.level}" ${l.level === st.startLevel ? 'selected' : ''} ${hasData.has(l.level) || l.level === st.startLevel ? '' : 'disabled'}>${l.level}단계 ${esc(l.name)}${hasData.has(l.level) ? '' : ' (준비 중)'}</option>`).join('')}</select></label>
      <div class="stack"><span>학습 방식</span>
        <div class="tools" style="justify-content:flex-start">
          <button class="chip" data-mode="auto" aria-pressed="${st.modes === 'auto'}">자동 섞기</button>
          ${KINDS.map(([k, n]) => `<button class="chip" data-mode="${k}" aria-pressed="${modes.includes(k)}">${n}</button>`).join('')}
        </div>
        <p class="muted small">자동 섞기는 처음엔 고르기, 익숙해지면 쓰기, 더 익숙해지면 듣기 문제를 내요.</p>
      </div>
      <div class="switch"><span>소리 없이 (듣기 문제 빼기)</span>
        <button class="chip" data-silent aria-pressed="${st.silent}">${st.silent ? '켜짐' : '꺼짐'}</button></div>
    </section>
    <section class="card stack">
      <h2>화면</h2>
      <label class="field"><span>테마</span>
        <select data-theme>${[['auto', '자동 (휴대폰 설정 따라감)'], ['light', '밝게'], ['dark', '어둡게']].map(([v, n]) => `<option value="${v}" ${st.theme === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    </section>
    <section class="card stack" id="backup">
      <h2>백업</h2>
      <p class="muted small">${ctx.state.lastBackup ? `마지막 백업: ${ctx.state.lastBackup}` : '아직 백업한 적이 없어요.'} 학습 기록은 이 휴대폰에만 있어요. 가끔 백업해 두세요.</p>
      <button class="btn block primary" data-export>💾 백업 파일 내보내기</button>
      <label class="btn block">📂 백업 불러오기<input type="file" accept="application/json,.json" data-import hidden></label>
      <p class="small" data-msg role="status"></p>
    </section>
    <section class="card stack">
      <h2>정보</h2>
      <p class="small">신고한 항목 ${ctx.state.reports.length}개 · 푼 문제 ${ctx.state.log.length.toLocaleString('ko-KR')}개</p>
      <p class="muted small">업데이트 때 백업 파일을 주시면 신고한 단어를 고치고 기록을 분석해 드려요.</p>
      <p class="muted small">살구 곰 영단어 v${esc(ctx.manifest.appVersion)}</p>
    </section>`;

  const msg = root.querySelector('[data-msg]');
  root.querySelector('[data-goal]').addEventListener('change', (e) => {
    const v = Math.min(200, Math.max(5, Math.round(Number(e.target.value) / 5) * 5 || 30));
    e.target.value = v;
    set({ dailyGoal: v });
  });
  root.querySelector('[data-level]').addEventListener('change', async (e) => {
    // Rebuild today's queue with words from the new level; keep today's new-word count.
    const s = ctx.state;
    const level = Number(e.target.value);
    const ids = ctx.pool.filter((w) => w.level >= level).map((w) => w.id);
    const fresh = ensureDay({ ...s, settings: { ...s.settings, startLevel: level }, day: { ...s.day, date: null } }, ids, ctx.today());
    await ctx.commit({ ...fresh, day: { ...fresh.day, newDone: s.day.newDone } });
  });
  root.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', async () => {
    const m = b.dataset.mode;
    let next = m === 'auto' ? 'auto' : modes.includes(m) ? modes.filter((x) => x !== m) : [...modes, m];
    if (Array.isArray(next) && !next.length) next = 'auto';
    await set({ modes: next });
    render(root, ctx);
  }));
  root.querySelector('[data-silent]').onclick = async () => { await set({ silent: !st.silent }); render(root, ctx); };
  root.querySelector('[data-theme]').addEventListener('change', (e) => set({ theme: e.target.value }));
  root.querySelector('[data-export]').onclick = async () => {
    try { if (await exportBackup(ctx)) msg.textContent = '백업 파일을 저장했어요.'; } catch { msg.textContent = '백업 파일을 만들지 못했어요. 다시 시도해 주세요.'; }
  };
  root.querySelector('[data-import]').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const r = parseBackup(await f.text());
    if (!r.ok) { msg.textContent = r.error; return; }
    const ok = await openSheet({ title: '백업을 불러올까요?', text: '지금 이 휴대폰의 기록을 백업 파일의 기록으로 덮어써요.', options: [{ value: true, label: '불러오기', primary: true }] });
    if (!ok) return;
    await ctx.commit(r.state);
    await ctx.refreshDay();
    ctx.go('home');
  });
  if (params.backup) root.querySelector('#backup').scrollIntoView({ block: 'start' });
}
