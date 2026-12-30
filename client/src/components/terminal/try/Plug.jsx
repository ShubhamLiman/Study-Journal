import { useId, useState } from 'react';
import { Hoses } from '../views/HosesView.jsx';
import { Choice, CommandLine, Intro } from './Parts.jsx';
import { lines, plug } from './logic.js';

const ONE = [['screen', 'the screen'], ['new', 'new file out.txt'], ['add', 'add to out.txt'], ['nothing', 'nowhere']];
const TWO = [['screen', 'the screen'], ['new', 'new file err.txt'], ['nothing', 'nowhere'], ['together', 'together with the results']];

function Row({ title, options, value, onChange }) {
  const name = useId();
  return (
    <fieldset className="min-w-0 space-y-2 border-0 p-0">
      <legend className="mb-1 text-sm font-bold text-muted">{title}</legend>
      {options.map(([key, label]) => <Choice key={key} name={name} checked={value === key} onChange={() => onChange(key)}>{label}</Choice>)}
    </fieldset>
  );
}

/** Choose where the two hoses of a program end, and read the line you would type. */
export default function Plug({ tryit }) {
  const [one, setOne] = useState('screen');
  const [two, setTwo] = useState('screen');
  const result = plug(tryit.run ?? '', one, two);
  // files that are there already and that this line writes to
  const touched = [result.one, result.two]
    .filter((s, i, all) => s.how && all.findIndex((x) => x.to === s.to) === i && tryit.files?.[s.to] !== undefined);

  return (
    <div className="space-y-3">
      <Intro text={tryit.text} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <Row title="1 results go to" options={ONE} value={one} onChange={setOne} />
            <Row title="2 errors go to" options={TWO} value={two} onChange={setTwo} />
          </div>
          <CommandLine line={result.line} />
          {touched.map((s) => (
            <div key={s.to} className="panel min-w-0 p-3">
              <p className="text-ink">
                <code className="font-mono font-bold">{s.to}</code> already has {lines(tryit.files[s.to]).length === 1 ? '1 line' : `${lines(tryit.files[s.to]).length} lines`}.{' '}
                {s.how === 'add' ? '>> keeps them and writes below.' : 'This line throws them away first.'}
              </p>
            </div>
          ))}
        </div>
        <div className="min-w-0" aria-live="polite">
          <Hoses streams={{ run: result.line, one: { text: tryit.one ?? '', ...result.one }, two: { text: tryit.two ?? '', ...result.two } }} />
        </div>
      </div>
    </div>
  );
}
