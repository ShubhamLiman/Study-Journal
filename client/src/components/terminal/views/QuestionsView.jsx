import { ArrowDown } from 'lucide-react';
import { arr } from '../../course/Parts.jsx';
import Quiet from './Quiet.jsx';

/** The questions asked one after another to find a fault, with the answers that are known by now. */
export default function QuestionsView({ terminal, step, steps, at = -1 }) {
  const questions = arr(terminal?.questions);
  if (!questions.length) return <Quiet>The questions will show here.</Quiet>;
  // while the answer of a step is hidden the player passes an empty command: that step has told nothing yet
  const known = arr(steps).slice(0, Math.max(0, step?.run === '' ? at : at + 1));
  const answers = new Map(known.filter((s) => s.at !== undefined).map((s) => [s.at, s]));
  const current = step?.run === '' ? undefined : step?.at;

  return (
    <ol className="m-0 min-w-0 list-none p-0" aria-label="Questions">
      {questions.map((q, i) => {
        const answer = answers.get(i);
        const now = current === i;
        const later = !answer && !now;
        return (
          <li key={i} className="min-w-0">
            {i > 0 && <ArrowDown size={14} className="mx-auto block text-dim" aria-hidden />}
            <div
              data-now={now ? 'change' : undefined}
              aria-current={now || undefined}
              className={`min-w-0 rounded-lg border-2 px-2 py-0.5 text-sm ${now ? 'border-now bg-now-soft' : later ? 'border-dashed border-line' : 'border-stroke'}`}
            >
              <p className="m-0 flex flex-wrap items-baseline justify-between gap-x-2">
                <span className={`min-w-0 font-bold ${later ? 'text-muted' : 'text-ink'}`}>{q.ask}</span>
                <code className={`min-w-0 font-mono wrap-anywhere ${later ? 'text-dim' : 'text-muted'}`}>{q.run}</code>
              </p>
              {now && <span className="sr-only">this step. </span>}
              {answer
                ? (
                  <p className={`m-0 font-bold wrap-anywhere ${answer.good ? 'text-true' : 'text-false'}`}>
                    <span aria-hidden>{answer.good ? '✓ ' : '× '}</span>
                    <span className="sr-only">{answer.good ? 'good: ' : 'problem: '}</span>
                    {answer.says}
                  </p>
                )
                : <span className="sr-only">not asked yet</span>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
