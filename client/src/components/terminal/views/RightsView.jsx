import { File, Folder } from 'lucide-react';
import { arr } from '../../course/Parts.jsx';
import Quiet from './Quiet.jsx';
import { digitsOf, lettersOf } from './rights.js';

const WORDS = { r: 'read', w: 'write', x: 'run' };

/** "rw-" of a file or a folder as a sentence. Running a file is only named when it is allowed. */
function sentence(can, folder) {
  const verbs = folder ? ['list', 'add and delete', 'enter'] : ['read', 'change', 'run'];
  const yes = [];
  const no = [];
  verbs.forEach((verb, i) => {
    if (can[i] && can[i] !== '-') yes.push(verb);
    else if (folder || i < 2) no.push(verb);
  });
  return [yes.length && `may ${yes.join(', ')}`, no.length && `may not ${no.join(', ')}`].filter(Boolean).join(', ');
}

/** Does the command name this file? By the last part of its path. */
function names(run, path) {
  const base = path.slice(path.lastIndexOf('/') + 1);
  return String(run ?? '').split(/[\s;|&<>"']+/)
    .some((w) => w.replace(/\/+$/, '').split('/').pop() === base);
}

const differs = (a, b) => !a || a.mode !== b.mode || a.owner !== b.owner || a.group !== b.group;

export default function RightsView({ step, before, after }) {
  const scene = after?.scene;
  const files = arr(scene?.files);
  if (!files.length) return <Quiet>The permissions will show here.</Quiet>;

  const old = new Map(arr(before?.scene?.files).map((f) => [f.path, f]));
  const compare = Boolean(before?.scene);
  const changed = files.filter((f) => compare && differs(old.get(f.path), f));
  const named = files.filter((f) => names(step?.run, f.path));
  const open = new Set(files.length === 1 ? files : changed.length ? changed : named.length ? named : files.slice(-1));
  const gone = arr(before?.scene?.files).filter((f) => !files.some((g) => g.path === f.path));
  let marks = 0;
  const now = () => (marks++ ? 'here' : 'change');

  return (
    <div className="min-w-0 space-y-2">
      {files.map((f) => {
        const was = old.get(f.path);
        const note = changed.includes(f) ? (was ? 'changed' : 'new') : '';
        const Icon = f.kind === 'folder' ? Folder : File;
        const head = (
          <div className="flex min-w-0 flex-wrap items-center gap-x-2">
            <Icon size={18} className="flex-none text-ink" aria-hidden />
            <span className="sr-only">{f.kind}</span>
            <code className="min-w-0 font-mono font-bold text-ink wrap-anywhere">{f.path}</code>
            <code className="font-mono text-sm text-ink">{lettersOf(f.mode)}</code>
            <code className="font-mono text-sm font-bold text-ink">{f.mode}</code>
            {note && <span className="text-sm font-bold text-now-ink">{note}</span>}
          </div>
        );
        if (!open.has(f)) {
          return (
            <section key={f.path} className="min-w-0 rounded-xl border-2 border-line px-2 py-1">
              {head}
              <p className="m-0 text-sm text-muted wrap-anywhere">owner {f.owner}, group {f.group}</p>
            </section>
          );
        }
        const digits = digitsOf(f.mode);
        const oldDigits = was && digitsOf(was.mode);
        const blocks = [['owner', f.owner, was && was.owner !== f.owner], ['group', f.group, was && was.group !== f.group], ['others', '', false]];
        return (
          <section key={f.path} className="panel min-w-0 p-2">
            {head}
            <div className="mt-1 grid grid-cols-3 gap-1.5">
              {blocks.map(([title, who, renamed], b) => {
                const bits = lettersOf(f.mode).slice(b * 3, b * 3 + 3);
                const flipped = Boolean(oldDigits) && oldDigits[b] !== digits[b];
                const mark = note === 'new' || flipped || renamed;
                return (
                  <div
                    key={title}
                    data-now={mark ? now() : undefined}
                    className={`min-w-0 rounded-lg border-2 p-1 ${mark ? 'border-now bg-now-soft' : 'border-line'}`}
                  >
                    <div className="text-center text-sm font-bold leading-tight text-ink wrap-anywhere">
                      {title} <span className="font-mono">{who}</span>
                    </div>
                    <ul className="m-0 mt-1 grid list-none grid-cols-3 gap-0.5 p-0">
                      {[...'rwx'].map((letter, i) => {
                        const on = bits[i] !== '-';
                        const flip = Boolean(was) && lettersOf(was.mode)[b * 3 + i] !== bits[i];
                        return (
                          <li
                            key={letter}
                            className={`min-w-0 rounded border-2 py-0.5 text-center font-mono font-bold ${on ? 'border-ink bg-ink text-board' : 'border-dashed border-stroke-dim text-muted'} ${flip ? 'pop-in outline-2 outline-offset-1 outline-now' : ''}`}
                          >
                            <span aria-hidden>{on ? letter : '–'}</span>
                            <span className="sr-only">{WORDS[letter]} {on ? 'on' : 'off'}{flip ? ', changed' : ''}</span>
                          </li>
                        );
                      })}
                    </ul>
                    <div className="text-center font-mono text-sm text-ink">{digits[b]}</div>
                    {(flipped || renamed) && <div className="text-center text-sm font-bold text-now-ink">changed</div>}
                  </div>
                );
              })}
            </div>
            <h4 className="mb-0 mt-2 text-sm font-bold text-muted">Who may do what</h4>
            <ul className="m-0 list-none p-0">
              {arr(scene.users).map((u) => {
                const can = f.can?.[u.name];
                if (can === undefined) return null;
                const fresh = compare && was?.can?.[u.name] !== can;
                return (
                  <li key={u.name} data-now={fresh ? now() : undefined} className={`rounded px-1 text-sm text-ink ${fresh ? 'bg-now-soft' : ''}`}>
                    <strong className="font-mono">{u.name}:</strong> {sentence(can, f.kind === 'folder')}
                    {fresh && <strong className="text-now-ink"> (new)</strong>}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {gone.map((f) => (
        <p key={f.path} data-now={now()} className="m-0 rounded-xl border-2 border-dashed border-now bg-now-soft px-2 py-1 text-ink">
          <code className="font-mono line-through wrap-anywhere">{f.path}</code> <strong className="text-now-ink">gone</strong>
        </p>
      ))}
    </div>
  );
}
