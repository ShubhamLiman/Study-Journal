// The end of a lesson: one obvious next thing to do.
import { ArrowRight } from 'lucide-react';
import { learnHref, lessonHref } from '../../router.js';
import { useDone } from '../../courseMarks.js';
import { DoneMark, PRIMARY, QUIET, StagePages, StageProblems, arr, lessonName } from './Parts.jsx';

const LINK = 'inline-flex min-h-11 items-center text-now hover:underline';

export default function EndBlock({ lesson, course }) {
  const { done, setDone } = useDone();
  const isDone = done.has(lesson.id);
  const { next, previous } = lesson;
  const ready = next?.ready ? next : null;
  const allDone = Boolean(course) && arr(course.lessons).filter((l) => l.ready).every((l) => done.has(l.id));
  const stage = next?.stage === lesson.stage ? null : arr(course?.stages).find((s) => s.number === lesson.stage); // only at its end
  const after = !next ? '' : next.stage !== lesson.stage ? ` Next comes stage ${next.stage}.` : ' The next lesson is not written yet.';
  const go = () => { setDone(lesson.id, true); window.location.hash = lessonHref(ready.id); };

  return (
    <div className="board space-y-4 p-6">
      {isDone && <DoneMark />}
      <div className="flex flex-wrap items-center gap-3">
        {ready && (isDone
          ? <a href={lessonHref(ready.id)} className={PRIMARY}>Go to {lessonName(ready)} <ArrowRight size={17} aria-hidden /></a>
          : <button type="button" onClick={go} className={PRIMARY}>Done, go to {lessonName(ready)} <ArrowRight size={17} aria-hidden /></button>)}
        {!ready && !isDone && <button type="button" onClick={() => setDone(lesson.id, true)} className={PRIMARY}>Mark as done</button>}
        {isDone && <button type="button" onClick={() => setDone(lesson.id, false)} className={QUIET}>Mark as not done</button>}
      </div>
      <div aria-live="polite">
        {!ready && isDone && (
          <p className="text-lg text-ink">
            {!next ? (allDone ? 'Well done. You have finished the whole course.' : 'This is the last lesson of the course.') : allDone ? 'You have finished every lesson that is ready.' : 'This is the last lesson that is ready.'}{after}{' '}
            <a href={learnHref} className="text-now underline">Back to all lessons</a>
          </p>
        )}
      </div>
      {isDone && <StageProblems stage={stage} />}
      {isDone && <StagePages stage={stage} />}
      {previous?.ready && <a href={lessonHref(previous.id)} className={LINK}>Back to {lessonName(previous)}</a>}
    </div>
  );
}
