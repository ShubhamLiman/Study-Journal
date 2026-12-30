import { useEffect, useId, useRef, useState } from 'react';
import { Check, Circle, RotateCcw } from 'lucide-react';
import { InlineText } from '../../MiniMarkdown.jsx';
import { PRIMARY, SECONDARY, arr } from '../../course/Parts.jsx';
import { Intro } from './Parts.jsx';
import { SCREEN, hitsOf, lines, onScreen, pagerDo, pagerStart, pagerStatus, pieces } from './logic.js';
import { nameOf } from '../tree.js';

const KEYS = { ' ': 'pageDown', f: 'pageDown', b: 'pageUp', Enter: 'down', j: 'down', ArrowDown: 'down', k: 'up', ArrowUp: 'up', g: 'start', G: 'end', n: 'next', N: 'previous', q: 'quit' };
const BUTTONS = [
  ['pageDown', 'Page down', 'Space'], ['pageUp', 'Page up', 'b'], ['down', 'Line down', 'j'], ['up', 'Line up', 'k'],
  ['start', 'Start', 'g'], ['end', 'End', 'G'], ['next', 'Next match', 'n'], ['previous', 'Match before', 'N'], ['quit', 'Quit', 'q'],
];

const escaped = (s) => s.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');

/** A small pretend less: one screen of a file, moved with the keys of less. */
export default function Pager({ tryit }) {
  const file = tryit.file ?? '';
  const all = lines(tryit.files?.[file]);
  const goals = arr(tryit.goals);
  const [state, setState] = useState(() => ({ ...pagerStart(), done: 0 }));
  const [word, setWord] = useState('');
  const screenRef = useRef(null);
  const openRef = useRef(null);
  const textRef = useRef(null);
  const wasQuit = useRef(false);
  const id = useId();

  // focus follows: onto "Open it again" after q, back to the screen after that
  useEffect(() => {
    if (state.quit) openRef.current?.focus({ preventScroll: true });
    else if (wasQuit.current) screenRef.current?.focus({ preventScroll: true });
    wasQuit.current = state.quit;
  }, [state.quit]);

  const act = (action, find) => setState((s) => {
    const next = pagerDo(s, action, all, find);
    const goal = goals[s.done];
    return { ...next, done: goal && onScreen(next, goal.line) ? s.done + 1 : s.done };
  });
  const typing = (value) => setState((s) => ({ ...s, typing: value, message: '' }));

  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || state.quit) return;
    if (state.typing !== null) {
      if (e.key === 'Enter') { if (state.typing) act('search', state.typing); else typing(null); }
      else if (e.key === 'Escape') typing(null);
      else if (e.key === 'Backspace') typing(state.typing ? state.typing.slice(0, -1) : null);
      else if (e.key.length === 1) typing(state.typing + e.key);
      else return;
    } else if (e.key === '/') typing('');
    // long lines: the arrows move sideways
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') textRef.current?.scrollBy({ left: e.key === 'ArrowLeft' ? -80 : 80 });
    else if (KEYS[e.key]) act(KEYS[e.key]);
    else return;
    e.preventDefault();
  };

  const find = state.find ? new RegExp(escaped(state.find), 'g') : null;
  const rows = Array.from({ length: SCREEN }, (_, i) => all[state.top + i]);
  const status = pagerStatus(state, all.length, nameOf(file));

  return (
    <div className="space-y-3">
      <Intro text={tryit.text} />
      {goals.length > 0 && (
        <ol className="space-y-1" aria-label="Goals">
          {goals.map((g, i) => (
            <li key={i} className={`flex items-start gap-2 rounded-lg px-2 py-1 ${i === state.done ? 'bg-now-soft text-now-ink' : 'text-ink'}`}>
              {i < state.done
                ? <Check size={20} strokeWidth={3} className="mt-0.5 flex-none text-true" aria-hidden />
                : <Circle size={20} className="mt-0.5 flex-none text-dim" aria-hidden />}
              <span className="min-w-0">
                <InlineText text={g.text} />{' '}
                <span className={`text-sm font-bold ${i < state.done ? 'text-true' : ''}`}>{i < state.done ? 'Done' : i === state.done ? 'Now' : <span className="font-normal text-muted">Later</span>}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      <p aria-live="polite" className="min-h-6 font-bold text-true">{goals.length > 0 && state.done === goals.length && 'You reached every goal. Well done.'}</p>

      <div className="max-w-3xl space-y-3">
        <p id={`${id}-help`} className="text-sm text-muted">
          Click the screen, then use the keys of <code className="font-mono">less</code>: <kbd className="kbd">Space</kbd> next page, <kbd className="kbd">b</kbd> page back, <kbd className="kbd">/</kbd> search, <kbd className="kbd">q</kbd> leave. The buttons below do the same.
        </p>
        <div className="min-w-0 overflow-hidden rounded-xl border-2 border-frame bg-ghost">
          {state.quit ? (
            <div className="flex min-h-[20rem] flex-col items-start justify-center gap-3 px-3 py-3">
              <p className="font-bold text-ink">You are back at the prompt <code className="font-mono">$</code></p>
              <button ref={openRef} type="button" className={PRIMARY} onClick={() => setState((s) => ({ ...pagerStart(), done: s.done }))}>Open it again</button>
            </div>
          ) : (
            <div ref={screenRef} tabIndex={0} role="group" aria-label={`less shows ${file}`} aria-describedby={`${id}-help`} onKeyDown={onKey} className="relative">
              <div ref={textRef} className="relative overflow-x-auto px-3 py-2 font-mono text-sm leading-6 text-ink">
                {rows.map((line, i) => (
                  <div key={i} className="h-6 w-max min-w-full whitespace-pre">
                    {line === undefined
                      ? <span className="text-dim" aria-hidden>~</span>
                      : !find ? line : pieces(line, hitsOf(find, line)).map((p, k) => (p.hit
                        ? <mark key={k} className="rounded-sm bg-board font-bold text-now-ink outline-2 outline-now">{p.text}</mark>
                        : p.text))}
                  </div>
                ))}
              </div>
              <div className="border-t border-line bg-board px-3 py-1 font-mono text-sm font-bold text-ink wrap-anywhere">
                <span aria-live="polite">{status}</span>
                {state.typing !== null && <span aria-hidden>▌</span>}
              </div>
            </div>
          )}
        </div>
        <p className="sr-only" aria-live="polite">
          {state.quit ? 'You left less.' : all.length ? `Lines ${Math.min(state.top + 1, all.length)} to ${Math.min(state.top + SCREEN, all.length)} of ${all.length}` : 'The file is empty.'}
        </p>

        {!state.quit && (
          <>
            <div className="flex flex-wrap gap-2" role="group" aria-label="The keys of less as buttons">
              {BUTTONS.map(([action, label, key]) => (
                <button key={action} type="button" className={SECONDARY} onClick={() => act(action)}>
                  {label} <kbd className="kbd" aria-hidden>{key}</kbd>
                </button>
              ))}
            </div>
            <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (word) act('search', word); }}>
              <div className="min-w-0 flex-1 basis-48">
                <label htmlFor={id} className="mb-1 block text-sm font-bold text-muted">Word to search for, the same as /</label>
                <input
                  id={id}
                  value={word}
                  onChange={(e) => setWord(e.target.value)}
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  className="min-h-11 w-full min-w-0 rounded-lg border-2 border-stroke bg-board px-2 font-mono text-ink"
                />
              </div>
              <button type="submit" className={SECONDARY}>Search</button>
            </form>
          </>
        )}
        <button type="button" className={SECONDARY} onClick={() => { setState({ ...pagerStart(), done: 0 }); setWord(''); }}>
          <RotateCcw size={17} aria-hidden /> Start again
        </button>
      </div>
    </div>
  );
}
