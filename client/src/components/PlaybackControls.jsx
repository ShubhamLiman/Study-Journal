import { ChevronsLeft, ChevronsRight, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { InlineText } from './MiniMarkdown.jsx';
import { SPEEDS } from '../usePlayback.js';

const TAB_OFF = 'text-muted hover:bg-ghost hover:text-ink';
const LANG_ON = 'bg-ink font-bold text-board dark:bg-frame dark:text-ink';

function IconBtn({ label, onClick, disabled, children, primary }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={`grid h-11 w-11 min-w-0 shrink place-items-center rounded-xl border-2 transition disabled:cursor-not-allowed disabled:opacity-35 ${
        primary
          ? 'border-now bg-now text-on-now hover:opacity-90'
          : 'border-stroke bg-board text-ink hover:bg-ghost disabled:hover:bg-board'
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Only below the lg width, where the code and the rest are stacked: what this step does, right above the buttons, so
 * that it is always on the screen. The longest text of the run keeps the room free, so the buttons do not move.
 * screen: the lines printed so far, for a lesson; the last one is shown.
 */
export function StepText({ steps, at, render, screen = null }) {
  const show = render ?? ((s) => (s.explain ? <InlineText text={s.explain} /> : 'No explanation for this step.'));
  const longest = steps.reduce((a, s) => (String(s?.explain ?? '').length > String(a?.explain ?? '').length ? s : a), steps[0]);
  const text = 'col-start-1 row-start-1 m-0 min-w-0 font-bold leading-snug text-ink';
  return (
    <div className="mb-3 lg:hidden">
      <div className="grid grid-cols-[minmax(0,1fr)]">
        <p className={`${text} invisible`} aria-hidden>{show(longest ?? {})}</p>
        <p className={text} aria-live="polite">{show(steps[at] ?? {})}</p>
      </div>
      {screen && (
        <p className="mt-2 flex h-8 items-center gap-2 rounded-lg bg-ghost px-2.5">
          <span className="flex-none text-sm text-muted">Screen</span>
          <span className="min-w-0 truncate font-mono text-[15px] text-ink">{screen.length ? screen.at(-1) || ' ' : ' '}</span>
        </p>
      )}
    </div>
  );
}

/**
 * The control bar. pb = the object returned by usePlayback. The bar is sticky when stacked:
 * no ancestor may clip (overflow) or sticky breaks.
 */
export default function PlaybackControls({ pb, length, canPlay = true, right = null, showKeys = true, dock = null, offText = 'Turn off "Predict first" to play' }) {
  const { step, last, playing, speed, setSpeed, setPlaying, goTo, back, next, togglePlay } = pb;
  return (
    // a low window (a phone on its side) has no room for a bar that stays
    <div className="sticky bottom-0 z-10 border-t border-line bg-board px-3 py-2 sm:bottom-3 sm:px-4 sm:py-3 [@media(max-height:30rem)]:static">
      {dock}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2 sm:gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-1 sm:flex-none sm:gap-2">
          <IconBtn label="Reset to first step (Home)" onClick={() => { setPlaying(false); goTo(0); }} disabled={step === 0}><SkipBack size={18} aria-hidden /></IconBtn>
          <IconBtn label="Step back (Left arrow)" onClick={() => { setPlaying(false); back(); }} disabled={step === 0}><ChevronsLeft size={20} aria-hidden /></IconBtn>
          <IconBtn
            label={canPlay ? (playing ? 'Pause (Space)' : 'Play (Space)') : offText}
            onClick={togglePlay}
            disabled={!canPlay}
            primary
          >
            {playing ? <Pause size={20} aria-hidden /> : <Play size={20} aria-hidden />}
          </IconBtn>
          <IconBtn label="Step forward (Right arrow)" onClick={() => { setPlaying(false); next(); }} disabled={step >= last}><ChevronsRight size={20} aria-hidden /></IconBtn>
          <IconBtn label="Jump to end (End)" onClick={() => { setPlaying(false); goTo(last); }} disabled={step >= last}><SkipForward size={18} aria-hidden /></IconBtn>
        </div>

        <div className="font-mono text-sm tabular-nums text-muted max-sm:hidden">
          Step <span className="font-bold text-ink">{step + 1}</span> / {length}
        </div>

        {/* on a phone one button goes through the speeds */}
        {!right && (
          <button
            type="button"
            onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])}
            aria-label={`Speed ${speed}×, change it`}
            className="min-h-11 min-w-11 flex-none rounded-xl px-1 font-mono text-sm text-muted hover:bg-ghost hover:text-ink sm:hidden"
          >
            {speed}×
          </button>
        )}
        {right || (
          <div className="ml-auto hidden items-center gap-2 sm:flex" role="group" aria-label="Playback speed">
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
        )}
      </div>

      {/* Gap: 4px up to 61 steps, then smaller, so the gaps never add up to more than 240px and the bar fits a phone. */}
      <div className="mt-1 flex items-center gap-3 sm:mt-3">
      <div className="flex min-w-0 flex-1" style={{ gap: `${Math.min(4, 240 / Math.max(1, length - 1))}px` }} role="group" aria-label="Steps">
        {Array.from({ length }, (_, i) => (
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
        <span className="flex-none font-mono text-sm tabular-nums text-muted sm:hidden">
          <span className="sr-only">Step </span><span className="font-bold text-ink">{step + 1}</span>/{length}
        </span>
      </div>

      {showKeys && (
        <p className="mt-2 hidden text-sm text-dim lg:block">
          <kbd className="kbd">←</kbd> <kbd className="kbd">→</kbd> step, <kbd className="kbd">Space</kbd> play or pause, <kbd className="kbd">Home</kbd> <kbd className="kbd">End</kbd> first or last step
        </p>
      )}
    </div>
  );
}
