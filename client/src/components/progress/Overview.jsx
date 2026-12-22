import { useState } from 'react';
import {
  computeConsistency, computeDue, computeKeyDates, computeStatus, computeTrackRows, computeWeeklyHours,
} from '../../dashboardCalc.js';
import { fmt } from '../../progressCalc.js';
import { DsaLine, TopicMix, WeeklyHours } from './Charts.jsx';
import Heatmap from './Heatmap.jsx';
import { Card, Chevron, Chip, LANG_BG, Pill, RichText, Sub } from './Parts.jsx';

const TONE_TEXT = { good: 'text-true', warn: 'text-medium', bad: 'text-false' };
const TONE_DOT = { good: 'bg-true', warn: 'bg-medium', bad: 'bg-false' };

/* ---------- key figures ---------- */

function Figure({ label, value, unit, lines, bar }) {
  return (
    <div className="min-w-0 bg-board p-4 sm:p-5">
      <div className="text-sm text-muted">{label}</div>
      <div className="mt-0.5 text-2xl font-bold tabular-nums text-ink">
        {value}{unit && <span className="ml-1.5 text-base font-normal text-muted">{unit}</span>}
      </div>
      {bar != null && <div aria-hidden className="my-1.5 h-1.5 overflow-hidden rounded-full bg-ghost ring-1 ring-line"><i className="block h-full bg-heat-3" style={{ width: `${bar}%` }} /></div>}
      {lines.filter(Boolean).map((l) => <div key={l} className="text-sm text-muted">{l}</div>)}
    </div>
  );
}

function Figures({ data, today, schedule }) {
  const status = computeStatus(schedule);
  const k = computeKeyDates(data, today);
  const c = computeConsistency(data, today);
  const w = computeWeeklyHours(data, today);
  const days = (n) => (n === 1 ? 'day' : 'days');
  return (
    // the 1px gaps show the line colour behind the cells, so they work as dividers at every width
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-4 lg:grid-cols-[1.7fr_1fr_1fr_1fr_1fr]">
      {status && (
        <div className="col-span-2 min-w-0 bg-board p-4 sm:p-5 md:col-span-4 lg:col-span-1">
          <div className="text-sm text-muted">Are you on track?</div>
          <div className={`mt-0.5 flex items-baseline gap-2 text-lg font-bold ${TONE_TEXT[status.tone] || 'text-ink'}`}>
            <i aria-hidden className={`block size-2.5 flex-none -translate-y-px rounded-full ${TONE_DOT[status.tone] || 'bg-now'}`} />{status.headline}
          </div>
          <div className="mt-1 text-sm text-muted">{status.reason}</div>
        </div>
      )}
      {k && (
        <Figure
          label="Applications open"
          value={k.toApply > 0 ? k.toApply : 'Open'} unit={k.toApply > 0 ? days(k.toApply) : ''}
          lines={[`Opens ${k.applyDate}`, `Goal ${k.deadlineDate}${k.toDeadline > 0 ? `: ${k.toDeadline} ${days(k.toDeadline)}` : ''}`]}
        />
      )}
      {k && (
        <Figure
          label={k.phase ? `Phase ${k.phase.n} of ${k.phase.last}` : 'Phase'}
          value={k.phase ? k.phase.name : 'Done'}
          lines={k.phase ? [`Ends ${k.phase.ends}`, `${k.phase.left} left`] : ['Plan window closed']}
        />
      )}
      {w && (
        <Figure
          label="This week" value={w.current.short} unit={w.plan ? `of ${w.plan} h` : 'h'}
          bar={w.plan ? Math.min(100, (w.current.hours / w.plan) * 100) : null}
          lines={[`${w.current.text} logged`]}
        />
      )}
      {c && (
        <Figure
          label="Study streak" value={c.streak} unit={days(c.streak)}
          lines={[c.doneToday ? '' : 'Today not recorded yet', `Longest: ${c.longest} ${days(c.longest)}`]}
        />
      )}
    </div>
  );
}

/* ---------- tracks ---------- */

function State({ p }) {
  return <span className="flex flex-wrap items-center gap-x-2"><Pill tone={p.tone}>{p.text}</Pill>{p.sub && <span className="text-xs tabular-nums text-muted">{p.sub}</span>}</span>;
}

function Items({ items, today }) {
  return (
    <ul className="mt-3 grid gap-x-8 gap-y-1.5 text-sm md:grid-cols-2">
      {items.map((it) => {
        const late = !it.done && it.dueD < today;
        return (
          <li key={it.label} className="flex items-baseline gap-2.5">
            <i aria-hidden className={`block size-2 flex-none rounded-full ${it.done ? 'bg-true' : late ? 'bg-false' : 'border border-stroke-dim'}`} />
            <span className={`min-w-0 flex-1 ${it.done ? 'text-muted' : 'text-ink'}`}>{it.label}{it.proposed && ' (proposed)'}</span>
            <span className={`whitespace-nowrap text-xs tabular-nums ${late ? 'text-false' : 'text-dim'}`}>{it.done ? `done ${fmt(it.doneD)}` : `${late ? 'late, ' : ''}due ${fmt(it.dueD)}`}</span>
          </li>
        );
      })}
    </ul>
  );
}

const COLS = 'sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1.5fr)_8.5rem_8rem]';

function Track({ t, today }) {
  const [open, setOpen] = useState(false);
  const id = `track-${t.key}`;
  return (
    <li>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className={`grid w-full grid-cols-1 items-center gap-x-5 gap-y-2 rounded-lg py-3 text-left hover:bg-ghost ${COLS}`}>
        <span className="flex min-w-0 items-center gap-2">
          <Chevron open={open} />
          <span className="min-w-0 font-bold text-ink">{t.name}</span>
        </span>
        <span className="min-w-0 max-sm:pl-7">
          <span className="block text-sm tabular-nums text-ink">{t.value}</span>
          {t.bar && (
            <span aria-hidden className="relative mt-1 block h-2 rounded-full bg-ghost ring-1 ring-line">
              <i className="absolute inset-y-0 left-0 rounded-full bg-heat-3" style={{ width: `${t.bar.fill}%` }} />
              <b className="absolute -inset-y-1 w-0.5 bg-ink" style={{ left: `calc(${t.bar.tick}% - 1px)` }} />
            </span>
          )}
        </span>
        <span className="flex items-center gap-3 max-sm:pl-7 sm:contents">
          <State p={t.sched} />
          <State p={t.pace} />
        </span>
      </button>
      <div id={id} hidden={!open} className="pb-4 pl-7 text-sm text-muted">
        {t.sub && <p>{t.sub}</p>}
        {t.detail.lines.map((l, i) => <p key={i}>{l}</p>)}
        {t.detail.projection && <p>{t.detail.projection}</p>}
        {t.r.items && <Items items={t.r.items} today={today} />}
      </div>
    </li>
  );
}

function Tracks({ schedule, today }) {
  const rows = computeTrackRows(schedule, today);
  const [how, setHow] = useState(false);
  if (!rows.length) return null;
  return (
    <Card title="Tracks" className="lg:col-span-2" aside={<span className="inline-flex items-center gap-1.5 text-xs"><i aria-hidden className="block h-3 w-0.5 bg-ink" />Where the plan expects you today</span>}>
      <div aria-hidden className={`hidden gap-x-5 border-b border-line pb-1.5 text-xs text-dim sm:grid ${COLS}`}>
        <span className="pl-7">Track</span><span>Done</span><span>Schedule</span><span>Pace</span>
      </div>
      <ul className="divide-y divide-line">{rows.map((t) => <Track key={t.key} t={t} today={today} />)}</ul>
      <div className="border-t border-line pt-2">
        <button type="button" aria-expanded={how} aria-controls="how-tracks" onClick={() => setHow(!how)} className="inline-flex min-h-10 items-center gap-2 text-sm text-muted hover:text-ink">
          <Chevron open={how} />How this is worked out
        </button>
        <div id="how-tracks" hidden={!how} className="space-y-2 pb-1 pl-7 text-sm text-muted">
          <p>Schedule compares finished work with its due dates: done early is ahead, past due is behind. Pace compares your speed over the last two weeks with the speed each track needs to finish on time.</p>
          <p>Study hours are effort, not results: they are shown for planning but do not change the verdict.</p>
          <p>{schedule.footnote}</p>
          {schedule.verdict.waiting && <p>{schedule.verdict.waiting}</p>}
          {schedule.verdict.early && <p>{schedule.verdict.early}</p>}
          {schedule.proposedNote && <p>{schedule.proposedNote}</p>}
        </div>
      </div>
    </Card>
  );
}

/* ---------- up next ---------- */

function Step({ id, lang, n, children }) {
  const [open, setOpen] = useState(false);
  if (!n) return null;
  return (
    <li className="py-1">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-start gap-2 rounded-lg py-1.5 text-left hover:bg-ghost">
        <span className="pt-0.5"><Chevron open={open} /></span>
        <span className="min-w-0">
          <span className="flex items-center gap-2 text-sm text-muted"><i aria-hidden className={`block size-2 rounded-full ${LANG_BG[lang]}`} />{n.when}</span>
          <span className="block font-bold text-ink">{n.title}</span>
        </span>
      </button>
      <div id={id} hidden={!open} className="space-y-3 pb-3 pl-7 pt-1 text-sm text-ink">
        <ol className="list-decimal space-y-2 pl-5 marker:text-dim">
          {(n.steps || []).map((s, i) => <li key={i} className="wrap-anywhere"><RichText text={s} /></li>)}
        </ol>
        {children}
      </div>
    </li>
  );
}

function UpNext({ data, today }) {
  const go = data.next?.go;
  const rust = data.next?.rust;
  const due = computeDue(data, today);
  return (
    <Card title="Up next">
      <ul className="-mt-2 divide-y divide-line">
        <Step id="next-go" lang="go" n={go}>
          {go?.also?.length > 0 && <div><Sub>Also this week</Sub><ul className="list-disc space-y-2 pl-5 marker:text-dim">{go.also.map((s, i) => <li key={i} className="wrap-anywhere"><RichText text={s} /></li>)}</ul></div>}
        </Step>
        <Step id="next-rust" lang="rust" n={rust}>
          {rust?.weak?.length > 0 && <div><Sub>Weak points to recheck</Sub><div className="flex flex-wrap gap-1.5">{rust.weak.map((x) => <Chip key={x}>{x}</Chip>)}</div></div>}
        </Step>
      </ul>
      {due.length > 0 && (
        <div className="mt-1 border-t border-line pt-3">
          <Sub>Due soon</Sub>
          <ul className="space-y-2 text-sm">
            {due.map((d) => (
              <li key={d.label} className="flex items-baseline justify-between gap-4">
                <span className="min-w-0 text-ink">{d.label}</span>
                <span className={`whitespace-nowrap text-right text-xs ${d.overdue ? 'font-bold text-false' : 'text-muted'}`}>{d.date}<br />{d.when}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

export default function Overview({ data, today, schedule }) {
  return (
    <div className="space-y-5">
      <Figures data={data} today={today} schedule={schedule} />
      <Heatmap data={data} today={today} />
      <div className="grid gap-5 lg:grid-cols-3">
        <Tracks schedule={schedule} today={today} />
        <UpNext data={data} today={today} />
      </div>
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <WeeklyHours data={data} today={today} />
        <DsaLine data={data} today={today} />
        <TopicMix data={data} />
      </div>
    </div>
  );
}
