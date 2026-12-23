import { useEffect, useRef } from 'react';
import { ArrowDown, ArrowUp, Check, ChevronRight, FlaskConical, Hourglass, Play, Timer, Wrench, X } from 'lucide-react';
import CodeViewer from './CodeViewer.jsx';
import { SectionTitle } from './Goroutines.jsx';
import { scrollBox } from '../follow.js';
import { compareLetters, longestLine, splitOutput, testWords } from '../testRun.js';

const arr = (v) => (Array.isArray(v) ? v : []);

const TONE_TEXT = { now: 'text-now', wait: 'text-wait', true: 'text-true', false: 'text-false' };
const TEST_ICON = { play: Play, wait: Hourglass, check: Check, x: X, timer: Timer };
const PHASE = {
  red: { word: 'Red', Icon: X, color: 'text-false' },
  green: { word: 'Green', Icon: Check, color: 'text-true' },
  refactor: { word: 'Refactor', Icon: Wrench, color: 'text-now' },
  try: { word: 'Try it', Icon: FlaskConical, color: 'text-pattern' },
};
const phaseOf = (p) => PHASE[p] || PHASE.red;

// Fixed sizes: the player reserves room for the most tests of a stage, so nothing moves.
const testRow = (rows) => (rows > 3 ? 1.4 : 1.75); // rem; lower rows for many tests leave more room for the terminal
const TEST_GAP_REM = 0.125;
const LETTER_REM = 2;

// The line that panics: the red tone instead of the blue "now" tone (line background, left bar, arrow and line number).
const PANIC_LINE = '[&_.code-line.active]:border-l-false [&_.code-line.active]:bg-false/15 [&_.code-line.active_.gutter]:text-false [&_.code-line.active_svg]:text-false';

const stack = (n, item, gap) => `${n * item + Math.max(0, n - 1) * gap}rem`;

/** The name of a stage, as used in "Next: Green": its own label (for an experiment), or the word of its phase. */
export const stageWord = (stage) => stage?.label || phaseOf(stage?.phase).word;

const TAB = 'inline-flex items-center gap-1.5 border-2 text-sm transition';
const TAB_ON = 'border-now bg-now-soft font-bold text-now-ink';
const TAB_OFF = 'border-transparent text-muted hover:bg-ghost hover:text-ink';

/** One tab per round, with a small icon for each of its stages. Opens the round at its first stage. */
export function RoundTabs({ stages, index, onSelect }) {
  const rounds = [];
  stages.forEach((s, i) => {
    if (s.firstInRound || !rounds.length) rounds.push({ no: s.roundNo, title: s.roundTitle, first: i, phases: [] });
    rounds[rounds.length - 1].phases.push(s.phase);
  });
  return (
    <div role="tablist" aria-label="Round" className="flex min-w-0 gap-1 max-sm:overflow-x-auto sm:flex-wrap max-sm:[&>button]:flex-none">
      {rounds.map((r) => {
        const on = r.no === stages[index]?.roundNo;
        return (
          <button key={r.no} type="button" role="tab" aria-selected={on} onClick={() => onSelect(r.first)} className={`${TAB} min-h-9 rounded-lg px-2.5 ${on ? TAB_ON : TAB_OFF}`}>
            <span>{r.no} {r.title}</span>
            <span className="ml-0.5 flex items-center gap-px" aria-hidden>
              {r.phases.map((p, k) => { const { Icon, color } = phaseOf(p); return <Icon key={k} size={12} strokeWidth={3} className={color} />; })}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** The stages of the round that is open: red, green, refactor, and things to try. */
export function StageTabs({ stages, index, onSelect }) {
  const no = stages[index]?.roundNo;
  const items = stages.map((s, i) => ({ s, i })).filter(({ s }) => s.roundNo === no);
  return (
    <div role="tablist" aria-label="Stage" className="flex min-w-0 flex-wrap items-center gap-0.5">
      {items.map(({ s, i }, k) => {
        const { Icon, color } = phaseOf(s.phase);
        const on = i === index;
        return (
          <span key={s.id ?? i} className="flex items-center gap-0.5">
            {k > 0 && <ChevronRight size={16} className="text-dim" aria-hidden />}
            <button type="button" role="tab" aria-selected={on} onClick={() => onSelect(i)} className={`${TAB} min-h-9 rounded-full px-3 ${on ? TAB_ON : TAB_OFF}`}>
              <Icon size={15} strokeWidth={on ? 3 : 2.5} className={color} aria-hidden />
              {stageWord(s)}
            </button>
          </span>
        );
      })}
    </div>
  );
}

/**
 * One file: a header of fixed height (name, "running here", and for the code file the call), then the code.
 * `call` is only passed to the second pane, which has `showsCall`: on a phone its header keeps a second line free for it.
 */
export function CodePane({ file, activeLine, tags, notes, newLines, call, showsCall = false, panic = false, small = false, resetKey, followKey }) {
  const here = activeLine != null;
  const veryLong = longestLine([{ files: [file] }]) > 74; // only this pane gets smaller code
  const hasCall = call && typeof call.text === 'string';
  const returned = hasCall && typeof call.returned === 'string' ? call.returned : null;
  return (
    <div className="flex min-h-0 min-w-0 flex-col">
      <div className={`flex h-9 shrink-0 items-center justify-between gap-x-3 overflow-hidden px-2 text-sm ${showsCall ? 'max-sm:h-14 max-sm:flex-col max-sm:items-start max-sm:justify-start' : ''}`}>
        <span className={`flex min-w-0 flex-none items-center gap-2 font-mono ${here ? 'font-bold text-ink' : 'text-muted'}`}>
          <span className="truncate">{file?.name || 'file'}</span>
          {here && !panic && (
            <span className="inline-flex flex-none items-center gap-1 font-sans text-now">
              <span className="h-2 w-2 rounded-full bg-now" aria-hidden />
              running here
            </span>
          )}
          {here && panic && (
            <span className="inline-flex flex-none items-center gap-1 rounded-full border-2 border-false bg-false/10 px-2 font-sans text-sm font-bold text-false">
              <X size={14} strokeWidth={3} aria-hidden />
              panic
            </span>
          )}
        </span>
        {hasCall && (
          <span className="flex min-w-0 max-w-full items-center gap-1.5 whitespace-nowrap font-mono" title={`The call that runs now: ${call.text}${returned === null ? '' : `, which returns ${returned}`}`}>
            <ArrowDown size={15} className="flex-none text-muted" aria-label="called with" />
            <span className="min-w-0 truncate font-bold text-ink">{call.text}</span>
            {returned !== null && (
              <>
                <ArrowUp size={15} className="flex-none text-now" aria-label="returns" />
                <span className="min-w-0 truncate font-bold text-now">{returned}</span>
              </>
            )}
          </span>
        )}
      </div>
      <div className={`min-h-0 flex-1 [tab-size:4] ${panic && here ? PANIC_LINE : ''} ${veryLong ? 'lg:[&>div]:text-[13px]' : small ? 'lg:[&>div]:text-[14px]' : ''} [&_.gutter]:w-11 [&_.text]:pr-0 [&>div]:py-1! lg:[&>div]:h-full lg:[&>div]:max-h-none!`}>
        <CodeViewer
          key={`${resetKey}-${file?.name}`}
          code={typeof file?.code === 'string' ? file.code : ''}
          lang="go"
          activeLine={activeLine}
          tags={tags}
          notes={notes}
          newLines={newLines}
          lineRem={1.3}
          maxHeight="min(16rem, 26vh)"
          followKey={followKey}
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
  const rowRem = testRow(rows);
  const boxRef = useRef(null);
  // When the column is short (many tests, a narrow column), this panel is the one that gives way: it gets
  // shorter and scrolls, and the running test is kept in view (with none running, the last one, which is
  // the one that just finished). The terminal below keeps its room.
  const states = list.map((t) => `${t?.state}${t?.failed ? '!' : ''}`).join();
  useEffect(() => {
    const box = boxRef.current;
    const row = box?.querySelector('[data-now="true"]') ?? box?.lastElementChild;
    if (!box || !row || box.scrollHeight <= box.clientHeight) return;
    const top = row.offsetTop; // the box is "relative", so this is measured from its top
    if (top < box.scrollTop) box.scrollTop = top;
    else if (top + row.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top + row.offsetHeight - box.clientHeight;
  }, [states]);
  return (
    <section aria-label="Tests" className="flex shrink-0 flex-col lg:min-h-[5.5rem] lg:shrink">
      <SectionTitle>Tests</SectionTitle>
      <div ref={boxRef} className="relative box-content flex min-h-0 flex-col overflow-y-auto rounded-xl border border-line px-3 py-0.5 lg:shrink" style={{ height: stack(rows, rowRem, TEST_GAP_REM), gap: `${TEST_GAP_REM}rem` }}>
        {list.length === 0 ? (
          <div className="flex items-center text-muted" style={{ height: `${rowRem}rem` }}>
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
                style={{ height: `${rowRem}rem`, paddingLeft: `${(Number(t?.depth) || 0) * 1.25}rem` }}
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

function LetterRow({ label, width, value, state, diffAt }) {
  const chars = value == null ? null : Array.from(value);
  return (
    <div className="flex items-center gap-1" style={{ height: `${LETTER_REM}rem` }}>
      <span className="flex-none font-mono text-sm text-dim" style={{ width }}>{label}</span>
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

/**
 * got above want, one box per letter, and the result beside the title: always the same height.
 * names: what the test calls them, for example { got: 'sum', want: 'expected' }.
 */
export function ComparePanel({ compare, names }) {
  const gotName = names?.got || 'got';
  const wantName = names?.want || 'want';
  const width = `${Math.max(gotName.length, wantName.length) * 0.5625 + 0.25}rem`;
  const got = typeof compare?.got === 'string' ? compare.got : null;
  const want = typeof compare?.want === 'string' ? compare.want : null;
  const result = compare?.result;
  const compared = (result === 'same' || result === 'different') && got !== null && want !== null;
  const diffAt = compared && result === 'different' ? compareLetters(got, want) : -1;
  const rowState = compared ? (result === 'same' ? 'same' : 'different') : 'quiet';
  return (
    <section aria-label={`${gotName} and ${wantName}`} className="shrink-0">
      <div className="flex items-start justify-between gap-3">
        <SectionTitle>{gotName} and {wantName}</SectionTitle>
        <p className="text-sm font-bold leading-none" aria-live="polite">
          {compared && result === 'same' && <span className="text-true">the same</span>}
          {compared && result === 'different' && <span className="text-false">{diffAt >= 0 ? (names ? 'different' : `first difference at letter ${diffAt + 1}`) : 'different'}</span>}
        </p>
      </div>
      <div className="flex flex-col gap-1 rounded-xl border border-line px-3 py-1.5">
        <LetterRow label={gotName} width={width} value={got} state={rowState} diffAt={diffAt} />
        <LetterRow label={wantName} width={width} value={want} state={rowState} diffAt={diffAt} />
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
    scrollBox(box, { top: box.scrollHeight });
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
