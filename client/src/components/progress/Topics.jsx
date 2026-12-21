import { useMemo, useState } from 'react';
import { EVIDENCE_KEY, LEVELS, LEVEL_MEANING, computeEvidence, computeFilters, ladderMarks, levelLabel } from '../../progressCalc.js';
import { langBorder, langText } from './Parts.jsx';

const MARK = { on: 'bg-ink', lim: 'bg-[repeating-linear-gradient(135deg,var(--color-ink)_0_2px,var(--color-board)_2px_4px)] border border-ink', '': 'bg-ghost border border-stroke-dim' };

function Ladder({ s, limited }) {
  return (
    <span aria-hidden className="inline-flex items-end gap-0.5">
      {ladderMarks(s, limited).map((m, i) => (
        <i key={i} className={`block w-2.5 rounded-sm ${MARK[m]}`} style={{ height: 8 + i * 4 }} />
      ))}
    </span>
  );
}

// rust distribution fills; the limited bucket is hatched
const rustFill = (b) => {
  if (b.limited) return { background: 'repeating-linear-gradient(135deg, var(--color-rust) 0 2px, color-mix(in srgb, var(--color-rust) 35%, var(--color-board)) 2px 4px)' };
  if (b.dark) return { background: 'color-mix(in srgb, var(--color-rust) 75%, var(--color-ink))' };
  return { background: `color-mix(in srgb, var(--color-rust) ${b.mix}%, var(--color-board))` };
};

function Scale() {
  return (
    <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {LEVELS.map((l, i) => (
        <li key={l} className="panel p-4">
          <Ladder s={i} limited={i === 3} />
          <strong className="mt-2 block text-ink">{l}</strong>
          <p className="mt-1 text-sm text-muted">{LEVEL_MEANING[i]}</p>
        </li>
      ))}
    </ol>
  );
}

function Summary({ ev }) {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div className="panel border-l-4 border-l-rust p-5">
        <div className="text-sm font-bold text-rust">{ev.rustCoverage}</div>
        <div className="mt-1 text-4xl font-bold tabular-nums text-ink">
          {ev.rustCount}
          <span className="ml-2 text-base font-normal text-muted">topics with evidence · {ev.retained} retained on later recall so far</span>
        </div>
        <div role="img" aria-label={ev.distLabel} className="mt-3 flex h-4 gap-0.5 overflow-hidden rounded-full">
          {ev.counts.map((b) => <i key={b.key} className="block" style={{ flex: b.c, ...rustFill(b) }} />)}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink">
          {ev.counts.map((b) => (
            <span key={b.key} className="inline-flex items-center gap-1.5">
              <i className="block h-3 w-3 rounded-sm" style={rustFill(b)} /><b>{b.c}</b> {b.label}
            </span>
          ))}
        </div>
      </div>
      <div className="panel border-l-4 border-l-go p-5">
        <div className="text-sm font-bold text-go">Go and engineering</div>
        <div className="mt-1 text-4xl font-bold tabular-nums text-ink">
          {ev.notStarted}
          <span className="ml-2 text-base font-normal text-muted">of {ev.otherCount} topics not started</span>
        </div>
        {ev.otherNote && <p className="mt-3 text-sm text-muted">{ev.otherNote}</p>}
      </div>
    </div>
  );
}

function Row({ t }) {
  return (
    <li className={`grid gap-x-6 gap-y-2 border-l-4 p-4 lg:grid-cols-[minmax(0,13rem)_11rem_minmax(0,1fr)_minmax(0,13rem)] ${langBorder(t.g)}`}>
      <div className="min-w-0">
        <span className="block font-bold text-ink wrap-anywhere">{t.name}</span>
        {t.ref && <span className="block text-sm text-dim">{t.ref}</span>}
      </div>
      <div className="flex items-start gap-2">
        <Ladder s={t.s} limited={t.limited} />
        <span className="text-sm text-ink">{levelLabel(t)}</span>
      </div>
      <div className="min-w-0 text-sm text-muted">
        <p className="wrap-anywhere">{t.note}</p>
        {t.next && <p className="mt-1.5 text-ink wrap-anywhere"><b className="mr-1.5 text-dim">Next</b>{t.next}</p>}
      </div>
      <div className="flex min-w-0 flex-wrap content-start gap-1.5">
        {t.recheck && <span className="rounded-md border border-medium/60 bg-medium/15 px-2 py-0.5 text-xs font-bold text-medium">Recheck first</span>}
        {(t.tags || []).map((x) => <span key={x} className="rounded-md border border-line bg-ghost px-2 py-0.5 text-xs text-muted">{x}</span>)}
        {t.proj && <span className="w-full font-mono text-xs text-dim wrap-anywhere">{t.proj}</span>}
      </div>
    </li>
  );
}

export default function Topics({ data }) {
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const ev = useMemo(() => computeEvidence(data), [data]);
  const filters = useMemo(() => computeFilters(data), [data]);
  const query = q.trim().toLowerCase();
  const match = (t) => !query || `${t.name} ${t.note || ''}`.toLowerCase().includes(query);
  return (
    <div className="space-y-6">
      <Scale />
      <Summary ev={ev} />
      <div className="flex flex-wrap items-center gap-2">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-xl border-2 px-4 font-bold ${filter === f.id ? 'border-now bg-now-soft text-now-ink' : 'border-line bg-board text-ink hover:border-now'}`}
          >
            {f.name} <span className="font-mono text-sm font-normal tabular-nums text-muted">{f.c}</span>
          </button>
        ))}
        <label className="ml-auto flex min-w-48 flex-1 items-center sm:max-w-xs sm:flex-none">
          <span className="sr-only">Filter topics by name or note</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter by text…"
            className="min-h-11 w-full rounded-xl border-2 border-line bg-board px-3 text-ink placeholder:text-dim focus:border-now"
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
        {EVIDENCE_KEY.map(([t, m]) => (
          <span key={t}><span className="mr-1.5 rounded-md border border-line bg-ghost px-2 py-0.5 text-xs text-ink">{t}</span>{m}</span>
        ))}
      </div>
      <ul className="panel divide-y divide-line overflow-hidden">
        {(data.groups || []).map((g) => {
          if (filter !== 'all' && filter !== g.id) return null;
          const all = (data.topics || []).filter((t) => t.g === g.id);
          const rows = all.filter(match);
          if (!rows.length) return null;
          return [
            <li key={`h-${g.id}`} className="flex flex-wrap items-baseline gap-x-3 bg-ghost px-4 py-2.5">
              <strong className={langText(g.id)}>{g.name}</strong>
              <span className="text-sm text-muted">{g.sub} · {all.length} topics</span>
            </li>,
            ...rows.map((t, i) => <Row key={`${g.id}-${i}`} t={t} />),
          ];
        })}
      </ul>
    </div>
  );
}
