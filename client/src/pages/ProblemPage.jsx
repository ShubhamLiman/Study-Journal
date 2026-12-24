import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Clock, Database, ExternalLink, CalendarCheck, FileQuestion, FileCode2, PencilLine, Play } from 'lucide-react';
import { fetchProblem } from '../api.js';
import { useAsync } from '../useAsync.js';
import DifficultyBadge from '../components/DifficultyBadge.jsx';
import MiniMarkdown, { InlineText } from '../components/MiniMarkdown.jsx';
import CodeViewer from '../components/CodeViewer.jsx';
import CopyButton from '../components/CopyButton.jsx';
import Visualizer from '../components/Visualizer.jsx';
import ApproachSwitch from '../components/ApproachSwitch.jsx';
import ApproachCompare from '../components/ApproachCompare.jsx';
import { dsaLessonHref, problemsHref } from '../router.js';
import { getTracer } from '../tracers/index.js';
import { approachesOf, extractFunc, numberWord } from '../approaches.js';
import TryIt from '../components/problem/TryIt.jsx';
import ProblemEnd from '../components/problem/ProblemEnd.jsx';
import { DoneMark, PRIMARY, SECONDARY, QUIET } from '../components/course/Parts.jsx';
import { useProblemsDone } from '../problemMarks.js';
import { ErrorState, Loading } from '../components/Status.jsx';
import { BackLink, Section, SectionNav, fmtDate, scrollToId } from '../components/PageParts.jsx';

const SECTIONS = [
  { id: 'problem', label: 'Problem' },
  { id: 'tests', label: 'Test cases' },
  { id: 'try', label: 'Try it' },
  { id: 'approach', label: 'Approach' },
  { id: 'visualizer', label: 'Run it' },
  { id: 'solutions', label: 'Solutions' },
];

const RECALL_KEY = 'dsa-site:recall';

function readRecall() {
  // on until the reader chooses otherwise, so that the solution is not given away
  try { return localStorage.getItem(RECALL_KEY) !== '0'; } catch { return true; }
}
function writeRecall(on) {
  try { localStorage.setItem(RECALL_KEY, on ? '1' : '0'); } catch { /* ignore */ }
}

function Covered({ buttonLabel, onShow, onShowAll = null }) {
  return (
    <div className="panel flex flex-col items-center gap-4 border-2 border-dashed border-line px-6 py-12 text-center">
      <p className="text-muted">Hidden, so that you can try it first.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={onShow} className={SECONDARY}>{buttonLabel}</button>
        {onShowAll && <button type="button" onClick={onShowAll} className={QUIET}>Show everything on this page</button>}
      </div>
    </div>
  );
}

const arr = (v) => (Array.isArray(v) ? v : []);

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

// the lessons of Learn DSA that end with this problem
function TaughtIn({ lessons }) {
  if (!lessons?.length) return null;
  return (
    <p className="mt-4 text-muted">
      The idea is taught in{' '}
      {lessons.map((l, i) => (
        <span key={l.id}>{i > 0 && ' and '}<a href={dsaLessonHref(l.id)} className="inline-flex min-h-11 items-center text-now underline">lesson {l.number}: {l.title}</a></span>
      ))}
    </p>
  );
}

// a reader's help beside the time and space of an approach
function BigOLink() {
  return <a href={dsaLessonHref('big-o')} className="inline-flex min-h-11 items-center text-sm text-muted underline hover:text-now">What does O(n) mean?</a>;
}

function NotFound() {
  useEffect(() => { document.title = 'Not found · Study Journal'; }, []);
  return (
    <div className="mx-auto max-w-md px-6 py-28 text-center">
      <FileQuestion className="mx-auto mb-5 text-dim" size={36} aria-hidden />
      <h1 className="text-2xl font-bold text-ink">Problem not found</h1>
      <p className="mt-2 text-muted">There is no problem with that address in your journal.</p>
      <a href={problemsHref} className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-now px-4 font-bold text-on-now hover:opacity-90">
        <ArrowLeft size={15} aria-hidden /> Back to all problems
      </a>
    </div>
  );
}

function Solutions({ problem, approach, multi }) {
  const sol = approach?.solutions || {};
  // an approach that is no longer in the learner's file brings its own, older code
  const mineWhole = approach?.learnerCode !== undefined ? approach.learnerCode : problem.learnerCode;
  const commit = approach?.learnerCommit;
  const wholeOk = typeof mineWhole === 'string';
  const fn = multi && wholeOk ? extractFunc(mineWhole, approach?.learnerFunc) : null;
  const [whole, setWhole] = useState(false);
  const showWhole = !multi || whole || fn === null;
  const mineCode = wholeOk ? (showWhole ? mineWhole : fn) : mineWhole;
  const tabs = [
    // null: the local server found no file yet. undefined: the hosted copy, which never has it.
    ...(mineWhole === undefined ? [] : [{ id: 'mine', label: 'My Go', lang: 'go', code: mineCode }]),
    { id: 'go', label: 'Go', lang: 'go', code: sol.go },
    { id: 'rust', label: 'Rust', lang: 'rust', code: sol.rust },
    { id: 'python', label: 'Python', lang: 'python', code: sol.python },
    { id: 'java', label: 'Java', lang: 'java', code: sol.java },
  ];
  const [tab, setTab] = useState(wholeOk ? 'mine' : 'go');
  const t = tabs.find((x) => x.id === tab) || tabs[0];
  const has = typeof t.code === 'string';
  const showFile = multi && t.id === 'mine' && has;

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
      {showFile && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line px-4 py-2 text-sm text-muted">
          <span>
            <Mono className="text-sm text-ink">LEARN_DSA/{problem.learnerCodePath || '<problem>/main.go'}</Mono>
            {fn !== null && !whole && <> · <Mono className="text-sm text-ink">func {approach.learnerFunc}</Mono></>}
            {commit && <> as it was in commit <Mono className="text-sm">{commit}</Mono></>}
          </span>
          {fn === null ? (
            <span>I could not find this function, so the whole file is shown.</span>
          ) : (
            <button
              type="button"
              onClick={() => setWhole((w) => !w)}
              className="min-h-9 rounded-lg px-2 text-sm text-now underline-offset-2 hover:underline"
            >
              {whole ? 'Show only this function' : 'Show the whole file'}
            </button>
          )}
        </div>
      )}
      <div className="p-2">
        {has ? (
          <CodeViewer code={t.code} lang={t.lang} label={`${t.label} solution`} />
        ) : t.id === 'mine' ? (
          <div className="px-6 py-12 text-center">
            <FileCode2 className="mx-auto mb-3 text-dim" size={28} aria-hidden />
            <p className="font-bold text-ink">{commit ? 'This older solution could not be read.' : "Your own solution isn't here yet."}</p>
            {commit ? (
              <p className="mx-auto mt-1 max-w-md text-sm text-muted">Git did not find commit <Mono>{commit}</Mono> in your LEARN_DSA folder.</p>
            ) : <p className="mx-auto mt-1 max-w-md text-sm text-muted">
              Save your Go file at <Mono className="rounded bg-ghost px-1.5 py-0.5 text-now-ink">LEARN_DSA/{problem.learnerCodePath || '<problem>/main.go'}</Mono> and refresh this page.
            </p>}
          </div>
        ) : typeof approach?.noSolution?.[t.id] === 'string' ? (
          // a language where this approach does not work as it is: say why
          <div className="mx-auto max-w-3xl px-6 py-10">
            <p className="font-bold text-ink">No {t.label} version of this approach.</p>
            <p className="mt-2 leading-relaxed text-ink"><InlineText text={approach.noSolution[t.id]} /></p>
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
        <span className="block font-bold text-ink">Hide the solution</span>
        <span className="block text-sm text-muted">Approach, run and code stay covered until you ask</span>
      </span>
    </label>
  );
}

function Page({ p }) {
  useEffect(() => { document.title = `${p.title} · Study Journal`; }, [p.title]);
  const [recall, setRecall] = useState(readRecall);
  const [shown, setShown] = useState({ approach: false, visualizer: false, solutions: false });

  function changeRecall(on) {
    setRecall(on);
    setShown({ approach: false, visualizer: false, solutions: false });
    writeRecall(on);
  }
  // where to scroll and focus, once what was just revealed is on the page
  const [goTo, setGoTo] = useState(null);
  useEffect(() => {
    if (!goTo) return;
    if (goTo.scroll) scrollToId(goTo.scroll);
    document.getElementById(`${goTo.focus}-body`)?.focus({ preventScroll: true });
  }, [goTo]);
  // the pressed button goes away, so the focus moves to what took its place
  const reveal = (key, scroll = false) => {
    setShown((s) => ({ ...s, [key]: true }));
    setGoTo({ focus: key, scroll: scroll ? key : null });
  };
  const revealAll = () => {
    setShown({ approach: true, visualizer: true, solutions: true });
    setGoTo({ focus: 'approach', scroll: null });
  };
  const visible = (key) => !recall || shown[key];

  const examples = Array.isArray(p.examples) ? p.examples : [];
  const constraints = Array.isArray(p.constraints) ? p.constraints : [];
  const tests = Array.isArray(p.testCases) ? p.testCases : [];
  const ap = p.approach || {};
  const approaches = useMemo(() => approachesOf(p), [p]);
  const multi = approaches.length > 1;
  const hints = arr(p.hints);
  const starter = typeof p.starter === 'string' && p.starter.trim() ? p.starter : '';
  const hasTry = Boolean(starter) || hints.length > 0;
  const { done } = useProblemsDone();
  const [ai, setAi] = useState(0);
  const cur = approaches[Math.min(ai, approaches.length - 1)] || {};
  const [run, setRun] = useState(() => ({ traceIdx: 0, args: arr(approaches[0]?.traces)[0]?.input ?? null }));
  const onRun = useCallback((r) => {
    setRun((prev) => {
      const args = r.args == null && prev.traceIdx === r.traceIdx ? prev.args : r.args ?? null;
      return prev.traceIdx === r.traceIdx && JSON.stringify(prev.args) === JSON.stringify(args) ? prev : { traceIdx: r.traceIdx, args };
    });
  }, []);
  const argsKey = JSON.stringify(run.args ?? null);
  // steps of every approach on the input that is running now; left out when a tracer is missing or fails
  const counts = useMemo(() => {
    if (!multi || run.args == null) return null;
    return approaches.map((a) => {
      try {
        const res = getTracer(p.slug, a.id)?.run(run.args);
        return Array.isArray(res?.steps) && res.steps.length ? res.steps.length : null;
      } catch { return null; }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [multi, p.slug, argsKey, approaches]);
  const vizProblem = useMemo(() => ({ ...p, solutions: cur.solutions, traces: cur.traces }), [p, cur]);
  const pickAndRun = (i) => { setAi(i); reveal('visualizer', true); };
  // memoised: SectionNav starts observing again whenever this array changes
  const sections = useMemo(() => SECTIONS
    .filter((s) => hasTry || s.id !== 'try')
    .map((s) => (multi && s.id === 'approach' ? { ...s, label: 'Approaches' } : s)), [hasTry, multi]);
  const alts = Array.isArray(ap.alternatives) ? ap.alternatives : [];
  const hasNote = tests.some((t) => t.note);

  return (
    <div className="pb-28">
      <div className="wrap pt-8">
        <BackLink href={problemsHref}>All problems</BackLink>

        <header className="mt-6">
          {p.number != null && <div className="font-mono text-sm tabular-nums text-dim">#{p.number}</div>}
          <h1 className="mt-1 text-4xl font-bold text-ink sm:text-5xl">{p.title}</h1>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
            <DifficultyBadge difficulty={p.difficulty} />
            {done.has(p.slug) && <DoneMark />}
            {p.pattern && (
              <span className="rounded-full border-2 border-pattern px-2.5 py-0.5 text-xs font-bold text-pattern">{p.pattern}</span>
            )}
            {p.solvedOn && (
              <span className="inline-flex items-center gap-1.5 text-muted"><CalendarCheck size={14} aria-hidden /> The author solved this on {fmtDate(p.solvedOn)}</span>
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
          <TaughtIn lessons={p.taughtIn} />
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="flex flex-wrap gap-3">
              {hasTry && (
                <button type="button" onClick={() => setGoTo({ focus: 'try', scroll: 'try' })} className={PRIMARY}>
                  <PencilLine size={16} aria-hidden /> Try it yourself
                </button>
              )}
              <button type="button" onClick={() => reveal('visualizer', true)} className={hasTry ? SECONDARY : PRIMARY}>
                <Play size={16} aria-hidden /> Run it
              </button>
            </div>
            <RecallSwitch checked={recall} onChange={changeRecall} />
          </div>
        </header>
      </div>

      <SectionNav sections={sections} />

      <main className="wrap mt-12 space-y-24">
        <Section id="problem" title="Problem">
          <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="text-[18px]"><MiniMarkdown text={p.statement} /></div>
            {constraints.length > 0 && (
              <div className="panel self-start p-5">
                <h3 className="mb-3 text-base font-bold text-ink">Constraints</h3>
                <ul className="space-y-2">
                  {constraints.map((c, i) => (
                    <li key={i} className="flex items-start gap-2.5"><span className="mt-2 h-1.5 w-1.5 flex-none rounded-full bg-dim" aria-hidden /><Mono className="min-w-0 text-ink">{c}</Mono></li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {examples.length > 0 && (
            <div className={`mt-8 grid gap-5 md:grid-cols-2 ${examples.length === 3 ? 'xl:grid-cols-3' : ''}`}>
              {examples.map((ex, i) => (
                <div key={i} className="panel p-5">
                  <div className="mb-3 text-sm font-bold text-dim">Example {i + 1}</div>
                  <dl className="space-y-3 font-mono text-sm">
                    <div><dt className="font-sans text-sm text-dim">Input</dt><dd className="mt-0.5 rounded-lg wrap-anywhere bg-ghost px-3 py-1.5 text-ink">{ex.input}</dd></div>
                    <div><dt className="font-sans text-sm text-dim">Output</dt><dd className="mt-0.5 rounded-lg wrap-anywhere bg-now-soft px-3 py-1.5 text-now-ink">{ex.output}</dd></div>
                  </dl>
                  {ex.explanation && <p className="mt-3 text-sm leading-relaxed text-muted">{ex.explanation}</p>}
                </div>
              ))}
            </div>
          )}

        </Section>

        <Section id="tests" title="Test cases" subtitle="Inputs to check a solution against, including edge cases.">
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

        {hasTry && (
          <Section id="try" title="Try it yourself">
            <div id="try-body" tabIndex={-1} className="focus:outline-none">
              <TryIt starter={starter} hints={hints} />
            </div>
          </Section>
        )}

        <Section id="approach" title={multi ? `${numberWord(approaches.length).replace(/^./, (c) => c.toUpperCase())} approaches` : 'Approach'}>
          <div id="approach-body" tabIndex={-1} className="focus:outline-none">
            {!visible('approach') ? (
              <Covered buttonLabel="Show the approach" onShow={() => reveal('approach')} onShowAll={revealAll} />
            ) : multi ? (
              <>
                <ApproachCompare approaches={approaches} comparison={p.comparison} onRun={pickAndRun} />
                <div className="mt-3"><BigOLink /></div>
              </>
            ) : (
              <>
                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
                  <div>
                    {ap.summary && <p className="max-w-5xl text-[18px] leading-relaxed text-ink"><InlineText text={ap.summary} /></p>}
                    {Array.isArray(ap.steps) && ap.steps.length > 0 && (
                      <ol className="mt-6 max-w-5xl space-y-4">
                        {ap.steps.map((s, i) => (
                          <li key={i} className="flex gap-3.5">
                            <span className="hand grid h-8 w-8 flex-none place-items-center font-hand font-bold text-now">{i + 1}</span>
                            <span className="pt-1 leading-relaxed text-ink"><InlineText text={s} /></span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                  <div className="space-y-3">
                    <ComplexityCard icon={Clock} label="Time" value={ap.time || p.time} />
                    <ComplexityCard icon={Database} label="Space" value={ap.space || p.space} />
                    <BigOLink />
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
                              Chosen approach <span className="ml-1 rounded border border-now px-1.5 text-xs">used here</span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3"><Mono className="text-ink">{ap.time || p.time}</Mono></td>
                            <td className="whitespace-nowrap px-4 py-3"><Mono className="text-ink">{ap.space || p.space}</Mono></td>
                            <td className="px-4 py-3 text-muted">{ap.summary ? 'The solution recorded on this page.' : ''}</td>
                          </tr>
                          {alts.map((a, i) => (
                            <tr key={i} className="border-t border-line">
                              <td className="border-l-4 border-transparent px-4 py-3 text-ink">{a.name}</td>
                              <td className="whitespace-nowrap px-4 py-3"><Mono className="text-ink">{a.time}</Mono></td>
                              <td className="whitespace-nowrap px-4 py-3"><Mono className="text-ink">{a.space}</Mono></td>
                              <td className="px-4 py-3 text-muted"><InlineText text={a.note} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </Section>

        <Section
          id="visualizer"
          title="Run it"
          subtitle="Step through the code one line at a time and watch the data change."
          aside={multi && visible('visualizer') ? <ApproachSwitch approaches={approaches} value={ai} onChange={setAi} counts={counts} /> : null}
        >
          <div id="visualizer-body" tabIndex={-1} className="focus:outline-none">
            {visible('visualizer') ? (
              multi ? (
                <Visualizer key={`${p.slug}:${cur.id}`} problem={vizProblem} approachId={cur.id} initialTraceIdx={run.traceIdx} onRun={onRun} />
              ) : (
                <Visualizer key={p.slug} problem={p} />
              )
            ) : (
              <Covered buttonLabel="Show the visualizer" onShow={() => reveal('visualizer')} />
            )}
          </div>
        </Section>

        <Section
          id="solutions"
          title="Solutions"
          aside={multi && visible('solutions') ? <ApproachSwitch approaches={approaches} value={ai} onChange={setAi} /> : null}
        >
          <div id="solutions-body" tabIndex={-1} className="focus:outline-none">
            {visible('solutions') ? (
              <Solutions key={p.slug} problem={p} approach={cur} multi={multi} />
            ) : (
              <Covered buttonLabel="Show the solutions" onShow={() => reveal('solutions')} />
            )}
          </div>
        </Section>

        <ProblemEnd slug={p.slug} lessons={p.taughtIn} />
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
      <div className="wrap pt-8">
        <BackLink href={problemsHref}>All problems</BackLink>
        <ErrorState message={error?.message} onRetry={retry} />
      </div>
    );
  }
  return <Page p={data} />;
}
