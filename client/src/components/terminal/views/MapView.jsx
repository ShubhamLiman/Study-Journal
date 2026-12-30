import { MapPin } from 'lucide-react';
import { arr } from '../../course/Parts.jsx';
import Quiet from './Quiet.jsx';

const HOME = '/home/asha';

const inside = (path, folder) => path === folder || path.startsWith(`${folder}/`);

/** The plate that holds a path: the deepest listed folder, else the top "/". */
const plateOf = (path, folders) => folders
  .filter((f) => inside(path, f.path))
  .reduce((best, f) => (f.path.length > best.length ? f.path : best), '/');

/** The plates that a command names with an absolute path or with ~. */
function namedIn(run, folders) {
  const words = String(run ?? '').split(/[\s;|&<>"'=()]+/);
  return new Set(words
    .map((w) => (w === '~' || w.startsWith('~/') ? HOME + w.slice(1) : w))
    .filter((w) => w.startsWith('/') && w !== '/dev/null')
    .map((w) => plateOf(w.replace(/(.)\/+$/, '$1'), folders)));
}

export default function MapView({ terminal, step, before, after }) {
  const folders = arr(terminal?.folders);
  if (!folders.length) return <Quiet>The map will show here.</Quiet>;

  const absolute = (cwd) => (!cwd ? HOME : cwd.startsWith('/') ? cwd : `${HOME}/${cwd}`);
  const here = absolute(after?.cwd);
  const pinned = plateOf(here, folders);
  const moved = absolute(before?.cwd) !== here;
  const looked = namedIn(step?.run, folders);
  let marks = 0;
  const now = () => (marks++ ? 'here' : 'change');

  const plate = (path, what, top) => {
    const pin = path === pinned;
    const lit = looked.has(path);
    const fresh = pin && moved;
    return (
      <div
        data-now={fresh || lit ? now() : undefined}
        className={`h-full min-w-0 rounded-xl border-2 px-2 py-1 ${fresh || lit ? 'border-now bg-now-soft' : 'border-stroke'} ${top ? 'text-center' : ''}`}
      >
        <code className="block font-mono font-bold text-ink wrap-anywhere">{path}</code>
        {what && <span className="block text-sm leading-tight text-muted">{what}</span>}
        {lit && <span className="block text-sm font-bold text-now-ink">looked at</span>}
        {pin && (
          <span className={`mt-1 block text-sm font-bold text-now-ink ${fresh ? 'pop-in' : ''}`}>
            <MapPin size={16} className="mr-1 inline align-text-bottom" aria-hidden />
            you are here
            {here !== path && <code className="block font-mono font-normal wrap-anywhere">{here}</code>}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="@container min-w-0">
      {plate('/', 'the top: everything is inside', true)}
      <div className="mx-auto h-3 w-0 border-l-4 border-stroke" aria-hidden />
      <ul
        className="m-0 grid list-none grid-cols-2 gap-2 border-t-4 border-stroke p-0 pt-2 @sm:grid-cols-3"
        aria-label="Folders in /"
      >
        {folders.map((f) => <li key={f.path} className="min-w-0">{plate(f.path, f.what)}</li>)}
      </ul>
    </div>
  );
}
