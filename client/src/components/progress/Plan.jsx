import { useState } from 'react';
import { scrollToId } from '../PageParts.jsx';
import { Card } from './Parts.jsx';
import Project from './Project.jsx';
import Roadmap from './Roadmap.jsx';
import { OpenRow, toggled } from './Topics.jsx';
import Week from './Week.jsx';

const PH_STATE = {
  past: 'border-stroke-dim bg-ghost text-muted',
  now: 'border-now bg-now-soft text-now-ink',
  future: 'border-line bg-board text-ink',
};

function Timeline({ tl, hl, setHl, onPick }) {
  const todayStyle = tl.todayAlign === 'start'
    ? { left: `${tl.todayPct}%` }
    : tl.todayAlign === 'end'
      ? { left: `${tl.todayPct}%`, transform: 'translateX(-100%)' }
      : { left: `${tl.todayPct}%`, transform: 'translateX(-50%)' };
  return (
    <div className="overflow-x-auto">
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
              onClick={() => onPick(ph.n)}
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
          {tl.ticks.filter((t) => t.text).map((t, i) => (
            <span
              key={i}
              className={`absolute top-1 whitespace-nowrap border-l border-stroke-dim pl-1 text-sm text-dim ${t.end ? '-translate-x-full border-l-0 border-r pl-0 pr-1' : ''}`}
              style={{ left: `${t.left}%` }}
            >{t.text}</span>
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

function PhaseList({ phases, open, setOpen, hl, setHl }) {
  return (
    <ol className="divide-y divide-line">
      {phases.map((ph) => (
        <li
          key={ph.n}
          id={`phase-${ph.n}`}
          onMouseEnter={() => setHl(ph.n)}
          onMouseLeave={() => setHl(null)}
          className={hl === ph.n ? 'bg-ghost' : ''}
        >
          <OpenRow
            id={`phase-${ph.n}-detail`}
            open={open.has(ph.n)}
            onToggle={() => setOpen(toggled(open, ph.n))}
            detail={(
              <dl className="grid gap-x-6 gap-y-3 text-sm md:grid-cols-2">
                <div><dt className="font-bold text-muted">Focus</dt><dd className="text-ink wrap-anywhere">{ph.focus}</dd></div>
                <div><dt className="font-bold text-muted">Done when</dt><dd className="text-ink wrap-anywhere">{ph.exit}</dd></div>
              </dl>
            )}
          >
            <span className="w-5 flex-none font-mono font-bold text-dim">{ph.n}</span>
            <span className="flex min-w-0 flex-1 flex-col gap-x-4 sm:flex-row sm:items-center sm:justify-between">
              <span className="min-w-0">
                <span className={`font-bold wrap-anywhere ${ph.state === 'past' ? 'text-muted' : 'text-ink'}`}>{ph.name}</span>
                {ph.state === 'now' && <span className="ml-2 inline-block rounded-full bg-now px-2 py-0.5 text-xs font-bold text-on-now">Now</span>}
              </span>
              <span className="text-sm text-muted">{ph.dates}</span>
            </span>
          </OpenRow>
        </li>
      ))}
    </ol>
  );
}

export default function Plan({ data, tl, phases, week, lanes }) {
  const [hl, setHl] = useState(null);
  const [open, setOpen] = useState(() => new Set(phases.filter((p) => p.state === 'now').map((p) => p.n)));

  // a timeline button opens its phase, then scrolls once the detail is on the page
  const pick = (n) => {
    setOpen((o) => new Set(o).add(n));
    requestAnimationFrame(() => scrollToId(`phase-${n}`));
  };

  return (
    <div className="space-y-5">
      {tl && (
        <Card title="Timeline" sub="At a checkpoint, scope gets cut if the plan runs behind. The 1 March start date stays fixed.">
          <Timeline tl={tl} hl={hl} setHl={setHl} onPick={pick} />
        </Card>
      )}
      <Card title="Phases">
        <PhaseList phases={phases} open={open} setOpen={setOpen} hl={hl} setHl={setHl} />
      </Card>
      {(week || data.project) && (
        <div className="grid gap-5 lg:grid-cols-2">
          {week && <Week w={week} />}
          {data.project && <Project p={data.project} />}
        </div>
      )}
      <Roadmap lanes={lanes} />
    </div>
  );
}
