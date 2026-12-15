import { ArrowDown } from 'lucide-react';
import { InlineText } from './MiniMarkdown.jsx';
import { fmtDate } from './PageParts.jsx';

const arr = (v) => (Array.isArray(v) ? v : []);

/** The "versions" section of a concept the learner programmed more than once: a card for each, then what changed. */
export default function VersionCompare({ versions, comparison, value, onPick }) {
  const rows = arr(comparison?.rows);
  return (
    <>
      {comparison?.summary && <p className="max-w-5xl text-[18px] leading-relaxed text-ink"><InlineText text={comparison.summary} /></p>}

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        {versions.map((v, i) => (
          <div key={v.id ?? i} className={`panel flex min-w-0 flex-col gap-4 border-2 p-5 ${i === value ? 'border-now' : ''}`} aria-current={i === value ? 'true' : undefined}>
            <div className="flex items-start gap-3.5">
              <span className="hand grid h-9 w-9 flex-none place-items-center font-hand text-lg font-bold text-now" aria-hidden>{i + 1}</span>
              <div className="min-w-0">
                <h3 className="text-xl font-bold leading-tight text-ink">{v.name}</h3>
                <div className="mt-1 text-sm text-dim">Version {i + 1}, {fmtDate(v.date)}</div>
              </div>
            </div>
            <p className="leading-relaxed text-ink"><InlineText text={v.summary} /></p>
            <button
              type="button"
              onClick={() => onPick(i)}
              className={`mt-auto inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-xl border-2 border-now px-4 font-bold ${i === value ? 'bg-now-soft text-now-ink' : 'bg-now text-on-now hover:opacity-90'}`}
            >
              <ArrowDown size={15} aria-hidden /> {i === value ? 'Shown below' : 'Show this version'}
            </button>
          </div>
        ))}
      </div>

      {rows.length > 0 && (
        <div className="mt-10">
          <h3 className="mb-4 text-base font-bold text-ink">What changed</h3>
          <div className="panel overflow-x-auto">
            <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
              <thead>
                <tr className="text-sm text-dim">
                  <td className="w-1/5 px-4 py-3" />
                  {versions.map((v, i) => <th key={v.id ?? i} scope="col" className="w-2/5 px-4 py-3 font-bold">{i + 1}. {v.name}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="border-t border-line align-top">
                    <th scope="row" className="px-4 py-3 text-left font-bold text-ink"><InlineText text={r.label} /></th>
                    {arr(r.values).map((t, k) => <td key={k} className="px-4 py-3 leading-relaxed text-ink"><InlineText text={t} /></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
