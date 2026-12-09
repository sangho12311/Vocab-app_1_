// Keep single long words inside their box (spec 5.11.1): two-column choices fall back to one column,
// then any `.fit` element that is still wider than its space shrinks its font, down to MIN_PX.
const MIN_PX = 14;

const tooWide = (el) =>
  el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().width > el.parentElement.clientWidth + 1;

export function fit(root) {
  for (const box of root.querySelectorAll('.choices:not(.one-col)')) {
    if ([...box.children].some(tooWide)) box.classList.add('one-col');
  }
  for (const el of root.querySelectorAll('.fit')) {
    el.style.fontSize = '';
    let px = parseFloat(getComputedStyle(el).fontSize);
    while (tooWide(el) && px > MIN_PX) el.style.fontSize = `${--px}px`;
  }
}
