// The boxes of one moment: a value, a list or a text with a cell for each piece, the pairs of a map, the fields of
// a struct, a list of structs as a table, or a pointer as an arrow to another box.
import { arr } from './Parts.jsx';

const LABEL = 'rounded bg-board px-1.5 font-mono text-sm font-bold leading-6 text-ink';

// blue and filled: new or changed in this step. Blue border: the line looks at it.
const cellTone = (changed, looked) =>
  changed ? 'changed border-now bg-now-soft font-bold text-now-ink' : looked ? 'border-now bg-board text-ink' : 'border-stroke-dim bg-board text-ink';

function Labelled({ name, children }) {
  return (
    <li className="flex max-w-full flex-col">
      {/* the label sits on the top edge, and a long one makes the box wider */}
      <span className={`relative z-10 mx-3 -mb-3 self-start ${LABEL}`}>{name}</span>
      {children}
    </li>
  );
}

function ValueBox({ v, old, fresh }) {
  const now = fresh || old?.value !== v.value;
  return (
    <Labelled name={v.name}>
      <div key={v.value} className={`hand min-w-24 px-4 pb-1.5 pt-3.5 text-center ${now ? 'changed border-now bg-now-soft' : 'border-stroke-dim'}`}>
        <div className={`break-words font-mono text-lg [overflow-wrap:anywhere] ${now ? 'font-bold text-now-ink' : 'text-ink'}`}>{v.value}</div>
        {v.type && <div className={`text-xs ${now ? 'text-muted' : 'text-dim'}`}>{v.type}</div>}
      </div>
    </Labelled>
  );
}

function EmptyBox({ name, now }) {
  return (
    <Labelled name={name}>
      <div className={`hand min-w-24 px-4 pb-1.5 pt-3.5 text-center ${now ? 'changed border-now bg-now-soft' : 'border-stroke-dim'}`}>
        <div className={`text-lg italic ${now ? 'text-now-ink' : 'text-muted'}`}>empty</div>
      </div>
    </Labelled>
  );
}

/** A part of a list: a bracket under the cells it looks at, with positions of its own. */
function Part({ p, row, now }) {
  const from = p.part.from + 1;
  const tone = now ? 'border-now text-now-ink' : 'border-stroke-dim text-ink';
  return (
    <>
      <div style={{ gridColumn: `${from} / span ${p.items.length}`, gridRow: row }} className={`mt-1 h-2.5 rounded-b-lg border-2 border-t-0 ${tone}`} aria-hidden />
      {p.items.map((_, i) => (
        <span key={i} style={{ gridColumn: from + i, gridRow: row + 1 }} className="text-center font-mono text-xs leading-5 text-muted" aria-hidden>{i}</span>
      ))}
      <div style={{ gridColumn: `${from} / span ${p.items.length}`, gridRow: row + 2 }} className={`text-center font-mono text-sm font-bold leading-6 ${now ? 'text-now-ink' : 'text-ink'}`}>{p.name}</div>
    </>
  );
}

/** A list, or a text letter by letter: one cell for each piece, its position below it. */
function CellsBox({ v, old, fresh, parts, isNew, markers }) {
  const pieces = v.items ?? v.letters;
  const before = old?.items ?? old?.letters ?? [];
  if (!pieces.length) return <EmptyBox name={v.name} now={fresh || before.length > 0} />;
  // parts that do not touch share a row
  const rows = [];
  const tall = !parts.length && pieces.some((x) => x.length > 12); // long values stand below each other
  const at = (i, row) => (tall ? { gridColumn: 3 - row, gridRow: i + 1 } : { gridColumn: i + 1, gridRow: row });
  for (const p of parts) {
    const free = rows.find((r) => r.every((q) => q.part.from + q.items.length <= p.part.from || p.part.from + p.items.length <= q.part.from));
    if (free) free.push(p);
    else rows.push([p]);
  }
  return (
    <li className="max-w-full">
      <span className={`-ml-1.5 ${LABEL}`}>{v.name}</span>
      <div className={tall ? "" : "-m-1 overflow-x-auto p-1"}>
        <div className={`inline-grid ${tall ? 'items-center gap-x-2 gap-y-1' : 'gap-x-0.5'}`} style={{ gridTemplateColumns: `repeat(${tall ? 2 : pieces.length}, ${tall ? 'auto' : 'max-content'})` }}>
          {pieces.map((x, i) => {
            const changed = fresh || before[i] !== x;
            return (
              <div
                key={`${i}=${x}`}
                style={at(i, 1)}
                className={`grid h-10 min-w-9 place-items-center whitespace-pre rounded-lg border-2 px-1 font-mono text-[13px] sm:px-1.5 sm:text-base ${cellTone(changed, arr(v.look).includes(i))}`}
              >
                {x}
              </div>
            );
          })}
          {pieces.map((_, i) => (
            <span key={i} style={at(i, 2)} className={`text-center font-mono text-xs leading-5 ${arr(v.look).includes(i) ? 'font-bold text-now-ink' : 'text-muted'}`}>{i}</span>
          ))}
          {/* the names of the boxes that hold a position in this list */}
          {!tall && markers.length > 0 && pieces.map((_, i) => (
            <span key={i} style={at(i, 3)} className="min-h-6 px-0.5 text-center font-mono text-sm font-bold leading-6 text-now-ink">
              {markers.filter((m) => m.value === String(i)).map((m) => m.name).join(', ')}
            </span>
          ))}
          {rows.flatMap((r, j) => r.map((p) => <Part key={p.name} p={p} row={(markers.length ? 4 : 3) + 3 * j} now={isNew(p.name)} />))}
        </div>
      </div>
    </li>
  );
}

/** A pointer: an arrow to the box it goes to. */
function PointerBox({ v, old, fresh }) {
  const now = fresh || old?.to?.name !== v.to.name || old?.to?.in !== v.to.in;
  return (
    <Labelled name={v.name}>
      <div className={`hand min-w-24 px-4 pb-1.5 pt-3.5 text-center ${now ? 'changed border-now bg-now-soft' : 'border-stroke-dim'}`}>
        <div className={`font-mono text-lg ${now ? 'font-bold text-now-ink' : 'text-ink'}`}><span className="sr-only">points to </span><span aria-hidden>→ </span>{v.to.name}</div>
        {v.to.in && <div className={`text-xs ${now ? 'text-muted' : 'text-dim'}`}>in {v.to.in}</div>}
      </div>
    </Labelled>
  );
}

/** A list of structs: a row for each one with its position, a column for each field. */
function RowsBox({ v, old, fresh }) {
  if (!v.rows.length) return <EmptyBox name={v.name} now={fresh || arr(old?.rows).length > 0} />;
  return (
    <li className="max-w-full">
      <span className={`-ml-1.5 ${LABEL}`}>{v.name}</span>
      <div className="-m-1 overflow-x-auto p-1">
        <table className="border-separate border-spacing-0.5 font-mono text-[13px] sm:text-[15px]">
          <thead>
            <tr>
              <td />
              {v.columns.map((c) => <th key={c} scope="col" className="px-2 text-left text-xs font-normal text-muted">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {v.rows.map((row, i) => {
              const looked = arr(v.look).includes(i);
              return (
                <tr key={i}>
                  <th scope="row" className={`pr-1.5 text-xs ${looked ? 'font-bold text-now-ink' : 'font-normal text-muted'}`}>{i}</th>
                  {row.map((x, j) => (
                    <td key={`${j}=${x}`} className={`whitespace-pre rounded-lg border-2 px-2 py-1 ${cellTone(fresh || old?.rows?.[i]?.[j] !== x, looked)}`}>{x}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </li>
  );
}

/** A map: a row for each key and its value. A struct looks the same, with the names of its fields. */
function PairsBox({ v, old, fresh }) {
  const pairs = v.pairs ?? v.fields;
  const before = new Map(arr(old?.pairs ?? old?.fields));
  if (!pairs.length) return <EmptyBox name={v.name} now={fresh || before.size > 0} />;
  return (
    <li className="max-w-full">
      <span className={`-ml-1.5 ${LABEL}`}>{v.name}</span>
      <ul className="grid grid-cols-[auto_auto] gap-y-1">
        {pairs.map(([key, value]) => (
          <li
            key={`${key}=${value}`}
            className={`col-span-2 grid grid-cols-subgrid items-center rounded-lg border-2 font-mono text-[13px] sm:text-base ${cellTone(fresh || before.get(key) !== value, arr(v.look).includes(key))}`}
          >
            <span className={`break-words px-2.5 py-1 [overflow-wrap:anywhere] ${v.fields ? 'text-sm font-normal text-muted' : ''}`}>{key}</span>
            <span className="border-l-2 border-inherit px-3 py-1 text-center">{value}</span>
          </li>
        ))}
      </ul>
    </li>
  );
}

/** before = the boxes of the step before (null: mark nothing); what is new or has changed is marked. markers: names. */
export default function Boxes({ vars, before, markers }) {
  if (!vars.length) return <p className="pt-3 text-sm text-muted">No boxes right now.</p>;
  const oldOf = (name) => before?.find((b) => b.name === name);
  const isNew = (name) => before !== null && !oldOf(name);
  const isPart = (v) => v.part && vars.some((w) => w.name === v.part.of);
  // cells and maps take a row of their own when there is not enough room
  return (
    <ul className="flex flex-wrap items-start gap-x-4 gap-y-3">
      {vars.filter((v) => !isPart(v)).map((v) => {
        const same = before === null ? { old: v, fresh: false } : { old: oldOf(v.name), fresh: isNew(v.name) };
        if (v.to) return <PointerBox key={v.name} v={v} {...same} />;
        if (v.rows) return <RowsBox key={v.name} v={v} {...same} />;
        if (v.pairs || v.fields) return <PairsBox key={v.name} v={v} {...same} />;
        if (v.items || v.letters) return <CellsBox key={v.name} v={v} {...same} markers={vars.filter((m) => arr(markers).includes(m.name))} parts={vars.filter((p) => p.part?.of === v.name)} isNew={isNew} />;
        return <ValueBox key={v.name} v={v} {...same} />;
      })}
    </ul>
  );
}
