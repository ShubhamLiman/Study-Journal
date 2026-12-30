import { useState } from 'react';
import { InlineText } from '../../MiniMarkdown.jsx';
import { arr } from '../../course/Parts.jsx';
import { Flow } from '../views/FlowView.jsx';
import { CommandLine, Intro } from './Parts.jsx';
import { pipeState } from './logic.js';

/** Switch the stages of a pipe on and off and see what each one passes on. */
export default function Pipe({ tryit }) {
  const stages = arr(tryit.stages);
  const [on, setOn] = useState(() => stages.map(() => true));
  const { key, line } = pipeState(stages, on);
  const flow = tryit.results?.[key];
  const note = tryit.notes?.[key];

  return (
    <div className="space-y-3">
      <Intro text={tryit.text} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="min-w-0 space-y-3">
          <fieldset className="min-w-0 space-y-2 border-0 p-0">
            <legend className="mb-1 text-sm font-bold text-muted">Stages of the pipe</legend>
            {stages.map((stage, i) => {
              const checked = i === 0 || on[i];
              return (
                <label key={i} className={`flex min-h-11 items-center gap-3 rounded-xl border-2 px-3 py-1 ${checked ? 'border-now bg-now-soft' : 'border-line'} ${i ? 'cursor-pointer' : ''}`}>
                  <input type="checkbox" checked={checked} disabled={i === 0} onChange={(e) => setOn(on.map((v, k) => (k === i ? e.target.checked : v)))} className="h-5 w-5 flex-none accent-now" />
                  <code className="min-w-0 flex-1 font-mono font-bold text-ink wrap-anywhere">{stage}</code>
                  <span className="flex-none text-sm text-muted">{i === 0 ? 'always on' : checked ? 'on' : 'off'}</span>
                </label>
              );
            })}
          </fieldset>
          <CommandLine line={line} />
          <p aria-live="polite" className="min-h-6 text-ink">{note && <InlineText text={note} />}</p>
        </div>
        <div className="min-w-0" aria-live="polite">
          {flow
            ? <Flow flow={flow} />
            : <p className="m-0 rounded-xl border-2 border-dashed border-line p-4 text-muted">There is no picture for this line.</p>}
        </div>
      </div>
    </div>
  );
}
