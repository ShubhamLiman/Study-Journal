// Guess what the program prints, then compare line by line. Nothing is stored.
import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { CodeBox, OutputBox, PRIMARY, QUIET, SECONDARY } from './Parts.jsx';

// spaces at the end of a line and empty lines at the end do not count
function toLines(text) {
  const lines = String(text || '').split('\n').map((l) => l.trimEnd());
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  return lines;
}

const inQuotes = (mine, real) => {
  const m = String(mine ?? '').trim().match(/^["'`“‘](.*)["'`”’]$/);
  return Boolean(m) && m[1] === real?.trim();
};

function Line({ label, text }) {
  return (
    <div className="flex flex-wrap gap-x-3">
      {label && <span className="w-20 flex-none text-sm text-muted">{label}</span>}
      {text === undefined || text === ''
        ? <span className="text-sm italic text-muted">{text === '' ? 'an empty line' : 'nothing'}</span>
        : <span className="min-w-0 flex-1 whitespace-pre-wrap break-words font-mono text-[15px] text-ink [tab-size:4]">{text}</span>}
    </div>
  );
}

function Result({ guess, output }) {
  const mine = toLines(guess);
  const real = toLines(output);
  const rows = Array.from({ length: Math.max(mine.length, real.length) }, (_, i) => ({ mine: mine[i], real: real[i], same: mine[i] === real[i] }));
  const right = rows.filter((r) => r.same).length;
  const n = rows.length;
  const quoted = rows.some((r) => !r.same && inQuotes(r.mine, r.real));
  const all = n === 1 ? 'Your line is right.' : n === 2 ? 'Both lines are right.' : `All ${n} lines are right.`;
  return (
    <div className="space-y-3">
      <p className="text-lg font-bold text-ink">
        {right === n ? all : `${right} of ${n} ${n === 1 ? 'line' : 'lines'} ${right === 1 ? 'is' : 'are'} right. Step through the program below to see why.`}
      </p>
      {quoted && <p className="text-ink">Go prints the words without the quotes.</p>}
      <ol className="space-y-2">
        {rows.map((r, i) => (
          <li key={i} className={`rounded-xl border-2 px-3 py-2 ${r.same ? 'border-true' : 'border-false'}`}>
            <div className={`flex items-center gap-1.5 text-sm font-bold ${r.same ? 'text-true' : 'text-false'}`}>
              {r.same ? <Check size={16} strokeWidth={3} aria-hidden /> : <X size={16} strokeWidth={3} aria-hidden />}
              Line {i + 1}: {r.same ? 'same' : 'different'}
            </div>
            {r.same ? <Line text={r.real} /> : <><Line label="You wrote" text={r.mine} /><Line label="Go prints" text={r.real} /></>}
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function Guess({ program, output }) {
  const [text, setText] = useState('');
  const [shown, setShown] = useState(null); // 'compare' | 'just'
  const boxRef = useRef(null);
  const again = useRef(false);
  useEffect(() => {
    if (shown === null && again.current) boxRef.current?.focus();
  }, [shown]);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <CodeBox code={program} />
      <div className="min-w-0">
        {shown === null && (
          <>
            <label htmlFor="my-guess" className="mb-3 block text-lg text-ink">What does this program print? Write your guess before you look.</label>
            <textarea
              id="my-guess"
              ref={boxRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={String(output || '').replace(/\n$/, '').split('\n').length + 1}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              className="block w-full rounded-xl border-2 border-stroke-dim bg-board px-3 py-2 font-mono text-base text-ink [tab-size:4]"
            />
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="button" disabled={!text.trim()} onClick={() => setShown('compare')} className={PRIMARY}>Compare</button>
              <button type="button" onClick={() => setShown('just')} className={QUIET}>Just show me</button>
            </div>
          </>
        )}
        <div aria-live="polite">
          {shown === 'compare' && <div className="pop-in"><Result guess={text} output={output} /></div>}
          {shown === 'just' && <div className="pop-in"><OutputBox title="It prints" text={output} /></div>}
        </div>
        {shown !== null && (
          <button type="button" onClick={() => { again.current = true; setText(''); setShown(null); }} className={`${SECONDARY} mt-4`}>Guess again</button>
        )}
      </div>
    </div>
  );
}
