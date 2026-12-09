// The apricot bear mascot (original drawing). Only the face changes between moods.
const FACES = {
  idle: '<circle cx="22" cy="29" r="2.5"/><circle cx="38" cy="29" r="2.5"/><path d="M27 41 q3 3 6 0" fill="none" stroke-width="1.8" stroke-linecap="round"/>',
  happy: '<path d="M19 30 q3 -4 6 0 M35 30 q3 -4 6 0" fill="none" stroke-width="2" stroke-linecap="round"/><path d="M25 40 q5 6 10 0" stroke-width="1.8"/>',
  cheer: '<circle cx="22" cy="29" r="2.5"/><circle cx="38" cy="29" r="2.5"/><path d="M26 42 q4 -3 8 0" fill="none" stroke-width="1.8" stroke-linecap="round"/><path d="M45 20 l3 -6 M49 22 l5 -3" stroke-width="1.8" stroke-linecap="round"/>',
  proud: '<path d="M19 30 q3 -4 6 0 M35 30 q3 -4 6 0" fill="none" stroke-width="2" stroke-linecap="round"/><path d="M25 40 q5 6 10 0" stroke-width="1.8"/><path d="M8 8 l2 4 4 1 -3 3 1 4 -4 -2 -4 2 1 -4 -3 -3 4 -1z" fill="#ffd66b" stroke="none"/>',
  sleepy: '<path d="M19 30 h6 M35 30 h6" stroke-width="2" stroke-linecap="round"/><ellipse cx="30" cy="42" rx="2" ry="2.5" fill="none" stroke-width="1.6"/><text x="44" y="14" font-size="9" font-weight="700" fill="#8a6a50" stroke="none">z</text>',
};

export const bear = (mood = 'idle') => `
<svg viewBox="0 0 60 56" role="img" aria-label="곰">
  <circle cx="14" cy="14" r="9" fill="#d9a06b"/><circle cx="46" cy="14" r="9" fill="#d9a06b"/>
  <circle cx="14" cy="14" r="4.5" fill="#f3c9a0"/><circle cx="46" cy="14" r="4.5" fill="#f3c9a0"/>
  <circle cx="30" cy="32" r="22" fill="#d9a06b"/>
  <ellipse cx="30" cy="39" rx="10" ry="7" fill="#f3c9a0"/>
  <circle cx="17" cy="37" r="3" fill="#f6a58a" opacity=".6"/><circle cx="43" cy="37" r="3" fill="#f6a58a" opacity=".6"/>
  <ellipse cx="30" cy="35.5" rx="3" ry="2" fill="#5a3e2b"/>
  <g fill="#5a3e2b" stroke="#5a3e2b">${FACES[mood] || FACES.idle}</g>
</svg>`;

export const mascot = (mood, text) =>
  `<div class="mascot">${bear(mood)}<p class="bubble">${text}</p></div>`;
