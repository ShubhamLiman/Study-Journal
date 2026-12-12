import { useEffect, useState } from 'react';
import { ArrowLeft, Clock, Database, ExternalLink, CalendarCheck, FileQuestion, FileCode2, Play } from 'lucide-react';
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
  { id: 'visualizer', label: 'Run it' },
  { id: 'solutions', label: 'Solutions' },
];

const RECALL_KEY = 'dsa-site:recall';

function readRecall() {
  try { return localStorage.getItem(RECALL_KEY) === '1'; } catch { return false; }
}
function writeRecall(on) {
  try { localStorage.setItem(RECALL_KEY, on ? '1' : '0'); } catch { /* ignore */ }
}

// keep the hash router intact: scroll instead of changing the hash
function scrollToId(id) {
  const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function Section({ id, title, subtitle, children }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`}>
      <div className="mb-6">
        <h2 id={`${id}-h`} className="text-2xl font-bold text-ink">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

function Covered({ buttonLabel, onShow }) {
  return (
    <div className="panel flex flex-col items-center gap-4 border-2 border-dashed border-line px-6 py-12 text-center">
      <p className="text-muted">Hidden for recall: try to explain it first.</p>
      <button
        type="button"
        onClick={onShow}
        className="min-h-11 rounded-xl border-2 border-stroke bg-board px-4 font-bold text-ink hover:bg-ghost"
      >
        {buttonLabel}
      </button>
    </div>
  );
}

function Mono({ children, className = '' }) {
  return <code className={`font-mono text-[15px] ${className}`}>{children}</code>;
}

function ComplexityCard({ icon: Icon, label, value }) {
  return (
    <div className="panel flex items-center gap-4 px-5 py-4">
      <Icon size={22} className="flex-none text-now" aria-hidden />
      <div>
        <div className="text-sm text-dim">{label}</div>
        <div className="font-mono text-2xl font-bold text-ink">{value || '—'}</div>
      </div>
    </div>
  );
}

function NotFound() {
  useEffect(() => { document.title = 'Not found · Study Journal'; }, []);
  return (
    <div className="mx-auto max-w-md px-6 py-28 text-center">
      <FileQuestion className="mx-auto mb-5 text-dim" size={36} aria-hidden />
      <h1 className="text-2xl font-bold text-ink">Problem not found</h1>
      <p className="mt-2 text-muted">There is no problem with that address in your journal.</p>
      <a href="#/" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-now px-4 font-bold text-on-now hover:opacity-90">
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
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
        <div role="tablist" aria-label="Solution language" className="flex flex-wrap gap-1">
          {tabs.map((x) => (
            <button
              key={x.id}
              role="tab"
              type="button"
              aria-selected={x.id === tab}
              onClick={() => setTab(x.id)}
              className={`min-h-9 rounded-lg px-3 text-sm ${
                x.id === tab
                  ? 'bg-ink font-bold text-board dark:bg-frame dark:text-ink'
                  : 'text-muted hover:bg-ghost hover:text-ink'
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
            <p className="font-bold text-ink">Your own solution isn't here yet.</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted">
              Save your Go file at <Mono className="rounded bg-ghost px-1.5 py-0.5 text-now-ink">LEARN_DSA/{problem.learnerCodePath || '<problem>/main.go'}</Mono> and refresh this page.
            </p>
          </div>
        ) : (
          <p className="px-6 py-12 text-center text-muted">No {t.label} solution recorded.</p>
        )}
      </div>
    </div>
  );
}

function RecallSwitch({ checked, onChange }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-1 py-1">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-5 w-5 flex-none cursor-pointer accent-now"
      />
      <span className="leading-tight">
        <span className="block font-bold text-ink">Recall mode</span>
        <span className="block text-sm text-muted">Hide the approach and code until you ask</span>
      </span>
    </label>
  );
}

function Page({ p }) {
  useEffect(() => { document.title = `${p.title} · Study Journal`; }, [p.title]);
  const [current, setCurrent] = useState('problem');
  const [recall, setRecall] = useState(readRecall);
  const [shown, setShown] = useState({ approach: false, visualizer: false, solutions: false });

  function changeRecall(on) {
    setRecall(on);
    setShown({ approach: false, visualizer: false, solutions: false });
    writeRecall(on);
  }
  const reveal = (key) => setShown((s) => ({ ...s, [key]: true }));
  const visible = (key) => !recall || shown[key];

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
        <a href="#/" className="inline-flex min-h-9 items-center gap-1.5 text-sm text-now hover:underline">
          <ArrowLeft size={15} aria-hidden /> All problems
        </a>

        <header className="mt-6">
          {p.number != null && <div className="font-mono text-sm tabular-nums text-dim">#{p.number}</div>}
          <h1 className="mt-1 text-4xl font-bold text-ink sm:text-5xl">{p.title}</h1>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
            <DifficultyBadge difficulty={p.difficulty} />
            {p.pattern && (
              <span className="rounded-full border-2 border-pattern px-2.5 py-0.5 text-xs font-bold text-pattern">{p.pattern}</span>
            )}
            {p.solvedOn && (
              <span className="inline-flex items-center gap-1.5 text-muted"><CalendarCheck size={14} aria-hidden /> Solved {fmtDate(p.solvedOn)}</span>
            )}
            {p.source?.url && (
              <a href={p.source.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-now hover:underline">
                {p.source.name || 'Source'} <ExternalLink size={13} aria-hidden />
              </a>
            )}
            {p.tags?.length > 0 && (
              <span className="flex flex-wrap gap-1.5">
                {p.tags.map((t) => <span key={t} className="rounded-md bg-ghost px-1.5 py-0.5 text-xs text-dim">#{t}</span>)}
              </span>
            )}
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a
              href="#visualizer"
              onClick={(e) => { e.preventDefault(); scrollToId('visualizer'); }}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-now px-4 font-bold text-on-now hover:opacity-90"
            >
              <Play size={16} aria-hidden /> Run it
            </a>
            <RecallSwitch checked={recall} onChange={changeRecall} />
          </div>
        </header>
      </div>

      <nav aria-label="Sections" className="sticky top-0 z-20 mt-8 border-b border-line bg-page/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl gap-5 overflow-x-auto px-6">
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              onClick={(e) => { e.preventDefault(); scrollToId(s.id); }}
              aria-current={current === s.id ? 'true' : undefined}
              className={`inline-flex min-h-12 items-center whitespace-nowrap border-b-4 px-1 pt-1 text-base ${
                current === s.id ? 'border-now font-bold text-ink' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {s.label}
            </a>
          ))}
        </div>
      </nav>

      <main className="mx-auto mt-12 max-w-6xl space-y-24 px-6">
        <Section id="problem" title="Problem">
          <div className="max-w-3xl text-[18px]"><MiniMarkdown text={p.statement} /></div>

          {examples.length > 0 && (
            <div className="mt-8 grid gap-5 md:grid-cols-2">
              {examples.map((ex, i) => (
                <div key={i} className="panel p-5">
                  <div className="mb-3 text-sm font-bold text-dim">Example {i + 1}</div>
                  <dl className="space-y-3 font-mono text-sm">
                    <div><dt className="font-sans text-sm text-dim">Input</dt><dd className="mt-0.5 rounded-lg bg-ghost px-3 py-1.5 text-ink">{ex.input}</dd></div>
                    <div><dt className="font-sans text-sm text-dim">Output</dt><dd className="mt-0.5 rounded-lg bg-now-soft px-3 py-1.5 text-now-ink">{ex.output}</dd></div>
                  </dl>
                  {ex.explanation && <p className="mt-3 text-sm leading-relaxed text-muted">{ex.explanation}</p>}
                </div>
              ))}
            </div>
          )}

          {constraints.length > 0 && (
            <div className="mt-8">
              <h3 className="mb-3 text-base font-bold text-ink">Constraints</h3>
              <ul className="space-y-2">
                {constraints.map((c, i) => (
                  <li key={i} className="flex items-start gap-2.5"><span className="mt-2 h-1.5 w-1.5 flex-none rounded-full bg-dim" aria-hidden /><Mono className="text-ink">{c}</Mono></li>
                ))}
              </ul>
            </div>
          )}
        </Section>

        <Section id="tests" title="Test cases" subtitle="Inputs I check the solution against, including edge cases.">
          {tests.length === 0 ? (
            <p className="text-muted">No test cases recorded.</p>
          ) : (
            <div className="panel overflow-x-auto">
              <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="text-sm text-dim">
                    <th className="w-10 px-4 py-3 font-bold">#</th>
                    <th className="px-4 py-3 font-bold">Input</th>
                    <th className="px-4 py-3 font-bold">Expected</th>
                    {hasNote && <th className="px-4 py-3 font-bold">Note</th>}
                  </tr>
                </thead>
                <tbody>
                  {tests.map((t, i) => (
                    <tr key={i} className="border-t border-line">
                      <td className="px-4 py-3 font-mono tabular-nums text-dim">{i + 1}</td>
                      <td className="px-4 py-3"><Mono className="text-ink">{t.input}</Mono></td>
                      <td className="px-4 py-3"><Mono className="font-bold text-ink">{t.expected}</Mono></td>
                      {hasNote && <td className="px-4 py-3 text-muted">{t.note}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        <Section id="approach" title="Approach">
          {!visible('approach') ? (
            <Covered buttonLabel="Show the approach" onShow={() => reveal('approach')} />
          ) : (
            <>
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
                <div>
                  {ap.summary && <p className="max-w-3xl text-[18px] leading-relaxed text-ink">{ap.summary}</p>}
                  {Array.isArray(ap.steps) && ap.steps.length > 0 && (
                    <ol className="mt-6 space-y-4">
                      {ap.steps.map((s, i) => (
                        <li key={i} className="flex gap-3.5">
                          <span className="hand grid h-8 w-8 flex-none place-items-center font-hand font-bold text-now">{i + 1}</span>
                          <span className="pt-1 leading-relaxed text-ink">{s}</span>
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
                        <tr className="border-t border-line bg-now-soft">
                          <td className="border-l-4 border-now px-4 py-3 font-bold text-now-ink">
                            Chosen approach <span className="ml-1 rounded border border-now px-1.5 text-xs">mine</span>
                          </td>
                          <td className="px-4 py-3"><Mono className="text-ink">{ap.time || p.time}</Mono></td>
                          <td className="px-4 py-3"><Mono className="text-ink">{ap.space || p.space}</Mono></td>
                          <td className="px-4 py-3 text-muted">{ap.summary ? 'The solution recorded on this page.' : ''}</td>
                        </tr>
                        {alts.map((a, i) => (
                          <tr key={i} className="border-t border-line">
                            <td className="border-l-4 border-transparent px-4 py-3 text-ink">{a.name}</td>
                            <td className="px-4 py-3"><Mono className="text-ink">{a.time}</Mono></td>
                            <td className="px-4 py-3"><Mono className="text-ink">{a.space}</Mono></td>
                            <td className="px-4 py-3 text-muted">{a.note}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </Section>

        <Section id="visualizer" title="Run it" subtitle="Step through the code one line at a time and watch the data change.">
          {visible('visualizer') ? (
            <Visualizer key={p.slug} problem={p} />
          ) : (
            <Covered buttonLabel="Show the visualizer" onShow={() => reveal('visualizer')} />
          )}
        </Section>

        <Section id="solutions" title="Solutions">
          {visible('solutions') ? (
            <Solutions key={p.slug} problem={p} />
          ) : (
            <Covered buttonLabel="Show the solutions" onShow={() => reveal('solutions')} />
          )}
        </Section>
      </main>
    </div>
  );
}

export default function ProblemPage({ slug }) {
  const { status, data, error, retry } = useAsync(() => fetchProblem(slug), [slug]);
  useEffect(() => { document.title = 'Study Journal'; window.scrollTo(0, 0); }, [slug]);

  if (status === 'loading') return <Loading label="Loading problem…" />;
  if (status === 'error') {
    if (error?.status === 404) return <NotFound />;
    return (
      <div className="mx-auto max-w-5xl px-6 pt-8">
        <a href="#/" className="inline-flex min-h-9 items-center gap-1.5 text-sm text-now hover:underline"><ArrowLeft size={15} aria-hidden /> All problems</a>
        <ErrorState message={error?.message} onRetry={retry} />
      </div>
    );
  }
  return <Page p={data} />;
}
