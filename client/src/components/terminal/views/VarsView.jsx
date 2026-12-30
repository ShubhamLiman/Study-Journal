import { arr } from '../../course/Parts.jsx';
import Quiet from './Quiet.jsx';

/**
 * Variables as boxes: the name above, the value inside. items: [{ name, value, note? }]. Without a value the
 * place is empty and dashed. note: a word such as "new"; the box is then marked.
 */
export function Boxes({ items }) {
  return (
    <ul className="m-0 flex min-w-0 list-none flex-wrap items-start gap-3 p-0">
      {arr(items).map(({ name, value, note }) => {
        const none = value === undefined || value === null;
        return (
          <li key={name} data-now={note ? 'change' : undefined} className="min-w-24 max-w-full">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <code className={`font-mono font-bold wrap-anywhere ${none ? 'text-muted' : 'text-ink'}`}>{name}</code>
              {note && <span className="text-sm font-bold text-now-ink">{note}</span>}
            </div>
            {none
              ? <div className="rounded-lg border-2 border-dashed border-line px-3 py-1 text-sm text-muted">no box {name} yet</div>
              : (
                <div className={`rounded-lg border-2 px-3 py-1 ${note ? 'pop-in border-now bg-now-soft' : 'border-stroke'}`}>
                  {value === ''
                    ? <span className="text-sm text-muted">empty</span>
                    : <code className="whitespace-pre-wrap font-mono text-[15px] text-ink wrap-anywhere">{String(value)}</code>}
                </div>
              )}
          </li>
        );
      })}
    </ul>
  );
}

function changeOf(was, is) {
  if (!was) return is ? 'new' : undefined;
  if (!is) return 'removed';
  if (was.value !== is.value) return 'changed';
  return !was.exported && is.exported ? 'now exported' : undefined;
}

export default function VarsView({ terminal, before, after }) {
  const vars = after?.vars ?? {};
  const old = before?.vars ?? {};
  const names = [...new Set([...arr(terminal?.names), ...Object.keys(vars)])];
  if (!names.length) return <Quiet>No variables to show.</Quiet>;
  const items = names.map((name) => ({ name, value: vars[name]?.value, note: changeOf(old[name], vars[name]) }));
  const handed = items.filter((x) => vars[x.name]?.exported);

  return (
    <div className="min-w-0 space-y-3">
      <section className="panel min-w-0 p-3">
        <h4 className="mb-2 mt-0 text-sm font-bold text-muted">Your shell</h4>
        <Boxes items={items} />
      </section>
      <section className="min-w-0 rounded-xl border-2 border-stroke p-3">
        <h4 className="mb-2 mt-0 text-sm font-bold text-muted">A program you start</h4>
        {handed.length ? <Boxes items={handed} /> : <p className="m-0 text-ink">It gets none of these boxes.</p>}
        <p className="mb-0 mt-2 text-sm text-muted">Only exported boxes are handed over.</p>
      </section>
    </div>
  );
}
