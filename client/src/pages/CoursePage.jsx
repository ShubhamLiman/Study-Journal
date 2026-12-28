import { ArrowRight } from 'lucide-react';
import { useAsync } from '../useAsync.js';
import { dsaHref, problemsHref } from '../router.js';
import { courseOf } from '../courses.js';
import { useProblemsDone } from '../problemMarks.js';
import { ListPage, scrollToId } from '../components/PageParts.jsx';
import { InlineText } from '../components/MiniMarkdown.jsx';
import { ErrorState, Loading } from '../components/Status.jsx';
import CourseMap from '../components/terminal/CourseMap.jsx';
import { CommandCard } from '../components/terminal/sections.jsx';
import { DoneMark, PRIMARY, QUIET, Reveal, StageProblems, arr, lessonName } from '../components/course/Parts.jsx';

// info: the entry of courses.js
function StartCard({ info, lessons, stages, done }) {
  const ready = lessons.filter((l) => l.ready);
  const count = ready.filter((l) => done.has(l.id)).length;
  const next = ready.find((l) => !done.has(l.id));
  return (
    <div className={`board mb-14 p-6 ${info.map ? 'grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]' : ''}`}>
      <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <div className="flex flex-wrap items-center gap-3">
          {next ? (
            <a href={info.lessonHref(next.id)} className={`${PRIMARY} text-lg`}>
              {count ? 'Continue' : 'Start'} with {lessonName(next)} <ArrowRight size={18} aria-hidden />
            </a>
          ) : <p className="text-lg font-bold text-ink">Well done. You have finished every lesson{ready.length < lessons.length && ' that is ready'}.</p>}
          {info.href === dsaHref && <a href={problemsHref} className={QUIET}>See all problems</a>}
        </div>
        {count > 0 && (
          <div className="w-40">
            <div className="text-sm font-bold text-ink">{count} of {ready.length} done</div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-line" aria-hidden>
              <div className="h-full rounded-full bg-true" style={{ width: `${(100 * count) / ready.length}%` }} />
            </div>
          </div>
        )}
      </div>
      <div className="text-muted">
        {info.intro(lessons).map((p, i) => <p key={i}>{p}</p>)}
      </div>
      </div>
      {info.map && <CourseMap stages={stages} lessons={lessons} done={done} />}
    </div>
  );
}

// a stage's total: minutes up to an hour, then rounded to half hours
function stageTime(lessons) {
  const min = lessons.reduce((n, l) => n + (l.minutes || 0), 0);
  if (!min) return '';
  if (min < 60) return `about ${min} min`;
  const half = Math.round(min / 30);
  return `about ${Math.floor(half / 2)} h${half % 2 ? ' 30 min' : ''}`;
}

// Stage 3 of Learn Go is what every DSA stage needs, so only a later one is said.
function Needs({ stage }) {
  return stage.needs > 3 ? <span className="block">Needs Learn Go up to stage {stage.needs}.</span> : null;
}

// solved: the problem at the end of the lesson is marked as done
function Row({ info, l, done, solved }) {
  const inner = (
    <>
      {l.project
        ? <span className="flex-none rounded-full border-2 border-pattern px-3 text-sm font-bold text-pattern">Project</span>
        : <span className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-ghost font-mono tabular-nums text-muted">{l.number}</span>}
      <span className="min-w-0 flex-1 basis-48">
        <span className={`block text-lg font-bold ${l.ready ? 'text-ink group-hover:text-now' : 'text-muted'}`}>{l.title}</span>
        <span className="block text-muted"><InlineText text={l.goal} /></span>
        {l.solve && <span className={`block text-sm ${solved ? 'font-bold text-true' : 'text-muted'}`}>Problem: {l.solve.title}{solved && ', done'}</span>}
      </span>
      {l.minutes && <span className="flex-none text-sm text-muted">about {l.minutes} min</span>}
      {l.harder && <span className="flex-none text-sm text-muted">Harder</span>}
      {done && <DoneMark className="flex-none" />}
      {!l.ready && <span className="flex-none text-sm text-muted">Not written yet</span>}
    </>
  );
  const box = 'flex flex-wrap items-center gap-x-4 gap-y-2 p-4';
  return (
    <li>
      {l.ready
        ? <a href={info.lessonHref(l.id)} className={`group panel ${box} hover:border-now`}>{inner}</a>
        : <div className={`rounded-xl border border-dashed border-line ${box}`}>{inner}</div>}
    </li>
  );
}

function Course({ info, course }) {
  const { done } = info.useDone();
  const { done: solved } = useProblemsDone();
  const lessons = arr(course?.lessons);
  const stages = arr(course?.stages).map((s) => ({ ...s, lessons: lessons.filter((l) => l.stage === s.number) }));
  const open = stages.filter((s) => s.lessons.some((l) => l.ready));
  const later = stages.filter((s) => !open.includes(s));
  if (!open.length) return <p className="panel p-6 text-muted">No lesson is written yet.</p>;
  return (
    <>
      <StartCard info={info} lessons={lessons} stages={stages} done={done} />
      {open.length > 1 && (
        <nav aria-label="Stages" className="-mt-6 mb-12 flex flex-wrap gap-2">
          {open.map((s) => (
            <button key={s.number} type="button" onClick={() => scrollToId(`stage-${s.number}`)} className={QUIET}>
              <span className="font-mono text-sm tabular-nums">{s.number}</span> {s.title}
            </button>
          ))}
        </nav>
      )}
      <div className="space-y-14">
        {open.map((s) => (
          <section key={s.number} aria-labelledby={`stage-${s.number}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <h2 id={`stage-${s.number}`} className="scroll-mt-6 text-2xl font-bold text-ink">Stage {s.number}: {s.title}</h2>
              <span className="text-sm text-muted">{stageTime(s.lessons)}</span>
            </div>
            <p className="mb-5 mt-1 text-muted">At the end: <InlineText text={s.goal} /><Needs stage={s} /></p>
            <ol className="space-y-3">{s.lessons.map((l) => <Row key={l.id} info={info} l={l} done={l.ready && done.has(l.id)} solved={solved.has(l.solve?.slug)} />)}</ol>
            {s.card && <div className="mt-3"><Reveal label="Show the commands of this stage"><div className="panel p-5"><CommandCard card={s.card} /></div></Reveal></div>}
            {s.lessons.every((l) => l.ready) && s.problems && <div className="mt-3"><StageProblems stage={s} text={info.problemsText} /></div>}
          </section>
        ))}
        {later.length > 0 && (
          <section aria-labelledby="coming-next">
            <h2 id="coming-next" className="mb-4 text-2xl font-bold text-ink">Coming next</h2>
            <ul className="panel divide-y divide-line">
              {later.map((s) => (
                <li key={s.number} className="px-5 py-3">
                  <span className="font-bold text-ink">Stage {s.number}: {s.title}</span>
                  <span className="block text-muted"><InlineText text={s.goal} /><Needs stage={s} /></span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

/** A course ("go", "dsa" or "linux"): where to start, and every lesson in order. */
export default function CoursePage({ course }) {
  const info = courseOf({ course });
  const { status, data, error, retry } = useAsync(info.fetchList, []);
  return (
    <ListPage title={info.title} subtitle={info.subtitle}>
      {status === 'loading' && <Loading label="Loading lessons…" />}
      {status === 'error' && <ErrorState message={error?.message} onRetry={retry} />}
      {status === 'ok' && <Course info={info} course={data} />}
    </ListPage>
  );
}
