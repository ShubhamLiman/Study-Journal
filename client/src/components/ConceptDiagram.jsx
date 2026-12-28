import { AlertTriangle, ArrowDown, ArrowRight, ArrowUp, Check, ChevronRight } from 'lucide-react';
import { graphLayout, graphWords } from './goroutineHelpers.js';

// A still picture, one to three panels side by side. A panel is a timeline (default): time runs left to
// right, one row per goroutine or shared variable, in plain HTML and CSS grid so the text stays real text.
// Or a graph (boxes and arrows, SVG), a tree (who calls whom, plain HTML) or a cycle (steps that start again,
// on a row of its own). A broken diagram renders nothing.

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

const KINDS = ['graph', 'tree', 'cycle'];
const TREE_TONES = ['stop', 'bad'];
const CYCLE_TONES = { red: 'border-false text-false', green: 'border-true text-true', now: 'border-now text-now' };
const INDENT_REM = 1.125; // one level of a tree
const TREE_ROW_REM = 1.75;

// Read defensively: drop what cannot be drawn instead of crashing the page.
function cleanGraph(p) {
  const columns = isInt(p?.columns) ? Math.min(6, Math.max(1, p.columns)) : 3;
  const rows = isInt(p?.rows) ? Math.min(6, Math.max(1, p.rows)) : 3;
  const seen = new Set();
  const nodes = arr(p?.nodes)
    .filter((n) => str(n?.id) && str(n?.label) && isInt(n?.x) && isInt(n?.y) && n.x >= 1 && n.x <= columns && n.y >= 1 && n.y <= rows)
    .filter((n) => !seen.has(n.id) && seen.add(n.id))
    .slice(0, 10)
    .map((n) => ({ id: n.id, label: n.label, x: n.x, y: n.y, note: str(n.note) }));
  const pairs = new Set();
  const edges = arr(p?.edges)
    .filter((e) => seen.has(e?.from) && seen.has(e?.to) && e.from !== e.to)
    .filter((e) => !pairs.has(e.from + '>' + e.to) && pairs.add(e.from + '>' + e.to))
    .map((e) => ({ from: e.from, to: e.to, back: e.back === true, ...(typeof e.bend === 'number' && Number.isFinite(e.bend) ? { bend: e.bend } : {}) }));
  return { nodes, edges };
}

function cleanTree(p) {
  let prev = -1;
  const nodes = [];
  for (const n of arr(p?.nodes).slice(0, 16)) {
    if (!str(n?.label)) continue;
    // a node is at most one level deeper than the one before, and the first is the root
    const depth = Math.min(prev + 1, isInt(n?.depth) ? Math.max(0, n.depth) : 0);
    nodes.push({ depth, label: n.label, note: str(n.note), tone: TREE_TONES.includes(n.tone) ? n.tone : '' });
    prev = depth;
  }
  return { nodes };
}

function cleanCycle(p) {
  const steps = arr(p?.steps).filter((s) => str(s?.label)).slice(0, 4);
  return { steps: steps.map((s) => ({ label: s.label, text: str(s.text), tone: CYCLE_TONES[s.tone] ? s.tone : 'now' })) };
}

function cleanPanels(diagram) {
  return arr(diagram?.panels).slice(0, 3).map((p) => {
    const kind = KINDS.includes(p?.kind) ? p.kind : 'timeline';
    const head = { kind, title: str(p?.title), bad: p?.tone === 'bad', time: p?.time !== false, plain: (kind === 'graph' || kind === 'cycle') && p?.tone === 'plain', result: str(p?.result) };
    if (kind === 'graph') return { ...head, ...cleanGraph(p) };
    if (kind === 'tree') return { ...head, ...cleanTree(p) };
    if (kind === 'cycle') return { ...head, ...cleanCycle(p) };
    const columns = isInt(p?.columns) ? Math.min(12, Math.max(2, p.columns)) : 6;
    const rows = arr(p?.rows).map((r) => ({
      label: str(r?.label),
      value: r?.kind === 'value',
      blocks: arr(r?.blocks)
        .filter((b) => isInt(b?.from) && isInt(b?.to) && b.from >= 1 && b.to >= b.from && b.to <= columns)
        .map((b) => ({ from: b.from, to: b.to, text: str(b.text), tone: TONE_WORDS[b.tone] ? b.tone : '' })),
    }));
    return { ...head, columns, rows };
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

// The frame every kind shares: icon and title on top, the result at the bottom.
function Frame({ p, index, children }) {
  const Icon = p.bad ? AlertTriangle : Check;
  const tone = p.bad ? 'text-false' : 'text-true';
  return (
    <figure className={`panel m-0 flex min-w-0 flex-col p-4 ${p.kind === 'cycle' ? 'col-span-full' : ''}`} data-panel={index + 1} data-kind={p.kind} data-tone={p.bad ? 'bad' : p.plain ? 'plain' : 'good'}>
      <figcaption className="mb-3 flex items-center gap-2">
        {!p.plain && <Icon size={20} className={`flex-none ${tone}`} aria-hidden />}
        <span className="font-hand text-xl font-bold leading-tight text-ink">{p.title}</span>
        {p.result && <span className="sr-only">. Result: {p.result}</span>}
      </figcaption>
      {children}
      {p.result && (
        <p className={`mt-auto text-base font-bold ${p.kind === 'cycle' ? 'pt-1 text-center' : 'pt-3'} ${p.plain ? 'text-ink' : tone}`} aria-hidden>
          {p.result}
        </p>
      )}
    </figure>
  );
}

function Timeline({ p }) {
  const width = (col) => `${LABEL_REM + p.columns * col}rem`;
  const label = describe(p.rows);
  return (
    // scrolls sideways on its own when the panel is narrower than the columns need
    <div className="overflow-x-auto pb-1" tabIndex={0} role="group" aria-label={`${p.title}: timeline, scrolls sideways if it does not fit`}>
      <div
        role="img"
        aria-label={label}
        style={{ '--w': width(COL_MIN_REM), '--w-stacked': width(COL_MIN_STACKED_REM) }}
        className="min-w-(--w-stacked) space-y-1.5 xl:min-w-(--w)"
      >
        {p.rows.map((r, i) => <Row key={i} row={r} columns={p.columns} />)}
        {p.time && <TimeArrow />}
      </div>
    </div>
  );
}

// Boxes and arrows. A link back is dashed as well as red, and the key says so in words.
function Graph({ p }) {
  const { boxes, lines, viewBox } = graphLayout(p);
  const [x, y, w, h] = viewBox;
  return (
    <div>
      <svg
        viewBox={`${x} ${y} ${w} ${h}`}
        role="img"
        aria-label={graphWords(p.nodes, p.edges)}
        className="mx-auto block h-auto w-full"
        style={{ maxWidth: `${Math.round(w * 1.15)}px` }}
      >
        {lines.map((l, i) => (
          <g key={i} data-edge={`${l.from}>${l.to}`} className={l.back ? 'stroke-false text-false' : 'stroke-stroke text-stroke'}>
            <path d={l.d} fill="none" strokeWidth={1.6} strokeLinecap="round" strokeDasharray={l.back ? '5 4' : undefined} />
            <polygon points={l.head} className={l.back ? 'fill-false' : 'fill-stroke'} strokeWidth={1} strokeLinejoin="round" />
          </g>
        ))}
        {boxes.map((n) => (
          <g key={n.id} data-node={n.id}>
            <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={9} className="fill-board stroke-stroke" strokeWidth={1.6} strokeDasharray={n.dashed ? '4 3' : undefined} />
            <text x={n.cx} y={n.note ? n.cy - 8 : n.cy} textAnchor="middle" dominantBaseline="central" fontSize={n.fs} className="fill-ink font-mono font-bold">{n.label}</text>
            {n.note && <text x={n.cx} y={n.cy + 10} textAnchor="middle" dominantBaseline="central" fontSize={n.nfs} className="fill-muted font-sans">{n.note}</text>}
          </g>
        ))}
      </svg>
      {lines.some((l) => l.back) && (
        <p className="mt-1 flex items-center gap-2 text-sm text-muted" aria-hidden>
          <svg width="28" height="8" className="flex-none"><line x1="1" y1="4" x2="27" y2="4" strokeWidth="1.6" strokeDasharray="5 4" className="stroke-false" /></svg>
          dashed red: a link back
        </p>
      )}
    </div>
  );
}

// "Crawl / calls Crawl /pkg/": who calls whom, in call order, like a file tree.
const hasLater = (nodes, i, level) => {
  for (let j = i + 1; j < nodes.length; j++) {
    if (nodes[j].depth < level) return false;
    if (nodes[j].depth === level) return true;
  }
  return false;
};

function TreeRow({ nodes, i }) {
  const n = nodes[i];
  const bad = n.tone === 'bad';
  const stop = n.tone === 'stop';
  return (
    <li className="flex items-center whitespace-nowrap" style={{ height: `${TREE_ROW_REM}rem` }} title={`${n.label} ${n.note}`}>
      {Array.from({ length: n.depth }, (_, k) => {
        const level = k + 1;
        const later = hasLater(nodes, i, level);
        const elbow = level === n.depth;
        return (
          <span key={level} className="relative h-full flex-none" style={{ width: `${INDENT_REM}rem` }} aria-hidden>
            {(elbow || later) && (
              <span className="absolute left-2 top-0 w-px bg-stroke-dim" style={{ height: elbow && !later ? '50%' : '100%' }} />
            )}
            {elbow && <span className="absolute left-2 right-0.5 top-1/2 h-px bg-stroke-dim" />}
          </span>
        );
      })}
      <span className={`flex-none font-mono text-sm ${bad ? 'font-bold text-false' : stop ? 'text-muted' : 'font-bold text-ink'}`}>{n.label}</span>
      {n.note && <span className={`ml-2 min-w-0 truncate text-sm ${bad ? 'font-bold text-false' : 'text-muted'}`}>{n.note}</span>}
    </li>
  );
}

function treeWords(nodes) {
  return nodes
    .map((n, i) => {
      let parent = '';
      for (let j = i - 1; j >= 0; j--) if (nodes[j].depth < n.depth) { parent = nodes[j].label; break; }
      return `${n.label}${parent ? `, called by ${parent}` : ''}${n.note ? `: ${n.note}` : ''}.`;
    })
    .join(' ');
}

function Tree({ p }) {
  return (
    <ul role="img" aria-label={treeWords(p.nodes)} className="m-0 list-none p-0">
      {p.nodes.map((_, i) => <TreeRow key={i} nodes={p.nodes} i={i} />)}
    </ul>
  );
}

// Steps that start again from the first one. The way back is drawn under the boxes; on a narrow screen the
// boxes stand under each other and the result line says it in words.
function Cycle({ p }) {
  const n = p.steps.length;
  return (
    <div className="mx-auto w-full max-w-4xl">
      <ol className="m-0 flex list-none flex-col items-stretch gap-2 p-0 md:flex-row md:gap-3">
        {p.steps.map((s, i) => (
          <li key={i} className="contents">
            <div className={`hand flex min-w-0 flex-1 flex-col items-center bg-board px-4 py-3 text-center ${CYCLE_TONES[s.tone]}`}>
              <span className="font-hand text-2xl font-bold leading-tight">{s.label}</span>
              {s.text && <span className="mt-1 leading-snug text-ink">{s.text}</span>}
            </div>
            {i < n - 1 && (
              <span className="flex flex-none items-center justify-center text-stroke" aria-hidden>
                <ArrowRight size={26} className="hidden md:block" />
                <ArrowDown size={22} className="md:hidden" />
              </span>
            )}
          </li>
        ))}
      </ol>
      {n > 1 && (
        <div className="relative hidden h-9 md:block" aria-hidden style={{ marginInline: `${50 / n}%` }}>
          <div className="absolute inset-x-0 bottom-2 top-1 rounded-b-2xl border-x-2 border-b-2 border-dashed border-stroke-dim" />
          <ArrowUp size={22} className="absolute -left-2.5 -top-1 bg-board text-stroke-dim" />
        </div>
      )}
    </div>
  );
}

function Panel({ p, index }) {
  return (
    <Frame p={p} index={index}>
      {p.kind === 'graph' ? <Graph p={p} /> : p.kind === 'tree' ? <Tree p={p} /> : p.kind === 'cycle' ? <Cycle p={p} /> : <Timeline p={p} />}
    </Frame>
  );
}

const drawable = (p) => (p.kind === 'timeline' ? p.rows : p.kind === 'cycle' ? p.steps : p.nodes).length > 0;

export default function ConceptDiagram({ diagram }) {
  let panels = [];
  try { panels = cleanPanels(diagram).filter(drawable); } catch { panels = []; }
  if (!panels.length) return null;
  const beside = panels.filter((p) => p.kind !== 'cycle').length; // a cycle takes the whole row
  return (
    <div className={`grid items-stretch gap-5 ${beside === 2 ? 'xl:grid-cols-2' : beside > 2 ? 'xl:grid-cols-3' : ''}`} data-diagram>
      {panels.map((p, i) => <Panel key={i} p={p} index={i} />)}
    </div>
  );
}
