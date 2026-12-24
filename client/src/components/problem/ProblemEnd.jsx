// The end of a problem: mark it done and move on to one that is not done yet.
import { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { fetchProblems } from '../../api.js';
import { useAsync } from '../../useAsync.js';
import { useProblemsDone } from '../../problemMarks.js';
import { dsaLessonHref, problemHref, problemsHref } from '../../router.js';
import { DoneMark, PRIMARY, QUIET, arr } from '../course/Parts.jsx';

export default function ProblemEnd({ slug, lessons }) {
  const { done, setDone } = useProblemsDone();
  // without the list (loading, or it failed) marking and the way back still work
  const { data } = useAsync(fetchProblems, []);
  const list = [...arr(data)].sort((a, b) => (a.number ?? Infinity) - (b.number ?? Infinity));
  const isDone = done.has(slug);
  const at = list.findIndex((q) => q.slug === slug);
  // later numbers first, then start again from the lowest
  const next = [...list.slice(at + 1), ...list.slice(0, Math.max(at, 0))].find((q) => q.slug !== slug && !done.has(q.slug));
  const allDone = isDone && list.length > 0 && list.every((q) => done.has(q.slug));
  const name = next ? `${next.number != null ? `#${next.number}: ` : ''}${next.title}` : '';

  // a click here swaps the buttons, so the focus moves to the one that took its place
  const main = useRef(null);
  const undo = useRef(null);
  const clicked = useRef(false);
  useEffect(() => {
    if (!clicked.current) return;
    clicked.current = false;
    (main.current || undo.current)?.focus();
  }, [isDone]);
  const mark = (on) => { clicked.current = true; setDone(slug, on); };
  const go = () => { setDone(slug, true); window.location.hash = problemHref(next.slug); };

  return (
    <div className="board space-y-4 p-6">
      <div aria-live="polite">
        {isDone && <DoneMark />}
        {allDone && <p className="text-lg text-ink">You have done every problem here.</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {next && (isDone
          ? <a ref={main} href={problemHref(next.slug)} className={PRIMARY}>Go to {name} <ArrowRight size={17} aria-hidden /></a>
          : <button ref={main} type="button" onClick={go} className={PRIMARY}>Done, go to {name} <ArrowRight size={17} aria-hidden /></button>)}
        {!next && !isDone && <button ref={main} type="button" onClick={() => mark(true)} className={PRIMARY}>Mark as done</button>}
        {isDone && <button ref={undo} type="button" onClick={() => mark(false)} className={QUIET}>Mark as not done</button>}
        {!next && <a href={problemsHref} className="inline-flex min-h-11 items-center text-now underline">Back to all problems</a>}
      </div>
      {/* for a reader who came from the course */}
      {arr(lessons).map((l) => <a key={l.id} href={dsaLessonHref(l.id)} className="mr-6 inline-flex min-h-11 items-center text-now hover:underline">Back to lesson {l.number}: {l.title}</a>)}
    </div>
  );
}
