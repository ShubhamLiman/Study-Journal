import { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { useTokens } from '../highlight.js';

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

const NOTE_TONE = { var: 'text-now', true: 'text-true', false: 'text-false' };

/**
 * Highlighted code with line numbers.
 * activeLine / doneLines (Set of 1-based numbers) and notes ({ line: [{ text, tone }] })
 * are optional and used by the visualizer. lineRem = height of one line in rem.
 */
export default function CodeViewer({ code, lang, activeLine = null, doneLines = null, notes = null, lineRem = 2, maxHeight = null, label }) {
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
      className="relative overflow-auto rounded-xl bg-board py-3 font-mono text-[15px] text-ink"
      style={maxHeight ? { maxHeight } : undefined}
    >
      <div className="min-w-max">
        {lines.map((tokens, i) => {
          const n = i + 1;
          const active = n === activeLine;
          const done = !active && doneLines?.has(n);
          const lineNotes = notes?.[n] || [];
          return (
            <div
              key={n}
              ref={active ? activeRef : null}
              style={{ minHeight: `${lineRem}rem`, lineHeight: `${lineRem}rem` }}
              className={`code-line ${active ? 'active' : ''} ${done ? 'done' : ''}`}
              aria-current={active ? 'step' : undefined}
            >
              <span className="gutter">
                {active ? <ArrowRight size={12} strokeWidth={3} className="text-now" aria-hidden /> : null}
                {n}
              </span>
              <span className="text">
                {tokens.length === 0 || (tokens.length === 1 && tokens[0].content === '')
                  ? ' '
                  : tokens.map((t, j) => (
                      <span key={j} style={t.color ? { color: t.color } : undefined}>{t.content}</span>
                    ))}
              </span>
              {lineNotes.map((note, j) => (
                <span key={j} aria-hidden="true" className={`code-note mr-4 ${NOTE_TONE[note.tone] || 'text-now'}`}>
                  {note.text}
                </span>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
