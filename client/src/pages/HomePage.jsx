// The first page a newcomer sees: what the site is for, and one button for each of its parts.
import { useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import { fetchCourse, fetchDsaCourse, fetchLinuxCourse, fetchProblems } from '../api.js';
import { useAsync } from '../useAsync.js';
import { dsaHref, dsaLessonHref, learnHref, lessonHref, linuxHref, linuxLessonHref, problemsHref } from '../router.js';
import { useDone, useDsaDone, useLinuxDone } from '../courseMarks.js';
import { PRIMARY, QUIET, arr, lessonName } from '../components/course/Parts.jsx';

const LINK = 'inline-flex min-h-11 items-center text-now hover:underline';
const STEPS = ['Read a small program.', 'Guess what it prints.', 'Watch it run.', 'Type it yourself.', 'Solve one small task.'];

const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// The count and the done bar. The height is held, so the buttons do not jump when the data arrives.
function Status({ load, what, total, done, children }) {
  return (
    <div className="min-h-7">
      {load.status === 'loading' && <p className="text-muted" role="status">Loading {what}…</p>}
      {load.status === 'error' && (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <p className="text-muted">Could not load the {what}.</p>
          <button type="button" onClick={load.retry} className={QUIET}>Try again</button>
        </div>
      )}
      {load.status === 'ok' && <p className="text-muted">{children}</p>}
      {done > 0 && (
        <div className="mt-3 max-w-60">
          <div className="text-sm font-bold text-ink">{done} of {total} done</div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-line" aria-hidden>
            <div className="h-full rounded-full bg-true" style={{ width: `${(100 * done) / total}%` }} />
          </div>
        </div>
      )}
    </div>
  );
}

function Card({ id, title, children }) {
  return (
    <section aria-labelledby={id} className="board flex flex-col gap-4 p-6">
      <h2 id={id} className="text-2xl font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}

// The main button and, when it leads somewhere else, a link to the whole list.
function Actions({ href, label, listHref, listLabel }) {
  return (
    <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-2">
      <a href={href} className={`${PRIMARY} text-lg`}>{label} <ArrowRight size={18} className="flex-none" aria-hidden /></a>
      {label !== listLabel && <a href={listHref} className={LINK}>{listLabel}</a>}
    </div>
  );
}

function GoCard() {
  const load = useAsync(fetchCourse, []);
  const { done } = useDone();
  const ready = arr(load.data?.lessons).filter((l) => l.ready);
  const projects = ready.filter((l) => l.project).length;
  const finished = ready.filter((l) => done.has(l.id)).length;
  const next = ready.find((l) => !done.has(l.id));
  const all = ready.length > 0 && !next;

  let action = { href: learnHref, label: 'Start learning Go' }; // the list, also while loading or after an error
  if (all) action = { href: learnHref, label: 'See all lessons' };
  else if (next) action = { href: lessonHref(next.id), label: finished ? `Continue with ${lessonName(next)}` : 'Start learning Go' };

  return (
    <Card id="home-go" title="Learn Go">
      <p className="text-ink">Go is a programming language. Start here if you are new to programming.</p>
      <Status load={load} what="lessons" total={ready.length} done={finished}>
        {all
          ? 'Well done. You have finished every lesson that is ready.'
          : `${count(ready.length - projects, 'lesson')}${projects ? ` and ${count(projects, 'project')}` : ''}.`}
      </Status>
      <Actions {...action} listHref={learnHref} listLabel="See all lessons" />
    </Card>
  );
}

function LinuxCard() {
  const load = useAsync(fetchLinuxCourse, []);
  const { done } = useLinuxDone();
  const ready = arr(load.data?.lessons).filter((l) => l.ready);
  const projects = ready.filter((l) => l.project).length;
  const finished = ready.filter((l) => done.has(l.id)).length;
  const next = ready.find((l) => !done.has(l.id));
  const all = ready.length > 0 && !next;

  let action = { href: linuxHref, label: 'Start Linux' }; // the list, also while loading or after an error
  if (all) action = { href: linuxHref, label: 'See all lessons' };
  else if (next) action = { href: linuxLessonHref(next.id), label: finished ? `Continue with ${lessonName(next)}` : 'Start Linux' };

  return (
    <Card id="home-linux" title="Learn Linux">
      <p className="text-ink">Use a computer by typing, as you do on a server. You need no Linux to start, and no programming.</p>
      <Status load={load} what="lessons" total={ready.length} done={finished}>
        {count(ready.length - projects, 'lesson')}{projects ? ` and ${count(projects, 'project')}` : ''} so far.
      </Status>
      <Actions {...action} listHref={linuxHref} listLabel="See all lessons" />
    </Card>
  );
}

function DsaCard() {
  const course = useAsync(fetchDsaCourse, []);
  const problems = useAsync(fetchProblems, []);
  const { done } = useDsaDone();
  const ready = arr(course.data?.lessons).filter((l) => l.ready);
  const projects = ready.filter((l) => l.project).length;
  const finished = ready.filter((l) => done.has(l.id)).length;
  const next = ready.find((l) => !done.has(l.id));
  const all = ready.length > 0 && !next;

  // the two loads are shown as one
  const loads = [course, problems];
  const status = ['error', 'loading'].find((s) => loads.some((x) => x.status === s)) ?? 'ok';
  const retry = () => loads.forEach((x) => { if (x.status === 'error') x.retry(); });

  let action = { href: dsaHref, label: 'Start DSA' }; // the list, also while loading or after an error
  if (all) action = { href: problemsHref, label: 'See all problems' };
  else if (next) action = { href: dsaLessonHref(next.id), label: finished ? `Continue with ${lessonName(next)}` : 'Start DSA' };

  return (
    <Card id="home-dsa" title="Learn DSA">
      <p className="text-ink">DSA means data structures and algorithms: ways to store things, and ways to solve problems with them.</p>
      <p className="text-muted">
        You should know some Go first. Begin with the <a href={learnHref} className="text-now underline">Go lessons</a>.
      </p>
      <Status load={{ status, retry }} what="lessons and problems" total={ready.length} done={finished}>
        {count(ready.length - projects, 'lesson')}{projects ? ` and ${count(projects, 'project')}` : ''} so far, and {count(arr(problems.data).length, 'problem')}.
      </Status>
      <Actions {...action} listHref={problemsHref} listLabel="See all problems" />
    </Card>
  );
}

export default function HomePage() {
  useEffect(() => { document.title = 'Study Journal'; window.scrollTo(0, 0); }, []);
  return (
    <main className="wrap pb-28 pt-12">
      <header className="mb-10">
        <h1 className="text-4xl font-bold text-ink sm:text-5xl">Learn Go, DSA and Linux, one step at a time</h1>
        <p className="mt-3 max-w-[65ch] text-lg text-muted">For people who have never programmed. You watch small programs run line by line.</p>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-2 xl:grid-cols-3">
        <GoCard />
        <DsaCard />
        <LinuxCard />
      </div>

      <section aria-labelledby="home-how" className="mt-14">
        <h2 id="home-how" className="mb-4 text-2xl font-bold text-ink">How a lesson works</h2>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map((step, i) => (
            <li key={step} className="panel flex items-start gap-3 p-4">
              <span className="font-mono font-bold tabular-nums text-muted" aria-hidden>{i + 1}</span>
              <span className="text-ink">{step}</span>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-muted">Done marks are kept in this browser only.</p>
      </section>
    </main>
  );
}
