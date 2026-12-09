// Service worker registration and the "새 버전이 있어요" banner.
import { exportBackup } from './settings.js';

export function setupUpdates(ctx) {
  if (!('serviceWorker' in navigator)) return;
  // Reload only when a new version replaces an old one (not when the first install takes control).
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloading) { reloading = true; location.reload(); }
  });

  navigator.serviceWorker.register('sw.js').then((reg) => {
    const offer = () => reg.waiting && navigator.serviceWorker.controller && showBanner(ctx, reg.waiting);
    offer();
    reg.addEventListener('updatefound', () => {
      reg.installing?.addEventListener('statechange', offer);
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {}); // offline first load or unsupported: the app still works without the cache
}

export function showBanner(ctx, worker) {
  if (document.querySelector('.banner')) return;
  const backedUpToday = ctx.state?.lastBackup === ctx.today();
  const el = document.createElement('div');
  el.className = 'banner';
  el.setAttribute('role', 'status');
  el.innerHTML = `
    <b>🍯 새 버전이 있어요</b>
    ${backedUpToday ? '' : '<p class="small muted">업데이트 전에 백업을 권해요.</p>'}
    <div class="row">
      ${backedUpToday ? '' : '<button class="btn primary" data-backup-update>백업 후 업데이트</button>'}
      <button class="btn ${backedUpToday ? 'primary' : ''}" data-update>업데이트</button>
      <button class="btn" data-later>나중에</button>
    </div>`;
  const apply = () => worker.postMessage('skipWaiting');
  el.querySelector('[data-update]').onclick = apply;
  el.querySelector('[data-later]').onclick = () => el.remove();
  el.querySelector('[data-backup-update]')?.addEventListener('click', async () => {
    try { if (await exportBackup(ctx)) apply(); } catch { apply(); }
  });
  document.body.append(el);
}
