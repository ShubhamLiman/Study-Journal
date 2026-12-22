import { useEffect, useMemo, useRef, useState } from 'react';
import { computeDsa, computeTopicMix, computeWeeklyHours } from '../../dashboardCalc.js';
import { progressTabHref } from '../../router.js';
import { Card } from './Parts.jsx';
import { Tip, useTip } from './Tip.jsx';

const H = 190; // height of both plots, in px

/* ---------- hours per week ---------- */

export function WeeklyHours({ data, today }) {
  const w = useMemo(() => computeWeeklyHours(data, today), [data, today]);
  const { tip, bind } = useTip();
  if (!w) return null;
  const top = Math.max(w.plan || 0, ...w.weeks.map((x) => x.hours)) * 1.08;
  const y = (h) => (h / top) * H;
  const line = (h, label) => (
    <div className="absolute inset-x-0 border-t border-stroke-dim" style={{ bottom: y(h) }}>
      <span className="absolute right-0 top-0.5 bg-board/85 pl-1 text-xs text-muted">{label}</span>
    </div>
  );
  return (
    <Card title="Hours per week" sub={`${w.total} logged in all. The lighter bar is this week.`}>
      <div className="relative" style={{ height: H }}>
        {w.plan && line(w.plan, `Plan ${w.plan} h`)}
        {w.minimum && line(w.minimum, `Minimum ${w.minimum} h`)}
        <div className="absolute inset-y-0 left-0 right-24 flex items-end gap-2 border-b border-stroke-dim">
          {w.weeks.map((x) => (
            <div
              key={x.key}
              role="img"
              tabIndex={0}
              aria-label={`${x.range}: ${x.text} on ${x.days} days${x.current ? ', so far' : ''}`}
              {...bind(x.text, [`${x.range}${x.current ? ', so far' : ''}`, `${x.days} study day${x.days === 1 ? '' : 's'}`])}
              className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end"
            >
              <span className="text-xs tabular-nums text-ink">{x.short}</span>
              <i className={`block w-full max-w-9 rounded-t-[4px] group-hover:opacity-80 ${x.current ? 'bg-heat-1' : 'bg-heat-3'}`} style={{ height: y(x.hours) }} />
            </div>
          ))}
        </div>
      </div>
      <div aria-hidden className="mr-24 mt-1 flex gap-2 text-center text-xs text-dim">
        {w.weeks.map((x) => <span key={x.key} className="min-w-0 flex-1">{x.label}</span>)}
      </div>
      <Tip tip={tip} />
    </Card>
  );
}

/* ---------- DSA problems ---------- */

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(200, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

export function DsaLine({ data, today }) {
  const d = useMemo(() => computeDsa(data, today), [data, today]);
  const [ref, width] = useWidth();
  const { tip, setTip, hide } = useTip();
  const [at, setAt] = useState(null);
  if (!d) return null;
  const pad = { l: 26, r: 10, t: 12, b: 4 };
  const x = (i) => pad.l + (i / d.span) * (width - pad.l - pad.r);
  const y = (v) => H - pad.b - (v / d.max) * (H - pad.t - pad.b);
  const path = (key) => d.points.filter((p) => p[key] != null).map((p, i) => `${i ? 'L' : 'M'}${x(p.x).toFixed(1)} ${y(p[key]).toFixed(1)}`).join('');
  const show = (i, svg) => {
    const p = d.points[i];
    const r = svg.getBoundingClientRect();
    setAt(i);
    setTip({ x: r.left + x(i), y: r.top + y(Math.max(p.plan, p.done ?? 0)), title: p.done == null ? `${Math.round(p.plan)} planned` : `${p.done} solved`, lines: [p.done == null ? '' : `${Math.round(p.plan)} planned`, p.day] });
  };
  const leave = () => { setAt(null); hide(); };
  const near = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(d.span, Math.round(((e.clientX - r.left - pad.l) / (width - pad.l - pad.r)) * d.span)));
  };
  const onKeyDown = (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    show(Math.max(0, Math.min(d.span, (at ?? d.last.x) + step)), e.currentTarget);
  };
  const mid = Math.round(d.max / 2);
  return (
    <Card
      title="DSA problems"
      sub={`${d.last.done} solved · plan is ${d.goalText}`}
      aside={(
        <span className="flex gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5"><i className="block h-0.5 w-4 bg-heat-3" />Solved</span>
          <span className="inline-flex items-center gap-1.5"><i className="block h-0.5 w-4 bg-stroke-dim" />Plan</span>
        </span>
      )}
    >
      <div ref={ref}>
        <svg
          width={width} height={H} role="img" tabIndex={0}
          aria-label={`${d.last.done} problems solved by ${d.last.day}; the plan expects ${Math.round(d.last.plan)} by then and ${d.goalText}.`}
          onPointerMove={(e) => show(near(e), e.currentTarget)} onPointerLeave={leave}
          onFocus={(e) => show(d.last.x, e.currentTarget)} onBlur={leave} onKeyDown={onKeyDown}
          className="block"
        >
          {[0, mid, d.max].map((v) => (
            <g key={v}>
              <line x1={pad.l} x2={width - pad.r} y1={y(v)} y2={y(v)} className={v ? 'stroke-line' : 'stroke-stroke-dim'} />
              <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" className="fill-dim text-xs tabular-nums">{v}</text>
            </g>
          ))}
          {at != null && <line x1={x(at)} x2={x(at)} y1={pad.t} y2={H - pad.b} className="stroke-stroke-dim" />}
          <path d={path('plan')} fill="none" strokeWidth="2" className="stroke-stroke-dim" />
          <path d={path('done')} fill="none" strokeWidth="2.5" strokeLinejoin="round" className="stroke-heat-3" />
          <circle cx={x(d.last.x)} cy={y(d.last.done)} r="5" strokeWidth="2" className="fill-heat-3 stroke-board" />
        </svg>
      </div>
      <div aria-hidden className="mt-1 flex justify-between pl-6 text-xs text-dim"><span>{d.startText}</span><span>{d.endText}</span></div>
      <Tip tip={tip} />
    </Card>
  );
}

/* ---------- topic evidence ---------- */

const LEVEL = ['bg-ghost border border-stroke-dim', 'bg-heat-1', 'bg-heat-2', 'bg-heat-3', 'bg-heat-4'];

export function TopicMix({ data }) {
  const groups = useMemo(() => computeTopicMix(data), [data]);
  const { tip, bind } = useTip();
  if (!groups.length) return null;
  const used = [...new Map(groups.flatMap((g) => g.parts).map((p) => [p.s, p.label])).entries()].sort((a, b) => a[0] - b[0]);
  const text = (p) => `${p.n} ${p.label.toLowerCase()}${p.limited ? ` (${p.limited} limited)` : ''}`;
  return (
    <Card className="md:max-lg:col-span-2" title="Topic evidence" sub="Evidence, not grades" aside={<a href={progressTabHref('topics')} className="text-now hover:underline">All topics</a>}>
      <ul className="space-y-3">
        {groups.map((g) => (
          <li key={g.id}>
            <div className="mb-1 flex justify-between gap-3 text-sm"><span className="text-ink">{g.name}</span><span className="tabular-nums text-muted">{g.total}</span></div>
            <div role="group" aria-label={`${g.name}: ${g.parts.map(text).join(', ')}`} className="flex h-4 gap-0.5">
              {g.parts.map((p) => (
                <span key={p.s} {...bind(`${p.n} of ${g.total}`, [p.label, p.limited ? `${p.limited} based on one small task` : ''])} className={`block min-w-1 first:rounded-l-[4px] last:rounded-r-[4px] hover:opacity-80 ${LEVEL[p.s]}`} style={{ flex: p.n }} />
              ))}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {used.map(([s, label]) => <span key={s} className="inline-flex items-center gap-1.5"><i className={`block size-3 rounded-[3px] ${LEVEL[s]}`} />{label}</span>)}
      </div>
      <Tip tip={tip} />
    </Card>
  );
}
