import { useRef } from 'react';
import CodeViewer from '../CodeViewer.jsx';
import PlaybackControls, { StepText } from '../PlaybackControls.jsx';
import { InlineText } from '../MiniMarkdown.jsx';
import usePlayback from '../../usePlayback.js';
import Boxes from './Boxes.jsx';
import Nodes from './Nodes.jsx';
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

/**
 * For each step, all functions that have started and are not done, main first: [{ id, name, vars }]. The last one
 * runs, the others wait with the boxes they had. A change that comes through a pointer is put into the waiting box.
 */
function framesOf(steps, rows) {
  let frames = [];
  let id = 0;
  return steps.map((s) => {
    const starts = /^func /.test(rows[s.line - 1] ?? '');
    if (s.depth) {
      // a function that calls itself: the step says how many calls are open
      const open = frames.slice(0, starts ? s.depth - 1 : s.depth);
      frames = open.length < s.depth ? [...open, { id: id++, name: s.in, vars: [] }] : open;
    } else if (starts || !frames.length) {
      // the same function once more, right after the first time: the old one is done
      if (frames.at(-1)?.name === s.in) frames = frames.slice(0, -1);
      frames = [...frames, { id: id++, name: s.in, vars: [] }];
    } else {
      const back = frames.findLastIndex((f) => f.name === s.in);
      if (back >= 0) frames = frames.slice(0, back + 1);
    }
    const vars = arr(s.vars);
    const through = vars.filter((v) => v.to?.in).map((v) => v.to);
    frames = frames.map((f, i) => {
      if (i === frames.length - 1) return { ...f, vars };
      const changed = (box) => {
        const to = through.find((t) => t.in === f.name && t.name === box.name);
        return to ? { name: box.name, ...(to.fields ? { fields: to.fields } : { value: to.value }) } : { ...box, look: undefined };
      };
      return { ...f, vars: f.vars.map(changed) };
    });
    return frames;
  });
}

/** The boxes of every function that has started. before = the same one step earlier (null: mark nothing). */
function Frames({ frames, before }) {
  return (
    <div className="space-y-4">
      {frames.map((f, i) => (
        <div key={f.id}>
          <h3 className="mb-1 text-sm font-bold text-muted">
            Boxes in <span className="font-mono text-ink">{f.name}</span>
            {i < frames.length - 1 && <span className="font-normal">, which waits</span>}
          </h3>
          <Boxes vars={f.vars} before={before && (before.find((b) => b.id === f.id)?.vars ?? [])} />
        </div>
      ))}
    </div>
  );
}

const boxText = (v, nodes) => {
  if (v.node !== undefined) return `→ ${(nodes?.chain ?? nodes?.tree)[v.node][0].replace(/"/g, '')}`;
  return v.value ?? (v.items ? `[${v.items.join(' ')}]` : '');
};

/** The open calls of a function that calls itself, a line for each one: the last one runs, the others wait. */
function Calls({ frames, nodes, before }) {
  return (
    <ol className="space-y-1">
      {frames.map((f, i) => {
        const runs = i === frames.length - 1;
        const old = before?.find((b) => b.id === f.id)?.vars;
        return (
          <li key={f.id} className={`flex min-h-8 flex-wrap items-center gap-x-3 rounded-lg border-2 px-2.5 py-0.5 font-mono text-sm ${runs ? 'border-now text-ink' : 'border-line text-muted'}`}>
            <span className="font-bold">{f.name}</span>
            {f.vars.map((v) => {
              const now = before && boxText(old?.find((o) => o.name === v.name) ?? {}, nodes) !== boxText(v, nodes);
              return <span key={v.name} className={now ? 'rounded bg-now-soft px-1 font-bold text-now-ink' : 'px-1'}>{v.name} {v.node === undefined && '= '}{boxText(v, nodes)}</span>;
            })}
          </li>
        );
      })}
    </ol>
  );
}

/** Step through a lesson's program: the code, one sentence, the boxes and the screen. */
export default function LessonPlayer({ program, trace, output, waiting, markers }) {
  const steps = arr(trace);
  const rootRef = useRef(null);
  const pb = usePlayback({ length: steps.length, rootRef });
  const at = Math.min(pb.step, pb.last);
  const cur = steps[at];
  if (!cur) return <p className="panel p-6 text-muted">There is nothing to watch for this lesson yet.</p>;

  const code = String(program || '').replace(/\n$/, '');
  const rows = code.split('\n');
  const lineRem = rows.length > 22 ? 1.35 : rows.length > 18 ? 1.5 : rows.length > 14 ? 1.65 : 2;
  // a long line, or a line with its note beside it, needs the wider column
  const width = (l) => l.replace(/\t/g, '    ').length;
  const long = rows.some((l) => width(l) > 62) || steps.some((s) => s.note && width(rows[s.line - 1] ?? '') + s.note.length > 66);
  const recursive = steps.some((s) => s.depth);
  const frames = waiting || recursive ? framesOf(steps, rows) : null;
  const hasNodes = steps.some((s) => s.nodes);
  // the nodes of the calls that wait
  const openAt = (i) => new Set(recursive ? frames[i].slice(0, -1).flatMap((f) => f.vars.filter((v) => v.node !== undefined && f.name !== 'main').map((v) => v.node)) : []);
  const drawn = (s) => (s.nodes ? arr(s.vars).filter((v) => v.node === undefined) : arr(s.vars));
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
              className={`[tab-size:4] max-lg:max-h-[45vh] [&>div]:h-full [&_.gutter]:w-11 [&_.text]:pr-0 ${long ? '[&>div]:text-[14px]' : ''}`}
            >
              <CodeViewer
                code={code}
                lang="go"
                activeLine={cur.line}
                doneLines={new Set(steps.slice(0, at).map((s) => s.line))}
                notes={cur.note ? { [cur.line]: [{ text: cur.note, tone: noteTone(cur.note) }] } : null}
                lineRem={lineRem}
                followKey={at}
                label="Go program, stepping"
              />
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-4 border-t border-dashed border-line p-4 lg:border-l lg:border-t-0">
            {/* on a phone and a tablet it stands above the buttons */}
            <div className="max-lg:hidden">
              <Reserved all={steps.map((s) => explainText(s.explain))}>
                <div aria-live="polite">{explainText(cur.explain)}</div>
              </Reserved>
            </div>

            {hasNodes && (
              <Reserved all={steps.map((s, i) => <Nodes steps={steps} step={s} before={null} open={openAt(i)} />)}>
                <Nodes steps={steps} step={cur} before={at > 0 ? steps[at - 1] : null} open={openAt(at)} />
              </Reserved>
            )}

            {recursive && (
              <div>
                <h3 className="mb-1 text-sm font-bold text-muted">Open calls, the last one runs</h3>
                <Reserved all={frames.map((f, i) => <Calls frames={f} nodes={steps[i].nodes} before={null} />)}>
                  <Calls frames={frames[at]} nodes={cur.nodes} before={at > 0 ? frames[at - 1] : []} />
                </Reserved>
              </div>
            )}

            {frames && !recursive && (
              <Reserved all={frames.map((f) => <Frames frames={f} before={null} />)}>
                <Frames frames={frames[at]} before={at > 0 ? frames[at - 1] : []} />
              </Reserved>
            )}

            {hasBoxes && !frames && steps.some((s) => drawn(s).length) && (
              <div>
                {/* a program with several functions: each has boxes of its own */}
                {!hasNodes && <h3 className="mb-1 text-sm font-bold text-muted">Boxes{cur.in && <> in <span className="font-mono text-ink">{cur.in}</span></>}</h3>}
                <Reserved all={steps.map((s) => (!hasNodes || drawn(s).length > 0) && <Boxes vars={drawn(s)} before={null} markers={markers} />)}>
                  {(!hasNodes || drawn(cur).length > 0) && <Boxes vars={drawn(cur)} before={at > 0 ? drawn(steps[at - 1]) : []} markers={markers} />}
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
        <PlaybackControls
          pb={pb}
          length={steps.length}
          showKeys={false}
          dock={<StepText steps={steps} at={at} screen={steps.some((s) => arr(s.print).length) ? printed : null} />}
        />
      </div>

      <p className="text-sm text-muted">
        Blue is the line that runs now. <kbd className="kbd">←</kbd> <kbd className="kbd">→</kbd> step, <kbd className="kbd">Space</kbd> play or pause
      </p>
    </div>
  );
}
