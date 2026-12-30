import { compare, lines } from './compare.js';
import { nameOf } from '../tree.js';
import Quiet from './Quiet.jsx';

const GONE = 'text-false line-through decoration-2';
const NEW = 'bg-now-soft font-bold text-now-ink underline decoration-2';

/** One side: numbered lines. rows: [{ content, tag?, now? }]. */
function Side({ title, rows, empty }) {
  return (
    <figure className="panel m-0 min-w-0 overflow-hidden">
      <figcaption className="border-b border-line bg-ghost px-3 py-1 text-sm font-bold text-ink">{title}</figcaption>
      <div className="relative overflow-x-auto py-1 font-mono text-sm text-ink" tabIndex={0} role="group" aria-label={title}>
        {!rows.length && <p className="m-0 px-3 font-sans text-muted">{empty}</p>}
        {rows.map((row, i) => (
          <div key={i} data-now={row.now ? 'change' : undefined} className="flex w-max min-w-full pr-3">
            <span className="mr-2 w-8 flex-none select-none text-right tabular-nums text-dim">{i + 1}</span>
            <span className="min-h-6 whitespace-pre">{row.content}</span>
            {row.tag && <span className="ml-3 select-none whitespace-nowrap font-sans text-muted">{row.tag}</span>}
          </div>
        ))}
      </div>
    </figure>
  );
}

const marked = (runs, Tag, className, word) => runs.map((r, i) => (r.changed
  ? <Tag key={i} className={className}><span className="sr-only">{word} </span>{r.text}</Tag>
  : r.text));

const plain = (text) => lines(text).map((content) => ({ content }));

function sides(was, is) {
  const d = compare(was, is);
  if (!d.related) return [plain(was), plain(is)];
  if (d.mode === 'tokens') {
    const first = d.after.findIndex((runs, i) => runs.some((r) => r.changed) || d.before[i].some((r) => r.changed));
    return [
      d.before.map((runs) => ({ content: marked(runs, 'del', GONE, 'removed') })),
      d.after.map((runs, i) => ({ content: marked(runs, 'ins', NEW, 'new'), now: i === first })),
    ];
  }
  const moved = d.after.findIndex((l, i) => l.was !== i + 1);
  const gone = d.before.findIndex((l) => l.gone);
  return [
    d.before.map((l, i) => ({
      content: l.gone ? <del className={GONE}><span className="sr-only">removed </span>{l.text}</del> : l.text,
      now: moved < 0 && i === gone,
    })),
    d.after.map((l, i) => ({
      content: l.was === null ? <ins className={NEW}><span className="sr-only">new </span>{l.text}</ins> : l.text,
      tag: l.was === null ? null : `was line ${l.was}`,
      now: i === moved,
    })),
  ];
}

/** The file before, and what came out of the command (or the file itself, when the command changed it). */
export default function ChangeView({ terminal, step, before, after }) {
  const path = terminal?.page;
  const was = before?.files?.[path];
  const now = after?.files?.[path];
  if (was === undefined && now === undefined) return <Quiet>There is no file to show.</Quiet>;

  const changed = was !== now;
  const result = changed ? now ?? '' : String(step?.out ?? '');
  // nothing on the screen says nothing about the file: it stays unmarked
  const [left, right] = changed || result ? sides(was ?? '', result) : [plain(was), []];

  return (
    <div className="@container min-w-0">
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Side title={`Before: ${nameOf(path)}`} rows={left} empty={was === undefined ? 'There was no file yet.' : '(empty file)'} />
        {(changed || step?.run) && (
          <Side
            title={changed ? 'The file now' : 'What came out'}
            rows={right}
            empty={!changed ? 'Nothing came out.' : now === undefined ? 'The file is gone.' : '(empty file)'}
          />
        )}
      </div>
    </div>
  );
}
