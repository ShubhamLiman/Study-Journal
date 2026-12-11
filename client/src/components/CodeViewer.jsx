import { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { useTokens } from '../highlight.js';

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Highlighted code with line numbers.
 * activeLine / doneLines (Set of 1-based numbers) are optional and used by the visualizer.
 */
export default function CodeViewer({ code, lang, activeLine = null, doneLines = null, maxHeight = null, label }) {
  const lines = useTokens(code, lang);
  const boxRef = useRef(null);
  const activeRef = useRef(null);

  useEffect(() => {
    const box = boxRef.current;
    const el = activeRef.current;
    if (!box || !el || activeLine == null) return;
    const target = el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2;
    box.scrollTo({ top: Math.max(0, target), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [activeLine, lang]);

  return (
    <div
      ref={boxRef}
      tabIndex={0}
      role="region"
      aria-label={label || `${lang} code`}
      className="relative overflow-auto rounded-xl bg-[#0d1117] py-3 font-mono text-[13px] leading-[1.65rem]"
      style={maxHeight ? { maxHeight } : undefined}
    >
      <div className="min-w-max">
        {lines.map((tokens, i) => {
          const n = i + 1;
          const active = n === activeLine;
          const done = !active && doneLines?.has(n);
          return (
            <div
              key={n}
              ref={active ? activeRef : null}
              className={`code-line ${active ? 'active' : ''} ${done ? 'done' : ''}`}
              aria-current={active ? 'step' : undefined}
            >
              <span className="gutter">
                {active ? <ArrowRight size={12} strokeWidth={3} className="text-accent" aria-hidden /> : null}
                {n}
              </span>
              <span className="text">
                {tokens.length === 0 || (tokens.length === 1 && tokens[0].content === '')
                  ? ' '
                  : tokens.map((t, j) => (
                      <span key={j} style={t.color ? { color: t.color } : undefined}>{t.content}</span>
                    ))}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
