import { useEffect, useMemo } from 'react';
import { fetchProgress } from '../api.js';
import { progressTabHref } from '../router.js';
import { useAsync } from '../useAsync.js';
import { SourceLine, TrackingGate } from '../components/Tracking.jsx';
import Overview from '../components/progress/Overview.jsx';
import Topics from '../components/progress/Topics.jsx';
import Plan from '../components/progress/Plan.jsx';
import Log from '../components/progress/Log.jsx';
import {
  asOfText, computeLanes, computePhases, computeSchedule, computeSessions, computeTimeline, computeWeek, todayLocal,
} from '../progressCalc.js';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'topics', label: 'Topics' },
  { id: 'plan', label: 'Plan' },
  { id: 'log', label: 'Log' },
];

function Tabs({ tab }) {
  return (
    <nav aria-label="Progress" className="sticky top-0 z-20 mt-4 border-b border-line bg-page/90 backdrop-blur">
      <div className="wrap flex gap-6 overflow-x-auto">
        {TABS.map((t) => (
          <a
            key={t.id}
            href={progressTabHref(t.id)}
            aria-current={tab === t.id ? 'page' : undefined}
            className={`inline-flex min-h-12 items-center whitespace-nowrap border-b-4 px-1 pt-1 ${tab === t.id ? 'border-now font-bold text-ink' : 'border-transparent text-muted hover:text-ink'}`}
          >
            {t.label}
          </a>
        ))}
      </div>
    </nav>
  );
}

function Body({ data, meta, tab }) {
  const today = useMemo(() => todayLocal(), []);
  const m = useMemo(() => ({
    schedule: computeSchedule(data, today),
    timeline: computeTimeline(data, today),
    phases: computePhases(data, today),
    week: computeWeek(data),
    lanes: computeLanes(data),
    cal: computeSessions(data),
  }), [data, today]);
  const asOf = asOfText(data);
  return (
    <>
      <header className="wrap flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 pt-8">
        <h1 className="text-4xl font-bold text-ink">Progress</h1>
        {asOf && <p className="text-sm text-muted">Records as of {asOf}</p>}
      </header>
      <Tabs tab={tab} />
      <main className="wrap mt-6 pb-20">
        {tab === 'overview' && <Overview data={data} today={today} schedule={m.schedule} />}
        {tab === 'topics' && <Topics data={data} />}
        {tab === 'plan' && <Plan data={data} tl={m.timeline} phases={m.phases} week={m.week} lanes={m.lanes} />}
        {tab === 'log' && <Log cal={m.cal} timeNote={data.timeNote} />}
        <footer className="mt-8"><SourceLine source={meta.source} modified={meta.modified} /></footer>
      </main>
    </>
  );
}

export default function ProgressPage({ tab = 'overview' }) {
  const label = TABS.find((t) => t.id === tab)?.label;
  useEffect(() => {
    document.title = `${tab === 'overview' ? '' : `${label} · `}Progress · Study Journal`;
    window.scrollTo(0, 0);
  }, [tab, label]);
  const state = useAsync(fetchProgress, []);
  return (
    <TrackingGate state={state} label="Loading progress…">
      {(data, meta) => <Body data={data} meta={meta} tab={tab} />}
    </TrackingGate>
  );
}
