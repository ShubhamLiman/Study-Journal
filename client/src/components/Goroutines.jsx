import { useEffect, useRef } from 'react';
import { Check, Circle, Clock, CornerDownLeft, CornerDownRight, Hourglass, Moon, OctagonX, Play } from 'lucide-react';
import { capacityWords, isTimer, stateWords, timerWords, varsText, waitingOn } from './goroutineHelpers.js';

const arr = (v) => (Array.isArray(v) ? v : []);

// Fixed sizes: the player reserves room for the most lanes and channels of a trace, so nothing moves.
const LANE_REM = 3.25;
const LANE_GAP_REM = 0.375;
const MANY_LANES = 4; // from here on a lane is one line, as high as a call row, so that five of them fit
const CALL_REM = 1.875; // a call row: five of them, the shared box and the output fit the column at 1440x900
const CALL_GAP_REM = 0.25;
const CALL_INDENT_REM = 0.75;
const CHAN_REM = 6.5;
const CHAN_GAP_REM = 0.75;

const ICON = { running: Play, ready: Circle, blocked: Hourglass, sleeping: Moon, done: Check, stopped: OctagonX };

const stack = (n, item, gap) => `${n * item + Math.max(0, n - 1) * gap}rem`;

export function SectionTitle({ children }) {
  return <h3 className="mb-1.5 font-hand text-lg font-bold leading-none text-ink">{children}</h3>;
}

/** Icon and colours of a goroutine's lane. */
function laneLook(g, isActor) {
  const state = g?.state || 'ready';
  const Icon = ICON[state] || Circle;
  const waiting = state === 'blocked' || state === 'sleeping';
  const quiet = state === 'done';
  const stopped = state === 'stopped';
  const box = isActor
    ? 'border-solid border-now bg-now-soft'
    : waiting
      ? 'border-dashed border-wait bg-board'
      : 'border-solid border-line bg-board';
  const stateTone = waiting ? 'text-wait' : quiet ? 'text-muted' : stopped ? 'text-false' : isActor ? 'text-now-ink' : 'text-ink';
  return { state, Icon, waiting, quiet, stopped, box, stateTone };
}

function Lane({ g, isActor }) {
  const { state, Icon, quiet, stopped, box, stateTone } = laneLook(g, isActor);
  const vars = varsText(g?.vars);
  return (
    <div
      data-lane={g?.name}
      data-state={state}
      data-now={isActor ? 'true' : undefined}
      className={`flex min-w-0 flex-col justify-center rounded-xl border-2 px-3 ${box}`}
      style={{ height: `${LANE_REM}rem` }}
    >
      <div className="flex items-center gap-2 whitespace-nowrap">
        <span className={`relative top-0.5 font-hand text-lg font-bold leading-tight ${quiet ? 'text-muted' : 'text-ink'}`}>{g?.name}</span>
        <span className={`inline-flex min-w-0 items-center gap-1 truncate text-sm ${stateTone}`}>
          <Icon size={14} aria-hidden className="flex-none" />
          <span className="truncate" title={stateWords(g)}>{stateWords(g)}</span>
        </span>
        {!quiet && !stopped && typeof g?.line === 'number' && (
          <span className="ml-auto flex-none font-mono text-sm text-muted">line {g.line}</span>
        )}
      </div>
      <div className="flex h-5 gap-4 overflow-x-auto overflow-y-hidden whitespace-pre font-mono text-sm leading-5 text-muted" title={vars || undefined}>
        {Object.entries(g?.vars || {}).map(([k, v]) => (
          <span key={k}>{k} = <span className="font-bold text-ink">{String(v)}</span></span>
        ))}
      </div>
    </div>
  );
}

/** A lane in one line: name, state, variables and code line. */
function ThinLane({ g, isActor }) {
  const { state, Icon, waiting, quiet, box, stateTone } = laneLook(g, isActor);
  const vars = varsText(g?.vars);
  return (
    <div
      data-lane={g?.name}
      data-state={state}
      data-now={isActor ? 'true' : undefined}
      className={`flex min-w-0 items-center gap-2 whitespace-nowrap rounded-lg border-2 px-2.5 ${box}`}
      style={{ height: `${CALL_REM}rem` }}
    >
      <span className={`relative top-0.5 w-14 flex-none font-hand text-base font-bold leading-none ${quiet ? 'text-muted' : 'text-ink'}`}>{g?.name}</span>
      <span className={`inline-flex min-w-0 items-center gap-1 text-sm ${stateTone}`}>
        <Icon size={14} aria-hidden className="flex-none" />
        <span className="truncate" title={stateWords(g)}>{stateWords(g)}</span>
      </span>
      <span className="ml-auto flex flex-none items-center gap-3 font-mono text-sm text-muted">
        {vars && !quiet && <span className="hidden sm:inline" title={vars}>{Object.entries(g.vars).map(([k, v]) => <span key={k}>{k} = <span className="font-bold text-ink">{String(v)}</span></span>)}</span>}
        {!quiet && state !== 'stopped' && typeof g?.line === 'number' && <span className={waiting ? 'hidden sm:inline' : ''}>line {g.line}</span>}
      </span>
    </div>
  );
}

export function Lanes({ goroutines, actor, reserve, clock }) {
  const list = arr(goroutines);
  const thin = reserve >= MANY_LANES;
  const [item, gap] = thin ? [CALL_REM, CALL_GAP_REM] : [LANE_REM, LANE_GAP_REM];
  const Row = thin ? ThinLane : Lane;
  return (
    <section aria-label="Goroutines" className="shrink-0">
      <div className="flex items-start justify-between gap-3">
        <SectionTitle>Goroutines</SectionTitle>
        {typeof clock === 'number' && (
          <span data-clock={clock} className="inline-flex items-center gap-1.5 text-sm leading-none text-muted">
            <Clock size={14} aria-hidden />
            <span className="font-mono font-bold tabular-nums text-ink">{clock} ms</span>
            simulated time
          </span>
        )}
      </div>
      <div className="grid grid-cols-1 content-start" style={{ height: stack(reserve, item, gap), gap: `${gap}rem` }}>
        {list.map((g, i) => <Row key={g?.name ?? i} g={g} isActor={g?.name === actor} />)}
      </div>
    </section>
  );
}

const CALL_STATE = {
  runs: { Icon: Play, words: 'runs' },
  starts: { Icon: CornerDownRight, words: 'starts' },
  returns: { Icon: CornerDownLeft, words: 'returns' },
};

function CallRow({ c, depth, innermost }) {
  const state = innermost ? (c?.state === 'starts' || c?.state === 'returns' ? c.state : 'runs') : 'waits';
  const { Icon, words } = CALL_STATE[state] || { Icon: Hourglass, words: 'waits for the call below' };
  const box = innermost
    ? `${state === 'returns' ? 'border-dashed' : 'border-solid'} border-now bg-now-soft`
    : 'border-solid border-line bg-board';
  return (
    <div
      data-call={c?.text}
      data-state={state}
      data-now={innermost ? 'true' : undefined}
      className={`flex min-w-0 items-center gap-2 whitespace-nowrap rounded-lg border-2 px-2.5 ${box}`}
      style={{ height: `${CALL_REM}rem`, marginLeft: `${depth * CALL_INDENT_REM}rem` }}
    >
      <span className={`min-w-0 truncate font-mono text-sm font-bold ${innermost ? 'text-now-ink' : 'text-ink'}`} title={c?.text}>{c?.text}</span>
      {/* on a phone there is room for the call itself and an icon; the words stay for screen readers */}
      <span className={`${innermost ? 'inline-flex flex-none font-bold text-now-ink' : 'hidden min-w-0 text-muted sm:inline-flex'} items-center gap-1 text-sm`}>
        <Icon size={14} aria-hidden className="flex-none" />
        <span className={innermost ? 'sr-only sm:not-sr-only' : 'truncate'}>{words}</span>
      </span>
      {typeof c?.line === 'number' && <span className="ml-auto hidden flex-none font-mono text-sm text-muted sm:inline">line {c.line}</span>}
    </div>
  );
}

/** The calls that are open, outermost on top. Replaces the goroutine lanes in a trace of one goroutine. */
export function OpenCalls({ calls, reserve }) {
  const list = arr(calls);
  return (
    <section aria-label="Open calls" className="shrink-0">
      <SectionTitle>Open calls</SectionTitle>
      <div className="grid grid-cols-1 content-start" style={{ height: stack(reserve, CALL_REM, CALL_GAP_REM), gap: `${CALL_GAP_REM}rem` }}>
        {list.map((c, i) => <CallRow key={i} c={c} depth={i} innermost={i === list.length - 1} />)}
      </div>
    </section>
  );
}

export function Chip({ children, tone, tight }) {
  const cls = tone === 'now' ? 'border-solid border-now bg-now text-on-now' : 'border-dashed border-wait text-wait';
  return <span className={`inline-block whitespace-nowrap rounded-full border-2 ${tight ? 'px-1.5' : 'px-2'} text-sm font-bold leading-5 ${cls}`}>{children}</span>;
}

export function Waiters({ names, label, nobody = 'nobody' }) {
  return (
    <div className="flex-none">
      <div className="whitespace-nowrap text-xs leading-4 text-dim">{label}</div>
      <div className="mt-0.5 flex min-h-6 items-center gap-1">
        {names.length ? names.map((n) => <Chip key={n}>{n}</Chip>) : <span className="text-sm text-dim">{nobody}</span>}
      </div>
    </div>
  );
}

function Slots({ capacity, values }) {
  const shown = arr(values);
  const size = capacity > 5 ? 'h-8 min-w-6 px-0.5' : 'h-9 min-w-9 px-1'; // ten slots fit a full-width box
  return (
    <div>
      <div className={`flex ${capacity > 5 ? 'gap-0.5' : 'gap-1'}`}>
        {Array.from({ length: capacity }, (_, i) => (
          <span
            key={i}
            className={`grid ${size} place-items-center rounded-lg border-2 font-mono text-sm ${
              i < shown.length ? 'border-solid border-stroke bg-board font-bold text-ink' : 'border-dashed border-stroke-dim'
            }`}
          >
            {i < shown.length ? shown[i] : ''}
          </span>
        ))}
      </div>
      <div className="text-xs leading-4 text-dim">{shown.length > 0 ? 'oldest first' : 'empty'}</div>
    </div>
  );
}

/** half: two channels share the row, so the words are shorter and a handoff takes the whole box. */
function Channel({ ch, goroutines, handoff, half }) {
  const name = ch?.name;
  const cap = Number(ch?.capacity) || 0;
  const hand = handoff && handoff.channel === name ? handoff : null;
  const desc = `${name} ${ch?.type || ''} ${capacityWords(cap)}${ch?.closed ? ' closed' : ''}`;
  const timer = isTimer(ch);
  const words = timer ? timerWords(ch) : half && cap === 0 ? 'no slots' : capacityWords(cap);
  const sides = !(half && hand);
  return (
    <div
      data-channel={name}
      data-handoff={hand ? 'true' : undefined}
      className="flex flex-col rounded-xl border-2 border-line bg-board px-3 py-1.5"
      style={{ height: `${CHAN_REM}rem` }}
    >
      <div className="flex h-7 items-center gap-2 overflow-hidden whitespace-nowrap" title={desc}>
        <span className="font-hand text-lg font-bold text-ink">{name}</span>
        {/* the type of a timer channel is long; in a half-width box its next value matters more */}
        {!(half && timer) && <span className="font-mono text-sm text-muted">{ch?.type}</span>}
        <span className="truncate text-sm text-muted">{words}</span>
        {ch?.closed && <span className="ml-auto flex-none rounded-md border-2 border-false px-1.5 text-sm font-bold uppercase leading-5 text-false">closed</span>}
      </div>
      {/* right to left, like Go's arrow: receivers, the channel, senders */}
      <div className="mt-auto flex h-14 items-center gap-2">
        {sides && <Waiters names={waitingOn(goroutines, name, 'receive')} label={half ? 'to receive' : 'waiting to receive'} />}
        <div className="flex min-w-0 flex-1 overflow-x-auto *:mx-auto">
          {hand ? (
            <div className="flex flex-col items-center">
              <div className={`flex items-center whitespace-nowrap text-now ${half ? 'gap-0.5' : 'gap-1'}`}>
                <Chip tone="now" tight={half}>{hand.to}</Chip>
                <span aria-hidden>←</span>
                <span className={`rounded-lg border-2 border-now bg-now-soft ${half ? 'px-1' : 'px-2'} font-mono text-sm font-bold leading-5 text-now-ink`}>{hand.value}</span>
                <span aria-hidden>←</span>
                <Chip tone="now" tight={half}>{hand.from}</Chip>
              </div>
              <span className="text-xs leading-4 text-now-ink">handed over directly</span>
            </div>
          ) : cap > 0 ? (
            <Slots capacity={cap} values={ch?.values} />
          ) : (
            <span aria-hidden className="font-mono text-lg text-stroke-dim">&lt;-</span>
          )}
        </div>
        {sides && <Waiters names={waitingOn(goroutines, name, 'send')} label={half ? 'to send' : 'waiting to send'} nobody={timer ? 'a timer' : undefined} />}
      </div>
    </div>
  );
}

export function Channels({ channels, goroutines, handoff, reserve }) {
  if (reserve <= 0) return null;
  const list = arr(channels);
  const cols = reserve >= 2 ? 2 : 1;
  const rows = Math.ceil(reserve / cols);
  return (
    <section aria-label="Channels" className="shrink-0">
      <SectionTitle>Channels</SectionTitle>
      <div
        className={`grid content-start ${cols === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}
        style={{ height: stack(rows, CHAN_REM, CHAN_GAP_REM), gap: `${CHAN_GAP_REM}rem` }}
      >
        {list.map((ch, i) => <Channel key={ch?.name ?? i} ch={ch} goroutines={goroutines} handoff={handoff} half={cols === 2} />)}
      </div>
    </section>
  );
}

export function OutputPanel({ output, ending, resetKey }) {
  const boxRef = useRef(null);
  const lines = arr(output);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ top: box.scrollHeight, behavior: reduce ? 'auto' : 'smooth' });
  }, [lines.length, ending?.kind, resetKey]);
  const kind = ending?.kind;
  return (
    <section aria-label="Output" className="flex min-h-[7.25rem] flex-col lg:flex-1">
      <SectionTitle>Output</SectionTitle>
      <div
        ref={boxRef}
        className="min-h-[5.5rem] flex-1 overflow-auto rounded-xl border border-line bg-ghost px-3 py-1.5 font-mono text-sm text-ink max-lg:max-h-60"
      >
        {lines.length === 0 ? (
          <span className="text-muted">{kind ? 'nothing was printed' : 'nothing printed yet'}</span>
        ) : (
          lines.map((l, i) => <div key={i} className="whitespace-pre">{l === '' ? ' ' : l}</div>)
        )}
        {kind && (
          <div data-ending={kind} className="mt-1 border-t border-line pt-1">
            {kind === 'main-returned' && (
              <p className="whitespace-normal font-sans font-bold leading-snug text-ink">main returned, so the program ends and other goroutines are stopped.</p>
            )}
            {(kind === 'deadlock' || kind === 'crash') && (
              <pre className="whitespace-pre font-mono text-false">{arr(ending.message).join('\n')}</pre>
            )}
            {kind === 'crash' && <p className="mt-1 whitespace-normal font-sans font-bold leading-snug text-ink">Go stopped the whole program.</p>}
          </div>
        )}
      </div>
    </section>
  );
}
