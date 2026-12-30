import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Eye, TerminalSquare } from 'lucide-react';
import PlaybackControls, { StepText } from '../PlaybackControls.jsx';
import { InlineText } from '../MiniMarkdown.jsx';
import usePlayback from '../../usePlayback.js';
import { keepInBox } from '../../follow.js';
import { PRIMARY, arr } from '../course/Parts.jsx';
import CommandWay from './CommandWay.jsx';
import FolderTree from './FolderTree.jsx';
import { diffTree, promptOf } from './tree.js';
import ChangeView from './views/ChangeView.jsx';
import FilePage from './views/FilePage.jsx';
import DiskView from './views/DiskView.jsx';
import DoorsView from './views/DoorsView.jsx';
import FlowView from './views/FlowView.jsx';
import HosesView from './views/HosesView.jsx';
import KeysView from './views/KeysView.jsx';
import MapView from './views/MapView.jsx';
import PackageView from './views/PackageView.jsx';
import PageView from './views/PageView.jsx';
import PeopleView from './views/PeopleView.jsx';
import ProcessesView from './views/ProcessesView.jsx';
import QuestionsView from './views/QuestionsView.jsx';
import RailView from './views/RailView.jsx';
import RightsView from './views/RightsView.jsx';
import ScriptView from './views/ScriptView.jsx';
import ServiceView from './views/ServiceView.jsx';
import VarsView from './views/VarsView.jsx';

const CELL = 'col-start-1 row-start-1 min-w-0';

/**
 * Every possible content lies unseen in the same grid cell as the current one, so the cell is always as tall as
 * the tallest. hide: classes for the unseen ones (on wide screens the column has a fixed height and scrolls).
 */
function Reserved({ all, hide = '', children }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)]">
      {all.map((x, i) => <div key={i} className={`${CELL} invisible ${hide}`} aria-hidden>{x}</div>)}
      <div className={CELL}>{children}</div>
    </div>
  );
}

const explainText = (text) => <p className="text-lg font-bold leading-snug text-ink"><InlineText text={text || ''} /></p>;

const VIEWS = { page: PageView, flow: FlowView, hoses: HosesView, change: ChangeView, rail: RailView, vars: VarsView, script: ScriptView,
  map: MapView, rights: RightsView, people: PeopleView, package: PackageView, processes: ProcessesView,
  disk: DiskView, doors: DoorsView, keys: KeysView, service: ServiceView, questions: QuestionsView };

/** The folders and the watched files. light: the paths in step.lit light up. */
function TreePicture({ terminal, step, before, after }) {
  const lit = terminal.light === true && Array.isArray(step.lit) ? step.lit : null;
  const found = new Set(lit);
  const rows = diffTree(before, after, step.run).map((r) => (found.has(r.path) ? { ...r, tag: 'found', scrollTo: true } : r));
  return (
    <div className="min-w-0 space-y-3">
      {lit && <p className="m-0 font-bold text-ink">{found.size} found</p>}
      <FolderTree rows={rows} cwd={after.cwd} highlight={lit ? found : undefined} root={found.has('') ? { tag: 'found' } : undefined} />
      {arr(terminal.watch).filter((p) => after.files[p] !== undefined).map((p) => (
        <FilePage key={p} path={p} text={after.files[p]} before={before.files[p]} />
      ))}
    </div>
  );
}

/** The right side: what the lesson wants to show of this step. */
function Picture({ view, ...props }) {
  if (view === 'way') return <CommandWay step={props.step} />;
  const View = VIEWS[view] ?? TreePicture;
  return <View {...props} />;
}

/** One command in the terminal, with what it answered (shown = false: only the command). */
function Entry({ step, state, current, shown }) {
  const lines = shown && step.out ? String(step.out).split('\n') : [];
  // on a real Linux the typed answers are part of what was recorded
  const answer = shown && step.answer && !state.user ? String(step.answer) : '';
  return (
    <div data-current={current || undefined} className={`w-max min-w-full border-l-[3px] px-2 py-0.5 ${current ? 'border-now bg-now-soft' : 'border-transparent'}`}>
      <div className="whitespace-pre">
        <span className={current ? 'text-now-ink' : 'text-muted'}>{promptOf(state)}</span>
        <span className="font-bold text-ink">{step.run}</span>
        {current && <span className="sr-only"> (this step)</span>}
      </div>
      {lines.map((l, i) => (
        <div key={i} className="min-h-6 whitespace-pre text-ink">
          {l}{answer && i === lines.length - 1 && <span className="font-bold"> {answer}</span>}
        </div>
      ))}
      {answer && !lines.length && <div className="font-bold text-ink">{answer}</div>}
      {current && shown && Boolean(step.exit) && <div className="font-sans text-sm font-bold text-false">× exit code {step.exit}</div>}
    </div>
  );
}

/** Watch commands run one by one: the terminal on the left, the picture of what happened on the right. */
export default function TerminalPlayer({ terminal }) {
  const steps = arr(terminal?.steps);
  const view = terminal?.view === 'way' || Object.hasOwn(VIEWS, terminal?.view) ? terminal.view : 'tree';

  // states[i] is the state before step i, states[i + 1] the state after it
  const states = useMemo(() => {
    const begin = terminal?.begin ?? {};
    const out = [{ cwd: begin.cwd ?? '', tree: begin.tree ?? [], files: begin.files ?? {}, vars: begin.vars ?? {}, scene: begin.scene, user: begin.user, host: begin.host }];
    arr(terminal?.steps).forEach((s) => {
      const prev = out[out.length - 1];
      out.push({ cwd: s.cwd ?? prev.cwd, tree: s.tree ?? prev.tree, files: s.files ?? prev.files, vars: s.vars ?? prev.vars, scene: s.scene ?? prev.scene, user: s.user ?? prev.user, host: s.host ?? prev.host });
    });
    return out;
  }, [terminal]);

  const rootRef = useRef(null);
  const screenRef = useRef(null);
  const pictureRef = useRef(null);
  const [guess, setGuess] = useState(false);
  const [shownAt, setShownAt] = useState(null);
  const pb = usePlayback({ length: steps.length, rootRef, canPlay: !guess });
  const at = Math.max(0, Math.min(pb.step, pb.last));
  const cur = steps[at];
  if (shownAt !== null && shownAt !== at) setShownAt(null);
  const hidden = guess && shownAt !== at;

  // the box scrolls to the current command; the page never moves
  useLayoutEffect(() => {
    const box = screenRef.current;
    const el = box?.querySelector('[data-current]');
    if (!box) return;
    box.scrollLeft = 0;
    if (!el) { box.scrollTop = box.scrollHeight; return; }
    // its last line at the bottom, as in a real terminal; a longer answer starts at the top
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
    box.scrollTop = Math.min(top - 8, top + el.offsetHeight + 8 - box.clientHeight);
  }, [at, hidden]);
  useEffect(() => {
    const box = pictureRef.current;
    if (!box) return;
    if (hidden) box.scrollTop = 0;
    else {
      // in a long tree, what changed matters more than the pin
      const rows = [...box.querySelectorAll('[data-now]')].filter((el) => !el.closest('[aria-hidden]'));
      // a picture that marks nothing is read from its start
      if (!rows.length && view !== 'tree' && view !== 'way') box.scrollTop = 0;
      keepInBox(box, rows);
      keepInBox(box, rows.filter((el) => el.dataset.now === 'change'));
    }
  }, [at, hidden, view]);

  if (!cur) return <p className="panel p-6 text-muted">There is nothing to watch for this lesson yet.</p>;

  // the screen holds what came after the last command that cleared it
  let first = 0;
  steps.slice(0, hidden ? at : at + 1).forEach((s, i) => { if (s.clear) first = i + 1; });

  const pictureOf = (i) => <Picture view={view} terminal={terminal} steps={steps} at={i} step={steps[i]} before={states[i]} after={states[i + 1]} />;
  // before the answer is shown, everything stays as it was before the command
  const waiting = view === 'way'
    ? <p className="rounded-xl border-2 border-dashed border-line p-4 text-muted">The answer is hidden.</p>
    : <Picture view={view} terminal={terminal} steps={steps} at={at - 1} step={{ run: '' }} before={states[at]} after={states[at]} />;

  const ask = (
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-lg font-bold text-ink">What will happen?</p>
      <button type="button" onClick={() => setShownAt(at)} className={PRIMARY}>
        <Eye size={18} aria-hidden /> Show me
      </button>
    </div>
  );

  const stepText = <StepText steps={steps} at={at} />;
  // in the dock both lie in one cell, so asking and explaining take the same room
  const dock = guess ? (
    <div className="grid grid-cols-[minmax(0,1fr)] lg:hidden">
      <div className={`${CELL} ${hidden ? 'invisible' : ''}`}>{stepText}</div>
      {hidden && <div className={`${CELL} mb-3`}>{ask}</div>}
    </div>
  ) : stepText;

  return (
    <div ref={rootRef} className="space-y-3">
      <div className="board lg:[&>.sticky]:static">
        <div className="flex justify-end border-b border-line px-3 py-1">
          <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-1">
            <input
              type="checkbox"
              checked={guess}
              onChange={(e) => { setGuess(e.target.checked); setShownAt(null); if (e.target.checked) pb.setPlaying(false); }}
              className="h-5 w-5 flex-none cursor-pointer accent-now"
            />
            <span className="font-bold text-ink">Guess first</span>
          </label>
        </div>

        {/* a fixed height on wide screens: the controls never move and the player fits in the window */}
        <div className="grid grid-cols-[minmax(0,1fr)] lg:h-[clamp(26rem,calc(100dvh-15rem),36rem)] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
          <div className="min-w-0 p-2 lg:min-h-0">
            <div className="flex h-[30vh] max-h-[26rem] min-h-44 flex-col overflow-hidden rounded-xl border-2 border-frame bg-ghost lg:h-full lg:max-h-none">
              <div className="flex flex-none items-center gap-2 border-b border-line bg-board px-3 py-1.5 text-sm font-bold text-muted">
                <TerminalSquare size={16} aria-hidden /> Terminal
              </div>
              <div ref={screenRef} className="relative min-h-0 flex-1 overflow-auto py-2 font-mono text-sm [tab-size:8]" role="group" aria-label="Terminal screen" tabIndex={0}>
                {steps.slice(first, at + 1).map((s, i) => (
                  <Entry key={first + i} step={s} state={states[first + i]} current={first + i === at} shown={!(hidden && first + i === at)} />
                ))}
                {first > at && (
                  <div className="px-2">
                    <p className="font-sans text-sm text-muted">The screen is empty now. <code className="font-mono">{cur.run}</code> cleared it.</p>
                    <p className="whitespace-pre"><span className="text-muted">{promptOf(states[at + 1])}</span><span className="text-now" aria-hidden>▌</span></p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-4 border-t border-dashed border-line p-4 lg:min-h-0 lg:border-l lg:border-t-0">
            {/* on a phone and a tablet the explanation stands above the buttons */}
            <div className="shrink-0 max-lg:hidden">
              <Reserved all={[...steps.map((s) => explainText(s.explain)), ...(guess ? [ask] : [])]}>
                <div aria-live="polite">{hidden ? ask : explainText(cur.explain)}</div>
              </Reserved>
            </div>
            {/* only the picture scrolls, so the sentence above stays. Stacked, it is low enough to be seen together with the terminal. */}
            <div ref={pictureRef} className={`relative lg:min-h-0 lg:flex-1 lg:overflow-y-auto ${view === 'way' ? '' : 'max-lg:h-[max(16rem,40vh)] max-lg:overflow-y-auto'}`}>
              {/* the way has no box of its own when stacked: the tallest step holds its room */}
              {view === 'way'
                ? (
                  <Reserved all={steps.map((_, i) => pictureOf(i))} hide="lg:hidden">
                    {hidden ? waiting : pictureOf(at)}
                  </Reserved>
                )
                : hidden ? waiting : pictureOf(at)}
            </div>
          </div>
        </div>

        {/* sticky when stacked: no ancestor of the controls may clip (overflow) or sticky breaks */}
        <PlaybackControls pb={pb} length={steps.length} canPlay={!guess} showKeys={false} dock={dock} offText={'Turn off "Guess first" to play'} />
      </div>

      <p className="text-sm text-muted">
        The blue line is the command of this step. <kbd className="kbd">←</kbd> <kbd className="kbd">→</kbd> step, <kbd className="kbd">Space</kbd> play or pause
      </p>
    </div>
  );
}
