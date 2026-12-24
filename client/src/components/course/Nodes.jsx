// Structs that point to each other: a chain (each node has one arrow) or trees (each node has two). See "nodes" in
// README.md. The names of the boxes that point to a node stand above it. A place never changes while the program
// runs, so only the arrows move.
import { arr } from './Parts.jsx';

const LINE = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
const CHAR = 8.5; // px, one letter of the values
const PAD = 4;
const NAME_H = 16;

const bare = (v) => v.replace(/^"(.*)"$/, '$1');
const partsOf = (nodes) => arr(nodes?.chain ?? nodes?.tree);
const widest = (steps) => Math.max(1, ...steps.flatMap((s) => partsOf(s.nodes)).map((n) => bare(n[0]).length));
const tone = (now, open) => (now ? 'border-now bg-now-soft font-bold text-now-ink' : open ? 'border-now bg-board text-ink' : 'border-stroke-dim bg-board text-ink');

/** node number -> names of the boxes that point to it */
function namesOf(vars) {
  const at = {};
  for (const v of arr(vars)) if (v.node !== undefined) (at[v.node] ||= []).push(v.name);
  return at;
}

function Names({ names, x, bottom }) {
  if (!names) return null;
  return (
    <span className="absolute -translate-x-1/2 whitespace-nowrap text-center font-mono text-sm font-bold leading-4 text-now-ink" style={{ left: x, bottom }}>
      {names.map((n) => <span key={n} className="block">{n}</span>)}
    </span>
  );
}

const head = (x, y, turn) => {
  const [dx, dy] = { right: [-6, 4], left: [6, 4], up: [4, 6] }[turn];
  return turn === 'up' ? `M${x - dx} ${y + dy}L${x} ${y}L${x + dx} ${y + dy}` : `M${x + dx} ${y - dy}L${x} ${y}L${x + dx} ${y + dy}`;
};

/** A place for every node that comes up in the whole run: { row, col }. A new node stands beside one it is linked to. */
function chainPlaces(steps) {
  const at = [];
  const taken = (row, col) => at.some((p) => p && p.row === row && p.col === col);
  let rows = 0;
  for (const s of steps) {
    const nodes = partsOf(s.nodes);
    nodes.forEach((n, i) => {
      if (at[i]) return;
      const before = at[nodes.findIndex((m, j) => at[j] && m[1] === i)];
      const after = n[1] === null ? undefined : at[n[1]];
      if (before && !taken(before.row, before.col + 1)) at[i] = { row: before.row, col: before.col + 1 };
      else if (after && !taken(after.row, after.col - 1)) at[i] = { row: after.row, col: after.col - 1 };
      else at[i] = { row: rows++, col: 0 };
    });
  }
  const first = Math.min(0, ...at.map((p) => p.col));
  return at.map((p) => ({ row: p.row, col: p.col - first }));
}

function Chain({ steps, step, before }) {
  const places = chainPlaces(steps);
  const nodes = partsOf(step.nodes);
  const old = before && partsOf(before.nodes);
  const at = namesOf(step.vars);
  const many = Math.max(...places.map((p) => p.col)) > 3; // a long chain stands closer
  const w = Math.max(many ? 24 : 36, widest(steps) * CHAR + 16) + 14;
  const pitch = w + (many ? 18 : 26);
  const h = 36;
  // room for a long name above the first node
  const longest = Math.max(1, ...steps.flatMap((s) => arr(s.vars)).filter((v) => v.node !== undefined && places[v.node].col === 0).map((v) => v.name.length));
  const left = Math.max(PAD, (longest * CHAR) / 2 - (w - 14) / 2 + 2);
  const names = Math.max(1, ...steps.flatMap((s) => Object.values(namesOf(s.vars)).map((n) => n.length))) * NAME_H + 4;
  // an arrow that does not go to the next place runs below the row
  const far = (ns) => ns.some((n, i) => n[1] !== null && !(places[n[1]].row === places[i].row && places[n[1]].col === places[i].col + 1));
  const below = steps.some((s) => far(partsOf(s.nodes))) ? 30 : 4;
  const rowH = names + h + below;
  const x = (i) => left + places[i].col * pitch;
  const y = (i) => places[i].row * rowH + names;
  const width = left + PAD * 2 + Math.max(...places.map((p) => p.col)) * pitch + w;
  const height = (Math.max(...places.map((p) => p.row)) + 1) * rowH;
  const arrow = (i, to) => {
    const sx = x(i) + w - 7;
    const sy = y(i) + h / 2;
    if (places[to].row === places[i].row && places[to].col === places[i].col + 1) return `M${sx} ${sy}L${x(to) - 1} ${sy}${head(x(to) - 1, sy, 'right')}`;
    const tx = x(to) + (to === i ? 8 : (w - 14) / 2);
    const back = tx < sx;
    const low = y(i) + h + (back ? 12 : 22);
    const end = y(to) + h + 1;
    const c = back ? -5 : 5;
    return `M${sx} ${sy}L${sx} ${low - 5}Q${sx} ${low} ${sx + c} ${low}L${tx - c} ${low}Q${tx} ${low} ${tx} ${low - 5}L${tx} ${end}${head(tx, end, 'up')}`;
  };
  const words = nodes.map((n, i) => `${bare(n[0])}${at[i] ? ` (${at[i].join(', ')})` : ''} points to ${n[1] === null ? 'nil' : bare(nodes[n[1]][0])}`).join('; ');
  return (
    <div className="max-w-full overflow-x-auto">
      <div role="img" aria-label={words} className="relative" style={{ width, height }}>
        {nodes.map((n, i) => (
          <div key={i} className={`absolute flex rounded-lg border-2 font-mono text-sm ${tone(old && old[i]?.[0] !== n[0], at[i])}`} style={{ left: x(i), top: y(i), width: w, height: h }}>
            <span className="grid min-w-0 flex-1 place-items-center">{bare(n[0])}</span>
            <span className="relative w-3 flex-none border-l-2 border-inherit">
              {n[1] === null && <svg viewBox="0 0 10 10" className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden><path d="M0 10L10 0" stroke="currentColor" strokeWidth="1.5" /></svg>}
            </span>
          </div>
        ))}
        <svg width={width} height={height} className="absolute inset-0" aria-hidden>
          {nodes.map((n, i) => n[1] !== null && (
            <g key={`${i}-${n[1]}`} className={old && old[i]?.[1] !== n[1] ? 'text-now' : 'text-stroke'}>
              <circle cx={x(i) + w - 7} cy={y(i) + h / 2} r="2.5" fill="currentColor" />
              <path d={arrow(i, n[1])} {...LINE} />
            </g>
          ))}
        </svg>
        {nodes.map((_, i) => <Names key={i} names={at[i]} x={x(i) + (w - 14) / 2} bottom={height - y(i) + 2} />)}
      </div>
    </div>
  );
}

/** Every node has a column of its own: first the left side, then the node, then the right side. Two trees stand side by side. */
function treePlaces(nodes) {
  const at = [];
  let col = 0;
  const place = (i, level) => {
    if (i === null || at[i]) return;
    at[i] = {}; // a node is placed once, even in a circle
    place(nodes[i][1], level + 1);
    at[i] = { col: col++, level };
    place(nodes[i][2], level + 1);
  };
  nodes.forEach((_, i) => {
    if (nodes.some((n) => n[1] === i || n[2] === i)) return;
    if (col) col += 1;
    place(i, 0);
  });
  return at;
}

function Trees({ steps, step, before, open }) {
  const nodes = partsOf(step.nodes);
  const old = before && partsOf(before.nodes);
  const places = treePlaces(nodes);
  const at = namesOf(step.vars);
  const h = 32;
  const w = Math.max(h, widest(steps) * CHAR + 16);
  const pitch = Math.max(28, w * 0.62);
  const levelH = h + NAME_H + 14;
  const x = (i) => PAD + w / 2 + places[i].col * pitch;
  const y = (i) => places[i].level * levelH + NAME_H + 2;
  const width = PAD * 2 + w + Math.max(...places.map((p) => p.col)) * pitch;
  const height = Math.max(...places.map((p) => p.level)) * levelH + NAME_H + h + 6;
  const child = (i) => (i === null ? 'nil' : bare(nodes[i][0]));
  const words = nodes.map((n, i) => `${bare(n[0])}${at[i] ? ` (${at[i].join(', ')})` : ''}: left ${child(n[1])}, right ${child(n[2])}`).join('; ');
  return (
    <div className="max-w-full overflow-x-auto">
      <div role="img" aria-label={words} className="relative" style={{ width, height }}>
        <svg width={width} height={height} className="absolute inset-0" aria-hidden>
          {nodes.flatMap((n, i) => [1, 2].filter((k) => n[k] !== null).map((k) => (
            <path key={`${i}-${n[k]}`} d={`M${x(i)} ${y(i) + h}L${x(n[k])} ${y(n[k])}`} {...LINE} className={(old && old[i]?.[k] !== n[k]) || open.has(n[k]) ? 'text-now' : 'text-stroke'} />
          )))}
        </svg>
        {nodes.map((n, i) => (
          <div key={i} className={`absolute grid place-items-center rounded-full border-2 font-mono text-sm ${tone(at[i] || (old && old[i]?.[0] !== n[0]), open.has(i))}`} style={{ left: x(i) - w / 2, top: y(i), width: w, height: h }}>{bare(n[0])}</div>
        ))}
        {nodes.map((_, i) => at[i] && (
          <span key={i} className="absolute -translate-x-1/2 rounded bg-board px-0.5 font-mono text-sm font-bold leading-4 text-now-ink" style={{ left: x(i), bottom: height - y(i) + 1 }}>{at[i].join(', ')}</span>
        ))}
      </div>
    </div>
  );
}

/** steps: the whole run, step: the current one, before: the one before it (null: mark nothing new), open: node numbers of waiting calls */
export default function Nodes({ steps, step, before, open = new Set() }) {
  if (!partsOf(step.nodes).length) return null;
  return step.nodes.tree ? <Trees steps={steps} step={step} before={before} open={open} /> : <Chain steps={steps} step={step} before={before} />;
}
