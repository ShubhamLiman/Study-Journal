import { FileText } from 'lucide-react';
import { arr } from '../../course/Parts.jsx';
import { lines } from './compare.js';
import { Boxes } from './VarsView.jsx';
import { nameOf } from '../tree.js';
import Quiet from './Quiet.jsx';

const noteOf = (notes, n) => (notes instanceof Map ? notes.get(n) : notes?.[n]);

/**
 * A script with line numbers. counts: Map line → how often it ran (the others are then pale). now: the line to
 * look at. notes: Map or object, line → a few words beside it.
 */
export function ScriptPage({ code, counts, now, notes }) {
  const list = lines(code);
  const ran = counts?.size > 0;
  if (!list.length) return <Quiet>There is no script yet.</Quiet>;
  return (
    <div className="panel relative min-w-0 overflow-x-auto py-1 font-mono text-sm" tabIndex={0} role="group" aria-label="The script">
      {list.map((line, i) => {
        const n = i + 1;
        const times = counts?.get(n) ?? 0;
        const active = n === now;
        const note = noteOf(notes, n);
        return (
          <div key={i} data-now={active ? 'change' : undefined} className={`flex w-max min-w-full items-center border-l-4 pr-3 ${active ? 'border-now bg-now-soft' : 'border-transparent'}`}>
            <span className="w-7 flex-none select-none pr-1 text-right tabular-nums text-dim">{n}</span>
            <span className="w-9 flex-none select-none text-center font-bold text-true">
              {times > 0 && (
                <>
                  <span aria-hidden>{times > 1 ? `${times}×` : '✓'}</span>
                  <span className="sr-only">ran {times === 1 ? 'once' : `${times} times`} </span>
                </>
              )}
            </span>
            <span className={`min-h-6 whitespace-pre ${ran && !times ? 'text-muted' : 'text-ink'} ${active ? 'font-bold' : ''}`}>{line}</span>
            {active && <span className="sr-only"> (this line)</span>}
            {note && <span className="ml-3 whitespace-nowrap font-sans font-bold text-now-ink">← {note}</span>}
          </div>
        );
      })}
    </div>
  );
}

export default function ScriptView({ terminal, step, after }) {
  const path = terminal?.script;
  const code = after?.files?.[path];
  if (code === undefined) return <Quiet>There is no script yet.</Quiet>;

  const trace = arr(step?.trace);
  const counts = new Map();
  trace.forEach((t) => counts.set(t?.line, (counts.get(t?.line) ?? 0) + 1));
  const end = trace.at(-1);
  const notes = new Map();
  if (end) notes.set(end.line, step.exit ? `ended here, exit code ${step.exit}` : 'ended here');
  const vars = Object.entries(end?.vars ?? {}).map(([name, value]) => ({ name, value }));

  return (
    <div className="min-w-0 space-y-3">
      <div className="min-w-0">
        <div className="mb-1 flex items-center gap-1.5 font-mono text-sm font-bold text-ink">
          <FileText size={16} className="flex-none" aria-hidden /> <span className="min-w-0 wrap-anywhere">{nameOf(path)}</span>
        </div>
        <ScriptPage code={code} counts={counts} now={end?.line} notes={notes} />
      </div>
      {vars.length > 0 && (
        <section className="min-w-0">
          <h4 className="mb-2 mt-0 text-sm font-bold text-muted">Boxes at the end</h4>
          <Boxes items={vars} />
        </section>
      )}
    </div>
  );
}
