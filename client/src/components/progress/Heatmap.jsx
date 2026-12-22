import { useMemo, useRef, useState } from 'react';
import { HEAT_STEPS, computeConsistency, computeHeatmap, dayDetail } from '../../dashboardCalc.js';
import { progressTabHref } from '../../router.js';
import { Card } from './Parts.jsx';
import { Tip, useTip } from './Tip.jsx';

// whole class names, so Tailwind can see them
const LEVEL_BG = ['', 'bg-heat-1', 'bg-heat-2', 'bg-heat-3', 'bg-heat-4'];
const HATCH = 'bg-[repeating-linear-gradient(135deg,var(--color-heat-2)_0_2px,var(--color-board)_2px_5px)] border border-heat-2';
const fill = (c) => (c.state === 'timed' ? LEVEL_BG[c.level] : c.state === 'untimed' ? HATCH : 'bg-line');
const DAYS = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'];
const STEP = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 };

function Grid({ map, picked, onPick }) {
  const { tip, bind } = useTip();
  const box = useRef(null);
  const flat = map.weeks.flatMap((w) => w.cells);
  const open = (c) => c && c.state !== 'future' && c.state !== 'outside';
  const onKeyDown = (e) => {
    const step = STEP[e.key];
    if (!step) return;
    e.preventDefault();
    const next = flat[flat.findIndex((c) => c.date === picked) + step];
    if (!open(next)) return;
    onPick(next.date);
    box.current?.querySelector(`[data-date="${next.date}"]`)?.focus();
  };
  const cols = { gridTemplateColumns: `2.25rem repeat(${map.weeks.length}, minmax(11px, 1fr))`, maxWidth: `${2.25 + map.weeks.length * 2.2}rem` };
  return (
    <div className="overflow-x-auto p-1">
      <div ref={box} role="group" aria-label="Study days, one column per week. Arrow keys move between days." onKeyDown={onKeyDown} className="grid grid-flow-col grid-rows-[1.5rem_repeat(7,auto)] gap-1" style={cols}>
        <span />
        {DAYS.map((d, i) => <span key={i} aria-hidden className="self-center text-xs leading-none text-dim">{d}</span>)}
        {map.weeks.map((w, i) => [
          // wider than its column; in the last one it runs to the left instead of out of the grid
          <span key={w.key} aria-hidden className={`flex w-0 whitespace-nowrap text-xs text-dim ${i === map.weeks.length - 1 ? 'justify-end justify-self-end' : ''}`}>{w.month}</span>,
          ...w.cells.map((c) => {
            if (c.state === 'outside') return <span key={c.date} />;
            if (c.state === 'future') return <span key={c.date} className="aspect-square rounded-[4px] border border-line/70" />;
            const on = c.date === picked;
            const extra = c.problems ? `${c.problems} DSA problem${c.problems === 1 ? '' : 's'}` : '';
            return (
              <button
                key={c.date}
                type="button"
                data-date={c.date}
                tabIndex={on ? 0 : -1}
                aria-pressed={on}
                aria-label={[c.day, c.what, extra, c.isToday && 'today'].filter(Boolean).join(', ')}
                onClick={() => onPick(c.date)}
                {...bind(c.isToday ? `${c.day} · today` : c.day, [c.what, extra])}
                className={`aspect-square rounded-[4px] ${fill(c)} ${on ? 'outline-2 outline-offset-1 outline-ink' : 'hover:outline-2 hover:outline-offset-1 hover:outline-stroke-dim'}`}
              />
            );
          }),
        ])}
      </div>
      <Tip tip={tip} />
    </div>
  );
}

function Legend({ untimed }) {
  const item = (cls, label) => (
    <span key={label} className="inline-flex items-center gap-1.5 whitespace-nowrap"><i className={`block size-3 rounded-[3px] ${cls}`} />{label}</span>
  );
  return (
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {item('bg-line', 'no study')}
      {HEAT_STEPS.map((s) => item(LEVEL_BG[s.level], s.label))}
      {untimed && item(HATCH, 'studied, not timed')}
    </div>
  );
}

function Day({ data, date }) {
  const d = useMemo(() => dayDetail(data, date), [data, date]);
  return (
    <div aria-live="polite" className="min-w-0 border-t border-line pt-4 lg:max-h-80 lg:overflow-y-auto lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="font-bold text-ink">{d.title}</h3>
        <span className="text-sm text-muted">{[d.hours, d.problems].filter(Boolean).join(' · ')}</span>
      </div>
      {!d.sessions.length && <p className="mt-2 text-sm text-muted">No study recorded.</p>}
      {d.sessions.map((s, i) => (
        <div key={i} className="mt-3">
          <p className="text-ink">{s.title}</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-muted marker:text-dim">
            {(s.points || []).map((p, j) => <li key={j} className="wrap-anywhere">{p}</li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}

export default function Heatmap({ data, today }) {
  const map = useMemo(() => computeHeatmap(data, today), [data, today]);
  const c = useMemo(() => computeConsistency(data, today), [data, today]);
  const [picked, setPicked] = useState(null);
  if (!map || !c) return null;
  const date = picked || map.latest;
  return (
    <Card
      title="Daily consistency"
      sub={`Studied on ${c.studied} of ${c.span} days since ${c.since}, and ${c.recent} of the last ${c.window}. Pick a day to see it.`}
      aside={<a href={progressTabHref('log')} className="text-now hover:underline">Full study log</a>}
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <Grid map={map} picked={date} onPick={setPicked} />
          <Legend untimed={map.anyUntimed} />
        </div>
        {date && <Day data={data} date={date} />}
      </div>
    </Card>
  );
}
