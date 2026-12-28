// Small pieces that the course pages share.
import { useState } from 'react';
import { Check, ExternalLink } from 'lucide-react';
import CodeViewer from '../CodeViewer.jsx';
import CopyButton from '../CopyButton.jsx';
import { problemHref } from '../../router.js';

const BTN = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 px-4 py-2 transition';
export const PRIMARY = `${BTN} border-now bg-now font-bold text-on-now hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40`;
export const SECONDARY = `${BTN} border-stroke bg-board font-bold text-ink hover:bg-ghost`;
export const QUIET = `${BTN} border-line bg-board text-muted hover:border-now hover:text-ink`;

export const arr = (v) => (Array.isArray(v) ? v : []);

/** How a lesson is named inside a sentence: "lesson 4: Kinds of values" or "the project: Shop receipt". */
export const lessonName = (l) => (l.project ? `the project: ${l.title}` : `lesson ${l.number}: ${l.title}`);

export function DoneMark({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-bold text-true ${className}`}>
      <Check size={18} strokeWidth={3} aria-hidden /> Done
    </span>
  );
}

export function ExternalButton({ href, children, className = SECONDARY }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children} <ExternalLink size={15} aria-hidden />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

/** Code to read. Long lines scroll inside the box. markLine: the line to look at. tight: less space at the sides. */
export function CodeBox({ code, label = 'Go program', copy = false, markLine = null, tight = false }) {
  return (
    <div className={`panel min-w-0 p-1 [tab-size:4] ${tight ? '[&_.gutter]:w-11 [&_.text]:pr-0' : ''}`}>
      {copy && <div className="flex justify-end p-1"><CopyButton text={code} className="min-h-11" /></div>}
      <CodeViewer code={code || ''} lang="go" label={label} activeLine={markLine} />
    </div>
  );
}

/** What a program puts on the screen, every space kept. */
export function OutputBox({ title, text, tone = 'text-ink' }) {
  return (
    <div className="min-w-0 rounded-xl border border-line bg-ghost px-4 py-3">
      <div className="mb-1 text-sm font-bold text-muted">{title}</div>
      <pre className={`m-0 whitespace-pre-wrap break-words font-mono text-[15px] [tab-size:4] ${tone}`}>{text}</pre>
    </div>
  );
}

/** Commands for a terminal: what you type, and below it what it answers. prompt: the sign in front of each one. */
export function Commands({ commands, prompt = '>' }) {
  return (
    <div className="min-w-0 space-y-1 rounded-xl border-2 border-frame bg-ghost px-3 py-2 font-mono text-[15px]">
      {arr(commands).map((c, i) => (
        <div key={i}>
          <div className="flex items-center gap-3">
            <span className="select-none text-dim" aria-hidden>{prompt}</span>
            <code className="min-w-0 flex-1 whitespace-pre-wrap break-words font-bold text-ink">{c.run}</code>
            {c.norun
              ? <span className="flex min-h-11 flex-none items-center font-sans font-bold text-false">Do not type this</span>
              : <CopyButton text={c.run} className="min-h-11 flex-none font-sans" />}
          </div>
          {c.see && <pre className="m-0 whitespace-pre-wrap break-words pb-1 pl-5 font-mono text-muted">{c.see}{c.answer && <b className="text-ink"> {c.answer}</b>}</pre>}
        </div>
      ))}
    </div>
  );
}

/** A button that shows something in place, and hides it again. */
export function Reveal({ label, className = QUIET, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-w-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={className}>{label}</button>
      <div aria-live="polite">{open && <div className="pop-in mt-3">{children}</div>}</div>
    </div>
  );
}

/** Several files of one program, each under its name. */
export function Files({ files, copy = false }) {
  return Object.entries(files ?? {}).map(([name, code]) => (
    <div key={name} className="min-w-0">
      <div className="mb-1 font-mono text-sm font-bold text-ink">{name}</div>
      <CodeBox code={code} label={name} copy={copy} />
    </div>
  ));
}

/** Problems of the site that use only what the course has taught up to this stage. text: what the course says about them. */
export function StageProblems({ stage, text }) {
  const problems = arr(stage?.problems);
  if (!problems.length) return null;
  return (
    <div className="panel p-5">
      <h3 className="text-base font-bold text-ink">Ready for real problems</h3>
      <p className="mb-3 mt-1 max-w-[65ch] text-muted">{text}</p>
      <ul className="flex flex-wrap gap-2">
        {problems.map((p) => <li key={p.slug}><a href={problemHref(p.slug)} className={QUIET}>{p.title}</a></li>)}
      </ul>
    </div>
  );
}
