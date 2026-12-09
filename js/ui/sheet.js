// Bottom sheet for choices and confirmations. Resolves with the chosen value (or null when closed).
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function openSheet({ title, text = '', options, note = false, cancel = '닫기' }) {
  return new Promise((resolve) => {
    const back = document.createElement('div');
    back.className = 'sheet-back';
    back.innerHTML = `
      <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <h2>${esc(title)}</h2>
        ${text ? `<p class="muted">${text}</p>` : ''}
        ${note ? '<textarea placeholder="메모 (선택)" aria-label="메모"></textarea>' : ''}
        ${options.map((o, i) => `<button class="btn block ${o.primary ? 'primary' : ''}" data-i="${i}">${esc(o.label)}</button>`).join('')}
        <button class="btn block" data-close>${esc(cancel)}</button>
      </div>`;
    const done = (v) => { back.remove(); resolve(v); };
    back.addEventListener('click', (e) => {
      if (e.target === back || e.target.closest('[data-close]')) return done(null);
      const b = e.target.closest('[data-i]');
      if (!b) return;
      const value = options[b.dataset.i].value;
      done(note ? { value, note: back.querySelector('textarea').value.trim() } : value);
    });
    document.body.append(back);
    back.querySelector('[data-i], [data-close]').focus();
  });
}
