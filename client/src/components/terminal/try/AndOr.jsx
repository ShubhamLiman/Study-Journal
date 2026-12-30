import { useState } from 'react';
import { arr } from '../../course/Parts.jsx';
import { Rail } from '../views/RailView.jsx';
import { CommandLine, Intro } from './Parts.jsx';
import { evaluateRail, railLine } from './logic.js';

/** && || and ; : choose for each command whether it works, and see what runs. */
export default function AndOr({ tryit }) {
  const parts = arr(tryit.parts);
  const [works, setWorks] = useState(() => parts.map(() => true));
  const { rail, exit } = evaluateRail(parts, works);

  return (
    <div className="space-y-3">
      <Intro text={tryit.text} />
      <p className="text-sm text-muted">Press <strong>works / fails</strong> to change what a command does when it runs.</p>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <Rail rail={rail} onToggle={(i) => setWorks(works.map((w, k) => (k === i ? !w : w)))} />
        </div>
        <div className="min-w-0 space-y-3">
          <CommandLine line={railLine(parts)} label="The line" />
          <div className="panel p-3">
            <p className="text-sm font-bold text-muted">What you chose</p>
            <ul className="m-0 list-none p-0">
              {rail.map((s, i) => (
                <li key={i} className="text-ink wrap-anywhere">
                  <code className="font-mono font-bold">{s.run}</code> {works[i] ? 'works' : 'fails'}{s.exit === null && <span className="text-muted">, but it is skipped</span>}
                </li>
              ))}
            </ul>
          </div>
          <p aria-live="polite" className={`font-bold ${exit ? 'text-false' : 'text-true'}`}>
            {rail.filter((s) => s.exit !== null).length} of {rail.length} ran. {exit ? '×' : '✓'} The line ends with exit code {exit}.
          </p>
        </div>
      </div>
    </div>
  );
}
