import { DoorClosed, DoorOpen, Keyboard, User } from 'lucide-react';
import { arr } from '../../course/Parts.jsx';
import Quiet from './Quiet.jsx';

const opens = (file, name) => {
  const can = file.can?.[name];
  return Boolean(can) && can[file.kind === 'folder' ? 2 : 0] !== '-';
};

export default function PeopleView({ before, after }) {
  const scene = after?.scene;
  const users = arr(scene?.users);
  if (!users.length) return <Quiet>The people will show here.</Quiet>;

  const compare = Boolean(before?.scene);
  const old = new Map(arr(before?.scene?.users).map((u) => [u.name, u]));
  const oldFiles = new Map(arr(before?.scene?.files).map((f) => [f.path, f]));
  const gone = arr(before?.scene?.users).filter((u) => !users.some((v) => v.name === u.name));
  const goneFiles = arr(before?.scene?.files).filter((f) => !arr(scene.files).some((g) => g.path === f.path));
  const typing = after.user;
  const people = typing === 'root' && !users.some((u) => u.name === 'root') ? [...users, { name: 'root', root: true }] : users;
  let marks = 0;
  const now = () => (marks++ ? 'here' : 'change');

  const card = (u, isGone) => {
    const was = old.get(u.name);
    const fresh = compare && !u.root && !was;
    const groups = arr(u.groups);
    const added = was ? groups.filter((g) => !arr(was.groups).includes(g)) : [];
    const lost = was ? arr(was.groups).filter((g) => !groups.includes(g)) : [];
    const loginChanged = was && was.login !== u.login;
    const changed = added.length || lost.length || loginChanged;
    const typingNow = !isGone && u.name === typing;
    // the mark of who is typing is news when the person changed
    const switched = typingNow && compare && before.user !== typing;
    const mark = fresh || changed || isGone || switched;
    const word = isGone ? 'gone' : fresh ? 'new' : changed ? 'changed' : '';
    return (
      <li
        key={u.name}
        data-now={mark ? now() : undefined}
        className={`min-w-32 flex-1 rounded-xl border-2 px-2 py-1 ${isGone ? 'border-dashed border-now bg-now-soft' : mark ? 'border-now bg-now-soft' : 'border-stroke'}`}
      >
        <div className="flex flex-wrap items-center gap-x-1.5">
          <User size={16} className="flex-none text-ink" aria-hidden />
          <code className={`min-w-0 font-mono font-bold text-ink wrap-anywhere ${isGone ? 'line-through' : ''}`}>{u.name}</code>
          {word && <span className="text-sm font-bold text-now-ink">{word}</span>}
        </div>
        {typingNow && (
          <div className="text-sm font-bold text-now-ink">
            <Keyboard size={16} className="mr-1 inline align-text-bottom" aria-hidden />typing now
          </div>
        )}
        {u.root && <div className="text-sm text-ink">may do everything</div>}
        {(groups.length > 0 || lost.length > 0) && (
          <ul className="m-0 flex list-none flex-wrap gap-1 p-0" aria-label={`Groups of ${u.name}`}>
            {groups.map((g) => (
              <li key={g} className={`rounded-full border-2 px-2 text-sm text-ink wrap-anywhere ${added.includes(g) ? 'border-now font-bold' : 'border-line'}`}>
                {g}{added.includes(g) && <span className="text-now-ink"> new</span>}
              </li>
            ))}
            {lost.map((g) => (
              <li key={g} className="rounded-full border-2 border-dashed border-now px-2 text-sm text-muted wrap-anywhere">
                <span className="line-through">{g}</span> gone
              </li>
            ))}
          </ul>
        )}
        {u.login === false && <div className="text-sm text-muted">cannot log in</div>}
      </li>
    );
  };

  return (
    <div className="min-w-0 space-y-3">
      <ul className="m-0 flex list-none flex-wrap items-stretch gap-2 p-0" aria-label="People">
        {people.map((u) => card(u, false))}
        {gone.map((u) => card(u, true))}
      </ul>
      {(arr(scene.files).length > 0 || goneFiles.length > 0) && (
        <section className="min-w-0">
          <h4 className="mb-1 mt-0 text-sm font-bold text-muted">Doors</h4>
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {arr(scene.files).map((f) => {
              const was = oldFiles.get(f.path);
              const fresh = compare && !was;
              const changed = was && (was.mode !== f.mode || was.owner !== f.owner || was.group !== f.group
                || users.some((u) => opens(was, u.name) !== opens(f, u.name)));
              const open = users.filter((u) => opens(f, u.name)).map((u) => u.name);
              const shut = users.filter((u) => !opens(f, u.name)).map((u) => u.name);
              return (
                <li
                  key={f.path}
                  data-now={fresh || changed ? now() : undefined}
                  className={`min-w-40 flex-1 rounded-t-2xl border-4 px-2 py-1 ${fresh || changed ? 'border-now bg-now-soft' : 'border-stroke'}`}
                >
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <code className="min-w-0 font-mono font-bold text-ink wrap-anywhere">{f.path}</code>
                    <span className="text-sm text-muted">{f.kind}</span>
                    {(fresh || changed) && <span className="text-sm font-bold text-now-ink">{fresh ? 'new' : 'changed'}</span>}
                  </div>
                  <div className="text-sm text-muted wrap-anywhere">owner {f.owner}, group {f.group}</div>
                  {open.length > 0 && (
                    <div className="flex items-start gap-1.5 text-sm text-ink">
                      <DoorOpen size={18} className="mt-0.5 flex-none text-true" aria-hidden />
                      <span className="min-w-0 wrap-anywhere">may open: <strong>{open.join(', ')}</strong></span>
                    </div>
                  )}
                  {shut.length > 0 && (
                    <div className="flex items-start gap-1.5 text-sm text-ink">
                      <DoorClosed size={18} className="mt-0.5 flex-none text-false" aria-hidden />
                      <span className="min-w-0 wrap-anywhere">may not open: <strong>{shut.join(', ')}</strong></span>
                    </div>
                  )}
                </li>
              );
            })}
            {goneFiles.map((f) => (
              <li key={f.path} data-now={now()} className="min-w-40 flex-1 rounded-t-2xl border-4 border-dashed border-now bg-now-soft px-2 py-1 text-ink">
                <code className="font-mono line-through wrap-anywhere">{f.path}</code> <strong className="text-now-ink">gone</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
