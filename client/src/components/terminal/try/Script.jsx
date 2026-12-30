import { useId, useState } from 'react';
import { SECONDARY, arr } from '../../course/Parts.jsx';
import { ScriptPage } from '../views/ScriptView.jsx';
import { Boxes } from '../views/VarsView.jsx';
import { Choice, Intro } from './Parts.jsx';
import { traceAt } from './logic.js';
import { nameOf } from '../tree.js';

/** Step through a recorded run of a script, one line at a time. */
export default function Script({ tryit }) {
  const runs = arr(tryit.runs);
  const [{ run: picked, step }, setAt] = useState({ run: 0, step: 0 });
  const name = useId();
  const run = runs[picked];
  const trace = arr(run?.trace);
  const at = Math.max(0, Math.min(step, trace.length - 1));
  const { counts, now, items, output } = traceAt(trace, at);
  const ended = trace.length === 0 || at === trace.length - 1;

  return (
    <div className="space-y-3">
      <Intro text={tryit.text} />
      <fieldset className="flex min-w-0 flex-wrap gap-2 border-0 p-0">
        <legend className="mb-1 text-sm font-bold text-muted">Pick a run</legend>
        {runs.map((r, i) => (
          <Choice key={i} name={name} checked={picked === i} onChange={() => setAt({ run: i, step: 0 })}>
            <code className="font-mono font-bold wrap-anywhere">{r.run}</code>
          </Choice>
        ))}
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={`${SECONDARY} aria-disabled:opacity-40`} aria-disabled={at === 0} onClick={() => setAt({ run: picked, step: Math.max(0, at - 1) })}>Back</button>
        <button type="button" className={`${SECONDARY} aria-disabled:opacity-40`} aria-disabled={ended} onClick={() => setAt({ run: picked, step: Math.min(trace.length - 1, at + 1) })}>Next</button>
        <p aria-live="polite" className="font-bold text-ink">
          {trace.length ? `Step ${at + 1} of ${trace.length}: line ${now}` : 'No line of the script ran.'}
        </p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <div className="mb-1 font-mono text-sm font-bold text-ink wrap-anywhere">{nameOf(tryit.script)}</div>
          <ScriptPage code={tryit.files?.[tryit.script] ?? ''} counts={counts} now={now} />
        </div>
        <div className="min-w-0 space-y-3">
          <section className="min-w-0">
            <h4 className="mb-2 text-sm font-bold text-muted">Boxes at this moment</h4>
            {items.length ? <Boxes items={items} /> : <p className="text-muted">No boxes yet.</p>}
          </section>
          <div className="min-w-0 rounded-xl border-2 border-frame bg-ghost px-3 py-2">
            <div className="text-sm font-bold text-muted">On the screen so far</div>
            <div className="relative max-h-60 overflow-auto" tabIndex={0} role="group" aria-label="On the screen so far">
              <pre className="m-0 w-max min-h-6 font-mono text-sm text-ink" aria-live="polite">{output}</pre>
              {!output && <p className="text-sm text-muted">Nothing yet.</p>}
            </div>
            {ended && run && (
              <p className={`text-sm font-bold ${run.exit ? 'text-false' : 'text-true'}`}>{run.exit ? '×' : '✓'} The script ended with exit code {run.exit ?? 0}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
