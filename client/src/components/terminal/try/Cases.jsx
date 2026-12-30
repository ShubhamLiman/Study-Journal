import { useId, useLayoutEffect, useRef, useState } from 'react';
import { InlineText } from '../../MiniMarkdown.jsx';
import { SECONDARY, arr } from '../../course/Parts.jsx';
import { Choice, Intro } from './Parts.jsx';

// recorded output still holds the colour codes of the real terminal
const plain = (text) => String(text ?? '').replace(/\u001b\[[0-9;:]*[A-Za-z]/g, '');

function Case({ checks, item }) {
  const [log, setLog] = useState([]); // indices of the checks, in the order they were run
  const [picked, setPicked] = useState(null);
  const boxRef = useRef(null);
  const solved = picked === item.answer;

  // the newest answer at the bottom, as in a terminal; a long one starts at its top
  useLayoutEffect(() => {
    const box = boxRef.current;
    const last = box?.querySelector('[data-last]');
    if (!last) return;
    const top = last.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
    box.scrollLeft = 0;
    box.scrollTop = Math.min(top - 8, top + last.offsetHeight + 8 - box.clientHeight);
  }, [log]);

  return (
    <div className="space-y-3">
      <p className="max-w-[65ch] font-bold text-ink"><InlineText text={item.problem || ''} /></p>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div role="group" aria-label="Commands to run" className="min-w-0 space-y-2">
          <p className="m-0 text-sm font-bold text-muted">Run a check</p>
          {checks.map((check, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setLog([...log, i])}
              className="block min-h-11 w-full min-w-0 rounded-xl border-2 border-line bg-board px-3 py-1 text-left hover:border-now hover:bg-ghost"
            >
              <span className="block font-bold text-ink">
                {check.ask}
                {log.includes(i) && <span className="text-sm font-normal text-muted"> (done)</span>}
              </span>
              <code className="block font-mono text-sm text-muted wrap-anywhere">{check.run}</code>
            </button>
          ))}
        </div>

        <div className="min-w-0 space-y-2">
          <div ref={boxRef} role="log" aria-label="What the commands answered" tabIndex={0} className="relative h-72 overflow-auto rounded-xl border-2 border-frame bg-ghost px-3 py-2 font-mono text-sm [tab-size:8]">
            {!log.length && <p className="m-0 font-sans text-muted">The answers will show here.</p>}
            {log.map((k, i) => {
              const result = item.results?.[k];
              const out = plain(result?.out);
              return (
                <div key={i} data-last={i === log.length - 1 || undefined} className="w-max min-w-full pb-2">
                  <div className="whitespace-pre"><span className="text-muted">$ </span><span className="font-bold text-ink">{checks[k]?.run}</span></div>
                  {out && <pre className="m-0 font-mono text-ink">{out}</pre>}
                  {result && !out && <div className="font-sans text-muted">(no output)</div>}
                  {Boolean(result?.exit) && <div className="font-sans font-bold text-false">× exit code {result.exit}</div>}
                </div>
              );
            })}
          </div>
          <p className="m-0 text-sm text-muted">Commands used: <span className="font-bold text-ink">{log.length}</span></p>
        </div>
      </div>

      <div role="group" aria-label="What is the cause?" className="space-y-2">
        <p className="m-0 font-bold text-ink">What is the cause?</p>
        {arr(item.causes).map((cause, i) => {
          const right = solved && i === item.answer;
          const wrong = picked === i && !solved;
          return (
            <button
              key={i}
              type="button"
              aria-pressed={picked === i}
              onClick={() => setPicked(i)}
              className={`block min-h-11 w-full rounded-xl border-2 px-3 py-1 text-left text-ink ${right ? 'border-true font-bold' : wrong ? 'border-dashed border-stroke bg-ghost' : 'border-line bg-board hover:border-now'}`}
            >
              {right && <span className="font-bold text-true">✓ </span>}
              <InlineText text={cause} />
              {wrong && <span className="text-sm font-bold text-muted"> (not this one)</span>}
            </button>
          );
        })}
        <div aria-live="polite" className="min-h-6">
          {solved && (
            <p className="pop-in m-0 max-w-[65ch] text-ink"><span className="font-bold text-true">✓ That is the cause. </span><InlineText text={item.why || ''} /></p>
          )}
          {picked !== null && !solved && <p className="m-0 text-ink">Not this one. Look again at what the commands answered.</p>}
        </div>
        {picked !== null && solved && (
          <button type="button" className={SECONDARY} onClick={() => { setLog([]); setPicked(null); }}>Start this case again</button>
        )}
      </div>
    </div>
  );
}

/** Find the cause of a fault: run checks in any order, read the recorded answers, then choose. */
export default function Cases({ tryit }) {
  const cases = arr(tryit.cases);
  const [at, setAt] = useState(0);
  const name = useId();
  const item = cases[at];

  return (
    <div className="space-y-3">
      <Intro text={tryit.text} />
      <fieldset className="min-w-0 border-0 p-0">
        <legend className="mb-1 text-sm font-bold text-muted">Pick a case</legend>
        <div className="flex flex-wrap gap-2">
          {cases.map((c, i) => <Choice key={i} name={name} checked={at === i} onChange={() => setAt(i)}>{c.name}</Choice>)}
        </div>
      </fieldset>
      {item && <Case key={at} checks={arr(tryit.checks)} item={item} />}
    </div>
  );
}
