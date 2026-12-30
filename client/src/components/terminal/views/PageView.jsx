import { FileText } from 'lucide-react';
import { arr } from '../../course/Parts.jsx';
import { lines } from './compare.js';
import { nameOf } from '../tree.js';
import Quiet from './Quiet.jsx';

/** A line cut into plain parts and hits. spans: [start, end] pairs, end exclusive. */
function pieces(line, spans) {
  const out = [];
  let at = 0;
  [...spans].sort((a, b) => a[0] - b[0]).forEach(([start, end]) => {
    const from = Math.max(at, start);
    const to = Math.min(line.length, end);
    if (!(to > from)) return;
    if (from > at) out.push({ text: line.slice(at, from) });
    out.push({ text: line.slice(from, to), hit: true });
    at = to;
  });
  if (at < line.length) out.push({ text: line.slice(at) });
  return out;
}

function sentence(shown, total, hits) {
  const n = shown.length;
  const word = total === 1 ? 'line' : 'lines';
  if (!n) return 'This command shows no line of the file.';
  if (hits) return `${n} of ${total} ${word} ${n === 1 ? 'matches' : 'match'}`;
  if (n === total) return `The whole file, ${total} ${word}`;
  if (n === 1) return `Line ${shown[0]} of ${total}`;
  if (shown[n - 1] - shown[0] === n - 1) return `Lines ${shown[0]} to ${shown[n - 1]} of ${total}`;
  return `${n} of ${total} lines are shown`;
}

/** One file as a whole (the thin bars) and as a page, with the lines the command shows. */
export default function PageView({ terminal, step, after }) {
  const path = terminal?.page;
  const content = after?.files?.[path];
  if (content === undefined) return <Quiet>There is no file to show.</Quiet>;

  const list = lines(content);
  const shown = [...new Set(arr(step?.lit?.lines))].filter((n) => n >= 1 && n <= list.length).sort((a, b) => a - b);
  const lit = new Set(shown);
  const hits = new Map();
  arr(step?.lit?.hits).forEach(([n, start, end]) => {
    if (!hits.has(n)) hits.set(n, []);
    hits.get(n).push([start, end]);
  });
  const words = step?.run
    ? sentence(shown, list.length, hits.size > 0)
    : `${list.length} ${list.length === 1 ? 'line' : 'lines'} in the file`;

  return (
    <div className="min-w-0 space-y-2">
      {/* the sentence and the overview stay while the page scrolls */}
      <p data-cover className="sticky -top-2 z-10 -mt-2 bg-board pb-1 pt-2 font-bold text-ink" aria-live="polite">{words}</p>
      <div className="flex min-w-0 items-start gap-2">
        <div className="sticky top-9 flex w-8 flex-none flex-col gap-px rounded-md border border-line p-1" aria-hidden>
          {list.map((_, i) => (
            <span key={i} className={`block ${list.length > 120 ? 'h-px' : 'h-1'} ${lit.has(i + 1) ? 'w-full bg-now' : 'w-2/3 bg-frame'}`} />
          ))}
        </div>
        <figure className="panel m-0 min-w-0 flex-1 overflow-hidden">
          <figcaption className="flex items-center gap-1.5 border-b border-line bg-ghost px-3 py-1 font-mono text-sm font-bold text-ink">
            <FileText size={16} className="flex-none" aria-hidden /> <span className="min-w-0 wrap-anywhere">{nameOf(path)}</span>
          </figcaption>
          <div className="relative overflow-x-auto py-1 font-mono text-sm text-ink" tabIndex={0} role="group" aria-label={`Content of ${path}`}>
            {!list.length && <p className="m-0 px-3 text-muted">(empty file)</p>}
            {list.map((line, i) => {
              const n = i + 1;
              const on = lit.has(n);
              return (
                <div key={i} data-now={n === shown[0] ? 'change' : on && n === shown.at(-1) ? 'here' : undefined} className={`flex w-max min-w-full pr-3 ${on ? 'bg-now-soft' : ''}`}>
                  <span className="w-4 flex-none select-none text-center text-xs leading-6 text-now-ink" aria-hidden>{on && '▶'}</span>
                  <span className="mr-2 w-7 flex-none select-none text-right tabular-nums text-dim">{n}</span>
                  <span className="min-h-6 whitespace-pre">
                    {on && <span className="sr-only">shown: </span>}
                    {pieces(line, hits.get(n) ?? []).map((p, k) => (p.hit
                      ? <mark key={k} className="rounded-sm bg-board font-bold text-now-ink outline-2 outline-now">{p.text}</mark>
                      : p.text))}
                  </span>
                </div>
              );
            })}
          </div>
        </figure>
      </div>
    </div>
  );
}
