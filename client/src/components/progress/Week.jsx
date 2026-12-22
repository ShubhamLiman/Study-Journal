import { Card } from './Parts.jsx';

const SERIES_BG = { dsa: 'bg-dsa', concepts: 'bg-eng', go: 'bg-go', rust: 'bg-rust' };
const SCALE = 18; // px per hour
const TICKS = [0, 2, 4, 6];

/** A typical week as stacked bars, one per day. */
export default function Week({ w }) {
  const plotH = 6 * SCALE;
  return (
    <Card title={w.title}>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink">
        {w.series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5"><i className={`block h-2.5 w-2.5 rounded-full ${SERIES_BG[s.key]}`} />{s.name}</span>
        ))}
      </div>
      {/* room above the plot inside the scroll box, which clips: the totals of 6 h bars and the 6h label */}
      <div className="mt-2 overflow-x-auto pt-8">
        <div className="min-w-[17rem]">
          <div className="flex">
            <div aria-hidden className="relative w-9 flex-none" style={{ height: plotH }}>
              {TICKS.map((h) => (
                <span key={h} className="absolute right-1 translate-y-1/2 text-xs tabular-nums text-dim" style={{ bottom: h * SCALE }}>{h}h</span>
              ))}
            </div>
            <div className="relative flex-1" style={{ height: plotH }}>
              {TICKS.map((h) => (
                <span key={h} aria-hidden className="absolute inset-x-0 border-t border-line" style={{ bottom: h * SCALE }} />
              ))}
              <div className="absolute inset-0 flex items-end justify-around gap-1 px-1 sm:gap-2 sm:px-2">
                {w.bars.map((b) => (
                  <div key={b.day} role="img" aria-label={b.label} title={b.label} className="relative flex w-full max-w-12 flex-col-reverse">
                    {b.parts.map((p, i) => (
                      <i key={i} className={`block w-full ${i > 0 ? 'border-b-2 border-board' : ''} ${SERIES_BG[p.key]}`} style={{ height: p.h * SCALE }} />
                    ))}
                    <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-bold tabular-nums text-ink">{b.total}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div aria-hidden className="ml-9 mt-1 flex justify-around gap-1 px-1 text-sm text-muted sm:gap-2 sm:px-2">
            {w.bars.map((b) => <span key={b.day} className="w-full max-w-12 text-center">{b.day}</span>)}
          </div>
        </div>
      </div>
      <p className="mt-4 text-sm text-muted">{w.summary}</p>
    </Card>
  );
}
