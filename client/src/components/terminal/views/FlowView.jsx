import { ArrowDown } from 'lucide-react';
import { arr } from '../../course/Parts.jsx';
import Quiet from './Quiet.jsx';

const THROUGH = 6;
const count = (n) => (n === 1 ? '1 line' : `${n} lines`);

/** The stations of a pipe from top to bottom. The last one is what reaches the screen. */
export function Flow({ flow, dim = false }) {
  const stations = arr(flow);
  if (!stations.length) return <Quiet>No lines to show.</Quiet>;
  return (
    <ol className="m-0 min-w-0 list-none p-0" aria-label="The way of the lines">
      {stations.map((s, i) => {
        const last = i === stations.length - 1;
        // what only passes through is shorter, so that the answer is not far below
        const shown = arr(s?.lines).slice(0, last ? undefined : THROUGH);
        const total = s?.total ?? shown.length;
        return (
          <li key={i} data-now={last ? 'change' : undefined} className="min-w-0">
            {i > 0 && (
              <div className="flex items-center justify-center gap-1 py-1 text-sm font-bold text-muted">
                <ArrowDown size={18} aria-hidden /> into
              </div>
            )}
            <div className={`min-w-0 rounded-xl border-2 p-2 ${dim ? 'border-line' : last ? 'border-now' : 'border-stroke'}`}>
              {last && <div className="text-sm font-bold text-now-ink">The answer on the screen</div>}
              <h4 className={`m-0 font-mono text-[15px] font-bold wrap-anywhere ${dim ? 'text-muted' : 'text-ink'}`}>{s?.run}</h4>
              {total > 0 && shown.length > 0 && (
                <div className="relative mt-1 overflow-x-auto rounded-lg bg-ghost px-2 py-1" tabIndex={0} role="group" aria-label={`Lines out of ${s?.run}`}>
                  <pre className={`m-0 w-max font-mono text-sm ${dim ? 'text-muted' : 'text-ink'}`}>{shown.join('\n')}</pre>
                </div>
              )}
              <div className="mt-1 text-sm text-muted">
                {total === 0 ? 'nothing' : <>{total > shown.length && <span className="font-bold">and {total - shown.length} more. </span>}{count(total)}</>}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default function FlowView({ step }) {
  if (!arr(step?.flow).length) {
    return <Quiet>{step?.run ? 'No lines to show for this command.' : 'The lines will show here.'}</Quiet>;
  }
  return <Flow flow={step.flow} />;
}
