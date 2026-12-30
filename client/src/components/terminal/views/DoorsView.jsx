import { DoorClosed, DoorOpen, Globe, Hand, House, Lock } from 'lucide-react';
import Quiet from './Quiet.jsx';
import { isThisComputer, knockOf } from './doors.js';

const WHO = {
  here: { Icon: Lock, text: 'only from this computer' },
  everyone: { Icon: Globe, text: 'from everywhere' },
};

/** The doors of now, and the ones that closed in this step, by number. */
function doorsOf(now, was) {
  const old = new Map(was.map((d) => [d.port, d]));
  const rows = now.map((d) => {
    const o = old.get(d.port);
    return { ...d, note: !o ? 'new' : o.program !== d.program || o.open !== d.open ? 'changed' : undefined };
  });
  const open = new Set(now.map((d) => d.port));
  was.filter((d) => !open.has(d.port)).forEach((d) => rows.push({ ...d, note: 'gone' }));
  return rows.sort((a, b) => a.port - b.port);
}

function Knock({ knock }) {
  const good = knock.result?.code === 0;
  return (
    <p className="m-0 flex items-start gap-1.5 text-sm font-bold text-now-ink">
      <Hand size={18} className="mt-0.5 flex-none" aria-hidden />
      <span className="min-w-0 wrap-anywhere">
        knock{knock.result && ': '}
        {knock.result && <span className={good ? 'text-true' : 'text-false'}>{good ? '✓' : '×'} {knock.result.text}</span>}
      </span>
    </p>
  );
}

function Door({ door, knock, mark }) {
  const gone = door.note === 'gone';
  const empty = !door.program && !gone;
  const Icon = gone || empty ? DoorClosed : DoorOpen;
  const who = WHO[door.open];
  const lit = door.note || knock;
  return (
    <li
      data-now={mark}
      className={`min-w-0 rounded-t-2xl rounded-b-md border-2 px-2 py-1.5 ${gone || empty ? 'border-dashed' : ''} ${lit ? 'border-now bg-now-soft' : 'border-stroke'}`}
    >
      <div className="flex flex-wrap items-center gap-x-2">
        <Icon size={18} className="flex-none text-ink" aria-hidden />
        <span className={`font-mono font-bold text-ink ${gone ? 'line-through' : ''}`}><span className="sr-only">door </span>{door.port}</span>
        {door.note && <span className="text-sm font-bold text-now-ink">{door.note}</span>}
      </div>
      {empty
        ? <p className="m-0 text-sm text-muted">no program here</p>
        : <p className={`m-0 font-mono text-sm font-bold text-ink wrap-anywhere ${gone ? 'line-through' : ''}`}>{door.program}</p>}
      {who && !gone && (
        <p className="m-0 flex items-start gap-1 text-sm text-muted">
          <who.Icon size={15} className="mt-1 flex-none" aria-hidden />
          <span className="min-w-0">{who.text}</span>
        </p>
      )}
      {knock && <Knock knock={knock} />}
    </li>
  );
}

/** This computer as a house with numbered doors, and a knock on one of them. */
export default function DoorsView({ step, before, after }) {
  const now = after?.scene;
  if (!Array.isArray(now)) return <Quiet>The doors of the computer will show here.</Quiet>;
  const was = Array.isArray(before?.scene) ? before.scene : now;
  const name = after.host || 'this computer';

  const knock = knockOf(step);
  const local = knock && isThisComputer(knock.host, after.host);
  const doors = doorsOf(now, was);
  if (local && knock.port !== null && !doors.some((d) => d.port === knock.port)) {
    doors.push({ port: knock.port });
    doors.sort((a, b) => a.port - b.port);
  }
  const knocked = (d) => (local && d.port === knock.port ? knock : undefined);
  const first = doors.findIndex((d) => d.note || knocked(d));

  return (
    <div className="min-w-0 space-y-3">
      <section className="min-w-0 rounded-xl border-2 border-stroke p-2" aria-label={`Doors of ${name}`}>
        <h4 className="mb-2 mt-0 flex items-center gap-2 text-sm font-bold text-ink">
          <House size={20} className="flex-none" aria-hidden />
          <span className="min-w-0 wrap-anywhere">{name}</span>
        </h4>
        {doors.length
          ? (
            <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,11rem),1fr))] items-start gap-2 p-0">
              {doors.map((d, i) => (
                <Door key={d.port} door={d} knock={knocked(d)} mark={i === first ? 'change' : d.note || knocked(d) ? 'here' : undefined} />
              ))}
            </ul>
          )
          : <p className="m-0 text-sm text-muted">No program waits behind a door.</p>}
        {local && knock.port === null && <div className="mt-2"><Knock knock={knock} /></div>}
      </section>

      {knock && !local && (
        <section
          data-now={first < 0 ? 'change' : 'here'}
          aria-label="Another computer"
          className="min-w-0 rounded-xl border-2 border-dashed border-now bg-now-soft p-2"
        >
          <h4 className="m-0 flex items-center gap-2 text-sm font-bold text-ink">
            <House size={20} className="flex-none" aria-hidden />
            <span className="min-w-0 wrap-anywhere">another computer: <code className="font-mono">{knock.host}</code></span>
          </h4>
          {knock.port !== null && <p className="m-0 text-sm text-ink">door <code className="font-mono font-bold">{knock.port}</code></p>}
          <Knock knock={knock} />
        </section>
      )}
    </div>
  );
}
