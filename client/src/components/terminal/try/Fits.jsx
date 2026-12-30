import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { InlineText } from '../../MiniMarkdown.jsx';
import { SECONDARY, arr } from '../../course/Parts.jsx';
import { Intro } from './Parts.jsx';

const word = (fits) => (fits ? 'fits' : 'does not fit');

/** A usage line and some commands: does each one fit the line? */
export default function Fits({ tryit }) {
  const options = arr(tryit.options);
  const [answers, setAnswers] = useState({});
  const done = Object.keys(answers).length;
  const right = options.filter((o, i) => answers[i] === Boolean(o.fits)).length;

  return (
    <div className="space-y-3">
      <Intro text={tryit.text} />
      <div className="max-w-3xl space-y-3">
        <div className="rounded-xl border-2 border-stroke bg-ghost px-3 py-2">
          <div className="text-sm font-bold text-muted">The usage line</div>
          <code className="block whitespace-pre-wrap font-mono font-bold text-ink wrap-anywhere">{tryit.line}</code>
        </div>
        <ol className="m-0 list-none space-y-2 p-0">
          {options.map((o, i) => {
            const answer = answers[i];
            const answered = answer !== undefined;
            const ok = answer === Boolean(o.fits);
            return (
              <li key={i} className="panel min-w-0 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <code className="min-w-0 flex-1 basis-48 font-mono font-bold text-ink wrap-anywhere">{o.run}</code>
                  <div className="flex flex-wrap gap-2" role="group" aria-label={`Does ${o.run} fit?`}>
                    {[true, false].map((choice) => (
                      <button
                        key={String(choice)}
                        type="button"
                        aria-pressed={answer === choice}
                        aria-disabled={answered}
                        onClick={() => { if (!answered) setAnswers({ ...answers, [i]: choice }); }}
                        className={`min-h-11 rounded-xl border-2 px-3 font-bold ${answer === choice ? 'border-now bg-now-soft text-now-ink' : answered ? 'border-line text-muted' : 'border-stroke text-ink hover:bg-ghost'}`}
                      >
                        {answer === choice && <span aria-hidden>● </span>}{word(choice)}
                      </button>
                    ))}
                  </div>
                </div>
                <div aria-live="polite">
                  {answered && (
                    <div className="pop-in mt-2">
                      <p className={`font-bold ${ok ? 'text-true' : 'text-false'}`}>{ok ? '✓ Right.' : '× Not quite.'} It {word(Boolean(o.fits))}.</p>
                      {o.note && <p className="text-ink"><InlineText text={o.note} /></p>}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap items-center gap-3">
          <p aria-live="polite" className="font-bold text-ink">{right} right, {done} of {options.length} answered</p>
          <button type="button" className={SECONDARY} onClick={() => setAnswers({})}><RotateCcw size={17} aria-hidden /> Start again</button>
        </div>
      </div>
    </div>
  );
}
