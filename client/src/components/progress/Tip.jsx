import { useCallback, useEffect, useState } from 'react';

/**
 * One tooltip for a chart. `bind(title, lines)` returns the handlers of a mark: it shows on hover and on
 * keyboard focus. Everything a tooltip says is also in the mark's label, so it never hides anything.
 */
export function useTip() {
  const [tip, setTip] = useState(null);
  const hide = useCallback(() => setTip(null), []);
  // the tooltip is placed on the screen, so it goes when the page moves under it
  const shown = tip != null;
  useEffect(() => {
    if (!shown) return undefined;
    window.addEventListener('scroll', hide, { capture: true, passive: true });
    return () => window.removeEventListener('scroll', hide, { capture: true });
  }, [shown, hide]);
  const bind = useCallback((title, lines = []) => {
    const show = (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      setTip({ x: r.left + r.width / 2, y: r.top, title, lines });
    };
    return { onPointerEnter: show, onPointerLeave: hide, onFocus: show, onBlur: hide };
  }, [hide]);
  return { tip, setTip, hide, bind };
}

export function Tip({ tip }) {
  if (!tip) return null;
  // keep it inside the window, and below the mark when there is no room above
  const x = Math.max(120, Math.min(window.innerWidth - 120, tip.x));
  const below = tip.y < 110;
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed z-50 max-w-60 rounded-lg border border-line bg-board px-3 py-2 text-sm shadow-lg"
      style={{ left: x, top: below ? tip.y + 36 : tip.y - 8, transform: `translate(-50%, ${below ? '0' : '-100%'})` }}
    >
      <div className="font-bold text-ink">{tip.title}</div>
      {tip.lines.filter(Boolean).map((l, i) => <div key={i} className="text-muted">{l}</div>)}
    </div>
  );
}
