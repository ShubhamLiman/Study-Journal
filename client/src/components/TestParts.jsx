import { useEffect, useRef } from 'react';
import { ArrowDown, ArrowUp, Check, ChevronRight, Hourglass, Play, Wrench, X } from 'lucide-react';
import CodeViewer from './CodeViewer.jsx';
import { SectionTitle } from './Goroutines.jsx';
import { compareLetters, splitOutput, testWords } from '../testRun.js';

const arr = (v) => (Array.isArray(v) ? v : []);

const TONE_TEXT = { now: 'text-now', wait: 'text-wait', true: 'text-true', false: 'text-false' };
const TEST_ICON = { play: Play, wait: Hourglass, check: Check, x: X };
const PHASE = {
  red: { word: 'Red', Icon: X, color: 'text-false' },
  green: { word: 'Green', Icon: Check, color: 'text-true' },
  refactor: { word: 'Refactor', Icon: Wrench, color: 'text-now' },
};
const phaseOf = (p) => PHASE[p] || PHASE.red;

// Fixed sizes: the player reserves room for the most tests of a stage, so nothing moves.
const TEST_ROW_REM = 1.75;
const TEST_GAP_REM = 0.125;
const LETTER_REM = 2;

const stack = (n, item, gap) => `${n * item + Math.max(0, n - 1) * gap}rem`;

/** The word of a phase, as used in "Next: Green". */
export const phaseWord = (phase) => phaseOf(phase).word;

/** The track: one group of stage tabs per round. `stages` is the flat list; `index` the selected one. */
export function Track({ stages, index, onSelect }) {
  const groups = [];
  stages.forEach((s, i) => {
    if (s.firstInRound || !groups.length) groups.push({ no: s.roundNo, title: s.roundTitle, items: [] });
    groups[groups.length - 1].items.push({ s, i });
  });
  return (
    <div role="tablist" aria-label="Stage" className="flex min-w-0 flex-wrap items-end gap-x-5 gap-y-2">
      {groups.map((g) => (
        <div key={g.no}>
          <div className="mb-1 text-sm leading-none text-muted">{g.no} {g.title}</div>
          <div className="flex items-center gap-0.5">
            {g.items.map(({ s, i }, k) => {
              const { word, Icon, color } = phaseOf(s.phase);
              const on = i === index;
              return (
                <span key={s.id ?? i} className="flex items-center gap-0.5">
                  {k > 0 && <ChevronRight size={16} className="text-dim" aria-hidden />}
                  <button
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => onSelect(i)}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 px-3 text-sm transition ${
                      on ? 'border-now bg-now-soft font-bold text-now-ink' : 'border-transparent text-muted hover:bg-ghost hover:text-ink'
                    }`}
                  >
                    <Icon size={15} strokeWidth={on ? 3 : 2.5} className={color} aria-hidden />
                    {word}
                  </button>
                </span>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * One file: a header of fixed height (name, "running here", and for the code file the call), then the code.
 * `call` is only passed to the second pane, which has `showsCall`: on a phone its header keeps a second line free for it.
 */
export function CodePane({ file, activeLine, tags, notes, newLines, call, showsCall = false, resetKey }) {
  const here = activeLine != null;
  const hasCall = call && typeof call.text === 'string';
  const returned = hasCall && typeof call.returned === 'string' ? call.returned : null;
  return (
    <div className="flex min-h-0 min-w-0 flex-col">
      <div className={`flex h-9 shrink-0 items-center justify-between gap-x-3 overflow-hidden px-2 text-sm ${showsCall ? 'max-sm:h-14 max-sm:flex-col max-sm:items-start max-sm:justify-start' : ''}`}>
        <span className={`flex min-w-0 items-center gap-2 font-mono ${here ? 'font-bold text-ink' : 'text-muted'}`}>
          <span className="truncate">{file?.name || 'file'}</span>
          {here && (
            <span className="inline-flex flex-none items-center gap-1 font-sans text-now">
              <span className="h-2 w-2 rounded-full bg-now" aria-hidden />
              running here
            </span>
          )}
        </span>
        {hasCall && (
          <span className="flex min-w-0 flex-none items-center gap-1.5 whitespace-nowrap font-mono" title="The call that runs now">
            <ArrowDown size={15} className="text-muted" aria-label="called with" />
            <span className="font-bold text-ink">{call.text}</span>
            {returned !== null && (
              <>
                <ArrowUp size={15} className="text-now" aria-label="returns" />
                <span className="font-bold text-now">{returned}</span>
              </>
            )}
          </span>
        )}
      </div>
      <div className="min-h-0 flex-1 [tab-size:4] [&>div]:py-1! lg:[&>div]:h-full lg:[&>div]:max-h-none!">
        <CodeViewer
          key={`${resetKey}-${file?.name}`}
          code={typeof file?.code === 'string' ? file.code : ''}
          lang="go"
          activeLine={activeLine}
          tags={tags}
          notes={notes}
          newLines={newLines}
          lineRem={1.3}
          maxHeight="16rem"
          label={`${file?.name || 'Go file'}, stepping`}
        />
      </div>
    </div>
  );
}

/** One fixed-height row per test, room for the most tests of the stage. */
export function TestsPanel({ tests, reserve, buildFailed }) {
  const list = arr(tests);
  const rows = Math.max(1, reserve);
  return (
    <section aria-label="Tests" className="shrink-0">
      <SectionTitle>Tests</SectionTitle>
      <div className="box-content flex flex-col rounded-xl border border-line px-3 py-0.5" style={{ height: stack(rows, TEST_ROW_REM, TEST_GAP_REM), gap: `${TEST_GAP_REM}rem` }}>
        {list.length === 0 ? (
          <div className="flex items-center text-muted" style={{ height: `${TEST_ROW_REM}rem` }}>
            {buildFailed ? 'No test could run' : 'No test has started yet'}
          </div>
        ) : (
          list.map((t, i) => {
            const { word, tone, icon } = testWords(t);
            const Icon = TEST_ICON[icon] || Hourglass;
            return (
              <div
                key={`${t?.name}-${i}`}
                data-now={t?.state === 'running' ? 'true' : undefined}
                className="flex shrink-0 items-center justify-between gap-3"
                style={{ height: `${TEST_ROW_REM}rem`, paddingLeft: `${(Number(t?.depth) || 0) * 1.25}rem` }}
              >
                <span className="min-w-0 truncate font-mono text-sm font-bold text-ink" title={t?.name}>{t?.name}</span>
                <span className={`flex flex-none items-center gap-1.5 text-sm font-bold ${TONE_TEXT[tone]}`}>
                  <Icon size={14} strokeWidth={3} aria-hidden />
                  {word}
                </span>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

// a space is drawn as a low bracket, so that it can be seen
function Letter({ ch, state }) {
  const look = {
    quiet: 'border-line bg-board text-ink',
    same: 'border-true bg-board text-true',
    diff: 'border-[3px] border-false bg-board font-bold text-false',
    gap: 'border-dashed border-false text-false',
  }[state];
  return (
    <span
      className={`grid min-w-0 max-w-8 flex-1 place-items-center rounded-md border-2 font-mono text-sm ${look}`}
      style={{ height: `${LETTER_REM}rem` }}
    >
      {ch === ' ' ? <span className="h-2 w-3 border-x-2 border-b-2 border-dim" aria-label="space" /> : ch}
    </span>
  );
}

function LetterRow({ label, value, state, diffAt }) {
  const chars = value == null ? null : Array.from(value);
  return (
    <div className="flex items-center gap-1" style={{ height: `${LETTER_REM}rem` }}>
      <span className="w-10 flex-none font-mono text-sm text-dim">{label}</span>
      {chars === null ? (
        <span className="text-muted">not set yet</span>
      ) : (
        <>
          {chars.map((ch, i) => (
            <Letter key={i} ch={ch} state={state === 'same' ? 'same' : diffAt === i ? 'diff' : 'quiet'} />
          ))}
          {state === 'different' && diffAt === chars.length && <Letter ch="" state="gap" />}
        </>
      )}
    </div>
  );
}

/** got above want, one box per letter, and the result beside the title: always the same height. */
export function ComparePanel({ compare }) {
  const got = typeof compare?.got === 'string' ? compare.got : null;
  const want = typeof compare?.want === 'string' ? compare.want : null;
  const result = compare?.result;
  const compared = (result === 'same' || result === 'different') && got !== null && want !== null;
  const diffAt = compared && result === 'different' ? compareLetters(got, want) : -1;
  const rowState = compared ? (result === 'same' ? 'same' : 'different') : 'quiet';
  return (
    <section aria-label="got and want" className="shrink-0">
      <div className="flex items-start justify-between gap-3">
        <SectionTitle>got and want</SectionTitle>
        <p className="text-sm font-bold leading-none" aria-live="polite">
          {compared && result === 'same' && <span className="text-true">the same</span>}
          {compared && result === 'different' && <span className="text-false">{diffAt >= 0 ? `first difference at letter ${diffAt + 1}` : 'different'}</span>}
        </p>
      </div>
      <div className="flex flex-col gap-1 rounded-xl border border-line px-3 py-1.5">
        <LetterRow label="got" value={got} state={rowState} diffAt={diffAt} />
        <LetterRow label="want" value={want} state={rowState} diffAt={diffAt} />
      </div>
    </section>
  );
}

const WORD_TONE = { fail: 'text-false', pass: 'text-true', run: 'text-muted' };

/** The terminal: `$ go test`, then the output; scrolls to its end. Lines that came with this step pop in. */
export function Terminal({ command, output, previous, resetKey }) {
  const boxRef = useRef(null);
  const lines = arr(output);
  const before = Math.min(arr(previous).length, lines.length);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ top: box.scrollHeight, behavior: reduce ? 'auto' : 'smooth' });
  }, [lines.length, resetKey]);
  return (
    <section aria-label="Terminal" className="flex min-h-[7.25rem] flex-col lg:flex-1">
      <SectionTitle>Terminal</SectionTitle>
      <div
        ref={boxRef}
        className="min-h-[5.5rem] flex-1 overflow-auto rounded-xl border border-line bg-ghost px-3 py-1.5 font-mono text-[14px] leading-[1.45] text-ink [tab-size:4] max-lg:max-h-60"
      >
        <div className="whitespace-pre-wrap break-words"><span className="text-dim">$</span> {command || 'go test'}</div>
        {lines.map((l, i) => {
          const { lead, word, rest, tone } = splitOutput(l);
          return (
            <div key={i} className={`whitespace-pre-wrap break-words ${i >= before && before !== lines.length ? 'pop-in' : ''}`}>
              {lead}
              {word && <span className={WORD_TONE[tone]}>{word}</span>}
              {rest === '' && !word ? ' ' : rest}
            </div>
          );
        })}
      </div>
    </section>
  );
}
