import { useMemo, useState } from 'react';
import { EVIDENCE_KEY, LEVELS, LEVEL_MEANING, computeEvidence, computeFilters, ladderMarks, levelLabel } from '../../progressCalc.js';
import { Card, Chevron, LANG_BG } from './Parts.jsx';

/** A one-line row that opens. The whole line is the button; the detail sits below it. */
export function OpenRow({ id, open, onToggle, detail, children }) {
  return (
    <>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle} className="flex min-h-11 w-full items-center gap-2 py-2 text-left hover:bg-ghost">
        <Chevron open={open} />
        {children}
      </button>
      <div id={id} hidden={!open} className="pb-4 pl-6.5">{open && detail}</div>
    </>
  );
}

/** "Expand all" for the given keys, or "Collapse all" once every one of them is open. */
export function ExpandAll({ keys, open, setOpen }) {
  const all = keys.length > 0 && keys.every((k) => open.has(k));
  const toggle = () => {
    const next = new Set(open);
    keys.forEach((k) => (all ? next.delete(k) : next.add(k)));
    setOpen(next);
  };
  return (
    <button type="button" disabled={!keys.length} onClick={toggle} className="min-h-10 text-sm font-bold text-now hover:underline disabled:text-dim">
      {all ? 'Collapse all' : 'Expand all'}
    </button>
  );
}

export function toggled(set, key) {
  const next = new Set(set);
  if (!next.delete(key)) next.add(key);
  return next;
}

const MARK = { on: 'bg-ink', lim: 'bg-[repeating-linear-gradient(135deg,var(--color-ink)_0_2px,var(--color-board)_2px_4px)] border border-ink', '': 'bg-ghost border border-stroke-dim' };

function Ladder({ s, limited }) {
  return (
    <span aria-hidden className="inline-flex flex-none items-end gap-0.5">
      {ladderMarks(s, limited).map((m, i) => (
        <i key={i} className={`block w-2 rounded-sm ${MARK[m]}`} style={{ height: 6 + i * 3 }} />
      ))}
    </span>
  );
}

const SHORT = ['not started', 'introduced', 'guided', 'independent', 'retained'];
const evidenceCounts = (topics) => SHORT
  .map((word, s) => [topics.filter((t) => t.s === s).length, word])
  .filter(([c]) => c > 0)
  .map(([c, word]) => `${c} ${word}`)
  .join(' · ');

function TopicDetail({ t }) {
  return (
    <div className="space-y-2 text-sm">
      {t.ref && <p className="text-dim wrap-anywhere">{t.ref}</p>}
      {t.note && <p className="max-w-4xl text-ink wrap-anywhere">{t.note}</p>}
      {t.next && <p className="max-w-4xl text-ink wrap-anywhere"><b className="mr-1.5 text-muted">Next</b>{t.next}</p>}
      {t.tags?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {t.tags.map((x) => <span key={x} className="rounded-md border border-line bg-ghost px-2 py-0.5 text-xs text-muted">{x}</span>)}
        </div>
      )}
      {t.proj && <p className="font-mono text-dim wrap-anywhere">{t.proj}</p>}
    </div>
  );
}

function HowToRead({ ev }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="panel px-5 py-1">
      <OpenRow
        id="evidence-help"
        open={open}
        onToggle={() => setOpen(!open)}
        detail={(
          <div className="space-y-4 text-sm">
            <p className="text-ink">These are evidence labels, not grades or scores.</p>
            <ol className="divide-y divide-line">
              {LEVELS.map((l, i) => (
                <li key={l} className="flex gap-3 py-2">
                  <span className="w-10 flex-none pt-0.5"><Ladder s={i} limited={i === 3} /></span>
                  <span className="min-w-0"><b className="text-ink">{l}.</b> <span className="text-muted">{LEVEL_MEANING[i]}</span></span>
                </li>
              ))}
            </ol>
            <dl className="space-y-1.5">
              {EVIDENCE_KEY.map(([t, m]) => (
                <div key={t} className="flex flex-wrap items-baseline gap-x-2">
                  <dt className="rounded-md border border-line bg-ghost px-2 py-0.5 text-xs text-ink">{t}</dt>
                  <dd className="text-muted">{m}</dd>
                </div>
              ))}
            </dl>
            <div className="space-y-1.5 border-t border-line pt-3 text-muted">
              <p><b className="text-ink">{ev.rustCoverage}</b></p>
              <p>{ev.rustCount} Rust topics with evidence{ev.distLabel ? `: ${ev.distLabel}` : ''}. {ev.retained} retained on later recall so far.</p>
              <p>Go and engineering: {ev.notStarted} of {ev.otherCount} topics not started.</p>
              {ev.otherNote && <p className="max-w-4xl wrap-anywhere">{ev.otherNote}</p>}
            </div>
          </div>
        )}
      >
        <span className="min-w-0 flex-1 font-bold text-ink">How to read the evidence</span>
      </OpenRow>
    </div>
  );
}

export default function Topics({ data }) {
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(() => new Set());
  const ev = useMemo(() => computeEvidence(data), [data]);
  const filters = useMemo(() => computeFilters(data), [data]);
  const query = q.trim().toLowerCase();
  const match = (t) => !query || `${t.name} ${t.note || ''}`.toLowerCase().includes(query);

  const topics = (data.topics || []).map((t, i) => ({ t, key: i }));
  const groups = (data.groups || [])
    .filter((g) => filter === 'all' || filter === g.id)
    .map((g) => {
      const all = topics.filter((x) => x.t.g === g.id);
      return { g, all, rows: all.filter((x) => match(x.t)) };
    })
    .filter((x) => x.rows.length);
  const keys = groups.flatMap((x) => x.rows.map((r) => r.key));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm font-bold ${filter === f.id ? 'border-now bg-now-soft text-now-ink' : 'border-line bg-board text-ink hover:border-now'}`}
          >
            {f.name} <span className="font-mono font-normal tabular-nums text-muted">{f.c}</span>
          </button>
        ))}
        <label className="flex w-full min-w-0 items-center sm:ml-auto sm:w-64">
          <span className="sr-only">Filter topics by name or note</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter by text…"
            className="min-h-10 w-full rounded-lg border border-line bg-board px-3 text-sm text-ink placeholder:text-dim focus:border-now"
          />
        </label>
      </div>

      <Card title="Topics" aside={<ExpandAll keys={keys} open={open} setOpen={setOpen} />}>
        <div role="status" className="text-sm text-muted">
          {query && keys.length > 0 && <p className="mb-3">{keys.length} {keys.length === 1 ? 'topic matches' : 'topics match'}</p>}
          {!keys.length && (
            <p className="flex flex-wrap items-center gap-3">
              No topic matches
              {query && <button type="button" onClick={() => setQ('')} className="min-h-10 rounded-lg border border-line bg-board px-3 font-bold text-ink hover:border-now">Clear</button>}
            </p>
          )}
        </div>
        <div className="space-y-4">
          {groups.map(({ g, all, rows }) => (
            <div key={g.id}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 rounded-lg bg-ghost px-3 py-2">
                <h3 className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                  <i aria-hidden className={`block h-2.5 w-2.5 flex-none self-center rounded-full ${LANG_BG[g.id] || 'bg-eng'}`} />
                  <strong className="text-ink">{g.name}</strong>
                  <span className="text-sm text-muted">{g.sub} · {all.length} topics</span>
                </h3>
                <span className="text-sm text-muted">{evidenceCounts(all.map((x) => x.t))}</span>
              </div>
              <ul className="divide-y divide-line">
                {rows.map(({ t, key }) => (
                  <li key={key}>
                    <OpenRow id={`topic-${key}`} open={open.has(key)} onToggle={() => setOpen(toggled(open, key))} detail={<TopicDetail t={t} />}>
                      <span className="flex min-w-0 flex-1 flex-col gap-x-4 gap-y-1 sm:flex-row sm:items-center">
                        <span className="min-w-0 flex-1 text-ink wrap-anywhere">
                          {t.name}
                          {t.recheck && <span className="ml-2 inline-block whitespace-nowrap rounded-md border border-line bg-ghost px-2 py-0.5 text-xs font-bold text-medium">Recheck first</span>}
                        </span>
                        <span className="flex items-center gap-2 text-sm text-muted sm:w-80 sm:flex-none">
                          <Ladder s={t.s} limited={t.limited} />
                          <span className="min-w-0">{levelLabel(t)}</span>
                        </span>
                      </span>
                    </OpenRow>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Card>

      <HowToRead ev={ev} />
    </div>
  );
}
