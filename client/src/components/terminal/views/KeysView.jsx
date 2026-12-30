import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, FileText, KeyRound, Keyboard, Lock, Monitor, Server } from 'lucide-react';
import { arr } from '../../course/Parts.jsx';
import Quiet from './Quiet.jsx';

const SIDES = [['laptop', Monitor], ['server', Server]];

const baseName = (path) => path.slice(path.lastIndexOf('/') + 1);

function kindOf(path, files) {
  if (!path.startsWith('.ssh/')) return 'page';
  if (path.endsWith('.pub')) return 'public';
  return /^id_/.test(baseName(path)) || files.includes(`${path}.pub`) ? 'private' : 'page';
}

const KEY_KINDS = {
  private: { Icon: KeyRound, title: 'private key', note: 'stays here, always' },
  public: { Icon: Lock, title: 'public key', note: 'a lock you may give away' },
};

/** How this step got through the door of the other computer, if it tried to. */
function used(step, scene) {
  const run = String(step?.run ?? '');
  const ssh = /(^|[;&|]\s*)ssh\s/.test(run);
  const copy = /(^|[;&|]\s*)(scp|rsync)\s[^;&|]*:/.test(run);
  if ((!ssh && !copy) || typeof step.exit !== 'number') return null;
  if (step.exit === 255) return { ok: false, text: 'the door stayed closed' };
  const key = scene.server.keys > 0 && arr(scene.laptop.files).some((p) => kindOf(p, scene.laptop.files) === 'private');
  return { ok: true, text: key ? 'opened with the key' : 'opened with the password' };
}

function Computer({ name, Icon, side, was, typing, mark }) {
  const files = arr(side.files);
  const had = new Set(arr(was.files));
  const now = new Set(files);
  const gone = arr(was.files).filter((p) => !now.has(p));
  const locks = side.keys ?? 0;
  const lockChange = locks > (was.keys ?? 0) ? 'new' : locks < (was.keys ?? 0) ? 'changed' : undefined;
  const fresh = (p) => !had.has(p);

  return (
    <section
      data-now={typing ? 'here' : undefined}
      aria-label={name}
      className={`min-w-0 space-y-1.5 rounded-xl border-2 p-2 ${typing ? 'border-now' : 'border-stroke'}`}
    >
      <h4 className="m-0 flex flex-wrap items-center gap-x-2 text-sm font-bold text-ink">
        <Icon size={18} aria-hidden /> {name}
      </h4>
      {typing && (
        <p className="m-0 flex items-center gap-1 text-sm font-bold text-now-ink"><Keyboard size={16} aria-hidden /> you type here</p>
      )}
      {(name === 'server' || locks > 0) && (
        <div data-now={lockChange ? mark() : undefined} className={`rounded-lg border-2 px-2 py-1 text-sm ${lockChange ? 'pop-in border-now bg-now-soft' : 'border-line'}`}>
          <p className="m-0 flex items-start gap-1 font-bold text-ink">
            <Lock size={15} className="mt-1 flex-none" aria-hidden />
            <span className="min-w-0">{locks > 0 ? `locks on the door: ${locks}` : 'opens with a password'}</span>
          </p>
          {lockChange && <p className="m-0 font-bold text-now-ink">{lockChange}</p>}
        </div>
      )}
      <ul className="m-0 min-w-0 list-none space-y-1.5 p-0">
        {[...files, ...gone].map((path) => {
          const missing = !now.has(path);
          const isNew = !missing && fresh(path);
          const key = KEY_KINDS[kindOf(path, missing ? arr(was.files) : files)];
          const FileIcon = key?.Icon ?? FileText;
          return (
            <li
              key={path}
              data-now={isNew || missing ? mark() : undefined}
              className={`min-w-0 rounded-lg border-2 px-2 py-1 ${missing ? 'border-dashed' : ''} ${isNew || missing ? 'border-now bg-now-soft' : key ? 'border-stroke' : 'border-line'}`}
            >
              <p className="m-0 flex items-start gap-1">
                <FileIcon size={15} className="mt-1 flex-none text-ink" aria-hidden />
                <span className="min-w-0 text-sm">
                  {key && <span className="block font-bold text-ink">{key.title}</span>}
                  <code className={`block font-mono text-ink wrap-anywhere ${missing ? 'line-through' : ''}`}>{path}</code>
                  {key && name === 'laptop' && !missing && <span className="block text-muted">{key.note}</span>}
                  {(isNew || missing) && <span className="block font-bold text-now-ink">{isNew ? 'new' : 'gone'}</span>}
                </span>
              </p>
            </li>
          );
        })}
      </ul>
      {!files.length && !gone.length && <p className="m-0 text-sm text-muted">no files</p>}
    </section>
  );
}

/** Two computers: who has which key, and what goes from one to the other. */
export default function KeysView({ step, before, after }) {
  const scene = after?.scene;
  if (!scene?.laptop || !scene?.server) return <Quiet>The two computers will show here.</Quiet>;
  const old = before?.scene?.laptop && before.scene.server ? before.scene : scene;

  // a name that the other side has too, after a command that can carry files
  const carries = /\b(scp|rsync|sftp|ssh-copy-id)\b|[<|]/.test(step?.run ?? '');
  const arrived = (to, from) => {
    const had = new Set(arr(old[to].files));
    const there = new Set(arr(scene[from].files).map(baseName));
    const file = carries && arr(scene[to].files).some((p) => !had.has(p) && there.has(baseName(p)));
    return file || (scene[to].keys ?? 0) > (old[to].keys ?? 0);
  };
  const toServer = arrived('server', 'laptop');
  const toLaptop = !toServer && arrived('laptop', 'server');
  const access = used(step, before?.scene?.server ? before.scene : scene);

  let marked = false;
  const mark = () => {
    if (marked) return 'here';
    marked = true;
    return 'change';
  };
  const [Down, Across] = toServer ? [ArrowDown, ArrowRight] : [ArrowUp, ArrowLeft];

  return (
    <div className="@container min-w-0 space-y-2">
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-2 @sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {SIDES.map(([name, Icon], i) => [
          i === 1 && (toServer || toLaptop) && (
            <p key="arrow" className="m-0 flex flex-wrap items-center justify-center gap-2 text-sm font-bold text-now-ink @sm:order-first @sm:col-span-2">
              <Down size={20} className="@sm:hidden" aria-hidden />
              <Across size={20} className="hidden @sm:block" aria-hidden />
              copied to the {toServer ? 'server' : 'laptop'}
            </p>
          ),
          <Computer key={name} name={name} Icon={Icon} side={scene[name]} was={old[name]} typing={after.host === name} mark={mark} />,
        ])}
      </div>
      {access && (
        <p className={`m-0 font-bold ${access.ok ? 'text-true' : 'text-false'}`}>
          {access.ok ? '✓' : '×'} This step: {access.text}
        </p>
      )}
    </div>
  );
}
