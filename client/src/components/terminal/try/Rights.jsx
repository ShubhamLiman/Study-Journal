import { useId, useState } from 'react';
import { Check, Circle } from 'lucide-react';
import { InlineText } from '../../MiniMarkdown.jsx';
import { arr } from '../../course/Parts.jsx';
import { digitsOf, lettersOf, may } from '../views/rights.js';
import { CommandLine, Intro } from './Parts.jsx';

const WHO = ['owner', 'group', 'others'];
const BITS = [['r', 'read', 4], ['w', 'write', 2], ['x', 'run', 1]];

const met = (goal, mode, file, people) => Object.entries(goal.want ?? {})
  .every(([name, want]) => may(mode, file.owner, file.group, people.find((p) => p.name === name) ?? { name }) === want);

/** Nine switches, the number and the command that follow from them, and who may then do what. */
export default function Rights({ tryit }) {
  const file = tryit.file ?? {};
  const people = arr(tryit.people);
  const goals = arr(tryit.goals);
  const reached = (mode) => goals.flatMap((g, i) => (met(g, mode, file, people) ? [i] : []));
  const [mode, setMode] = useState(() => digitsOf(file.mode));
  const [typed, setTyped] = useState(null); // what stands in the input while it is not a whole number
  const [done, setDone] = useState(() => reached(digitsOf(file.mode)));
  const id = useId();
  const folder = file.kind === 'folder';

  const change = (next) => {
    setMode(next);
    setDone((old) => [...new Set([...old, ...reached(next)])]);
  };
  const flip = (block, bit) => {
    setTyped(null);
    change([...mode].map((d, i) => (i === block ? Number(d) ^ bit : d)).join(''));
  };
  const type = (text) => {
    setTyped(text);
    if (/^[0-7]{3}$/.test(text)) change(text);
  };

  const words = (can) => (folder ? ['list', 'add and delete', 'enter'] : ['read', 'change', 'run'])
    .map((verb, i) => `${can[i] === '-' ? 'may not' : 'may'} ${verb}`).join(', ');

  return (
    <div className="space-y-3">
      <Intro text={tryit.text} />
      <p className="m-0 text-ink">
        {folder ? 'Folder' : 'File'} <code className="font-mono font-bold wrap-anywhere">{file.name}</code>, owner <strong>{file.owner}</strong>, group <strong>{file.group}</strong>
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap gap-3">
            {WHO.map((who, block) => (
              <fieldset key={who} className="min-w-0 border-0 p-0">
                <legend className="mb-1 text-sm font-bold text-muted">{who}</legend>
                <div className="flex gap-1">
                  {BITS.map(([letter, verb, bit]) => {
                    const on = (Number(mode[block]) & bit) !== 0;
                    return (
                      <button
                        key={letter}
                        type="button"
                        aria-pressed={on}
                        aria-label={`${who}: ${verb}`}
                        onClick={() => flip(block, bit)}
                        className={`h-11 w-11 cursor-pointer rounded-lg border-2 font-mono font-bold ${on ? 'border-ink bg-ink text-board' : 'border-dashed border-stroke-dim bg-board text-muted'}`}
                      >
                        {on ? letter : '–'}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor={id} className="text-sm font-bold text-muted">Number</label>
            <input
              id={id}
              value={typed ?? mode}
              onChange={(e) => type(e.target.value)}
              onBlur={() => setTyped(null)}
              inputMode="numeric"
              maxLength={3}
              autoComplete="off"
              className="min-h-11 w-20 rounded-lg border-2 border-stroke bg-board px-2 text-center font-mono text-lg font-bold text-ink"
            />
            <code className="font-mono text-lg font-bold text-ink">{lettersOf(mode)}</code>
          </div>
          {typed !== null && !/^[0-7]{3}$/.test(typed) && <p className="m-0 text-sm text-muted">Type three digits, each from 0 to 7.</p>}
          <CommandLine line={`chmod ${mode} ${file.name}`} />
        </div>
        <div className="min-w-0 space-y-3">
          <ul className="panel m-0 min-w-0 list-none space-y-1 p-3" aria-label="Who may do what" aria-live="polite">
            {people.map((p) => (
              <li key={p.name} className="text-ink wrap-anywhere">
                <strong className="font-mono">{p.name}:</strong> {words(may(mode, file.owner, file.group, p))}
              </li>
            ))}
          </ul>
          {goals.length > 0 && (
            <ul className="m-0 list-none space-y-1 p-0" aria-label="Goals" aria-live="polite">
              {goals.map((g, i) => {
                const ok = done.includes(i);
                return (
                  <li key={i} className="flex items-start gap-2 text-ink">
                    {ok
                      ? <Check size={20} strokeWidth={3} className="mt-0.5 flex-none text-true" aria-hidden />
                      : <Circle size={20} className="mt-0.5 flex-none text-dim" aria-hidden />}
                    <span className="min-w-0">
                      <InlineText text={g.text} /> <span className={`text-sm font-bold ${ok ? 'text-true' : 'text-muted'}`}>{ok ? 'Done' : 'Open'}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
