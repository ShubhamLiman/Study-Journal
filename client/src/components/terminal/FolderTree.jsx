import { File, Folder, House, MapPin } from 'lucide-react';

// Every row has the same height, so the drawing does not jump.
const ROW = 'flex h-9 w-full min-w-max items-center whitespace-nowrap rounded-lg pr-2 text-left';

const TONE = { new: 'text-true', gone: 'text-false', changed: 'text-wait' };

function stateWord(row) {
  if (row.state === 'new') return row.moved ? '→ moved here' : '+ new';
  if (row.state === 'gone') return row.moved ? '← moved away' : '× deleted';
  if (row.state === 'changed') return '~ changed';
  return null;
}

/** For each row: which of the lines on its left go on further down. */
function guides(rows) {
  const open = [];
  return rows.map((row, i) => {
    let more = false;
    for (let j = i + 1; j < rows.length && rows[j].depth >= row.depth; j++) {
      if (rows[j].depth === row.depth) { more = true; break; }
    }
    open.length = row.depth;
    open[row.depth] = more;
    return [...open];
  });
}

function Lines({ lines }) {
  const depth = lines.length - 1;
  return lines.map((more, k) => (
    <span key={k} className="relative h-9 w-6 flex-none" aria-hidden>
      {(k === depth || more) && <span className={`absolute left-3 top-0 border-l-2 border-line ${more ? 'h-full' : 'h-1/2'}`} />}
      {k === depth && <span className="absolute left-3 top-1/2 w-3 border-t-2 border-line" />}
    </span>
  ));
}

function Pin() {
  return (
    <span className="ml-2 inline-flex items-center gap-1 rounded-full border-2 border-now bg-now-soft px-2 font-hand text-base leading-6 text-now-ink">
      <MapPin size={15} aria-hidden /> you are here
    </span>
  );
}

/**
 * An indented tree with connecting lines, the home folder on top.
 * rows: from diffTree. cwd: the folder with the pin (null: no pin). highlight: paths that light up.
 * danger: paths shown as "would be deleted". onPick(path): makes the rows buttons.
 * root: { tag } for a word on the home row. A row may carry a tag of its own, and scrollTo to be kept in view.
 */
export default function FolderTree({ rows, cwd = '', highlight, danger, onPick, root }) {
  const lines = guides(rows);
  const all = [{ path: '', name: '~', folder: true, state: 'same', tag: root?.tag, home: true }, ...rows];

  return (
    <div className="relative min-w-0 overflow-x-auto" role="group" aria-label="Folders and files">
      <ul className="w-max min-w-full p-1">
        {/* above home: only the place itself is known */}
        {String(cwd ?? '').startsWith('/') && (
          <li data-now="here">
            <div className={`${ROW} bg-now-soft`}>
              <span className="pl-1 font-mono text-[15px] font-bold text-ink">{cwd}</span>
              <span className="ml-2 text-sm text-muted">{cwd === '/' ? 'the top of the tree' : 'above your home'}</span>
              <Pin />
            </div>
          </li>
        )}
        {all.map((row, i) => {
          const here = row.path === cwd;
          const risk = danger?.has(row.path);
          const lit = highlight?.has(row.path);
          const word = risk ? '× would be deleted' : stateWord(row);
          const tone = risk ? 'text-false' : TONE[row.state] ?? 'text-ink';
          const Icon = row.home ? House : row.folder ? Folder : File;
          const fill = here || lit ? 'bg-now-soft' : '';
          const inside = (
            <>
              {!row.home && <Lines lines={lines[i - 1]} />}
              <span className={`flex items-center gap-1.5 pl-1 ${tone}`}>
                <Icon size={18} className="flex-none" aria-hidden />
                <span className="sr-only">{row.folder ? 'folder' : 'file'} </span>
                <span className={`font-mono text-[15px] ${here || lit ? 'font-bold' : ''} ${row.state === 'gone' ? 'line-through' : ''}`}>
                  {row.name}{row.folder && !row.home && '/'}
                </span>
              </span>
              {row.home && <span className="ml-2 text-sm text-muted">home, /home/asha</span>}
              {word && <span className={`ml-2 text-sm font-bold ${tone}`}>{word}</span>}
              {row.tag && <span className="ml-2 rounded-full border border-now px-2 text-sm font-bold text-now-ink">{row.tag}</span>}
              {here && <Pin />}
            </>
          );
          const acts = risk || row.scrollTo || row.state !== 'same' ? 'change' : here ? 'here' : undefined;
          return (
            <li key={`${row.path}:${row.state}`} data-now={acts} className={row.state === 'new' ? 'pop-in' : ''}>
              {onPick
                ? <button type="button" onClick={() => onPick(row.path)} aria-pressed={lit || false} className={`${ROW} ${fill} cursor-pointer hover:bg-ghost`}>{inside}</button>
                : <div className={`${ROW} ${fill}`}>{inside}</div>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
