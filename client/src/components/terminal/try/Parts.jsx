// Small pieces that the "Try it here" pictures share.
import { useEffect, useId, useRef } from 'react';
import { InlineText } from '../../MiniMarkdown.jsx';
import { keepInBox } from '../../../follow.js';
import FolderTree from '../FolderTree.jsx';

export const Intro = ({ text }) => (text ? <p className="max-w-[65ch] text-ink"><InlineText text={text} /></p> : null);

/** The tree in a box of its own height. follow: when it changes, row number "show" (default: the pin) comes into view. */
export function TreeBox({ follow, show, ...props }) {
  const ref = useRef(null);
  useEffect(() => {
    const box = ref.current;
    if (!box || follow === undefined) return;
    const row = show === undefined ? box.querySelector('[data-now]') : box.querySelectorAll('li')[show];
    if (row) keepInBox(box, [row]);
  }, [follow]);
  return (
    <div ref={ref} className="panel max-h-[26rem] min-w-0 overflow-y-auto p-1">
      <FolderTree {...props} />
    </div>
  );
}

/** A labelled line to type a pattern into. */
export function PatternInput({ label, value, onChange }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-sm font-bold text-muted">{label}</label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        className="min-h-11 w-full min-w-0 rounded-lg border-2 border-stroke bg-board px-2 font-mono text-ink"
      />
    </div>
  );
}

/** Buttons that fill in a pattern, each with a few words. */
export function Ideas({ ideas, value, onPick }) {
  if (!ideas.length) return null;
  return (
    <div role="group" aria-label="Ideas to try">
      <p className="mb-1 text-sm font-bold text-muted">Ideas to try</p>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {ideas.map((idea, i) => (
          <li key={i} className="min-w-0">
            <button
              type="button"
              aria-pressed={value === idea.pattern}
              onClick={() => onPick(idea.pattern)}
              className={`min-h-11 max-w-full rounded-xl border-2 px-3 py-1 text-left ${value === idea.pattern ? 'border-now bg-now-soft text-now-ink' : 'border-line bg-board text-ink hover:bg-ghost'}`}
            >
              <code className="block font-mono font-bold wrap-anywhere">{idea.pattern || "''"}</code>
              {idea.note && <span className="block text-sm"><InlineText text={idea.note} /></span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The command that the choices build, as you would type it. */
export function CommandLine({ line, label = 'The command' }) {
  return (
    <div className="min-w-0 rounded-xl border-2 border-frame bg-ghost px-3 py-2">
      <div className="text-sm font-bold text-muted">{label}</div>
      <code className="block whitespace-pre-wrap font-mono font-bold text-ink wrap-anywhere">
        <span className="select-none text-dim" aria-hidden>$ </span>{line}
      </code>
    </div>
  );
}

/** One choice of a set, as a large row. */
export function Choice({ name, checked, onChange, children }) {
  return (
    <label className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border-2 px-3 py-1 ${checked ? 'border-now bg-now-soft text-now-ink' : 'border-line text-ink hover:bg-ghost'}`}>
      <input type="radio" name={name} checked={checked} onChange={onChange} className="h-5 w-5 flex-none accent-now" />
      <span className="min-w-0">{children}</span>
    </label>
  );
}
