import { mascot } from './bear.js';
import { newWordsPaused, remainingNew, nextLearn, BACKLOG_LIMIT } from '../core/queue.js';
import { memorizedCount, streak, daysSinceBackup, GOAL } from '../core/stats.js';

const fmt = (n) => n.toLocaleString('ko-KR');

// "⏰ 10분 뒤에 3개를 다시 볼 거예요" — same-day reviews still waiting (shared with the done screen).
export function laterNote(state) {
  const l = nextLearn(state);
  if (!l) return '';
  const min = Math.ceil((l.at - Date.now()) / 60000);
  const when = min <= 0 ? '지금' : min >= 60 ? `${Math.round(min / 60)}시간 뒤` : `${min}분 뒤`;
  return `<p class="notice small">⏰ 오늘 배운 단어 ${fmt(l.count)}개를 다시 볼 거예요. 다음 차례는 ${when}예요.</p>`;
}

export function render(root, ctx) {
  const { state } = ctx;
  const today = ctx.today();
  const q = state.day.queue;
  const reviews = q.filter((x) => !x.isNew).length;
  const fresh = q.filter((x) => x.isNew).length;
  const goal = state.settings.dailyGoal;
  const mem = memorizedCount(state.cards);
  const days = streak(state.log, today);
  const sinceBackup = daysSinceBackup(state.lastBackup, today);
  const needBackup = state.log.length > 0 && (sinceBackup === null || sinceBackup >= 7);
  const paused = newWordsPaused(state, today);
  const noWords = remainingNew(state, ctx.available()) === 0 && fresh === 0;

  const talk = q.length === 0
    ? '오늘 할 일을 다 했어요! 더 하고 싶으면 새 단어를 추가해요.'
    : days > 0 ? `${days}일째 함께하고 있어요! 오늘도 조금만 해 볼까요?` : '반가워요! 오늘도 조금씩 시작해요.';

  root.innerHTML = `
    ${mascot(q.length === 0 ? 'proud' : 'idle', talk)}
    <section class="card stack">
      <div class="row between"><h1>오늘 할 일</h1><span class="chip" aria-label="연속 학습일">🔥 ${days}일</span></div>
      <div class="stat-grid">
        <div class="stat"><span class="muted small">복습할 단어</span><b>${fmt(reviews)}개</b></div>
        <div class="stat"><span class="muted small">새 단어</span><b>${fmt(state.day.newDone)} / ${fmt(goal)}</b></div>
      </div>
      ${paused ? `<p class="notice small">밀린 복습이 ${BACKLOG_LIMIT}개를 넘어서 새 단어를 잠시 쉬고 있어요. 복습을 먼저 해요!</p>` : ''}
      ${laterNote(state)}
      ${noWords ? '<p class="notice small">새 단어 묶음을 기다리는 중이에요. 다음 업데이트 때 추가돼요.</p>' : ''}
    </section>
    <section class="card stack">
      <div class="row between"><h2>외운 단어</h2><span class="muted small">목표 ${fmt(GOAL)}개</span></div>
      <div class="bar"><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${GOAL}" aria-valuenow="${mem}"><i style="width:${Math.min(100, (mem / GOAL) * 100)}%"></i></div><span>${fmt(mem)}</span></div>
    </section>
    ${needBackup ? `<section class="notice stack"><p>${sinceBackup === null ? '아직 백업을 한 적이 없어요.' : `마지막 백업이 ${sinceBackup}일 전이에요.`} 기록이 사라지지 않게 백업해 두세요.</p><button class="btn block" data-backup>💾 지금 백업하기</button></section>` : ''}
    <div class="grow"></div>
    <button class="btn primary block" data-start ${!q.length && noWords ? 'disabled' : ''}>${q.length ? '공부 시작' : '새 단어 10개 더 공부하기'}</button>
  `;
  root.querySelector('[data-start]').onclick = () => ctx.go('study', q.length ? {} : { more: '1' });
  root.querySelector('[data-backup]')?.addEventListener('click', () => ctx.go('settings', { backup: '1' }));
}
