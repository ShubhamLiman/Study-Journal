import { useEffect, useState } from 'react';
import { ArrowLeft, Clock, Database, ExternalLink, CalendarCheck, FileQuestion, FileCode2 } from 'lucide-react';
import { fetchProblem } from '../api.js';
import { useAsync } from '../useAsync.js';
import DifficultyBadge from '../components/DifficultyBadge.jsx';
import MiniMarkdown from '../components/MiniMarkdown.jsx';
import CodeViewer from '../components/CodeViewer.jsx';
import CopyButton from '../components/CopyButton.jsx';
import Visualizer from '../components/Visualizer.jsx';
import { ErrorState, Loading } from '../components/Status.jsx';

const SECTIONS = [
  { id: 'problem', label: 'Problem' },
  { id: 'tests', label: 'Test cases' },
  { id: 'approach', label: 'Approach' },
  { id: 'visualizer', label: 'Visualizer' },
  { id: 'solutions', label: 'Solutions' },
];

function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function Section({ id, title, subtitle, children }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-24">
      <div className="mb-4">
        <h2 id={`${id}-h`} className="text-2xl font-bold tracking-tight">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

function Mono({ children, className = '' }) {
  return <code className={`font-mono text-[13px] ${className}`}>{children}</code>;
}

function ComplexityCard({ icon: Icon, label, value }) {
  return (
    <div className="card flex items-center gap-4 px-5 py-4">
      <div className="grid h-11 w-11 place-items-center rounded-xl bg-accent/10 text-accent"><Icon size={20} aria-hidden /></div>
      <div>
        <div className="text-xs font-medium uppercase tracking-wider text-dim">{label}</div>
        <div className="font-mono text-2xl font-semibold text-fg">{value || '—'}</div>
      </div>
    </div>
  );
}

function NotFound() {
  useEffect(() => { document.title = 'Not found · DSA Journal'; }, []);
  return (
    <div className="mx-auto max-w-md px-6 py-28 text-center">
      <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-white/[0.05] text-muted"><FileQuestion size={26} aria-hidden /></div>
      <h1 className="text-2xl font-bold">Problem not found</h1>
      <p className="mt-2 text-muted">There is no problem with that address in your journal.</p>
      <a href="#/" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-accent-soft">
        <ArrowLeft size={15} aria-hidden /> Back to all problems
      </a>
    </div>
  );
}

function Solutions({ problem }) {
  const sol = problem.solutions || {};
  const tabs = [
    { id: 'mine', label: 'My Go', lang: 'go', code: problem.learnerCode },
    { id: 'go', label: 'Go', lang: 'go', code: sol.go },
    { id: 'rust', label: 'Rust', lang: 'rust', code: sol.rust },
    { id: 'python', label: 'Python', lang: 'python', code: sol.python },
    { id: 'java', label: 'Java', lang: 'java', code: sol.java },
  ];
  const [tab, setTab] = useState(typeof problem.learnerCode === 'string' ? 'mine' : 'go');
  const t = tabs.find((x) => x.id === tab) || tabs[1];
  const has = typeof t.code === 'string';

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-3 py-2">
        <div role="tablist" aria-label="Solution language" className="flex flex-wrap gap-1">
          {tabs.map((x) => (
            <button
              key={x.id}
              role="tab"
              type="button"
              aria-selected={x.id === tab}
              onClick={() => setTab(x.id)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                x.id === tab ? 'bg-accent/15 text-accent-soft ring-1 ring-inset ring-accent/35' : 'text-muted hover:bg-white/[0.06] hover:text-fg'
              }`}
            >
              {x.label}
            </button>
          ))}
        </div>
        {has && <CopyButton text={t.code} />}
      </div>
      <div className="p-2">
        {has ? (
          <CodeViewer code={t.code} lang={t.lang} label={`${t.label} solution`} />
        ) : t.id === 'mine' ? (
          <div className="px-6 py-12 text-center">
            <FileCode2 className="mx-auto mb-3 text-dim" size={28} aria-hidden />
            <p className="font-medium">Your own solution isn't here yet.</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted">
              Save your Go file at <Mono className="rounded bg-white/[0.07] px-1.5 py-0.5 text-accent-soft">LEARN_DSA/{problem.learnerCodePath || '<problem>/main.go'}</Mono> and refresh this page.
            </p>
          </div>
        ) : (
          <p className="px-6 py-12 text-center text-muted">No {t.label} solution recorded.</p>
        )}
      </div>
    </div>
  );
}

function Page({ p }) {
  useEffect(() => { document.title = `${p.title} · DSA Journal`; }, [p.title]);
  const [current, setCurrent] = useState('problem');

  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean);
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setCurrent(vis[0].target.id);
      },
      { rootMargin: '-90px 0px -60% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const examples = Array.isArray(p.examples) ? p.examples : [];
  const constraints = Array.isArray(p.constraints) ? p.constraints : [];
  const tests = Array.isArray(p.testCases) ? p.testCases : [];
  const ap = p.approach || {};
  const alts = Array.isArray(ap.alternatives) ? ap.alternatives : [];
  const hasNote = tests.some((t) => t.note);

  return (
    <div className="pb-28">
      <div className="mx-auto max-w-6xl px-6 pt-8">
        <a href="#/" className="inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-accent-soft">
          <ArrowLeft size={15} aria-hidden /> All problems
        </a>

        <header className="mt-5">
          <div className="flex flex-wrap items-center gap-2.5">
            {p.number != null && <span className="font-mono text-sm tabular-nums text-dim">#{p.number}</span>}
            <DifficultyBadge difficulty={p.difficulty} />
            {p.pattern && (
              <span className="rounded-full bg-indigo-400/10 px-2.5 py-0.5 text-xs font-medium text-indigo-300 ring-1 ring-inset ring-indigo-400/20">{p.pattern}</span>
            )}
          </div>
          <h1 className="mt-3 text-4xl font-bold tracking-tight">{p.title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
            {p.source?.url && (
              <a href={p.source.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-accent-soft hover:underline">
                {p.source.name || 'Source'} <ExternalLink size={13} aria-hidden />
              </a>
            )}
            {p.solvedOn && (
              <span className="inline-flex items-center gap-1.5"><CalendarCheck size={14} aria-hidden /> Solved {fmtDate(p.solvedOn)}</span>
            )}
            {p.tags?.length > 0 && (
              <span className="flex flex-wrap gap-1.5">
                {p.tags.map((t) => <span key={t} className="rounded-md bg-white/[0.05] px-1.5 py-0.5 text-xs text-dim">#{t}</span>)}
              </span>
            )}
          </div>
        </header>
      </div>

      <nav aria-label="Sections" className="sticky top-0 z-20 mt-6 border-y border-white/[0.07] bg-ink-950/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-6 py-2">
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              onClick={(e) => {
                // keep the hash router intact: scroll instead of changing the hash
                e.preventDefault();
                document.getElementById(s.id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
              }}
              aria-current={current === s.id ? 'true' : undefined}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                current === s.id ? 'bg-accent/15 text-accent-soft' : 'text-muted hover:bg-white/[0.06] hover:text-fg'
              }`}
            >
              {s.label}
            </a>
          ))}
        </div>
      </nav>

      <main className="mx-auto mt-10 max-w-6xl space-y-16 px-6">
        <Section id="problem" title="Problem">
          <div className="max-w-3xl text-[15px]"><MiniMarkdown text={p.statement} /></div>

          {examples.length > 0 && (
            <div className="mt-6 grid gap-3 md:grid-cols-2">
              {examples.map((ex, i) => (
                <div key={i} className="card p-4">
                  <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-dim">Example {i + 1}</div>
                  <dl className="space-y-2 font-mono text-sm">
                    <div><dt className="text-[11px] font-sans uppercase tracking-wider text-dim">Input</dt><dd className="mt-0.5 rounded-lg bg-black/30 px-3 py-1.5 text-fg">{ex.input}</dd></div>
                    <div><dt className="text-[11px] font-sans uppercase tracking-wider text-dim">Output</dt><dd className="mt-0.5 rounded-lg bg-black/30 px-3 py-1.5 text-accent-soft">{ex.output}</dd></div>
                  </dl>
                  {ex.explanation && <p className="mt-3 text-sm leading-relaxed text-muted">{ex.explanation}</p>}
                </div>
              ))}
            </div>
          )}

          {constraints.length > 0 && (
            <div className="mt-6">
              <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-dim">Constraints</h3>
              <ul className="space-y-1.5">
                {constraints.map((c, i) => (
                  <li key={i} className="flex items-start gap-2.5"><span className="mt-2 h-1.5 w-1.5 flex-none rounded-full bg-accent/60" aria-hidden /><Mono className="text-[#c9d1e0]">{c}</Mono></li>
                ))}
              </ul>
            </div>
          )}
        </Section>

        <Section id="tests" title="Test cases" subtitle="Inputs I check the solution against, including edge cases.">
          {tests.length === 0 ? (
            <p className="text-muted">No test cases recorded.</p>
          ) : (
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.07] text-[11px] uppercase tracking-wider text-dim">
                    <th className="w-10 px-4 py-3 font-medium">#</th>
                    <th className="px-4 py-3 font-medium">Input</th>
                    <th className="px-4 py-3 font-medium">Expected</th>
                    {hasNote && <th className="px-4 py-3 font-medium">Note</th>}
                  </tr>
                </thead>
                <tbody>
                  {tests.map((t, i) => (
                    <tr key={i} className="border-b border-white/[0.05] last:border-0 odd:bg-white/[0.015]">
                      <td className="px-4 py-3 font-mono tabular-nums text-dim">{i + 1}</td>
                      <td className="px-4 py-3"><Mono>{t.input}</Mono></td>
                      <td className="px-4 py-3"><Mono className="text-accent-soft">{t.expected}</Mono></td>
                      {hasNote && <td className="px-4 py-3 text-muted">{t.note}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        <Section id="approach" title="Approach">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
            <div>
              {ap.summary && <p className="max-w-3xl text-[15px] leading-relaxed text-[#c9d1e0]">{ap.summary}</p>}
              {Array.isArray(ap.steps) && ap.steps.length > 0 && (
                <ol className="mt-5 space-y-3">
                  {ap.steps.map((s, i) => (
                    <li key={i} className="flex gap-3.5">
                      <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-accent/15 font-mono text-sm font-semibold tabular-nums text-accent-soft ring-1 ring-inset ring-accent/30">{i + 1}</span>
                      <span className="pt-0.5 leading-relaxed text-[#c9d1e0]">{s}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
            <div className="space-y-3">
              <ComplexityCard icon={Clock} label="Time" value={ap.time || p.time} />
              <ComplexityCard icon={Database} label="Space" value={ap.space || p.space} />
            </div>
          </div>

          {(alts.length > 0 || ap.time) && (
            <div className="mt-8">
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-dim">Compared with other approaches</h3>
              <div className="card overflow-x-auto">
                <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.07] text-[11px] uppercase tracking-wider text-dim">
                      <th className="px-4 py-3 font-medium">Approach</th>
                      <th className="px-4 py-3 font-medium">Time</th>
                      <th className="px-4 py-3 font-medium">Space</th>
                      <th className="px-4 py-3 font-medium">Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-white/[0.05] bg-accent/[0.08]">
                      <td className="border-l-2 border-accent px-4 py-3 font-semibold text-accent-soft">
                        Chosen approach <span className="ml-1 rounded bg-accent/20 px-1.5 py-0.5 text-[10px] uppercase tracking-wider">mine</span>
                      </td>
                      <td className="px-4 py-3"><Mono>{ap.time || p.time}</Mono></td>
                      <td className="px-4 py-3"><Mono>{ap.space || p.space}</Mono></td>
                      <td className="px-4 py-3 text-muted">{ap.summary ? 'The solution recorded on this page.' : ''}</td>
                    </tr>
                    {alts.map((a, i) => (
                      <tr key={i} className="border-b border-white/[0.05] last:border-0">
                        <td className="border-l-2 border-transparent px-4 py-3 font-medium">{a.name}</td>
                        <td className="px-4 py-3"><Mono>{a.time}</Mono></td>
                        <td className="px-4 py-3"><Mono>{a.space}</Mono></td>
                        <td className="px-4 py-3 text-muted">{a.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Section>

        <Section id="visualizer" title="Visualizer" subtitle="Step through the code one line at a time and watch the data structures change.">
          <Visualizer key={p.slug} problem={p} />
        </Section>

        <Section id="solutions" title="Solutions">
          <Solutions key={p.slug} problem={p} />
        </Section>
      </main>
    </div>
  );
}

export default function ProblemPage({ slug }) {
  const { status, data, error, retry } = useAsync(() => fetchProblem(slug), [slug]);
  useEffect(() => { document.title = 'DSA Journal'; window.scrollTo(0, 0); }, [slug]);

  if (status === 'loading') return <Loading label="Loading problem…" />;
  if (status === 'error') {
    if (error?.status === 404) return <NotFound />;
    return (
      <div className="mx-auto max-w-5xl px-6 pt-8">
        <a href="#/" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-accent-soft"><ArrowLeft size={15} aria-hidden /> All problems</a>
        <ErrorState message={error?.message} onRetry={retry} />
      </div>
    );
  }
  return <Page p={data} />;
}
