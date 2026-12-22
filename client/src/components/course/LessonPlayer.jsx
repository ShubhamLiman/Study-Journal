import { useRef } from 'react';
import CodeViewer from '../CodeViewer.jsx';
import PlaybackControls from '../PlaybackControls.jsx';
import { InlineText } from '../MiniMarkdown.jsx';
import usePlayback from '../../usePlayback.js';
import { arr } from './Parts.jsx';

const CELL = 'col-start-1 row-start-1 min-w-0';

/**
 * Every possible content lies unseen in the same grid cell as the current one, so the cell is always
 * as tall as the tallest and the controls below never move.
 */
function Reserved({ all, children }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)]">
      {all.map((x, i) => <div key={i} className={`${CELL} invisible`} aria-hidden>{x}</div>)}
      <div className={CELL}>{children}</div>
    </div>
  );
}

// "16 >= 18 is false" beside a check is red, "is true" is green, every other note is blue
const noteTone = (note) => note.match(/\bis (true|false)$/)?.[1] ?? 'var';

const explainText = (text) => <p className="text-lg font-bold leading-snug text-ink"><InlineText text={text || ''} /></p>;

// before = the boxes of the step before; a box that is new or has another value is marked
function Boxes({ vars, before }) {
  if (!vars.length) return <p className="pt-3 text-sm text-muted">No boxes right now.</p>;
  return (
    <ul className="flex flex-wrap items-start gap-x-3 gap-y-2">
      {vars.map((v) => {
        const now = before !== null && before.find((b) => b.name === v.name)?.value !== v.value;
        return (
          <li key={`${v.name}=${v.value}`} className="flex max-w-full flex-col">
            {/* the label sits on the top edge, and a long one makes the box wider */}
            <span className="relative z-10 mx-3 -mb-3 self-start rounded bg-board px-1.5 font-mono text-sm font-bold leading-6 text-ink">{v.name}</span>
            <div className={`hand min-w-24 px-4 pb-1.5 pt-3.5 text-center ${now ? 'changed border-now bg-now-soft' : 'border-stroke-dim'}`}>
              <div className={`break-words font-mono text-lg [overflow-wrap:anywhere] ${now ? 'font-bold text-now-ink' : 'text-ink'}`}>{v.value}</div>
              {v.type && <div className={`text-xs ${now ? 'text-muted' : 'text-dim'}`}>{v.type}</div>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Step through a lesson's program: the code, one sentence, the boxes and the screen. */
export default function LessonPlayer({ program, trace, output }) {
  const steps = arr(trace);
  const rootRef = useRef(null);
  const pb = usePlayback({ length: steps.length, rootRef });
  const at = Math.min(pb.step, pb.last);
  const cur = steps[at];
  if (!cur) return <p className="panel p-6 text-muted">There is nothing to watch for this lesson yet.</p>;

  const code = String(program || '').replace(/\n$/, '');
  const rows = code.split('\n');
  const lineRem = rows.length > 18 ? 1.5 : rows.length > 14 ? 1.65 : 2;
  // a long line, or a line with its note beside it, needs the wider column
  const width = (l) => l.replace(/\t/g, '    ').length;
  const long = rows.some((l) => width(l) > 62) || steps.some((s) => s.note && width(rows[s.line - 1] ?? '') + s.note.length > 66);
  const hasBoxes = steps.some((s) => arr(s.vars).length);
  const printedBefore = steps.slice(0, at).flatMap((s) => arr(s.print)).length;
  const printed = steps.slice(0, at + 1).flatMap((s) => arr(s.print));
  const screen = String(output || '').replace(/\n$/, '').split('\n');

  return (
    <div ref={rootRef} className="space-y-3">
      {/* on wide screens the whole player fits in the window, so the controls do not need to float over the code */}
      <div className="board lg:[&>.sticky]:static">
        <div className={`grid grid-cols-[minmax(0,1fr)] ${long ? 'lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]' : 'lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]'}`}>
          <div className="min-w-0 p-2">
            {/* a fixed height with room for a scrollbar: a note can make one appear on some steps only */}
            <div
              style={{ height: `${rows.length * lineRem + 2.25}rem` }}
              className={`[tab-size:4] [&>div]:h-full [&_.gutter]:w-11 [&_.text]:pr-0 ${long ? '[&>div]:text-[14px]' : ''}`}
            >
              <CodeViewer
                code={code}
                lang="go"
                activeLine={cur.line}
                doneLines={new Set(steps.slice(0, at).map((s) => s.line))}
                notes={cur.note ? { [cur.line]: [{ text: cur.note, tone: noteTone(cur.note) }] } : null}
                lineRem={lineRem}
                label="Go program, stepping"
              />
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-4 border-t border-dashed border-line p-4 lg:border-l lg:border-t-0">
            <Reserved all={steps.map((s) => explainText(s.explain))}>
              <div aria-live="polite">{explainText(cur.explain)}</div>
            </Reserved>

            {hasBoxes && (
              <div>
                {/* a program with several functions: each has boxes of its own */}
                <h3 className="mb-1 text-sm font-bold text-muted">Boxes{cur.in && <> in <span className="font-mono text-ink">{cur.in}</span></>}</h3>
                <Reserved all={steps.map((s) => <Boxes vars={arr(s.vars)} before={null} />)}>
                  <Boxes vars={arr(cur.vars)} before={at > 0 ? arr(steps[at - 1].vars) : []} />
                </Reserved>
              </div>
            )}

            <div>
              <h3 className="mb-1 text-sm font-bold text-muted">On the screen</h3>
              <div className="rounded-xl border border-line bg-ghost px-3 py-2 font-mono text-[15px] text-ink [tab-size:4]">
                {/* all lines of the output are there from the start, unseen until printed */}
                {Array.from({ length: Math.max(screen.length, printed.length) }, (_, i) => {
                  const shown = i < printed.length;
                  return (
                    <div key={`${i}-${shown}`} aria-hidden={!shown} className={`min-h-6 whitespace-pre-wrap break-words ${shown ? (i >= printedBefore ? 'pop-in' : '') : 'invisible'}`}>
                      {shown ? printed[i] : screen[i]}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* sticky when stacked: no ancestor of the controls may clip (overflow) or sticky breaks */}
        <PlaybackControls pb={pb} length={steps.length} showKeys={false} />
      </div>

      <p className="text-sm text-muted">
        Blue is the line that runs now. <kbd className="kbd">←</kbd> <kbd className="kbd">→</kbd> step, <kbd className="kbd">Space</kbd> play or pause
      </p>
    </div>
  );
}
