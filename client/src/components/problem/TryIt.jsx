// "Try it yourself": the starter program, a place to run it, and hints one at a time.
import { useEffect, useRef, useState } from 'react';
import { InlineText } from '../MiniMarkdown.jsx';
import { CodeBox, ExternalButton, SECONDARY } from '../course/Parts.jsx';

function HintList({ hints }) {
  const [count, setCount] = useState(0);
  const last = useRef(null);
  const all = count > 0 && count === hints.length;
  // the button goes away with the last hint, so the focus moves to that hint
  useEffect(() => { if (all) last.current?.focus(); }, [all]);

  return (
    <div className="space-y-3">
      <ol aria-live="polite" className="space-y-3">
        {hints.slice(0, count).map((h, i) => (
          <li key={i} ref={i === count - 1 ? last : null} tabIndex={-1} className="pop-in panel px-4 py-3">
            <div className="text-sm font-bold text-muted">Hint {i + 1}</div>
            <div className="wrap-break-word text-ink"><InlineText text={h} /></div>
          </li>
        ))}
      </ol>
      {count < hints.length && (
        <button type="button" onClick={() => setCount(count + 1)} className={SECONDARY}>
          Show hint {count + 1} of {hints.length}
        </button>
      )}
    </div>
  );
}

export default function TryIt({ starter, hints }) {
  return (
    <div className={`grid grid-cols-[minmax(0,1fr)] items-start gap-x-10 gap-y-5 ${starter ? 'lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]' : ''}`}>
      {starter && <CodeBox code={starter} label="Starter program" copy />}
      <div className="min-w-0 max-w-[65ch] space-y-4">
        <p className="text-lg text-ink">
          {starter
            ? 'Copy the starter code and fill in the function. Run it, then compare each printed line with the result it should have.'
            : 'Write your own solution and check it against the test cases.'}
        </p>
        <ExternalButton href="https://go.dev/play/">Open the Go Playground</ExternalButton>
        {hints.length > 0 && <HintList hints={hints} />}
      </div>
    </div>
  );
}
