import { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { useTokens } from '../highlight.js';
import { restOf, scrollBox } from '../follow.js';

const NOTE_TONE = { var: 'text-now', true: 'text-true', false: 'text-false' };
const TAG_TONE = {
  now: 'border-now bg-now text-on-now',
  wait: 'border-dashed border-wait text-wait',
  plain: 'border-stroke-dim text-muted',
};

/**
 * Highlighted code with line numbers.
 * activeLine / doneLines (Set of 1-based numbers) and notes ({ line: [{ text, tone }] })
 * are optional and used by the visualizer. lineRem = height of one line in rem.
 * tags ({ line: [{ text, tone: 'now' | 'wait' | 'plain' }] }) are small chips after the code (concept player).
 * followKey: the step. When it changes the active line comes back into view, also when it is the same line again.
 * newLines (Set of 1-based numbers) get a + in the gutter: lines that are new in this version of the file (test player).
 */
export default function CodeViewer({ code, lang, activeLine = null, doneLines = null, notes = null, tags = null, newLines = null, lineRem = 2, maxHeight = null, label, followKey = null }) {
  const lines = useTokens(code, lang);
  const boxRef = useRef(null);

  // Keep the running line in view, and with tags (several goroutines) every tagged line too if they fit.
  const marked = tags ? Object.keys(tags).join() : null;
  const follow = useRef(null);
  follow.current = () => {
    const box = boxRef.current;
    if (!box || (activeLine == null && !marked)) return;
    const rows = box.querySelectorAll('.code-line');
    const span = (list, pad) => {
      const els = list.map((n) => rows[n - 1]).filter(Boolean);
      if (!els.length) return null;
      return [Math.min(...els.map((e) => e.offsetTop)) - pad, Math.max(...els.map((e) => e.offsetTop + e.offsetHeight)) + pad];
    };
    const tagged = (marked ?? '').split(',').filter(Boolean).map(Number);
    const main = [activeLine ?? tagged[0]];
    let range = span([...tagged, ...main], tags ? 8 : 40);
    if (range && range[1] - range[0] > box.clientHeight) range = span(main, Math.min(40, box.clientHeight / 4));
    if (!range) return;
    const [top, bottom] = range;
    const at = restOf(box).top;
    if (top >= at && bottom <= at + box.clientHeight) return; // in view: the code stays where it is
    // several lines: only as far as needed. One line: to the middle, so that the next steps need no scroll.
    const goal = tags ? (top < at ? top : bottom - box.clientHeight) : (top + bottom - box.clientHeight) / 2;
    scrollBox(box, { top: goal });
  };
  useEffect(() => { follow.current(); }, [activeLine, marked, code, lang, followKey]);
  // the box got another size (a turned phone, a smaller window)
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => follow.current());
    ro.observe(boxRef.current);
    return () => ro.disconnect();
  }, []);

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
          const lineTags = tags?.[n] || [];
          return (
            <div
              key={n}
              style={{ minHeight: `${lineRem}rem`, lineHeight: `${lineRem}rem` }}
              className={`code-line ${active ? 'active' : ''} ${done ? 'done' : ''}`}
              aria-current={active ? 'step' : undefined}
            >
              <span className="gutter">
                {active
                  ? <ArrowRight size={12} strokeWidth={3} className="text-now" aria-hidden />
                  : newLines?.has(n) ? <span className="font-bold text-pattern" title="New in this version">+</span> : null}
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
                <span key={j} aria-hidden="true" className={`code-note mr-2 ${NOTE_TONE[note.tone] || 'text-now'}`}>
                  {note.text}
                </span>
              ))}
              {lineTags.map((tag, j) => (
                <span
                  key={`t${j}`}
                  aria-hidden="true"
                  className={`mr-2 inline-block whitespace-nowrap rounded-full border-2 px-2 font-sans text-sm font-bold leading-5 ${j === 0 ? 'ml-4' : ''} ${TAG_TONE[tag.tone] || TAG_TONE.plain}`}
                >
                  {tag.text}
                </span>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
