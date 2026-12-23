// Guess what the program prints, then compare line by line. Nothing is stored.
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';
import { CodeBox, OutputBox, PRIMARY, QUIET, SECONDARY } from './Parts.jsx';
import { checkGuess, listWords } from '../../guessCheck.js';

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

const LOOK = {
  same: { border: 'border-true', text: 'text-true', Icon: Check },
  almost: { border: 'border-wait', text: 'text-wait', Icon: AlertTriangle },
  different: { border: 'border-false', text: 'text-false', Icon: X },
};

function Result({ guess, output }) {
  const { rows, headline, almost } = checkGuess(guess, output);
  return (
    <div className="space-y-3">
      <p className="text-lg font-bold text-ink">{headline}</p>
      {almost > 0 && <p className="text-ink">Go prints exactly what is between the quotes.</p>}
      <ol className="space-y-2">
        {rows.map((r, i) => {
          const { border, text, Icon } = LOOK[r.result];
          return (
            <li key={i} className={`rounded-xl border-2 px-3 py-2 ${border}`}>
              <div className={`flex items-center gap-1.5 text-sm font-bold ${text}`}>
                <Icon size={16} strokeWidth={3} className="flex-none" aria-hidden />
                Line {i + 1}: {r.result}
              </div>
              {r.why.length > 0 && <p className="text-sm text-muted">Check {listWords(r.why)}.</p>}
              {r.result === 'same' ? <Line text={r.real} /> : <><Line label="You wrote" text={r.mine} /><Line label="Go prints" text={r.real} /></>}
            </li>
          );
        })}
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
