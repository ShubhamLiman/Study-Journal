import Quiet from './Quiet.jsx';

const SHOWN = 6;

function size(kb) {
  if (kb < 1024) return `${kb} KB`;
  const [n, unit] = kb < 1024 * 1024 ? [kb / 1024, 'MB'] : [kb / 1024 / 1024, 'GB'];
  return `${n < 10 ? Math.round(n * 10) / 10 : Math.round(n)} ${unit}`;
}

/** Compared as it is written, so a change too small to read is not marked. */
function changeOf(was, is) {
  if (was === undefined) return { note: 'new' };
  if (size(was) === size(is)) return {};
  return { note: is > was ? 'bigger' : 'smaller', was };
}

function blocksOf(now, old, run) {
  const words = new Set(String(run ?? '').split(/[\s/<>|;&"'=]+/));
  const sizes = new Map(old);
  const rows = now.map(([name, kb]) => ({ name, kb, lit: words.has(name), ...changeOf(sizes.get(name), kb) }));
  const names = new Set(now.map(([name]) => name));
  const gone = old.filter(([name]) => !names.has(name)).map(([name, kb]) => ({ name, kb, note: 'gone' }));
  const rest = rows.slice(SHOWN);
  if (!rest.length) return [...rows, ...gone];
  const others = {
    name: 'others', kb: rest.reduce((sum, r) => sum + r.kb, 0), count: rest.length,
    lit: rest.some((r) => r.lit), note: rest.some((r) => r.note) ? 'changed' : undefined,
  };
  return [...rows.slice(0, SHOWN), others, ...gone];
}

/** What fills a folder: one tall box, cut into blocks as big as what is in them. */
export default function DiskView({ terminal, step, before, after }) {
  const scene = after?.scene;
  if (!Array.isArray(scene?.parts)) return <Quiet>What fills the disk will show here.</Quiet>;
  const was = Array.isArray(before?.scene?.parts) ? before.scene : scene;
  const held = scene.held ?? 0;
  const heldWas = was.held ?? 0;
  const blocks = blocksOf(scene.parts, was.parts, step?.run);
  if (held > 0 || heldWas > 0) {
    const gone = held <= 0;
    blocks.push({
      name: 'deleted, but a program holds it open', held: true, kb: gone ? heldWas : held,
      ...(gone ? { note: 'gone' } : heldWas > 0 ? changeOf(heldWas, held) : { note: 'new' }),
    });
  }
  const total = scene.parts.reduce((sum, [, kb]) => sum + kb, 0) + held;
  const first = blocks.findIndex((b) => b.note);
  const folder = terminal?.folder;

  return (
    <div className="min-w-0 space-y-2">
      {folder && <h4 className="m-0 text-sm font-bold text-muted">What fills <code className="font-mono text-ink wrap-anywhere">{folder}</code></h4>}
      {blocks.length
        ? (
          <ul className="m-0 flex min-w-0 list-none flex-col gap-1 rounded-xl border-2 border-stroke p-1">
            {blocks.map((b, i) => {
              const gone = b.note === 'gone';
              const marked = b.note || b.lit;
              return (
                <li
                  key={`${b.held ? 'held' : 'part'}:${b.name}`}
                  data-now={i === first ? 'change' : marked ? 'here' : undefined}
                  // the extra height is this block's share of the whole box
                  style={{ minHeight: gone || !total ? undefined : `${2.5 + (10 * b.kb) / total}rem` }}
                  className={`flex min-w-0 flex-col justify-center rounded-lg border-2 px-2 py-1 ${gone || b.held ? 'border-dashed' : ''} ${marked ? 'border-now bg-now-soft' : 'border-stroke-dim bg-ghost'} ${b.held && !gone ? 'bg-[repeating-linear-gradient(45deg,var(--color-line)_0_6px,transparent_6px_12px)]' : ''}`}
                >
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className={`min-w-0 font-bold text-ink wrap-anywhere ${b.held ? 'text-sm' : 'font-mono'} ${gone ? 'line-through' : ''}`}>
                      {b.name}{b.count ? ` (${b.count})` : ''}
                    </span>
                    <span className={`font-mono font-bold text-ink ${gone ? 'line-through' : ''}`}>{size(b.kb)}</span>
                  </span>
                  {(b.note || b.lit) && (
                    <span className="text-sm font-bold text-now-ink">
                      {b.note}{b.was !== undefined && `, was ${size(b.was)}`}
                      {b.lit && `${b.note ? ', ' : ''}in this command`}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )
        : <p className="m-0 rounded-xl border-2 border-dashed border-line p-4 text-muted">Nothing fills this folder.</p>}
      <p className="m-0 font-bold text-ink">Total: {size(total)}</p>
    </div>
  );
}
