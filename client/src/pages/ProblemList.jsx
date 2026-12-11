import { useEffect, useMemo, useState } from 'react';
import { Braces, CalendarCheck, Clock, Layers, Search, Sparkles, Trophy, X, Database } from 'lucide-react';
import { fetchProblems } from '../api.js';
import { useAsync } from '../useAsync.js';
import { problemHref } from '../router.js';
import DifficultyBadge, { DIFF_DOT } from '../components/DifficultyBadge.jsx';
import { ErrorState, Loading } from '../components/Status.jsx';

const DIFFS = ['Easy', 'Medium', 'Hard'];

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function Stat({ icon: Icon, label, children, tone = 'text-accent' }) {
  return (
    <div className="card flex items-center gap-4 p-4">
      <div className={`grid h-10 w-10 flex-none place-items-center rounded-xl bg-white/[0.05] ${tone}`}>
        <Icon size={19} aria-hidden />
      </div>
      <div className="min-w-0">
        <div className="text-xs font-medium uppercase tracking-wider text-dim">{label}</div>
        <div className="truncate text-xl font-semibold tabular-nums">{children}</div>
      </div>
    </div>
  );
}

function Chip({ active, onClick, children, dot }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
        active
          ? 'border-accent/50 bg-accent/15 text-accent-soft'
          : 'border-white/10 bg-white/[0.03] text-muted hover:bg-white/[0.07] hover:text-fg'
      }`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden />}
      {children}
    </button>
  );
}

function Complexity({ icon: Icon, label, value }) {
  if (!value) return null;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md bg-white/[0.05] px-2 py-0.5 font-mono text-xs text-muted"
      title={`${label} complexity`}
    >
      <Icon size={12} className="text-dim" aria-hidden />
      <span className="sr-only">{label}</span>
      {value}
    </span>
  );
}

function Row({ p }) {
  return (
    <li>
      <a
        href={problemHref(p.slug)}
        className="group card flex items-center gap-4 p-4 transition hover:-translate-y-px hover:border-accent/40 hover:bg-white/[0.045]"
      >
        <div className="grid h-12 w-12 flex-none place-items-center rounded-xl bg-white/[0.05] font-mono text-sm font-semibold tabular-nums text-muted ring-1 ring-inset ring-white/10 group-hover:text-accent">
          {p.number != null ? `#${p.number}` : '·'}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="text-base font-semibold text-fg group-hover:text-accent-soft">{p.title}</h2>
            <DifficultyBadge difficulty={p.difficulty} />
            {p.pattern && (
              <span className="rounded-full bg-indigo-400/10 px-2.5 py-0.5 text-xs font-medium text-indigo-300 ring-1 ring-inset ring-indigo-400/20">
                {p.pattern}
              </span>
            )}
          </div>
          {p.tags?.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {p.tags.map((t) => (
                <span key={t} className="rounded-md bg-white/[0.04] px-1.5 py-0.5 text-[11px] text-dim">#{t}</span>
              ))}
            </div>
          )}
        </div>
        <div className="hidden flex-none flex-col items-end gap-2 sm:flex">
          <div className="flex gap-1.5">
            <Complexity icon={Clock} label="Time" value={p.time} />
            <Complexity icon={Database} label="Space" value={p.space} />
          </div>
          <div className="text-xs tabular-nums text-dim">Solved {fmtDate(p.solvedOn)}</div>
        </div>
      </a>
    </li>
  );
}

export default function ProblemList() {
  const { status, data, error, retry } = useAsync(fetchProblems, []);
  const [q, setQ] = useState('');
  const [diff, setDiff] = useState(null);
  const [pattern, setPattern] = useState(null);

  useEffect(() => { document.title = 'DSA Journal'; }, []);

  const problems = Array.isArray(data) ? data : [];
  const patterns = useMemo(() => [...new Set(problems.map((p) => p.pattern).filter(Boolean))].sort(), [problems]);
  const stats = useMemo(() => {
    const counts = { Easy: 0, Medium: 0, Hard: 0 };
    let last = null;
    for (const p of problems) {
      if (counts[p.difficulty] != null) counts[p.difficulty] += 1;
      if (p.solvedOn && (!last || p.solvedOn > last)) last = p.solvedOn;
    }
    return { counts, last };
  }, [problems]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return problems.filter((p) => {
      if (diff && p.difficulty !== diff) return false;
      if (pattern && p.pattern !== pattern) return false;
      if (!needle) return true;
      return (
        p.title?.toLowerCase().includes(needle) ||
        p.tags?.some((t) => t.toLowerCase().includes(needle)) ||
        p.pattern?.toLowerCase().includes(needle) ||
        String(p.number).includes(needle)
      );
    });
  }, [problems, q, diff, pattern]);

  const filtering = q || diff || pattern;

  return (
    <div className="mx-auto max-w-5xl px-6 pb-24 pt-14">
      <header className="mb-10">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/10 px-3 py-1 text-xs font-medium text-accent-soft">
          <Braces size={13} aria-hidden /> Data structures &amp; algorithms in Go
        </div>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">DSA Journal</h1>
        <p className="mt-3 max-w-2xl text-lg text-muted">
          Every problem I solve, with the approach, the code in four languages, and a step-by-step debugger to watch it run.
        </p>
      </header>

      {status === 'loading' && <Loading label="Loading problems…" />}
      {status === 'error' && <ErrorState message={error?.message} onRetry={retry} />}

      {status === 'ok' && (
        <>
          <section aria-label="Summary" className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat icon={Trophy} label="Solved">{problems.length}</Stat>
            <Stat icon={Sparkles} label="Easy / Med / Hard" tone="text-amber-300">
              <span className="text-emerald-300">{stats.counts.Easy}</span>
              <span className="text-dim"> / </span>
              <span className="text-amber-300">{stats.counts.Medium}</span>
              <span className="text-dim"> / </span>
              <span className="text-rose-300">{stats.counts.Hard}</span>
            </Stat>
            <Stat icon={Layers} label="Patterns" tone="text-indigo-300">{patterns.length}</Stat>
            <Stat icon={CalendarCheck} label="Last solved" tone="text-emerald-300">
              <span className="text-base">{fmtDate(stats.last)}</span>
            </Stat>
          </section>

          {problems.length > 0 && (
            <section aria-label="Filters" className="mb-5 space-y-3">
              <div className="relative">
                <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" aria-hidden />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search by title, tag or pattern…"
                  aria-label="Search problems"
                  className="w-full rounded-xl border border-white/10 bg-ink-900 py-2.5 pl-10 pr-10 text-sm text-fg placeholder:text-dim focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/30"
                />
                {q && (
                  <button
                    type="button"
                    onClick={() => setQ('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-dim hover:text-fg"
                  >
                    <X size={15} aria-hidden />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {DIFFS.map((d) => (
                  <Chip key={d} dot={DIFF_DOT[d]} active={diff === d} onClick={() => setDiff(diff === d ? null : d)}>{d}</Chip>
                ))}
                {patterns.length > 0 && <span className="mx-1 h-4 w-px bg-white/10" aria-hidden />}
                {patterns.map((p) => (
                  <Chip key={p} active={pattern === p} onClick={() => setPattern(pattern === p ? null : p)}>{p}</Chip>
                ))}
                {filtering && (
                  <button
                    type="button"
                    onClick={() => { setQ(''); setDiff(null); setPattern(null); }}
                    className="ml-auto text-xs text-dim underline-offset-2 hover:text-fg hover:underline"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </section>
          )}

          {problems.length === 0 ? (
            <div className="card px-8 py-16 text-center">
              <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-accent/10 text-accent">
                <Braces size={26} aria-hidden />
              </div>
              <h2 className="text-xl font-semibold">No problems recorded yet</h2>
              <p className="mx-auto mt-2 max-w-md text-muted">
                Solve your first problem and ask your tutor to add it to the journal. It will show up here with its approach, code and visualizer.
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="card px-8 py-12 text-center text-muted">No problems match those filters.</div>
          ) : (
            <>
              <p className="mb-3 text-xs text-dim" aria-live="polite">
                Showing {filtered.length} of {problems.length}
              </p>
              <ul className="space-y-3">{filtered.map((p) => <Row key={p.slug} p={p} />)}</ul>
            </>
          )}
        </>
      )}
    </div>
  );
}
