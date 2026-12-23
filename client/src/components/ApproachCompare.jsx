import { Play } from 'lucide-react';
import { InlineText } from './MiniMarkdown.jsx';
import { fmtDate } from './PageParts.jsx';

const arr = (v) => (Array.isArray(v) ? v : []);
const toNum = (s) => Number(String(s ?? '').replace(/[^0-9.]/g, ''));

function Mono({ children, className = '' }) {
  return <code className={`font-mono text-[15px] ${className}`}>{children}</code>;
}

function Complexity({ label, value }) {
  return (
    <span className="inline-flex items-baseline gap-1.5">
      <span className="text-sm text-dim">{label}</span>
      <span className="font-mono text-sm font-bold text-ink">{value || '—'}</span>
    </span>
  );
}

function ApproachCard({ a, n, onRun }) {
  const steps = arr(a.steps);
  return (
    <div className="panel flex min-w-0 flex-col gap-4 p-5">
      <div className="flex items-start gap-3.5">
        <span className="hand grid h-9 w-9 flex-none place-items-center font-hand text-lg font-bold text-now" aria-hidden>{n}</span>
        <div className="min-w-0">
          <h3 className="text-xl font-bold leading-tight text-ink">{a.name}</h3>
          <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
            <Complexity label="Time" value={a.time} />
            <Complexity label="Space" value={a.space} />
          </div>
          {a.date && <div className="mt-1 text-sm text-dim">Written {fmtDate(a.date)}</div>}
        </div>
      </div>
      {a.summary && <p className="leading-relaxed text-ink"><InlineText text={a.summary} /></p>}
      {steps.length > 0 && (
        <ol className="space-y-2">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-ink">
              <span className="w-5 flex-none text-right font-mono tabular-nums text-dim">{i + 1}.</span>
              <span><InlineText text={s} /></span>
            </li>
          ))}
        </ol>
      )}
      <button
        type="button"
        onClick={onRun}
        className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-xl bg-now px-4 font-bold text-on-now hover:opacity-90"
      >
        <Play size={15} aria-hidden /> Run this one
      </button>
    </div>
  );
}

function Growth({ approaches, growth }) {
  const sizes = arr(growth?.sizes);
  const rows = arr(growth?.rows)
    .map((r) => ({ r, a: approaches.find((x) => x.id === r?.approach) }))
    .filter((x) => x.r && x.a);
  if (sizes.length === 0 || rows.length === 0) return null;
  // the biggest number in each column is bold, so the gap between approaches shows without a chart
  const maxIn = sizes.map((_, c) => Math.max(...rows.map(({ r }) => toNum(arr(r.counts)[c]))));
  return (
    <div className="mt-10">
      <h3 className="mb-4 text-base font-bold text-ink">How the work grows</h3>
      <div className="panel overflow-x-auto">
        <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
          <thead>
            <tr className="text-sm text-dim">
              <th scope="col" className="px-4 py-3 font-bold">Approach</th>
              {sizes.map((s, i) => <th key={i} scope="col" className="px-4 py-3 text-right font-bold">{s}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ r, a }, i) => (
              <tr key={i} className="border-t border-line">
                <th scope="row" className="px-4 py-3 text-left font-normal text-ink">
                  <span className="font-bold">{a.name}</span>
                  {r.unit && <span className="ml-2 text-sm text-dim">{r.unit}</span>}
                </th>
                {sizes.map((_, c) => {
                  const v = arr(r.counts)[c];
                  const big = rows.length > 1 && toNum(v) === maxIn[c] && maxIn[c] > 0 && rows.some(({ r: o }) => toNum(arr(o.counts)[c]) < maxIn[c]);
                  return (
                    <td key={c} className={`px-4 py-3 text-right font-mono tabular-nums text-ink ${big ? 'font-bold' : ''}`}>{v ?? '—'}</td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {growth.note && <p className="mt-2 text-sm text-muted"><InlineText text={growth.note} /></p>}
    </div>
  );
}

/** The "Approach" section content when a problem has two or more approaches. */
export default function ApproachCompare({ approaches, comparison, onRun }) {
  const cmp = comparison && typeof comparison === 'object' ? comparison : {};
  const alts = arr(cmp.alternatives);
  return (
    <>
      {cmp.summary && <p className="max-w-5xl text-[18px] leading-relaxed text-ink"><InlineText text={cmp.summary} /></p>}

      <div className={`mt-8 grid gap-5 ${approaches.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
        {approaches.map((a, i) => <ApproachCard key={a.id ?? i} a={a} n={i + 1} onRun={() => onRun(i)} />)}
      </div>

      <Growth approaches={approaches} growth={cmp.growth} />

      <div className="mt-10">
        <h3 className="mb-4 text-base font-bold text-ink">Compared with other approaches</h3>
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
            <thead>
              <tr className="text-sm text-dim">
                <th className="border-l-4 border-transparent px-4 py-3 font-bold">Approach</th>
                <th className="px-4 py-3 font-bold">Time</th>
                <th className="px-4 py-3 font-bold">Space</th>
                <th className="px-4 py-3 font-bold">Note</th>
              </tr>
            </thead>
            <tbody>
              {approaches.map((a, i) => (
                <tr key={a.id ?? i} className="border-t border-line bg-now-soft">
                  <td className="whitespace-nowrap border-l-4 border-now px-4 py-3 font-bold text-now-ink">
                    {a.name} <span className="ml-1 rounded border border-now px-1.5 text-xs">used here</span>
                  </td>
                  <td className="px-4 py-3"><Mono className="whitespace-nowrap text-ink">{a.time}</Mono></td>
                  <td className="px-4 py-3"><Mono className="whitespace-nowrap text-ink">{a.space}</Mono></td>
                  <td className="px-4 py-3 text-muted">{a.note}</td>
                </tr>
              ))}
              {alts.map((a, i) => (
                <tr key={i} className="border-t border-line">
                  <td className="border-l-4 border-transparent px-4 py-3 text-ink">{a.name}</td>
                  <td className="px-4 py-3"><Mono className="whitespace-nowrap text-ink">{a.time}</Mono></td>
                  <td className="px-4 py-3"><Mono className="whitespace-nowrap text-ink">{a.space}</Mono></td>
                  <td className="px-4 py-3 text-muted">{a.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
