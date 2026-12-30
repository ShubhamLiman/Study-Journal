import { arr, SECONDARY } from '../../course/Parts.jsx';
import Quiet from './Quiet.jsx';

const MEANING = { '&&': 'only if it worked', '||': 'only if it failed', ';': 'always' };

function status(exit) {
  if (exit === null || exit === undefined) return { text: 'skipped, never ran', tone: 'text-muted', box: 'border-dashed border-stroke-dim' };
  if (exit === 0) return { text: '✓ exit code 0', tone: 'text-true', box: 'border-solid border-stroke' };
  return { text: `× exit code ${exit}`, tone: 'text-false', box: 'border-solid border-false' };
}

/** Commands on one track, with a switch between two of them. onToggle(i): each station gets a button. */
export function Rail({ rail, onToggle }) {
  const stations = arr(rail);
  if (!stations.length) return <Quiet>The track will show here.</Quiet>;
  return (
    <ol className="m-0 min-w-0 list-none p-0" aria-label="Commands on the track">
      {stations.map((s, i) => {
        const { text, tone, box } = status(s?.exit);
        return (
          <li key={i} className="min-w-0">
            {s?.op && (
              <div className="flex items-center gap-2 pl-4">
                <span className={`h-10 flex-none border-l-4 border-stroke-dim ${s.exit === null || s.exit === undefined ? 'border-dashed' : ''}`} aria-hidden />
                <code className="flex-none rounded-lg border-2 border-now bg-now-soft px-2 font-mono font-bold text-now-ink">{s.op}</code>
                <span className="text-sm font-bold text-muted">{MEANING[s.op]}</span>
              </div>
            )}
            <div className={`flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border-2 px-3 py-2 ${box}`}>
              <span className="min-w-0 flex-1 basis-40">
                <code className="block font-mono font-bold text-ink wrap-anywhere">{s?.run}</code>
                <span className={`block text-sm font-bold ${tone}`}>{text}</span>
              </span>
              {onToggle && (
                <button type="button" onClick={() => onToggle(i)} aria-label={`works / fails: ${s?.run}`} className={SECONDARY}>
                  works / fails
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default function RailView({ step }) {
  return <Rail rail={step?.rail} />;
}
