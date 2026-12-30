// Scrolling inside the players: keeps the part that acts in view, and never moves the page.
//
// A smooth scroll alone is not enough. It can stop half way (a step that comes before it is done, a tab in the
// background), and then the running line stays out of view. So every move has a goal, the next step works with that
// goal and not with the place the box happens to be at, and after a moment the box is put there whatever happened.
const goals = new WeakMap(); // box -> { top, left, end }
const FINISH_MS = 400;

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, max) => Math.max(0, Math.min(v, Math.max(0, max)));

/** Where the box is, or where it will be when the move that runs now is done. */
export function restOf(box) {
  const g = goals.get(box);
  return { top: g?.top ?? box.scrollTop, left: g?.left ?? box.scrollLeft };
}

export function scrollBox(box, to) {
  const rest = restOf(box);
  const top = clamp(to.top ?? rest.top, box.scrollHeight - box.clientHeight);
  const left = clamp(to.left ?? rest.left, box.scrollWidth - box.clientWidth);
  goals.get(box)?.end();
  if (Math.abs(top - box.scrollTop) < 1 && Math.abs(left - box.scrollLeft) < 1) return;
  if (reduced()) { box.scrollTo({ top, left, behavior: 'instant' }); return; }
  // the reader scrolls: their place wins
  const end = () => {
    clearTimeout(timer);
    goals.delete(box);
    ['wheel', 'touchmove', 'pointerdown'].forEach((e) => box.removeEventListener(e, end));
  };
  const timer = setTimeout(() => { end(); box.scrollTo({ top, left, behavior: 'instant' }); }, FINISH_MS);
  goals.set(box, { top, left, end });
  ['wheel', 'touchmove', 'pointerdown'].forEach((e) => box.addEventListener(e, end, { passive: true }));
  box.scrollTo({ top, left, behavior: 'smooth' });
}

/** Scrolls a column just far enough to show all these elements. When they do not fit together, the top one wins.
 *  A heading that stays while the rest scrolls is marked data-cover: nothing may hide under it. */
export function keepInBox(box, els, pad = 8) {
  if (!box || !els.length || box.scrollHeight <= box.clientHeight + 1) return;
  const zero = box.getBoundingClientRect().top + box.clientTop - box.scrollTop;
  const rects = els.map((el) => el.getBoundingClientRect());
  const top = Math.min(...rects.map((r) => r.top)) - zero - pad - (box.querySelector('[data-cover]')?.offsetHeight ?? 0);
  const bottom = Math.max(...rects.map((r) => r.bottom)) - zero + pad;
  const rest = restOf(box).top;
  let goal = Math.max(rest, bottom - box.clientHeight);
  if (top < goal) goal = top;
  if (goal !== rest) scrollBox(box, { top: goal });
}
