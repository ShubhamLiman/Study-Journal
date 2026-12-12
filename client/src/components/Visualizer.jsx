import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronsLeft, ChevronsRight, Pause, Play, SkipBack, SkipForward, Pencil } from 'lucide-react';
import CodeViewer from './CodeViewer.jsx';
import StructureCard from './Structures.jsx';
import CustomTraceForm from './CustomTraceForm.jsx';
import { getTracer } from '../tracers/index.js';
import { LANGS } from '../highlight.js';
import { computeNotes, fmt } from '../notes.js';

const LS_KEY = 'dsa-site:lang';
const SPEEDS = [0.5, 1, 2];
const BASE_MS = 1400;
// Fixed height on wide screens so the controls never move between steps. It is as tall as the
// window allows once "Run it" scrolls the section under the sticky bar (checked at 1440x900).
const BODY_H = 'lg:h-[clamp(24rem,calc(100dvh-24rem),46rem)]';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Longer solutions get tighter lines, so about 19 lines fit without scrolling at 1440x900.
const lineRemFor = (code) => {
  const n = code.split('\n').length;
  return n > 17 ? 1.5 : n > 14 ? 1.65 : 2;
};

const TAB_ON = 'bg-now-soft text-now-ink';
const TAB_OFF = 'text-muted hover:bg-ghost hover:text-ink';
const LANG_ON = 'bg-ink font-bold text-board dark:bg-frame dark:text-ink';

function loadLang(available) {
  let saved = null;
  try { saved = localStorage.getItem(LS_KEY); } catch { /* ignore */ }
  return available.includes(saved) ? saved : available[0];
}

function IconBtn({ label, onClick, disabled, children, primary }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={`grid h-11 w-11 place-items-center rounded-xl border-2 transition disabled:cursor-not-allowed disabled:opacity-35 ${
        primary
          ? 'border-now bg-now text-on-now hover:opacity-90'
          : 'border-stroke bg-board text-ink hover:bg-ghost disabled:hover:bg-board'
      }`}
    >
      {children}
    </button>
  );
}

export default function Visualizer({ problem }) {
  const traces = Array.isArray(problem.traces) ? problem.traces.filter((t) => Array.isArray(t?.steps) && t.steps.length) : [];
  const solutions = problem.solutions || {};
  const available = LANGS.map((l) => l.id).filter((id) => typeof solutions[id] === 'string');

  const tracer = getTracer(problem.slug);
  const customKey = `dsa-site:custom:${problem.slug}`;
  const [traceIdx, setTraceIdx] = useState(0);
  const [customText, setCustomText] = useState(() => {
    try { return localStorage.getItem(customKey) || ''; } catch { return ''; }
  });
  const [customResult, setCustomResult] = useState(null);
  const [customError, setCustomError] = useState('');
  const [step, setStep] = useState(0);
  const [lang, setLang] = useState(() => loadLang(available.length ? available : ['go']));
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [active, setActive] = useState(false);
  const rootRef = useRef(null);
  const stateRef = useRef(null);

  const isCustom = !!tracer && traceIdx === traces.length;
  const trace = isCustom ? customResult : traces[Math.min(traceIdx, traces.length - 1)];
  const steps = trace?.steps || [];
  const last = steps.length - 1;
  const cur = steps[Math.min(step, last)] || {};
  const prev = step > 0 ? steps[step - 1] : null;
  const effLang = available.includes(lang) ? lang : available[0];

  const goTo = useCallback((i) => setStep(Math.max(0, Math.min(last, i))), [last]);
  const next = useCallback(() => setStep((s) => Math.min(last, s + 1)), [last]);
  const back = useCallback(() => setStep((s) => Math.max(0, s - 1)), []);

  // auto-play
  useEffect(() => {
    if (!playing) return undefined;
    if (step >= last) { setPlaying(false); return undefined; }
    const id = setTimeout(next, BASE_MS / speed);
    return () => clearTimeout(id);
  }, [playing, step, speed, last, next]);

  // keyboard: active when the visualizer is on screen
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setActive(true); return undefined; }
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target;
      const tag = t?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return;
      if (e.key === ' ' && (tag === 'BUTTON' || tag === 'A')) return; // let focused buttons activate normally
      switch (e.key) {
        case 'ArrowRight': next(); break;
        case 'ArrowLeft': back(); break;
        case 'Home': goTo(0); break;
        case 'End': goTo(last); break;
        case ' ': setPlaying((p) => (step >= last ? false : !p)); break;
        default: return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, next, back, goTo, last, step]);

  const changeLang = (id) => {
    setLang(id);
    try { localStorage.setItem(LS_KEY, id); } catch { /* ignore */ }
  };
  const changeTrace = (i) => { setTraceIdx(i); setStep(0); setPlaying(false); };
  // Parse + run the tracer; returns true on success. Always resets to step 1, stopped.
  const runCustom = (text) => {
    if (!tracer) return false;
    setStep(0);
    setPlaying(false);
    try { localStorage.setItem(customKey, text); } catch { /* ignore */ }
    let res;
    try {
      const parsed = tracer.parse(text);
      if (!parsed || !parsed.ok) { setCustomError(parsed?.error || 'Could not read that input.'); return false; }
      res = tracer.run(parsed.args);
    } catch {
      setCustomError('Something went wrong running that input. Try a different one.');
      return false;
    }
    if (!res || !Array.isArray(res.steps) || res.steps.length === 0) {
      setCustomError('That input produced no steps.');
      return false;
    }
    setCustomError('');
    setCustomResult(res);
    return true;
  };
  // No presets at all: Custom is the only view, so auto-run the saved input on mount.
  useEffect(() => {
    if (tracer && traces.length === 0 && customText.trim()) runCustom(customText);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const selectCustom = () => {
    changeTrace(traces.length);
    if (customText.trim() && !customResult) runCustom(customText);
  };
  const togglePlay = () => {
    if (playing) setPlaying(false);
    else { if (step >= last) setStep(0); setPlaying(true); }
  };

  const activeLine = cur.lines?.[effLang] ?? null;
  const doneLines = useMemo(() => {
    const set = new Set();
    for (let i = 0; i < step; i += 1) {
      const n = steps[i]?.lines?.[effLang];
      if (typeof n === 'number') set.add(n);
    }
    return set;
  }, [steps, step, effLang]);

  const notes = useMemo(() => computeNotes(steps, step, effLang), [steps, step, effLang]);

  // If the state column overflows, keep the "now" items in view inside it (never scrolls the page).
  // When they don't all fit at once, the topmost one wins.
  useEffect(() => {
    const box = stateRef.current;
    if (!box || box.scrollHeight <= box.clientHeight + 1) return;
    const rects = [...box.querySelectorAll('[data-now="true"]')].map((el) => el.getBoundingClientRect());
    if (!rects.length) return;
    const pad = 8;
    const b = box.getBoundingClientRect();
    const top = Math.min(...rects.map((r) => r.top)) - pad - b.top;
    const bottom = Math.max(...rects.map((r) => r.bottom)) + pad - b.bottom;
    let delta = Math.max(0, bottom);
    if (top - delta < 0) delta = top;
    if (!delta) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ top: box.scrollTop + delta, behavior: reduce ? 'auto' : 'smooth' });
  }, [step, traceIdx, customResult]);

  if (available.length === 0 || (!trace && !tracer)) {
    return <p className="panel p-6 text-muted">No visualizer trace is available for this problem yet.</p>;
  }

  const vars = cur.vars && typeof cur.vars === 'object' ? Object.entries(cur.vars) : [];
  const structures = Array.isArray(cur.structures) ? cur.structures : [];
  const twoMaps = structures.filter((s) => s?.kind === 'map').length === 2;
  const prevStructures = Array.isArray(prev?.structures) ? prev.structures : [];
  const hasReturned = cur.returned !== null && cur.returned !== undefined;
  const check = cur.check && typeof cur.check === 'object' ? cur.check : null;
  const stepKey = `${traceIdx}:${step}:${isCustom ? customResult?.label : ''}`;
  const returnTone = cur.returned === true ? 'border-true bg-true/10 text-true' : cur.returned === false ? 'border-false bg-false/10 text-false' : 'border-now bg-now-soft text-now-ink';
  const checkTone = check?.value === true ?'border-true text-true' : check?.value === false ? 'border-false text-false' : 'border-now text-now';

  return (
    <div ref={rootRef} className="space-y-3">
      <div className="board">
        {/* header: trace tabs left, language tabs right */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-3">
          {traces.length > 1 || tracer ? (
            <div role="tablist" aria-label="Trace" className="flex flex-wrap gap-1">
              {traces.map((t, i) => (
                <button
                  key={t.id ?? i}
                  role="tab"
                  type="button"
                  aria-selected={i === traceIdx}
                  onClick={() => changeTrace(i)}
                  className={`min-h-9 rounded-lg px-3 font-mono text-sm transition ${i === traceIdx ? TAB_ON : TAB_OFF}`}
                >
                  {t.label || `Trace ${i + 1}`}
                </button>
              ))}
              {tracer && (
                <button
                  role="tab"
                  type="button"
                  aria-selected={isCustom}
                  onClick={selectCustom}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm transition ${isCustom ? TAB_ON : TAB_OFF}`}
                >
                  <Pencil size={14} aria-hidden /> Your own input
                </button>
              )}
            </div>
          ) : (
            <div className="flex min-h-9 items-center px-1 font-mono text-sm text-muted">{trace.label}</div>
          )}
          <div role="tablist" aria-label="Language" className="flex gap-1">
            {LANGS.filter((l) => available.includes(l.id)).map((l) => (
              <button
                key={l.id}
                role="tab"
                type="button"
                aria-selected={l.id === effLang}
                onClick={() => changeLang(l.id)}
                className={`min-h-9 rounded-lg px-3 text-sm transition ${l.id === effLang ? LANG_ON : TAB_OFF}`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        {isCustom && (
          <div className="space-y-2 border-b border-line px-4 py-3">
            <CustomTraceForm tracer={tracer} text={customText} onText={setCustomText} onRun={() => runCustom(customText)} error={customError} />
            {trace && <p className="text-sm text-muted">Your own input: <span className="font-mono text-ink">{trace.label}</span></p>}
          </div>
        )}

        {!trace ? (
          <div className={`grid h-48 place-items-center p-6 text-center text-muted ${BODY_H}`}>
            <div>
              <Pencil className="mx-auto mb-3 text-dim" size={22} aria-hidden />
              <p>Type an input and press Run.</p>
            </div>
          </div>
        ) : (
          <>
            {/* debugger body: fixed height on lg so the controls below never move */}
            <div className={`grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] ${BODY_H}`}>
              <div className="min-w-0 p-2 lg:h-full lg:min-h-0">
                <div className="h-full lg:[&>div]:h-full lg:[&>div]:max-h-none!">
                  <CodeViewer
                    code={solutions[effLang]}
                    lang={effLang}
                    activeLine={activeLine}
                    doneLines={doneLines}
                    notes={notes}
                    lineRem={lineRemFor(solutions[effLang])}
                    maxHeight="34rem"
                    label={`${effLang} solution, stepping`}
                  />
                </div>
              </div>

              <div
                ref={stateRef}
                aria-live="polite"
                className="min-w-0 space-y-5 border-t border-dashed border-line p-5 lg:h-full lg:overflow-y-auto lg:border-l lg:border-t-0"
              >
                <div>
                  <div className="text-sm text-muted">Step {step + 1} of {steps.length}</div>
                  <p className="mt-1 text-xl font-bold leading-snug text-ink">{cur.explain || 'No explanation for this step.'}</p>
                </div>

                {(vars.length > 0 || check || hasReturned) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {vars.map(([k, v]) => {
                      const changed = prev && !same(prev.vars?.[k], v);
                      return (
                        <span
                          key={`${k}-${changed ? stepKey : 'x'}`}
                          className={`inline-flex items-center gap-1.5 rounded-lg border-2 border-stroke-dim px-2.5 py-0.5 font-mono text-sm text-ink ${changed ? 'changed' : ''}`}
                        >
                          {k} = <span className="font-bold tabular-nums text-now">{fmt(v)}</span>
                        </span>
                      );
                    })}
                    {check && (
                      <span className={`inline-flex items-center gap-1.5 rounded-lg border-2 px-2.5 py-0.5 font-mono text-sm font-bold ${checkTone}`}>
                        {String(check.expr)} → {fmt(check.value)}
                      </span>
                    )}
                    {/* in this row, not below the drawings, so the result is always in view */}
                    {hasReturned && (
                      <span className={`pop-in inline-flex items-center gap-2 rounded-lg border-2 px-3 py-0.5 text-sm ${returnTone}`}>
                        <span className="text-ink">Returned</span>
                        <code className="font-mono font-bold">{fmt(cur.returned)}</code>
                      </span>
                    )}
                  </div>
                )}

                {structures.length > 0 && (
                  <div className="flex flex-wrap gap-x-8 gap-y-3">
                    {structures.map((s, i) => (
                      <StructureCard key={`${s?.name ?? s?.kind}-${i}`} s={s} prev={prevStructures.find((p) => p?.name === s?.name && p?.kind === s?.kind) || null} stepKey={stepKey} half={twoMaps && s?.kind === 'map'} />
                    ))}
                  </div>
                )}

              </div>
            </div>

            {/* controls: sticky when stacked; no ancestor may clip (overflow) or sticky breaks */}
            <div className="sticky bottom-3 z-10 border-t border-line bg-board px-4 py-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <IconBtn label="Reset to first step (Home)" onClick={() => { setPlaying(false); goTo(0); }} disabled={step === 0}><SkipBack size={18} aria-hidden /></IconBtn>
                  <IconBtn label="Step back (Left arrow)" onClick={() => { setPlaying(false); back(); }} disabled={step === 0}><ChevronsLeft size={20} aria-hidden /></IconBtn>
                  <IconBtn label={playing ? 'Pause (Space)' : 'Play (Space)'} onClick={togglePlay} primary>
                    {playing ? <Pause size={20} aria-hidden /> : <Play size={20} aria-hidden />}
                  </IconBtn>
                  <IconBtn label="Step forward (Right arrow)" onClick={() => { setPlaying(false); next(); }} disabled={step >= last}><ChevronsRight size={20} aria-hidden /></IconBtn>
                  <IconBtn label="Jump to end (End)" onClick={() => { setPlaying(false); goTo(last); }} disabled={step >= last}><SkipForward size={18} aria-hidden /></IconBtn>
                </div>

                <div className="font-mono text-sm tabular-nums text-muted">
                  Step <span className="font-bold text-ink">{step + 1}</span> / {steps.length}
                </div>

                <div className="ml-auto flex items-center gap-2" role="group" aria-label="Playback speed">
                  <span className="text-sm text-muted">Speed</span>
                  <div className="flex gap-1">
                    {SPEEDS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={s === speed}
                        onClick={() => setSpeed(s)}
                        className={`min-h-9 rounded-lg px-2.5 font-mono text-sm transition ${s === speed ? LANG_ON : TAB_OFF}`}
                      >
                        {s}×
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-3 flex gap-1" role="group" aria-label="Steps">
                {steps.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => { setPlaying(false); goTo(i); }}
                    title={`Go to step ${i + 1}`}
                    aria-label={`Go to step ${i + 1}`}
                    aria-current={i === step ? 'step' : undefined}
                    className="group flex h-6 min-w-0 flex-1 items-center"
                  >
                    <span
                      className={`block w-full rounded-full transition-all duration-200 ${
                        i === step ? 'h-2.5 bg-now' : i < step ? 'h-1.5 bg-now/45 group-hover:h-2.5' : 'h-1.5 bg-line group-hover:h-2.5'
                      }`}
                    />
                  </button>
                ))}
              </div>

              <p className="mt-2 hidden text-sm text-dim lg:block">
                <kbd className="kbd">←</kbd> <kbd className="kbd">→</kbd> step, <kbd className="kbd">Space</kbd> play or pause, <kbd className="kbd">Home</kbd> <kbd className="kbd">End</kbd> first or last step
              </p>
            </div>
          </>
        )}
      </div>

      <p className="text-sm text-muted">Blue is where the program is now. Green is true, red is false.</p>
    </div>
  );
}
