// The problem at the end of a DSA lesson.
import { ArrowRight } from 'lucide-react';
import { InlineText } from '../MiniMarkdown.jsx';
import DifficultyBadge from '../DifficultyBadge.jsx';
import { useProblemsDone } from '../../problemMarks.js';
import { problemHref } from '../../router.js';
import { DoneMark, SECONDARY } from './Parts.jsx';

export default function Solve({ solve }) {
  const { done } = useProblemsDone();
  return (
    <div className="panel max-w-3xl space-y-4 p-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h3 className="text-xl font-bold text-ink">{solve.title}</h3>
        <DifficultyBadge difficulty={solve.difficulty} />
        {done.has(solve.slug) && <DoneMark />}
      </div>
      <p className="text-lg text-ink"><InlineText text={solve.text} /></p>
      <p className="text-muted">The page of the problem has hints and code to start with. The solution stays hidden until you ask for it.</p>
      <a href={problemHref(solve.slug)} className={SECONDARY}>Open the problem <ArrowRight size={17} aria-hidden /></a>
    </div>
  );
}
