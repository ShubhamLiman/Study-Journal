import { useEffect, useMemo, useRef, useState } from 'react';
import { FastForward } from 'lucide-react';
import PlaybackControls from './PlaybackControls.jsx';
import { CodePane, ComparePanel, RoundTabs, StageTabs, TestsPanel, Terminal, stageWord } from './TestParts.jsx';
import { InlineText } from './MiniMarkdown.jsx';
import { fmtDate } from './PageParts.jsx';
import usePlayback from '../usePlayback.js';
import { flatStages, longestLine, maxTests, newLines } from '../testRun.js';

const PREDICT_KEY = 'dsa-site:predict';
// Fixed height on wide screens so the controls never move between steps.
const BODY_H = 'lg:h-[clamp(26rem,calc(100dvh-22.5rem),48rem)]';
const LONG_LINE = 59; // characters that fit the code column as it normally is
const NEXT_BTN = 'min-h-11 rounded-xl border-2 border-now bg-now px-4 font-bold text-on-now transition hover:opacity-90';

const arr = (v) => (Array.isArray(v) ? v : []);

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

// { line: [{ text, tone }] } of the notes that belong to one file
function notesFor(notes, name) {
  const out = {};
  arr(notes).forEach((n) => {
    if (n?.file !== name || !Number.isInteger(n.line)) return;
    (out[n.line] ||= []).push({ text: String(n.text ?? ''), tone: n.tone });
  });
  return out;
}

export default function TestPlayer({ concept }) {
  const stages = useMemo(() => flatStages(concept?.rounds), [concept]);
  const [stageIdx, setStageIdx] = useState(0);
  const [predict, setPredict] = useState(readPredict);
  const rootRef = useRef(null);
  const stateRef = useRef(null);

  const idx = Math.min(stageIdx, Math.max(0, stages.length - 1));
  const stage = stages[idx];
  const steps = arr(stage?.steps);
  const pb = usePlayback({ length: steps.length, rootRef, canPlay: !predict });
  const { step, last } = pb;
  const at = Math.min(step, last);
  const cur = steps[at] || {};
  const prevOutput = at > 0 ? steps[at - 1]?.output : cur.output;
  const reserve = useMemo(() => maxTests(steps), [steps]);

  const files = arr(stage?.files);
  const [testFile, codeFile] = [files[0], files[1]];
  // lines that are new compared with the same file in the stage before
  const fresh = useMemo(() => {
    const before = stages[idx - 1];
    return files.map((f) => {
      if (!before) return null;
      const old = arr(before.files).find((x) => x?.name === f?.name);
      return old ? newLines(old.code, f?.code) : null;
    });
  }, [stages, idx]); // eslint-disable-line react-hooks/exhaustive-deps

  const changeStage = (i) => { setStageIdx(i); pb.reset(); };
  const changePredict = (on) => {
    setPredict(on);
    if (on) pb.setPlaying(false);
    try { localStorage.setItem(PREDICT_KEY, on ? '1' : '0'); } catch { /* ignore */ }
  };

  // If the right column overflows, keep the acting part in view (never scrolls the page).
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
  }, [step, idx]);

  if (!stage || !testFile) return <p className="panel p-6 text-muted">No test run is available for this concept yet.</p>;

  const call = cur.call && typeof cur.call === 'object' ? cur.call : null;
  // lines that wait: the test for the code under test, and whatever else a step names in "waits" (a helper, for example)
  const waits = [
    ...(call ? [{ file: testFile.name, line: call.line }] : []),
    ...arr(cur.waits),
  ];
  const tagsFor = (name) => Object.fromEntries(waits.filter((w) => w?.file === name && Number.isInteger(w.line)).map((w) => [w.line, [{ text: 'waits', tone: 'wait' }]]));
  const lineIn = (name) => (cur.file === name && Number.isInteger(cur.line) ? cur.line : null);
  const buildFailed = steps[last]?.ending?.kind === 'build-failed';

  // long code lines get a wider column (the same for every stage, so that nothing jumps). Measured at 1440 px:
  // 1.28fr fits 62 characters, 1.5fr 66, and 2fr with the code one pixel smaller 74, with room for a "waits" tag
  const longest = longestLine(stages);
  // (above 74, the pane with the long lines makes them one more pixel smaller: see CodePane)
  const smallCode = longest > 66;
  const columns = smallCode ? 'lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'
    : longest > 62 ? 'lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]'
      : longest > LONG_LINE ? 'lg:grid-cols-[minmax(0,1.28fr)_minmax(0,1fr)]' : 'lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]';
  const skips = stages.some((s) => s.steps.some((x) => x?.skipped));

  const next = stages[idx + 1];
  const atEnd = at >= last;
  const nextBtn = atEnd && next ? (
    <button type="button" onClick={() => changeStage(idx + 1)} className={NEXT_BTN}>
      {next.roundNo !== stage.roundNo ? 'Next round' : 'Next'}: {stageWord(next)}
    </button>
  ) : null;

  const predictSlot = (
    <div className="ml-auto flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1">
      {atEnd ? (
        <>
          <span className="font-bold text-ink">That was the last step.</span>
          {nextBtn}
        </>
      ) : (
        <>
          <span className="font-bold text-ink">What happens next?</span>
          <span className="hidden text-sm text-muted md:inline">Say which line runs, or what go test prints.</span>
          <button type="button" onClick={() => { pb.setPlaying(false); pb.next(); }} className={NEXT_BTN}>
            Show the next step
          </button>
        </>
      )}
    </div>
  );
  const rightSlot = predict ? predictSlot : nextBtn ? <div className="ml-auto flex min-h-11 items-center">{nextBtn}</div> : null;

  return (
    <div ref={rootRef} className="space-y-3">
      <div className="board">
        <div className="border-b border-line px-3 py-1.5">
          <RoundTabs stages={stages} index={idx} onSelect={changeStage} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-1">
          <StageTabs stages={stages} index={idx} onSelect={changeStage} />
          <PredictSwitch checked={predict} onChange={changePredict} />
        </div>

        <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-4 py-1 text-sm">
          <span className="rounded-full border border-stroke-dim px-2.5 font-mono text-muted">{stage.command || 'go test'}</span>
          {stage.note && <span className="text-ink"><InlineText text={stage.note} /></span>}
          {stage.commit && <span className="text-muted sm:ml-auto">your commit <code className="font-mono">{stage.commit}</code>{stage.roundDate && `, ${fmtDate(stage.roundDate).replace(/ \d{4}$/, '')}`}</span>}
        </div>

        <div className={`grid ${columns} ${BODY_H}`}>
          {/* both files stay in view; on wide screens they share the height about 12 to 9 and scroll on their own
              (focus: "test" gives the test file more, when the stage is about the test itself).
              The left column is the wider one, so that a line with t.Run fits. */}
          <div className={`grid min-w-0 gap-1 p-2 lg:h-full lg:min-h-0 ${stage.focus === 'test' ? 'lg:grid-rows-[minmax(0,15fr)_minmax(0,6fr)]' : 'lg:grid-rows-[minmax(0,12fr)_minmax(0,9fr)]'}`}>
            {[testFile, codeFile].map((f, i) => f && (
              <CodePane
                key={f.name ?? i}
                small={smallCode}
                file={f}
                activeLine={lineIn(f.name)}
                tags={tagsFor(f.name)}
                notes={notesFor(cur.notes, f.name)}
                newLines={fresh[i]}
                call={i === 1 ? call : null}
                showsCall={i === 1}
                panic={cur.panic === true}
                resetKey={stage.id ?? idx}
              />
            ))}
          </div>

          <div
            ref={stateRef}
            className="flex min-w-0 flex-col gap-3 border-t border-dashed border-line p-4 lg:h-full lg:overflow-y-auto lg:border-l lg:border-t-0"
          >
            {/* two lines are always reserved, so what is below never moves (the validator limits the length) */}
            {/* with a wide code column this column is narrow, so the text is a size smaller and still fits in about two lines */}
            <p aria-live="polite" className={`min-h-[3.3rem] shrink-0 ${smallCode ? 'text-base' : 'text-lg'} font-bold leading-snug text-ink`}>
              {cur.skipped && <FastForward size={18} className="mr-1.5 inline-block align-[-0.15em] text-muted" aria-label="Skips ahead:" />}
              {cur.explain ? <InlineText text={cur.explain} /> : 'No explanation for this step.'}
            </p>
            <TestsPanel tests={cur.tests} reserve={reserve} buildFailed={buildFailed && arr(cur.tests).length === 0 && at === last} />
            <ComparePanel compare={cur.compare} names={stage.names} />
            <Terminal command={stage.command} output={cur.output} previous={prevOutput} resetKey={stage.id ?? idx} />
          </div>
        </div>

        {/* sticky when stacked: no ancestor of the controls may clip (overflow) or sticky breaks */}
        <PlaybackControls pb={pb} length={steps.length} canPlay={!predict} right={rightSlot} showKeys={false} />
      </div>

      <p className="text-sm text-muted">
        Blue is the line that runs now, amber is waiting. A <span className="font-bold text-pattern">+</span> marks a line that is new in this stage.
        {skips && <> <FastForward size={14} className="inline-block align-[-0.15em]" aria-label="The double arrow" /> skips lines that work as before.</>}
        {typeof concept?.programNote === 'string' && concept.programNote && <> <InlineText text={concept.programNote} /></>}
        {' '}
        <kbd className="kbd">←</kbd> <kbd className="kbd">→</kbd> step, <kbd className="kbd">Space</kbd> play or pause
      </p>
    </div>
  );
}
