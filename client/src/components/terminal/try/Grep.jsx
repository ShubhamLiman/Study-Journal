import { useState } from 'react';
import { arr } from '../../course/Parts.jsx';
import { CommandLine, Ideas, Intro, PatternInput } from './Parts.jsx';
import { grepCommand, grepFile, pieces } from './logic.js';
import { nameOf } from '../tree.js';

const SWITCHES = [['i', '-i', 'big or small letters'], ['v', '-v', 'the other lines'], ['n', '-n', 'line numbers']];

/** grep while you type: the lines and letters that match light up in the file. */
export default function Grep({ tryit }) {
  const file = tryit.file ?? '';
  const [pattern, setPattern] = useState(tryit.start ?? '');
  const [flags, setFlags] = useState({ i: false, v: false, n: false });
  const { rows, count, error } = grepFile(tryit.files?.[file], pattern, flags);

  return (
    <div className="space-y-3">
      <Intro text={tryit.text} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="min-w-0 space-y-3">
          <PatternInput label="Pattern" value={pattern} onChange={setPattern} />
          <fieldset className="min-w-0 border-0 p-0">
            <legend className="mb-1 text-sm font-bold text-muted">Switches</legend>
            <div className="flex flex-wrap gap-2">
              {SWITCHES.map(([key, flag, meaning]) => (
                <label key={key} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border-2 px-3 py-1 ${flags[key] ? 'border-now bg-now-soft text-now-ink' : 'border-line text-ink hover:bg-ghost'}`}>
                  <input type="checkbox" checked={flags[key]} onChange={(e) => setFlags({ ...flags, [key]: e.target.checked })} className="h-5 w-5 flex-none accent-now" />
                  <code className="font-mono font-bold">{flag}</code>
                  <span className="text-sm">{meaning}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <Ideas ideas={arr(tryit.ideas)} value={pattern} onPick={setPattern} />
          <CommandLine line={grepCommand(nameOf(file), pattern, flags)} />
        </div>

        <div className="min-w-0 space-y-2">
          <p aria-live="polite" className={`min-h-6 font-bold ${error ? 'text-false' : 'text-ink'}`}>
            {error ? `× ${error}` : `${count} of ${rows.length} ${rows.length === 1 ? 'line' : 'lines'} ${count === 1 ? 'comes' : 'come'} out`}
          </p>
          <figure className="panel m-0 min-w-0 overflow-hidden">
            <figcaption className="border-b border-line bg-ghost px-3 py-1 font-mono text-sm font-bold text-ink">{nameOf(file)}</figcaption>
            <div className="relative max-h-[26rem] overflow-auto py-1 font-mono text-sm text-ink" tabIndex={0} role="group" aria-label={`Content of ${file}`}>
              {!rows.length && <p className="px-3 text-muted">(empty file)</p>}
              {rows.map((row) => (
                <div key={row.n} className={`flex w-max min-w-full pr-3 ${row.lit ? 'bg-now-soft' : ''}`}>
                  <span className="w-6 flex-none select-none text-center font-bold text-now-ink">
                    {row.lit && <><span aria-hidden>▶</span><span className="sr-only">comes out: </span></>}
                  </span>
                  {flags.n && <span className="w-10 flex-none select-none pr-1 text-right font-bold text-pattern">{row.lit ? `${row.n}:` : ''}</span>}
                  <span className={`min-h-6 whitespace-pre ${row.lit ? '' : 'text-muted'}`}>
                    {pieces(row.text, row.hits).map((p, k) => (p.hit
                      ? <mark key={k} className="rounded-sm bg-board font-bold text-now-ink outline-2 outline-now">{p.text}</mark>
                      : p.text))}
                  </span>
                </div>
              ))}
            </div>
          </figure>
        </div>
      </div>
    </div>
  );
}
