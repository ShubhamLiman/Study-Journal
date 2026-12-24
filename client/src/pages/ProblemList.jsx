import { useMemo, useState } from 'react';
import { Braces, CalendarCheck, Clock, Layers, Search, Sparkles, Trophy, X, Database } from 'lucide-react';
import { fetchProblems } from '../api.js';
import { useAsync } from '../useAsync.js';
import { dsaHref, problemHref } from '../router.js';
import DifficultyBadge, { DIFF_DOT } from '../components/DifficultyBadge.jsx';
import { ErrorState, Loading } from '../components/Status.jsx';
import { ListPage } from '../components/PageParts.jsx';
import { DoneMark } from '../components/course/Parts.jsx';
import { useProblemsDone } from '../problemMarks.js';

const DIFFS = ['Easy', 'Medium', 'Hard'];

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function Stat({ icon: Icon, label, children, tone = 'text-now' }) {
  return (
    <div className="panel p-5">
      <div className="flex items-center gap-2 text-sm text-dim">
        <Icon size={18} className={`flex-none ${tone}`} aria-hidden />
        {label}
      </div>
      <div className="mt-1 truncate text-2xl font-bold tabular-nums text-ink">{children}</div>
    </div>
  );
}

function Chip({ active, onClick, children, dot }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-3.5 text-sm ${
        active
          ? 'border-now bg-now-soft font-bold text-now-ink'
          : 'border-line text-muted hover:bg-ghost hover:text-ink'
      }`}
    >
      {dot && <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden />}
      {children}
    </button>
  );
}

function Complexity({ icon: Icon, label, value }) {
  if (!value) return null;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md bg-ghost px-2 py-0.5 font-mono text-xs text-muted"
      title={`${label} complexity`}
    >
      <Icon size={12} className="text-dim" aria-hidden />
      <span className="sr-only">{label}</span>
      {value}
    </span>
  );
}

function Row({ p, done }) {
  return (
    <li>
      <a
        href={problemHref(p.slug)}
        className="group panel flex items-center gap-5 p-5 hover:border-now"
      >
        <div className="grid h-12 w-12 flex-none place-items-center rounded-xl bg-ghost font-mono text-sm tabular-nums text-dim">
          {p.number != null ? `#${p.number}` : '·'}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="text-lg font-bold text-ink group-hover:text-now">{p.title}</h2>
            <DifficultyBadge difficulty={p.difficulty} />
            {done && <DoneMark className="text-sm" />}
            {p.pattern && (
              <span className="rounded-full border-2 border-pattern px-2.5 py-0.5 text-xs font-bold text-pattern">
                {p.pattern}
              </span>
            )}
            {p.approaches?.length > 1 && (
              <span className="text-sm text-muted">{p.approaches.length} approaches</span>
            )}
          </div>
          {p.tags?.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {p.tags.map((t) => (
                <span key={t} className="rounded-md bg-ghost px-1.5 py-0.5 text-xs text-dim">#{t}</span>
              ))}
            </div>
          )}
        </div>
        <div className="hidden flex-none flex-col items-end gap-2 sm:flex">
          <div className="flex gap-1.5">
            <Complexity icon={Clock} label="Time" value={p.time} />
            <Complexity icon={Database} label="Space" value={p.space} />
          </div>
          <div className="text-xs tabular-nums text-dim">Added {fmtDate(p.solvedOn)}</div>
        </div>
      </a>
    </li>
  );
}

/** The DSA problems page. */
export default function ProblemList() {
  const { status, data, error, retry } = useAsync(fetchProblems, []);
  const [q, setQ] = useState('');
  const [diff, setDiff] = useState(null);
  const [pattern, setPattern] = useState(null);
  const [todo, setTodo] = useState(false);
  const { done } = useProblemsDone();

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

  const doneCount = problems.filter((p) => done.has(p.slug)).length;
  // the chip is only there once something is done, so the filter goes off with it
  const onlyTodo = todo && doneCount > 0;

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return problems.filter((p) => {
      if (onlyTodo && done.has(p.slug)) return false;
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
  }, [problems, q, diff, pattern, onlyTodo, done]);

  const filtering = q || diff || pattern || onlyTodo;

  return (
    <ListPage title="All problems" subtitle="Try each problem yourself, then watch a solution run step by step.">
      <p className="-mt-6 mb-8 text-lg text-ink">
        New to DSA? <a href={dsaHref} className="inline-flex min-h-11 items-center text-now underline">Start with the lessons.</a>
      </p>
      {status === 'loading' && <Loading label="Loading problems…" />}
      {status === 'error' && <ErrorState message={error?.message} onRetry={retry} />}

      {status === 'ok' && (
        <>
          <section aria-label="Summary" className="mb-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat icon={Trophy} label="Problems">{problems.length}</Stat>
            <Stat icon={Sparkles} label="Easy / Medium / Hard">
              <span className="text-easy">{stats.counts.Easy}</span>
              <span className="text-dim"> / </span>
              <span className="text-medium">{stats.counts.Medium}</span>
              <span className="text-dim"> / </span>
              <span className="text-hard">{stats.counts.Hard}</span>
            </Stat>
            <Stat icon={Layers} label="Patterns">{patterns.length}</Stat>
            <Stat icon={CalendarCheck} label="Last added">
              <span className="text-xl">{fmtDate(stats.last)}</span>
            </Stat>
          </section>

          {doneCount > 0 && (
            <p className="mb-4 text-lg text-ink">You have done {doneCount} of {problems.length}.</p>
          )}

          {problems.length > 0 && (
            <section aria-label="Filters" className="mb-6 space-y-4">
              <div className="relative">
                <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" aria-hidden />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search by title, tag or pattern…"
                  aria-label="Search problems"
                  className="min-h-11 w-full rounded-xl border-2 border-line bg-board py-2.5 pl-10 pr-11 text-ink placeholder:text-dim focus:border-now focus:outline-none focus:ring-2 focus:ring-now/30"
                />
                {q && (
                  <button
                    type="button"
                    onClick={() => setQ('')}
                    aria-label="Clear search"
                    className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-md text-dim hover:text-ink"
                  >
                    <X size={16} aria-hidden />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {doneCount > 0 && (
                  <>
                    <Chip active={onlyTodo} onClick={() => setTodo(!onlyTodo)}>Not done yet</Chip>
                    <span className="mx-1 h-4 w-px bg-line" aria-hidden />
                  </>
                )}
                {DIFFS.map((d) => (
                  <Chip key={d} dot={DIFF_DOT[d]} active={diff === d} onClick={() => setDiff(diff === d ? null : d)}>{d}</Chip>
                ))}
                {patterns.length > 0 && <span className="mx-1 h-4 w-px bg-line" aria-hidden />}
                {patterns.map((p) => (
                  <Chip key={p} active={pattern === p} onClick={() => setPattern(pattern === p ? null : p)}>{p}</Chip>
                ))}
                {filtering && (
                  <button
                    type="button"
                    onClick={() => { setQ(''); setDiff(null); setPattern(null); setTodo(false); }}
                    className="ml-auto min-h-11 px-2 text-sm text-muted underline-offset-2 hover:text-ink hover:underline"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </section>
          )}

          {problems.length === 0 ? (
            <div className="panel px-8 py-16 text-center">
              <Braces size={30} className="mx-auto mb-4 text-now" aria-hidden />
              <h2 className="text-xl font-bold text-ink">No problems recorded yet</h2>
              <p className="mx-auto mt-2 max-w-md text-muted">
                Solve your first problem and ask your tutor to add it to the journal. It will show up here with its approach, code and visualizer.
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="panel px-8 py-12 text-center text-muted">No problems match those filters.</div>
          ) : (
            <>
              <p className="mb-3 text-sm text-dim" aria-live="polite">
                Showing {filtered.length} of {problems.length}
              </p>
              <ul className="space-y-4">{filtered.map((p) => <Row key={p.slug} p={p} done={done.has(p.slug)} />)}</ul>
            </>
          )}
        </>
      )}
    </ListPage>
  );
}
