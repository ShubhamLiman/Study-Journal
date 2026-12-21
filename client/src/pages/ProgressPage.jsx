import { useEffect, useMemo } from 'react';
import { fetchProgress } from '../api.js';
import { useAsync } from '../useAsync.js';
import { Section, SectionNav } from '../components/PageParts.jsx';
import { SourceLine, TrackingGate } from '../components/Tracking.jsx';
import OnTrack from '../components/progress/OnTrack.jsx';
import Plan from '../components/progress/Plan.jsx';
import ThisWeek from '../components/progress/ThisWeek.jsx';
import Topics from '../components/progress/Topics.jsx';
import Roadmap from '../components/progress/Roadmap.jsx';
import Sessions from '../components/progress/Sessions.jsx';
import {
  asOfText, computeLanes, computePhases, computeSchedule, computeSessions, computeTiles, computeTimeline, computeWeek, todayLocal,
} from '../progressCalc.js';

const SECTIONS = [
  { id: 'on-track', label: 'On track' },
  { id: 'plan', label: 'Plan' },
  { id: 'this-week', label: 'This week' },
  { id: 'topics', label: 'Topics' },
  { id: 'roadmap', label: 'Roadmap' },
  { id: 'sessions', label: 'Sessions' },
];

function Body({ data, meta }) {
  const today = useMemo(() => todayLocal(), []);
  const m = useMemo(() => ({
    tiles: computeTiles(data, today),
    schedule: computeSchedule(data, today),
    timeline: computeTimeline(data, today),
    phases: computePhases(data, today),
    week: computeWeek(data),
    lanes: computeLanes(data),
    cal: computeSessions(data, today),
  }), [data, today]);
  const asOf = asOfText(data);
  return (
    <>
      <header className="wrap pt-12">
        <h1 className="text-4xl font-bold text-ink sm:text-5xl">Progress</h1>
        <p className="mt-3 max-w-5xl text-lg text-muted">
          Go first, Rust alongside. The target is a software engineering offer from a product company before 1 July 2027, with applications opening on 1 March.
        </p>
        <div className="mt-3 space-y-1">
          <SourceLine source={meta.source} modified={meta.modified} />
          {asOf && <p className="text-sm text-dim">Records as of {asOf}</p>}
        </div>
      </header>
      <SectionNav sections={SECTIONS} />
      <main className="wrap mt-12 space-y-24 pb-28">
        <Section id="on-track" title="Are you on track?" subtitle="Schedule compares finished work with its due dates: done early is ahead, past due is behind. Pace compares your speed over the last two weeks with the speed each track needs to finish on time. Both are worked out from today's date. Study hours are effort, not results: they are shown for planning but do not change the verdict.">
          <OnTrack tiles={m.tiles} schedule={m.schedule} />
        </Section>
        <Section id="plan" title="Five phases to an offer" subtitle="Widths are true to the calendar. Checkpoints are where scope gets cut if the plan runs behind; the 1 March start date stays fixed.">
          <Plan tl={m.timeline} phases={m.phases} />
        </Section>
        <Section id="this-week" title="What to do next" subtitle="The tutor explains each step before you do it. You write and run the code.">
          <ThisWeek data={data} week={m.week} />
        </Section>
        <Section id="topics" title="What you have shown so far" subtitle="Each topic sits on a four-step evidence ladder. These are evidence labels, not grades or mastery scores.">
          <Topics data={data} />
        </Section>
        <Section id="roadmap" title="Twenty modules, sorted by when they matter" subtitle="Module numbers follow CURRICULUM.md. Go fundamentals live in the hiring plan above, not in a module.">
          <Roadmap lanes={m.lanes} />
        </Section>
        <Section id="sessions" title="Study log" subtitle="Budgets are what you said you had available.">
          <Sessions cal={m.cal} timeNote={data.timeNote} />
        </Section>
      </main>
    </>
  );
}

export default function ProgressPage() {
  useEffect(() => { document.title = 'Progress · Study Journal'; window.scrollTo(0, 0); }, []);
  const state = useAsync(fetchProgress, []);
  return (
    <TrackingGate state={state} label="Loading progress…">
      {(data, meta) => <Body data={data} meta={meta} />}
    </TrackingGate>
  );
}
