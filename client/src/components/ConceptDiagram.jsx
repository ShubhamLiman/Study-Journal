import { AlertTriangle, Check, ChevronRight } from 'lucide-react';

// A still timeline: time runs left to right, one row per goroutine or shared variable.
// Plain HTML and CSS grid (not SVG) so the text stays real text. A broken diagram renders nothing.

const arr = (v) => (Array.isArray(v) ? v : []);
const isInt = (n) => Number.isInteger(n);
const str = (v) => (typeof v === 'string' ? v : '');

const LABEL_REM = 5.125; // the label column, wide enough for "fibonacci"
// A column must fit words such as "deadlock". Two panels side by side leave no more than 4.25rem;
// below that width the panels are stacked (or scroll on a phone), so there is room for longer words.
const COL_MIN_REM = 4.25;
const COL_MIN_STACKED_REM = 5;
const ROW_REM = 2.75;

const TONE_WORDS = { hold: 'holds the lock', pass: 'handed over', wait: 'waits', bad: 'goes wrong' };

// Read defensively: drop what cannot be drawn instead of crashing the page.
function cleanPanels(diagram) {
  return arr(diagram?.panels).slice(0, 2).map((p) => {
    const columns = isInt(p?.columns) ? Math.min(12, Math.max(2, p.columns)) : 6;
    const rows = arr(p?.rows).map((r) => ({
      label: str(r?.label),
      value: r?.kind === 'value',
      blocks: arr(r?.blocks)
        .filter((b) => isInt(b?.from) && isInt(b?.to) && b.from >= 1 && b.to >= b.from && b.to <= columns)
        .map((b) => ({ from: b.from, to: b.to, text: str(b.text), tone: TONE_WORDS[b.tone] ? b.tone : '' })),
    }));
    return { title: str(p?.title), bad: p?.tone === 'bad', columns, result: str(p?.result), rows };
  });
}

// "inc A: read 0, add 1, write 1. count: 0, then 1, then 2."
function describe(rows) {
  return rows
    .map((r) => {
      const parts = r.blocks.map((b) => `${b.text}${b.tone ? ` (${TONE_WORDS[b.tone]})` : ''}`);
      return `${r.label}: ${r.value ? parts.join(', then ') : parts.join(', ')}.`;
    })
    .join(' ');
}

function blockClass(tone) {
  if (tone === 'hold' || tone === 'pass') return 'border-solid border-now bg-now-soft text-now-ink';
  if (tone === 'wait') return 'border-dashed border-wait bg-board text-wait';
  if (tone === 'bad') return 'border-solid border-false bg-board text-false border-[3px]';
  return 'border-solid border-stroke bg-board text-ink';
}

function Block({ b }) {
  const words = b.tone ? `${b.text} (${TONE_WORDS[b.tone]})` : b.text;
  return (
    <div
      title={words}
      className={`hand relative z-10 my-auto flex h-9 min-w-0 items-center justify-center px-1 ${blockClass(b.tone)}`}
      style={{ gridColumn: `${b.from + 1} / ${b.to + 2}` }}
    >
      <span className="truncate whitespace-nowrap font-hand text-sm font-bold leading-none">{b.text}</span>
    </div>
  );
}

// The variable over time: flat segments that touch, a bar where the value changes.
function Segment({ b }) {
  return (
    <div
      title={b.text}
      className={`flex h-9 min-w-0 items-center justify-center border-l-2 bg-ghost px-1 ${b.tone === 'bad' ? 'border-false text-false' : 'border-stroke text-ink'}`}
      style={{ gridColumn: `${b.from + 1} / ${b.to + 2}`, alignSelf: 'center' }}
    >
      <span className="truncate whitespace-nowrap font-mono text-sm font-bold">{b.text}</span>
    </div>
  );
}

function Row({ row, columns }) {
  return (
    <div
      className="relative grid items-center"
      style={{ gridTemplateColumns: `${LABEL_REM}rem repeat(${columns}, minmax(0, 1fr))`, height: `${ROW_REM}rem` }}
    >
      <div
        title={row.label}
        className={`truncate pr-2 text-ink ${row.value ? 'font-mono text-sm font-bold' : 'font-hand text-lg font-bold leading-none'}`}
        style={{ gridColumn: 1 }}
      >
        {row.label}
      </div>
      {!row.value && (
        // the goroutine's life, behind its blocks
        <div className="pointer-events-none absolute right-0 top-1/2 border-t-2 border-line" style={{ left: `${LABEL_REM}rem` }} aria-hidden />
      )}
      {row.blocks.map((b, i) => (row.value ? <Segment key={i} b={b} /> : <Block key={i} b={b} />))}
    </div>
  );
}

function TimeArrow() {
  return (
    <div className="grid items-center" style={{ gridTemplateColumns: `${LABEL_REM}rem 1fr` }} aria-hidden>
      <span />
      <span className="flex items-center gap-1">
        <span className="h-px flex-1 bg-stroke-dim" />
        <ChevronRight size={14} className="-ml-4 flex-none text-stroke-dim" />
        <span className="font-hand text-sm leading-none text-muted">time</span>
      </span>
    </div>
  );
}

function Panel({ p, index }) {
  const Icon = p.bad ? AlertTriangle : Check;
  const tone = p.bad ? 'text-false' : 'text-true';
  const width = (col) => `${LABEL_REM + p.columns * col}rem`;
  const label = describe(p.rows);
  return (
    <figure className="panel m-0 flex min-w-0 flex-col p-4" data-panel={index + 1} data-tone={p.bad ? 'bad' : 'good'}>
      <figcaption className="mb-3 flex items-center gap-2">
        <Icon size={20} className={`flex-none ${tone}`} aria-hidden />
        <span className="font-hand text-xl font-bold leading-tight text-ink">{p.title}</span>
        {p.result && <span className="sr-only">. Result: {p.result}</span>}
      </figcaption>
      {/* scrolls sideways on its own when the panel is narrower than the columns need */}
      <div className="overflow-x-auto pb-1" tabIndex={0} role="group" aria-label={`${p.title}: timeline, scrolls sideways if it does not fit`}>
        <div
          role="img"
          aria-label={label}
          style={{ '--w': width(COL_MIN_REM), '--w-stacked': width(COL_MIN_STACKED_REM) }}
          className="min-w-(--w-stacked) space-y-1.5 xl:min-w-(--w)"
        >
          {p.rows.map((r, i) => <Row key={i} row={r} columns={p.columns} />)}
          <TimeArrow />
        </div>
      </div>
      {p.result && (
        <p className={`mt-auto pt-3 text-base font-bold ${tone}`} aria-hidden>
          {p.result}
        </p>
      )}
    </figure>
  );
}

export default function ConceptDiagram({ diagram }) {
  let panels = [];
  try { panels = cleanPanels(diagram).filter((p) => p.rows.length > 0); } catch { panels = []; }
  if (!panels.length) return null;
  return (
    <div className={`grid items-stretch gap-5 ${panels.length > 1 ? 'xl:grid-cols-2' : ''}`} data-diagram>
      {panels.map((p, i) => <Panel key={i} p={p} index={i} />)}
    </div>
  );
}
