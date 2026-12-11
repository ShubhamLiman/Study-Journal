import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronsLeft, ChevronsRight, Pause, Play, SkipBack, SkipForward, CheckCircle2, Keyboard, Variable, Pencil } from 'lucide-react';
import CodeViewer from './CodeViewer.jsx';
import StructureCard from './Structures.jsx';
import CustomTraceForm from './CustomTraceForm.jsx';
import { getTracer } from '../tracers/index.js';
import { LANGS } from '../highlight.js';

const LS_KEY = 'dsa-site:lang';
const SPEEDS = [0.5, 1, 2];
const BASE_MS = 1400;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const fmt = (v) => (typeof v === 'string' ? JSON.stringify(v) : v === null || v === undefined ? 'null' : typeof v === 'object' ? JSON.stringify(v) : String(v));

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
      className={`grid h-10 w-10 place-items-center rounded-xl border transition disabled:cursor-not-allowed disabled:opacity-35 ${
        primary
          ? 'border-accent bg-accent text-ink-950 hover:bg-accent-soft disabled:hover:bg-accent'
          : 'border-white/10 bg-white/[0.04] text-fg hover:bg-white/[0.09] disabled:hover:bg-white/[0.04]'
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

  if (available.length === 0 || (!trace && !tracer)) {
    return <p className="card p-6 text-muted">No visualizer trace is available for this problem yet.</p>;
  }

  const vars = cur.vars && typeof cur.vars === 'object' ? Object.entries(cur.vars) : [];
  const structures = Array.isArray(cur.structures) ? cur.structures : [];
  const prevStructures = Array.isArray(prev?.structures) ? prev.structures : [];
  const hasReturned = cur.returned !== null && cur.returned !== undefined;
  const check = cur.check && typeof cur.check === 'object' ? cur.check : null;
  const stepKey = `${traceIdx}:${step}:${isCustom ? customResult?.label : ''}`;

  return (
    <div ref={rootRef} className="space-y-4">
      {/* selectors */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {traces.length > 1 || tracer ? (
          <div role="tablist" aria-label="Trace" className="flex flex-wrap gap-1 rounded-xl border border-white/10 bg-ink-900 p-1">
            {traces.map((t, i) => (
              <button
                key={t.id ?? i}
                role="tab"
                type="button"
                aria-selected={i === traceIdx}
                onClick={() => changeTrace(i)}
                className={`rounded-lg px-3 py-1.5 font-mono text-xs transition ${
                  i === traceIdx ? 'bg-accent/20 text-accent-soft ring-1 ring-inset ring-accent/40' : 'text-muted hover:bg-white/[0.06] hover:text-fg'
                }`}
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
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-xs transition ${
                  isCustom ? 'bg-accent/20 text-accent-soft ring-1 ring-inset ring-accent/40' : 'text-muted hover:bg-white/[0.06] hover:text-fg'
                }`}
              >
                <Pencil size={12} aria-hidden /> Custom
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-lg border border-white/10 bg-ink-900 px-3 py-1.5 font-mono text-xs text-muted">{trace.label}</div>
        )}
        <div role="tablist" aria-label="Language" className="flex gap-1 rounded-xl border border-white/10 bg-ink-900 p-1">
          {LANGS.filter((l) => available.includes(l.id)).map((l) => (
            <button
              key={l.id}
              role="tab"
              type="button"
              aria-selected={l.id === effLang}
              onClick={() => changeLang(l.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                l.id === effLang ? 'bg-white/10 text-fg' : 'text-muted hover:bg-white/[0.06] hover:text-fg'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {isCustom && (
        <CustomTraceForm tracer={tracer} text={customText} onText={setCustomText} onRun={() => runCustom(customText)} error={customError} />
      )}

      {!trace ? (
        <div className="card grid h-48 place-items-center p-6 text-center text-muted lg:h-[clamp(22rem,calc(100dvh-26rem),36rem)]">
          <div>
            <Pencil className="mx-auto mb-3 text-dim" size={22} aria-hidden />
            <p>Type an input and press Run.</p>
          </div>
        </div>
      ) : (
      <>
      {isCustom && (
        <div className="font-mono text-xs text-muted">
          <span className="rounded-md bg-accent/15 px-2 py-0.5 text-accent-soft">Custom</span> {trace.label}
        </div>
      )}

      {/* debugger body: fixed height on lg so the controls below never move */}
      <div className="grid gap-4 lg:h-[clamp(22rem,calc(100dvh-26rem),36rem)] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div className="card overflow-hidden p-2 lg:h-full lg:min-h-0">
          <div className="h-full lg:[&>div]:h-full lg:[&>div]:max-h-none!">
            <CodeViewer code={solutions[effLang]} lang={effLang} activeLine={activeLine} doneLines={doneLines} maxHeight="34rem" label={`${effLang} solution, stepping`} />
          </div>
        </div>

        <div className="min-w-0 space-y-3 lg:h-full lg:overflow-y-auto lg:pr-1">
          <div className="min-h-[7.5rem] rounded-2xl border border-accent/30 bg-accent/[0.08] p-4" aria-live="polite">
            <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-accent">
              Step {step + 1} of {steps.length}
            </div>
            <p className="text-[15px] leading-relaxed text-fg">{cur.explain || 'No explanation for this step.'}</p>
          </div>

          <div className="flex min-h-[2.75rem] flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 font-mono text-sm">
            <span className="text-[11px] font-sans font-semibold uppercase tracking-wider text-dim">Check</span>
            {!check ? (
              <span className="font-sans text-dim">No condition on this line</span>
            ) : (
              <>
              <code className="text-fg">{String(check.expr)}</code>
              <span className="text-dim">→</span>
              <span
                className={`rounded-md px-2 py-0.5 font-semibold ${
                  check.value === true ? 'bg-emerald-400/15 text-emerald-300' : check.value === false ? 'bg-rose-400/15 text-rose-300' : 'bg-white/10 text-fg'
                }`}
              >
                {fmt(check.value)}
              </span>
              </>
            )}
          </div>

          {(
            <div className="card min-h-[4.5rem] p-4">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-dim">
                <Variable size={13} aria-hidden /> Variables
              </div>
              {vars.length === 0 && <span className="text-sm text-dim">No variables yet</span>}
              <div className="flex flex-wrap gap-2">
                {vars.map(([k, v]) => {
                  const changed = prev && !same(prev.vars?.[k], v);
                  return (
                    <span
                      key={`${k}-${changed ? stepKey : 'x'}`}
                      className={`inline-flex items-center overflow-hidden rounded-lg border border-white/10 font-mono text-sm ${changed ? 'changed' : ''}`}
                    >
                      <span className="bg-white/[0.05] px-2 py-1 text-muted">{k}</span>
                      <span className="px-2.5 py-1 font-semibold tabular-nums text-accent-soft">{fmt(v)}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {structures.map((s, i) => (
            <StructureCard key={`${s?.name ?? s?.kind}-${i}`} s={s} prev={prevStructures.find((p) => p?.name === s?.name && p?.kind === s?.kind) || null} stepKey={stepKey} />
          ))}

          {hasReturned && (
            <div className="pop-in flex items-center gap-3 rounded-2xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-3" role="status">
              <CheckCircle2 className="text-emerald-300" size={22} aria-hidden />
              <span className="text-sm text-emerald-100">
                Returned <code className="rounded-md bg-black/30 px-2 py-0.5 font-mono text-base font-semibold text-emerald-300">{fmt(cur.returned)}</code>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* controls: sticky when stacked, in normal flow (and stable) on lg */}
      <div className="card sticky bottom-3 z-10 bg-ink-900/90 p-4 backdrop-blur">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <IconBtn label="Reset to first step (Home)" onClick={() => { setPlaying(false); goTo(0); }} disabled={step === 0}><SkipBack size={17} aria-hidden /></IconBtn>
            <IconBtn label="Step back (Left arrow)" onClick={() => { setPlaying(false); back(); }} disabled={step === 0}><ChevronsLeft size={18} aria-hidden /></IconBtn>
            <IconBtn label={playing ? 'Pause (Space)' : 'Play (Space)'} onClick={togglePlay} primary>
              {playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
            </IconBtn>
            <IconBtn label="Step forward (Right arrow)" onClick={() => { setPlaying(false); next(); }} disabled={step >= last}><ChevronsRight size={18} aria-hidden /></IconBtn>
            <IconBtn label="Jump to end (End)" onClick={() => { setPlaying(false); goTo(last); }} disabled={step >= last}><SkipForward size={17} aria-hidden /></IconBtn>
          </div>

          <div className="font-mono text-sm tabular-nums text-muted">
            Step <span className="font-semibold text-fg">{step + 1}</span> / {steps.length}
          </div>

          <div className="ml-auto flex items-center gap-2" role="group" aria-label="Playback speed">
            <span className="text-xs text-dim">Speed</span>
            <div className="flex gap-1 rounded-lg border border-white/10 bg-ink-900 p-0.5">
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={s === speed}
                  onClick={() => setSpeed(s)}
                  className={`rounded-md px-2 py-1 font-mono text-xs transition ${s === speed ? 'bg-white/10 text-fg' : 'text-muted hover:text-fg'}`}
                >
                  {s}×
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 flex gap-1" role="group" aria-label="Steps">
          {steps.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => { setPlaying(false); goTo(i); }}
              title={`Go to step ${i + 1}`}
              aria-label={`Go to step ${i + 1}`}
              aria-current={i === step ? 'step' : undefined}
              className="group flex h-5 min-w-0 flex-1 items-center"
            >
              <span
                className={`block w-full rounded-full transition-all duration-200 ${
                  i === step ? 'h-2.5 bg-accent shadow-[0_0_10px_rgba(34,211,238,0.6)]' : i < step ? 'h-1.5 bg-accent/45 group-hover:h-2.5' : 'h-1.5 bg-white/12 group-hover:h-2.5'
                }`}
              />
            </button>
          ))}
        </div>

        <div className="mt-3 hidden items-center gap-2 text-xs text-dim lg:flex">
          <Keyboard size={14} aria-hidden />
          <span>
            <kbd className="kbd">←</kbd> <kbd className="kbd">→</kbd> step · <kbd className="kbd">Space</kbd> play/pause · <kbd className="kbd">Home</kbd> <kbd className="kbd">End</kbd> first/last
          </span>
        </div>
      </div>
      </>
      )}
    </div>
  );
}
