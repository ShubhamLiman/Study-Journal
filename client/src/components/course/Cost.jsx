// How many steps each way takes as the list grows: a text and a table. A wide table scrolls inside its own box.
import MiniMarkdown, { InlineText } from '../MiniMarkdown.jsx';
import { arr } from './Parts.jsx';

const HEAD = 'px-3 py-2 align-bottom font-bold sm:px-4';
const CELL = 'whitespace-nowrap px-3 py-3 font-mono tabular-nums text-ink sm:px-4';

export default function Cost({ cost, when }) {
  const sizes = arr(cost.sizes);
  const rows = arr(cost.rows);
  const hasTime = rows.some((r) => r.time);
  const hasMemory = rows.some((r) => r.memory);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-2">
        <MiniMarkdown text={cost.text} className="max-w-[65ch] text-lg" />
        {when && (
          <div className="panel p-5">
            <h3 className="mb-2 text-base font-bold text-ink">When to think of it</h3>
            <MiniMarkdown text={when} />
          </div>
        )}
      </div>
      <div role="region" tabIndex={0} aria-label="Table of steps, scrolls sideways on a small screen" className="panel max-w-4xl overflow-x-auto">
        <table className="w-full border-collapse text-left text-[15px]">
          <colgroup><col /></colgroup>
          <colgroup span={sizes.length} />
          {hasTime && <colgroup><col /></colgroup>}
          {hasMemory && <colgroup><col /></colgroup>}
          <thead className="text-sm text-muted">
            <tr>
              <th scope="col" rowSpan={2} className={HEAD}>Way</th>
              <th scope="colgroup" colSpan={sizes.length} className={`${HEAD} border-b border-line`}>Steps for a list with</th>
              {hasTime && <th scope="col" rowSpan={2} className={HEAD}>Time</th>}
              {hasMemory && <th scope="col" rowSpan={2} className={HEAD}>Extra memory</th>}
            </tr>
            <tr>
              {sizes.map((n, i) => <th key={i} scope="col" className={`${HEAD} whitespace-nowrap text-right`}>{n} values</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-line">
                <th scope="row" className="min-w-32 px-3 py-3 font-bold text-ink sm:px-4"><InlineText text={r.name} /></th>
                {sizes.map((_, j) => <td key={j} className={`${CELL} text-right`}>{r.counts?.[j]}</td>)}
                {hasTime && <td className={CELL}>{r.time}</td>}
                {hasMemory && <td className={CELL}>{r.memory}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
