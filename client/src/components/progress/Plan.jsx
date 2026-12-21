import { useState } from 'react';
import { scrollToId } from '../PageParts.jsx';

const PH_STATE = {
  past: 'border-stroke-dim bg-ghost text-muted',
  now: 'border-now bg-now-soft text-now-ink',
  future: 'border-line bg-board text-ink',
};

function Timeline({ tl, hl, setHl }) {
  const todayStyle = tl.todayAlign === 'start'
    ? { left: `${tl.todayPct}%` }
    : tl.todayAlign === 'end'
      ? { left: `${tl.todayPct}%`, transform: 'translateX(-100%)' }
      : { left: `${tl.todayPct}%`, transform: 'translateX(-50%)' };
  return (
    <div className="panel overflow-x-auto p-5">
      <div className="relative min-w-[720px] pb-2">
        {/* rows are 24 / 28 / 68 / 30 / 44 px tall */}
        <div className="relative h-6">
          {tl.inRange && (
            <span className="absolute top-0 whitespace-nowrap rounded-md bg-now px-2 py-0.5 text-sm font-bold text-on-now" style={todayStyle}>{tl.todayText}</span>
          )}
        </div>
        <div className="relative h-7">
          <span className="absolute top-1 whitespace-nowrap text-sm font-bold text-ink" style={{ left: `calc(${tl.appPct}% + 4px)` }}>{tl.appText}</span>
          <span className="absolute right-0 top-1 whitespace-nowrap text-sm font-bold text-ink">{tl.endText}</span>
        </div>
        {/* above the vertical lines, so a line never crosses a phase name */}
        <div className="relative z-10 h-[68px]">
          {tl.phases.map((ph) => (
            <button
              key={ph.n}
              type="button"
              aria-label={ph.label}
              onClick={() => scrollToId(`phase-${ph.n}`)}
              onMouseEnter={() => setHl(ph.n)}
              onMouseLeave={() => setHl(null)}
              onFocus={() => setHl(ph.n)}
              onBlur={() => setHl(null)}
              className={`absolute inset-y-0 flex items-center gap-1.5 overflow-hidden rounded-lg border-2 px-1.5 text-left ${PH_STATE[ph.state]} ${hl === ph.n ? 'ring-2 ring-now' : ''} ${ph.wide ? 'px-2.5' : 'justify-center'}`}
              style={{ left: `calc(${ph.left}% + 1px)`, width: `calc(${ph.width}% - 2px)` }}
            >
              <span className="font-mono text-lg font-bold">{ph.n}</span>
              {ph.wide && (
                <span className="min-w-0 leading-tight">
                  <span className="block truncate font-bold">{ph.name}</span>
                  <span className="block text-sm">{ph.hours} h</span>
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="relative h-[30px]">
          {tl.ticks.map((t, i) => (
            <span
              key={i}
              className={`absolute top-1 whitespace-nowrap border-l border-stroke-dim pl-1 text-sm text-dim ${t.end ? '-translate-x-full border-l-0 border-r pl-0 pr-1' : ''}`}
              style={{ left: `${t.left}%` }}
            >{t.text || '\u00a0'}</span>
          ))}
        </div>
        <div className="relative h-11">
          {tl.checkpoints.map((c, i) => (
            <span key={i} className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-center text-sm leading-tight text-ink" style={{ left: `${c.left}%` }}>
              {c.date}<br /><span className="text-dim">{c.label}</span>
            </span>
          ))}
        </div>
        {/* vertical lines */}
        <div aria-hidden className="pointer-events-none absolute inset-0">
          {tl.inRange && <span className="absolute w-0.5 bg-now" style={{ left: `calc(${tl.todayPct}% - 1px)`, top: 20, height: 100 }} />}
          <span className="absolute w-0.5 bg-ink" style={{ left: `calc(${tl.appPct}% - 1px)`, top: 46, height: 74 }} />
          <span className="absolute w-0.5 bg-ink" style={{ left: 'calc(100% - 2px)', top: 46, height: 74 }} />
          {tl.checkpoints.map((c, i) => (
            <span key={i} className="absolute w-px border-l border-dashed border-stroke-dim" style={{ left: `${c.left}%`, top: 52, height: 100 }} />
          ))}
        </div>
      </div>
    </div>
  );
}

function PhaseList({ phases, hl, setHl }) {
  return (
    <ol className="space-y-3">
      {phases.map((ph) => (
        <li
          key={ph.n}
          id={`phase-${ph.n}`}
          onMouseEnter={() => setHl(ph.n)}
          onMouseLeave={() => setHl(null)}
          className={`panel grid gap-x-6 gap-y-2 p-5 md:grid-cols-[3rem_minmax(0,12rem)_1fr_1fr] ${ph.state === 'now' ? 'border-now' : ''} ${ph.state === 'past' ? 'opacity-80' : ''} ${hl === ph.n ? 'ring-2 ring-now' : ''}`}
        >
          <div className="font-mono text-3xl font-bold text-dim">{ph.n}</div>
          <div>
            <h3 className="flex flex-wrap items-center gap-2 text-lg font-bold text-ink">
              {ph.name}
              {ph.state === 'now' && <span className="rounded-full bg-now px-2.5 py-0.5 text-sm text-on-now">Now</span>}
            </h3>
            <div className="text-sm text-muted">{ph.dates}</div>
          </div>
          <p className="text-sm text-ink"><span className="mb-0.5 block font-bold text-muted">Focus</span>{ph.focus}</p>
          <p className="text-sm text-ink"><span className="mb-0.5 block font-bold text-muted">Done when</span>{ph.exit}</p>
        </li>
      ))}
    </ol>
  );
}

export default function Plan({ tl, phases }) {
  const [hl, setHl] = useState(null);
  return (
    <div className="space-y-5">
      {tl && <Timeline tl={tl} hl={hl} setHl={setHl} />}
      <PhaseList phases={phases} hl={hl} setHl={setHl} />
    </div>
  );
}
