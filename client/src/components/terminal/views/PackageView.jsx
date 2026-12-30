import { ArrowDown, ArrowRight, Package } from 'lucide-react';
import Quiet from './Quiet.jsx';

const STATIONS = [
  { title: 'The store (Ubuntu\'s servers)' },
  { title: 'The list on your computer', command: 'apt update' },
  { title: 'Installed', command: 'apt install' },
];

// the store always has the parcel; a copy of its name goes to the list, and its files to the computer
const KEYS = [null, 'listed', 'installed'];
const short = (v) => (v.length > 18 ? `${v.slice(0, 18)}…` : v);

export default function PackageView({ before, after }) {
  const scene = after?.scene;
  const names = Object.keys(scene ?? {}).filter((n) => scene[n] && typeof scene[n] === 'object');
  if (!names.length) return <Quiet>The package will show here.</Quiet>;

  const old = before?.scene;
  // an arrow is marked when something came along it in this step
  const moved = ['', 'listed', 'installed']
    .map((key) => Boolean(key && old) && names.some((n) => scene[n][key] && scene[n][key] !== old[n]?.[key]));
  let marks = 0;
  const now = () => (marks++ ? 'here' : 'change');

  const parcel = (name, at) => {
    const p = scene[name];
    const version = KEYS[at] && p[KEYS[at]];
    const changed = Boolean(old && version) && old[name]?.[KEYS[at]] !== version;
    return (
      <li
        key={name}
        data-now={changed ? now() : undefined}
        className={`flex min-w-0 items-start gap-1.5 rounded-lg border-2 px-2 py-1 ${changed ? 'pop-in border-now bg-now-soft' : 'border-stroke'}`}
      >
        <Package size={18} className="mt-0.5 flex-none text-ink" aria-hidden />
        <span className="min-w-0">
          <code className="font-mono font-bold text-ink wrap-anywhere">{name}</code>{' '}
          {version && <code className="font-mono text-sm text-ink wrap-anywhere" title={version}>{short(version)}</code>}
          {at === 2 && p.listed && p.listed !== p.installed && (
            <span className="block text-sm text-muted wrap-anywhere" title={p.listed}>the list says {short(p.listed)}</span>
          )}
          {changed && <span className="ml-1 text-sm font-bold text-now-ink">new</span>}
        </span>
      </li>
    );
  };

  return (
    <div className="@container min-w-0">
      <ol className="m-0 flex list-none flex-col p-0 @lg:flex-row @lg:items-stretch" aria-label="From the store to your computer">
        {STATIONS.map((station, i) => {
          const here = names.filter((n) => !KEYS[i] || scene[n][KEYS[i]]);
          const removed = names.filter((n) => KEYS[i] && old?.[n]?.[KEYS[i]] && !scene[n][KEYS[i]]);
          return (
            <li key={station.title} className="flex min-w-0 flex-col @lg:flex-1 @lg:flex-row @lg:items-center">
              {station.command && (
                <div
                  data-now={moved[i] ? now() : undefined}
                  className={`flex items-center justify-center gap-2 px-1 py-1 @lg:flex-col @lg:gap-0 ${moved[i] ? 'rounded-lg border-2 border-now bg-now-soft' : ''}`}
                >
                  <ArrowDown size={22} className="flex-none text-ink @lg:hidden" aria-hidden />
                  <ArrowRight size={22} className="flex-none text-ink @max-lg:hidden" aria-hidden />
                  <code className="font-mono text-sm font-bold text-ink">{station.command}</code>
                  {moved[i] && <span className="text-sm font-bold text-now-ink">used now</span>}
                </div>
              )}
              <section className="min-w-0 rounded-xl border-2 border-line p-2 @lg:flex-1 @lg:self-stretch">
                <h4 className="m-0 text-sm font-bold text-muted">{station.title}</h4>
                {here.length > 0
                  ? <ul className="m-0 mt-1 list-none space-y-1 p-0">{here.map((n) => parcel(n, i))}</ul>
                  : !removed.length && <p className="m-0 text-sm text-muted">{i === 1 ? 'nothing on it yet' : 'nothing here'}</p>}
                {removed.map((n) => (
                  <p key={n} data-now={now()} className="m-0 mt-1 rounded-lg border-2 border-dashed border-now bg-now-soft px-2 py-1 text-ink">
                    <code className="font-mono line-through">{n}</code> <strong className="text-now-ink">removed</strong>
                  </p>
                ))}
              </section>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
