// Things to do: changes to try, hints and a solution, the task and the questions.
import { useState } from 'react';
import { Check, X } from 'lucide-react';
import MiniMarkdown, { InlineText } from '../MiniMarkdown.jsx';
import { CodeBox, Commands, Files, OutputBox, QUIET, Reveal, SECONDARY, arr } from './Parts.jsx';

/** "Do this" cards; what happens stays hidden until asked for. */
export function Changes({ items, label = 'What happens?' }) {
  return (
    <ul className="space-y-4">
      {arr(items).map((c, i) => (
        <li key={i} className="panel p-5">
          <div className="mb-3 max-w-[65ch] text-lg text-ink"><InlineText text={c.do} /></div>
          <Reveal label={label}>
            <MiniMarkdown text={c.then} className="max-w-[65ch] border-l-4 border-now pl-4" />
            {c.commands && (
              <div className="mt-3 space-y-2">
                {c.before && <p className="text-muted">Start with <code className="font-mono text-ink">{c.before}</code></p>}
                <Commands commands={c.commands} prompt="$" />
              </div>
            )}
            {c.code && (
              <div className="mt-3 space-y-2">
                <CodeBox code={c.code} label="Changed program" tight />
                {c.prints && <OutputBox title="It prints" text={c.prints} />}
              </div>
            )}
          </Reveal>
        </li>
      ))}
    </ul>
  );
}

/** Hints one by one, and the solution behind its own quieter button. */
export function Hints({ hints, children }) {
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const list = arr(hints);
  return (
    <div className="space-y-4">
      <ol aria-live="polite" className="space-y-3">
        {list.slice(0, count).map((h, i) => (
          <li key={i} className="pop-in panel max-w-3xl px-4 py-3">
            <div className="text-sm font-bold text-muted">Hint {i + 1}</div>
            <div className="text-ink"><InlineText text={h} /></div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-3">
        {count < list.length && (
          <button type="button" onClick={() => setCount(count + 1)} className={SECONDARY}>
            {count ? 'Show another hint' : 'Show a hint'}
          </button>
        )}
        {children && (
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={QUIET}>Show a solution</button>
        )}
      </div>
      {open && <div className="pop-in max-w-3xl space-y-3">{children}</div>}
    </div>
  );
}

export function Task({ task }) {
  if (!task) return null;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-10 gap-y-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-4">
        <MiniMarkdown text={task.text} className="max-w-[65ch] text-lg" />
        {typeof task.given === 'string' && <CodeBox code={task.given} label="Start with this" copy />}
        {task.given && typeof task.given === 'object' && (
          <>
            <p className="max-w-[65ch] text-ink">
              Make a new folder <code className="font-mono">{task.folder}</code>, run <code className="font-mono">go mod init example/{task.folder}</code> in it, and save {Object.keys(task.given).length === 1 ? 'this file' : 'these files'} there.
            </p>
            <Files files={task.given} copy />
          </>
        )}
      </div>
      <div className="space-y-2 lg:row-span-2">
        <OutputBox title="It should print" text={task.expected} />
        {task.note && <p className="text-muted"><InlineText text={task.note} /></p>}
      </div>
      <Hints hints={task.hints}>
        <Files files={task.files} copy />
        {task.commands && <Commands commands={task.commands} />}
        {task.solution && <CodeBox code={task.solution} label="Solution" copy />}
      </Hints>
    </div>
  );
}

const MARK = {
  right: { word: 'Right', Icon: Check, box: 'border-true bg-true/10', text: 'text-true' },
  wrong: { word: 'Not this one', Icon: X, box: 'border-false bg-false/10', text: 'text-false' },
};

function Question({ q, number }) {
  const [picked, setPicked] = useState([]);
  const solved = picked.includes(q.answer);
  const last = picked[picked.length - 1];
  return (
    <li className="panel p-5">
      <div id={`q${number}`} className="mb-3 text-lg font-bold text-ink"><InlineText text={q.question} /></div>
      <div role="group" aria-labelledby={`q${number}`} className="space-y-2">
        {arr(q.options).map((o, i) => {
          const mark = picked.includes(i) ? MARK[i === q.answer ? 'right' : 'wrong'] : null;
          return (
            <button
              key={i}
              type="button"
              // picked again = last again, so that the live text below answers this click
              onClick={() => setPicked((p) => [...p.filter((x) => x !== i), i])}
              className={`flex min-h-11 w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border-2 px-4 py-2 text-left text-ink ${mark ? mark.box : 'border-line bg-board hover:border-now'}`}
            >
              <span className="min-w-0"><InlineText text={o} /></span>
              {mark && (
                <span className={`inline-flex flex-none items-center gap-1.5 font-bold ${mark.text}`}>
                  <mark.Icon size={17} strokeWidth={3} aria-hidden /> {mark.word}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        {last !== undefined && <span key={last} className="sr-only">{last === q.answer ? 'Right.' : 'Not this one. Try again.'}</span>}
        {solved && <p className="pop-in mt-3 text-ink"><InlineText text={q.why} /></p>}
      </div>
    </li>
  );
}

export function Quiz({ check }) {
  return (
    <ol className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-3">
      {arr(check).map((q, i) => <Question key={i} q={q} number={i + 1} />)}
    </ol>
  );
}
