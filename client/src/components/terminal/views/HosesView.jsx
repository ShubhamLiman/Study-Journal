import { ArrowDown, FileText, Monitor, Terminal, Trash2 } from 'lucide-react';
import { arr } from '../../course/Parts.jsx';
import FilePage from './FilePage.jsx';
import Quiet from './Quiet.jsx';

function place(to, how) {
  if (!to) return { Icon: Monitor, title: 'not known' };
  if (to === 'screen') return { Icon: Monitor, title: 'the screen' };
  if (to === 'nothing') return { Icon: Trash2, title: 'the bin, /dev/null', note: 'thrown away' };
  if (to.startsWith('| ')) return { Icon: Terminal, title: to.slice(2), mono: true, note: 'into the next command' };
  return {
    Icon: FileText, title: to, mono: true,
    note: how === 'add' ? 'file, added at the end' : how === 'new' ? 'file, written new' : 'file',
  };
}

/** One way out of the program: a number, what came through it, and where it ends. */
function Hose({ name, stream, line }) {
  const text = String(stream?.text ?? '').replace(/\n$/, '');
  const { Icon, title, note, mono } = place(stream?.to, stream?.how);
  return (
    <li className="flex min-w-0 flex-col">
      <span className={`ml-6 h-5 border-l-4 ${line}`} aria-hidden />
      <div className={`min-w-0 flex-1 rounded-xl border-4 p-2 ${line}`}>
        <h4 className="m-0 text-sm font-bold text-ink">{name}</h4>
        {text
          ? (
            <div className="relative max-h-40 overflow-auto" tabIndex={0} role="group" aria-label={`Text of ${name}`}>
              <pre className="m-0 w-max font-mono text-sm text-ink">{text}</pre>
            </div>
          )
          : <p className="m-0 text-sm text-muted">nothing came out</p>}
      </div>
      <span className="flex items-center gap-1 pl-4 text-muted"><ArrowDown size={18} aria-hidden /><span className="text-sm">goes to</span></span>
      <div className="flex min-w-0 items-start gap-2 rounded-xl border-2 border-stroke bg-ghost px-2 py-1">
        <Icon size={18} className="mt-1 flex-none text-ink" aria-hidden />
        <span className="min-w-0">
          <span className={`block font-bold text-ink wrap-anywhere ${mono ? 'font-mono text-[15px]' : ''}`}>{title}</span>
          {note && <span className="block text-sm text-muted">{note}</span>}
        </span>
      </div>
    </li>
  );
}

/** The program with its two ways out: results (solid) and errors (dashed). */
export function Hoses({ streams }) {
  if (!streams) return <Quiet>The two ways out will show here.</Quiet>;
  const { run, input, one, two } = streams;
  return (
    <div className="@container min-w-0">
      {input && (
        <div className="flex flex-col items-center text-muted">
          <span className="flex min-w-0 items-center gap-1.5 rounded-xl border-2 border-stroke px-2 py-1 text-ink">
            <FileText size={16} className="flex-none" aria-hidden />
            <span className="min-w-0 wrap-anywhere">file that comes in: <code className="font-mono font-bold">{input}</code></span>
          </span>
          <ArrowDown size={18} aria-hidden />
        </div>
      )}
      <div className="rounded-xl border-2 border-now bg-now-soft px-3 py-2 text-center">
        <div className="text-sm font-bold text-now-ink">The program</div>
        <code className="font-mono font-bold text-ink wrap-anywhere">{run}</code>
      </div>
      <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-x-3 gap-y-1 p-0 @xs:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Hose name="1 results" stream={one} line="border-solid border-now" />
        <Hose name="2 errors" stream={two} line="border-dashed border-false" />
      </ul>
    </div>
  );
}

export default function HosesView({ terminal, step, before, after }) {
  return (
    <div className="min-w-0 space-y-3">
      <Hoses streams={step?.streams} />
      {arr(terminal?.watch).filter((p) => after?.files?.[p] !== undefined).map((p) => (
        <FilePage key={p} path={p} text={after.files[p]} before={before?.files?.[p]} />
      ))}
    </div>
  );
}
