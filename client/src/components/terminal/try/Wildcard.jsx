import { useId, useState } from 'react';
import { arr } from '../../course/Parts.jsx';
import { diffTree, promptPath } from '../tree.js';
import { Choice, CommandLine, Ideas, Intro, PatternInput, TreeBox } from './Parts.jsx';
import { shownPath, wildcardCommand, wildcardError, wildcardMatches } from './logic.js';

/** Which files a wildcard catches, with ls (this folder) or find (everything below). */
export default function Wildcard({ tryit }) {
  const tree = arr(tryit.tree);
  const cwd = tryit.cwd ?? '';
  const [pattern, setPattern] = useState(tryit.start ?? '');
  const [way, setWay] = useState('ls');
  const name = useId();

  const error = wildcardError(pattern);
  const found = error ? [] : wildcardMatches(tree, cwd, pattern, way);
  const lit = new Set(found);
  const rows = diffTree({ tree }, { tree }, '').map((r) => (lit.has(r.path) ? { ...r, tag: 'match' } : r));
  const first = rows.findIndex((r) => lit.has(r.path)); // row 0 of the drawing is home
  const folders = way === 'ls' && found.some((p) => tree.some(([q, size]) => q === p && size === null));

  return (
    <div className="space-y-3">
      <Intro text={tryit.text} />
      <p className="text-sm text-muted">You stand in <code className="font-mono font-bold text-ink">{promptPath(cwd)}</code>. Big and small letters count.</p>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3">
          <PatternInput label="Wildcard: * ? [abc] [a-z] [!a]" value={pattern} onChange={setPattern} />
          <fieldset className="min-w-0 space-y-2 border-0 p-0">
            <legend className="mb-1 text-sm font-bold text-muted">Look with</legend>
            <Choice name={name} checked={way === 'ls'} onChange={() => setWay('ls')}><code className="font-mono font-bold">ls</code>: only this folder, not names that start with a dot</Choice>
            <Choice name={name} checked={way === 'find'} onChange={() => setWay('find')}><code className="font-mono font-bold">find</code>: this folder and everything below it</Choice>
          </fieldset>
          <Ideas ideas={arr(tryit.ideas)} value={pattern} onPick={setPattern} />
          <CommandLine line={wildcardCommand(pattern, way)} />
          <div aria-live="polite" className="min-w-0 space-y-1">
            <p className={`font-bold ${error ? 'text-false' : 'text-ink'}`}>
              {error ? `× ${error}` : `${found.length} ${found.length === 1 ? 'match' : 'matches'}`}
            </p>
            {!error && !found.length && (
              <p className="font-mono text-sm text-ink wrap-anywhere">
                {way === 'ls' ? `ls: cannot access '${pattern}': No such file or directory` : <span className="font-sans text-muted">find prints nothing.</span>}
              </p>
            )}
            {found.length > 0 && (
              <ul className="relative m-0 max-h-48 list-none overflow-auto rounded-lg bg-ghost px-3 py-1 font-mono text-sm text-ink" tabIndex={0} aria-label="Paths that match">
                {found.map((p) => <li key={p} className="wrap-anywhere">{shownPath(p, cwd, way)}</li>)}
              </ul>
            )}
            {folders && <p className="text-sm text-muted">A folder matches too. For a folder, <code className="font-mono">ls</code> prints what is inside it.</p>}
          </div>
        </div>
        <TreeBox
          follow={`${way} ${pattern}`}
          show={first < 0 ? undefined : first + 1}
          rows={rows}
          cwd={cwd}
          highlight={lit}
          root={{ tag: lit.has('') ? 'match' : undefined }}
        />
      </div>
    </div>
  );
}
