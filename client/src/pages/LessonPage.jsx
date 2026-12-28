import { useEffect, useMemo } from 'react';
import { ArrowLeft, FileQuestion } from 'lucide-react';
import { useAsync } from '../useAsync.js';
import { courseOf } from '../courses.js';
import MiniMarkdown, { InlineText } from '../components/MiniMarkdown.jsx';
import { BackLink, Section, SectionNav } from '../components/PageParts.jsx';
import { ErrorState, Loading } from '../components/Status.jsx';
import { CodeBox, DoneMark, ExternalButton, OutputBox, PRIMARY, QUIET, Reveal, arr, lessonName } from '../components/course/Parts.jsx';
import { Changes, Hints, Quiz, Task } from '../components/course/Exercises.jsx';
import Guess from '../components/course/Guess.jsx';
import LessonPlayer from '../components/course/LessonPlayer.jsx';
import Mistakes from '../components/course/Mistakes.jsx';
import SetupSteps from '../components/course/SetupSteps.jsx';
import ConceptPage from './ConceptPage.jsx';
import EndBlock from '../components/course/EndBlock.jsx';
import Solve from '../components/course/Solve.jsx';
import Cost from '../components/course/Cost.jsx';
import { terminalProjectSections, terminalSections } from '../components/terminal/sections.jsx';

const PLAYGROUND = 'https://go.dev/play/';

const mistakesTitle = (n) => (n === 1 ? 'A mistake to know' : n === 2 ? 'Two mistakes to know' : 'Mistakes to know');

// Each section: { id, label (in the bar), title, body }
function lessonSections(l) {
  if (l.terminal) return terminalSections(l);
  const idea = {
    id: 'idea', label: 'Idea', title: 'The idea',
    body: (
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <MiniMarkdown text={l.idea} className="max-w-[65ch] text-lg" />
        <div className="space-y-4">
          <div className="panel p-5">
            <h3 className="mb-2 text-base font-bold text-ink">Think of it like this</h3>
            <p className="text-ink"><InlineText text={l.picture} /></p>
          </div>
          <div className="panel p-5">
            <h3 className="mb-2 text-base font-bold text-ink">New words</h3>
            <dl className="space-y-3">
              {arr(l.words).map((w) => (
                <div key={w.word}>
                  <dt className="font-mono font-bold text-ink">{w.word}</dt>
                  <dd className="m-0 text-muted"><InlineText text={w.meaning} /></dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    ),
  };
  // only DSA lessons have these two
  const slow = l.slow ? [{
    id: 'slow', label: 'Slow way', title: 'The slow way',
    body: (
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-2">
        <div className="min-w-0 space-y-6">
          <MiniMarkdown text={l.slow.text} className="max-w-[65ch] text-lg" />
          <OutputBox title="It prints" text={l.slow.output} />
        </div>
        <CodeBox code={l.slow.code} copy />
      </div>
    ),
  }] : [];
  const cost = l.cost ? [{ id: 'cost', label: 'Cost', title: 'What it costs', body: <Cost cost={l.cost} when={l.when} /> }] : [];
  const solve = l.solve ? [{ id: 'solve', label: 'Solve', title: 'Now solve this', body: <Solve solve={l.solve} /> }] : [];
  const n = arr(l.mistakes).length;
  const rest = [
    { id: 'mistakes', label: 'Mistakes', title: mistakesTitle(n), body: <Mistakes mistakes={l.mistakes} /> },
    { id: 'turn', label: 'Your turn', title: 'Your turn', body: <Task task={l.task} /> },
    { id: 'check', label: 'Check', title: 'Check yourself', body: <Quiz check={l.check} /> },
    ...solve,
  ];
  if (l.setup) {
    return [
      idea,
      ...slow,
      { id: 'setup', ...(l.folder ? { label: 'Steps', title: 'Do it step by step' } : { label: 'Set up', title: 'Set it up' }), body: <SetupSteps steps={l.setup} /> },
      ...cost,
      { id: 'change', label: 'Change', title: 'Now change it', body: <Changes items={l.change} /> },
      ...rest,
    ];
  }
  const computer = l.where === 'computer';
  return [
    idea,
    ...slow,
    { id: 'guess', label: 'Guess', title: 'Guess first', body: <Guess program={l.program} output={l.output} /> },
    { id: 'watch', label: 'Watch', title: 'Watch it run', body: <LessonPlayer program={l.program} trace={l.trace} output={l.output} waiting={l.waiting} markers={l.markers} /> },
    ...cost,
    {
      id: 'type', label: 'Type', title: 'Type it yourself',
      body: (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:grid-cols-2">
          <div className="space-y-5">
            <MiniMarkdown
              className="max-w-[65ch] text-lg"
              text={l.typing || (computer
                ? 'Type the program into your `main.go` and run it. Typing it yourself teaches you more than copying it.'
                : 'Open the Go Playground, delete what is there and type the program. Typing it yourself teaches you more than copying it.')}
            />
            {computer
              ? <ExternalButton href={PLAYGROUND} className={QUIET}>Or use the Go Playground</ExternalButton>
              : <ExternalButton href={PLAYGROUND} className={PRIMARY}>Open the Go Playground</ExternalButton>}
          </div>
          <div>
            <h3 className="mb-3 text-xl font-bold text-ink">Now change it</h3>
            <Changes items={l.change} />
          </div>
        </div>
      ),
    },
    ...rest,
  ];
}

function projectSections(l, titles, lessonHref, course) {
  if (l.terminal) return terminalProjectSections(l, titles, lessonHref, arr(course?.stages).find((s) => s.number === l.stage)?.card);
  return [
    {
      id: 'build', label: 'Build', title: 'What to build',
      body: (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-2">
          <div className="space-y-4">
            <MiniMarkdown text={l.brief} className="max-w-[65ch] text-lg" />
            <MiniMarkdown text={l.given} className="max-w-[65ch] text-lg" />
            {arr(l.uses).length > 0 && (
              <div>
                <h3 className="mb-2 text-base font-bold text-ink">You will use</h3>
                <ul className="flex flex-wrap gap-2">
                  {l.uses.map((id) => (
                    <li key={id}><a href={lessonHref(id)} className={QUIET}>{titles[id] || id}</a></li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <OutputBox title="It should print" text={l.expected} />
        </div>
      ),
    },
    {
      id: 'plan', label: 'Plan', title: 'One step at a time',
      body: (
        <div className="space-y-6">
          <ol className="max-w-3xl space-y-4">
            {arr(l.plan).map((p, i) => (
              <li key={i} className="flex gap-4">
                <span className="hand grid h-10 w-10 flex-none place-items-center font-hand text-lg font-bold text-now" aria-hidden>{i + 1}</span>
                <span className="min-w-0 pt-1.5 text-lg text-ink"><InlineText text={p} /></span>
              </li>
            ))}
          </ol>
          <Hints hints={l.hints} />
        </div>
      ),
    },
    { id: 'test', label: 'Test', title: 'Test it', body: <Changes items={l.test} label="Show the answer" /> },
    {
      id: 'solution', label: 'Solution', title: 'A solution',
      body: (
        <div className="max-w-4xl space-y-8">
          <Reveal label="Show a solution"><CodeBox code={l.solution} label="Solution" copy /></Reveal>
          {l.extra && (
            <div className="panel p-5">
              <h3 className="mb-2 text-base font-bold text-ink">Want more?</h3>
              <MiniMarkdown text={l.extra} />
            </div>
          )}
        </div>
      ),
    },
  ];
}

function Remember({ remember, from, lessonHref }) {
  return (
    <div className="panel mt-6 max-w-3xl p-5">
      <h2 className="text-base font-bold text-ink">Do you remember?</h2>
      <p className="mb-3 mt-1 text-lg text-ink"><InlineText text={remember.question} /></p>
      <Reveal label="Show the answer">
        <p className="text-ink"><InlineText text={remember.answer} /></p>
        <a href={lessonHref(remember.from)} className="inline-flex min-h-11 items-center text-sm text-now hover:underline">
          Go back to {from ? lessonName(from) : 'that lesson'}
        </a>
      </Reveal>
    </div>
  );
}

function Lesson({ info, lesson: l }) {
  useEffect(() => { document.title = `${l.title} · Study Journal`; }, [l.title]);
  const course = useAsync(info.fetchList, []).data; // only for titles of other lessons; the page works without it
  const { done } = info.useDone();
  const byId = useMemo(() => Object.fromEntries(arr(course?.lessons).map((x) => [x.id, x])), [course]);
  const titles = useMemo(() => Object.fromEntries(Object.values(byId).map((x) => [x.id, x.title])), [byId]);
  // memo on the lesson only, so the section bar does not re-observe on every render
  const bar = useMemo(() => (l.project ? projectSections(l, {}, info.lessonHref) : lessonSections(l)).map(({ id, label }) => ({ id, label })), [l, info]);
  const sections = l.project ? projectSections(l, titles, info.lessonHref, course) : lessonSections(l);

  return (
    <div className="pb-28">
      <div className="wrap pt-8">
        <BackLink href={info.href}>All lessons</BackLink>
        <header className="mt-6">
          <div className="text-sm text-muted">Stage {l.stage}: {l.stageTitle}, {l.project ? 'project' : `lesson ${l.number}`}{l.minutes ? `, about ${l.minutes} min` : ''}</div>
          <h1 className="mt-1 text-4xl font-bold text-ink sm:text-5xl">{l.title}</h1>
          <p className="mt-3 max-w-3xl text-xl text-muted"><InlineText text={l.goal} /></p>
          {done.has(l.id) && <DoneMark className="mt-3" />}
          {l.remember && <Remember remember={l.remember} from={byId[l.remember.from]} lessonHref={info.lessonHref} />}
        </header>
      </div>

      <SectionNav sections={bar} />

      <main className="wrap mt-12 space-y-24">
        {sections.map((s) => <Section key={s.id} id={s.id} title={s.title}>{s.body}</Section>)}
        <EndBlock lesson={l} course={course} />
      </main>
    </div>
  );
}

function NotFound({ href }) {
  useEffect(() => { document.title = 'Not found · Study Journal'; }, []);
  return (
    <div className="mx-auto max-w-md px-6 py-28 text-center">
      <FileQuestion className="mx-auto mb-5 text-dim" size={36} aria-hidden />
      <h1 className="text-2xl font-bold text-ink">Lesson not found</h1>
      <p className="mt-2 text-muted">There is no lesson with that address, or it is not written yet.</p>
      <a href={href} className={`${PRIMARY} mt-6`}>
        <ArrowLeft size={15} aria-hidden /> Back to the course
      </a>
    </div>
  );
}

export default function LessonPage({ course, slug }) {
  const info = courseOf({ course });
  const { status, data, error, retry } = useAsync(() => info.fetchLesson(slug), [slug]);
  useEffect(() => { document.title = 'Study Journal'; window.scrollTo({ top: 0, behavior: 'instant' }); }, [slug]);

  if (status === 'loading') return <Loading label="Loading lesson…" />;
  if (status === 'error') {
    if (error?.status === 404) return <NotFound href={info.href} />;
    return (
      <div className="wrap pt-8">
        <BackLink href={info.href}>All lessons</BackLink>
        <ErrorState message={error?.message} onRetry={retry} />
      </div>
    );
  }
  return data.concept ? <ConceptPage place={data} /> : <Lesson info={info} lesson={data} />;
}
