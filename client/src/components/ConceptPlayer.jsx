import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import CodeViewer from './CodeViewer.jsx';
import PlaybackControls from './PlaybackControls.jsx';
import { Channels, Lanes, OpenCalls, OutputPanel } from './Goroutines.jsx';
import SharedMemory from './SharedMemory.jsx';
import { maxCalls, maxCounts, tagsForStep } from './goroutineHelpers.js';
import { InlineText } from './MiniMarkdown.jsx';
import usePlayback from '../usePlayback.js';

const PREDICT_KEY = 'dsa-site:predict';
// Fixed height on wide screens so the controls never move between steps.
const BODY_H = 'lg:h-[clamp(26rem,calc(100dvh-21rem),48rem)]';
const TAB_ON = 'bg-now-soft text-now-ink';
const TAB_OFF = 'text-muted hover:bg-ghost hover:text-ink';

const lineRemFor = (code) => {
  const n = String(code || '').split('\n').length;
  return n > 18 ? 1.5 : n > 14 ? 1.65 : 2;
};

function readPredict() {
  try { return localStorage.getItem(PREDICT_KEY) === '1'; } catch { return false; }
}

function PredictSwitch({ checked, onChange }) {
  return (
    <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-1">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-5 w-5 flex-none cursor-pointer accent-now"
      />
      <span className="font-bold text-ink">Predict first</span>
    </label>
  );
}

export default function ConceptPlayer({ concept }) {
  const traces = Array.isArray(concept?.traces) ? concept.traces.filter((t) => Array.isArray(t?.steps) && t.steps.length) : [];
  const [traceIdx, setTraceIdx] = useState(0);
  const [predict, setPredict] = useState(readPredict);
  const rootRef = useRef(null);
  const stateRef = useRef(null);

  const trace = traces[Math.min(traceIdx, traces.length - 1)];
  const steps = trace?.steps || [];
  const pb = usePlayback({ length: steps.length, rootRef, canPlay: !predict });
  const { step, last } = pb;
  const cur = steps[Math.min(step, last)] || {};
  const counts = useMemo(() => maxCounts(steps), [steps]);
  // calls (instead of lanes) only for a trace that never has a second goroutine
  const callRows = useMemo(() => maxCalls(steps), [steps]);
  const useCalls = callRows > 0 && counts.g <= 1;
  const tags = useMemo(() => tagsForStep(cur), [cur]);

  const changeTrace = (i) => { setTraceIdx(i); pb.reset(); };
  const changePredict = (on) => {
    setPredict(on);
    if (on) pb.setPlaying(false);
    try { localStorage.setItem(PREDICT_KEY, on ? '1' : '0'); } catch { /* ignore */ }
  };

  // If the right column overflows, keep the acting goroutine's lane in view (never scrolls the page).
  useEffect(() => {
    const box = stateRef.current;
    if (!box || box.scrollHeight <= box.clientHeight + 1) return;
    const el = box.querySelector('[data-now="true"]');
    if (!el) return;
    const pad = 8;
    const b = box.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const top = r.top - pad - b.top;
    const bottom = r.bottom + pad - b.bottom;
    let delta = Math.max(0, bottom);
    if (top - delta < 0) delta = top;
    if (!delta) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ top: box.scrollTop + delta, behavior: reduce ? 'auto' : 'smooth' });
  }, [step, traceIdx]);

  if (!trace) return <p className="panel p-6 text-muted">No trace is available for this concept yet.</p>;

  const program = typeof trace.program === 'string' ? trace.program : concept.program;
  const goroutines = Array.isArray(cur.goroutines) ? cur.goroutines : [];
  const actorLine = cur.actor ? cur.line : null;
  const second = steps[last]?.goroutines?.[1]?.name || steps.map((s) => s?.goroutines?.[1]?.name).find(Boolean);
  const atEnd = step >= last;

  const predictSlot = (
    <div className="ml-auto flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1">
      {atEnd ? (
        <span className="font-bold text-ink">That was the last step.</span>
      ) : (
        <>
          <span className="font-bold text-ink">What happens next?</span>
          <span className="hidden text-sm text-muted md:inline">Say who acts, and what they do.</span>
          <button
            type="button"
            onClick={() => { pb.setPlaying(false); pb.next(); }}
            className="min-h-11 rounded-xl border-2 border-now bg-now px-4 font-bold text-on-now transition hover:opacity-90"
          >
            Show the next step
          </button>
        </>
      )}
    </div>
  );

  return (
    <div ref={rootRef} className="space-y-3">
      <div className="board">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-3">
          <div role="tablist" aria-label="Trace" className="flex flex-wrap gap-1">
            {traces.map((t, i) => (
              <button
                key={t.id ?? i}
                role="tab"
                type="button"
                aria-selected={i === traceIdx}
                onClick={() => changeTrace(i)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm transition ${i === traceIdx ? TAB_ON : TAB_OFF}`}
              >
                {t.kind === 'wrong' && <AlertTriangle size={14} className="text-false" aria-hidden />}
                {t.label || `Trace ${i + 1}`}
              </button>
            ))}
          </div>
          <PredictSwitch checked={predict} onChange={changePredict} />
        </div>

        <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-4 py-1 text-sm">
          <span className="rounded-full border border-stroke-dim px-2.5 text-muted">One possible run</span>
          {trace.note && <span className="text-ink"><InlineText text={trace.note} /></span>}
        </div>

        <div className={`grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] ${BODY_H}`}>
          <div className="min-w-0 p-2 lg:h-full lg:min-h-0">
            <div className="h-full lg:[&>div]:h-full lg:[&>div]:max-h-none!">
              <CodeViewer
                code={program || ''}
                lang="go"
                activeLine={actorLine}
                tags={tags}
                lineRem={lineRemFor(program)}
                maxHeight="34rem"
                label="Go program, stepping"
              />
            </div>
          </div>

          <div
            ref={stateRef}
            className="flex min-w-0 flex-col gap-3 border-t border-dashed border-line p-4 lg:h-full lg:overflow-y-auto lg:border-l lg:border-t-0"
          >
            {/* two lines are always reserved, so the lanes below never move (the validator limits the length) */}
            <p aria-live="polite" className="min-h-[3.3rem] shrink-0 text-lg font-bold leading-snug text-ink">
              {cur.explain ? <InlineText text={cur.explain} /> : 'No explanation for this step.'}
            </p>

            {useCalls
              ? <OpenCalls calls={cur.calls} reserve={callRows} />
              : <Lanes goroutines={goroutines} actor={cur.actor} reserve={counts.g} clock={cur.clock} />}
            <SharedMemory memory={cur.memory} mutexes={cur.mutexes} waitGroups={cur.waitGroups} goroutines={goroutines} reserveMemory={counts.m} reserveMutexes={counts.k} reserveGroups={counts.w} stepKey={`${traceIdx}-${step}`} byCall={useCalls} />
            <Channels channels={cur.channels} goroutines={goroutines} handoff={cur.handoff} reserve={counts.c} />
            <OutputPanel output={cur.output} ending={cur.ending} resetKey={traceIdx} />
          </div>
        </div>

        {/* sticky when stacked: no ancestor of the controls may clip (overflow) or sticky breaks */}
        <PlaybackControls pb={pb} length={steps.length} canPlay={!predict} right={predict ? predictSlot : null} showKeys={false} />
      </div>

      <p className="text-sm text-muted">
        {useCalls ? 'Blue is the call that runs now.' : 'Blue is the goroutine acting now, amber is waiting.'}
        {(counts.m > 0 || counts.k > 0 || counts.w > 0) && (useCalls ? <> The box under the calls shows what every call shares.</> : <> The box under the goroutines shows what they share.</>)}
        {second && <> Names like <InlineText text={`\`${second}\``} /> are labels for this page: Go only numbers goroutines.</>}
        {' '}
        <kbd className="kbd">←</kbd> <kbd className="kbd">→</kbd> step, <kbd className="kbd">Space</kbd> play or pause
      </p>
    </div>
  );
}
