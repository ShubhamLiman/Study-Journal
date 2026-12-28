import { useState } from 'react';
import { InlineText } from '../MiniMarkdown.jsx';
import { arr } from '../course/Parts.jsx';

/** One command, taken apart: each part with its meaning under it (a list on narrow screens). */
function Item({ item }) {
  const [on, setOn] = useState(null);
  const parts = arr(item.parts);
  return (
    <div className="panel @container min-w-0 p-4">
      {/* narrow: the whole command first, then the list. wide: the columns are the command */}
      <p className="mb-3 font-mono text-xl font-bold text-ink wrap-anywhere @2xl:sr-only">{item.run}</p>
      <ul className="flex flex-col gap-2 @2xl:flex-row @2xl:flex-wrap @2xl:items-start @2xl:gap-3">
        {parts.map((p, i) => (
          <li
            key={i}
            tabIndex={0}
            onMouseEnter={() => setOn(i)}
            onMouseLeave={() => setOn(null)}
            onFocus={() => setOn(i)}
            onBlur={() => setOn(null)}
            className={`min-w-0 rounded-lg border-2 px-2 py-1.5 @2xl:flex-1 @2xl:basis-36 @2xl:text-center ${on === i ? 'border-now bg-now-soft' : 'border-transparent'}`}
          >
            <code className={`font-mono text-xl font-bold wrap-anywhere @2xl:block @2xl:text-2xl ${on === i ? 'text-now-ink' : 'text-ink'}`}>{p.text}</code>
            {/* the bracket under the part */}
            <span className={`mt-1 hidden h-2.5 rounded-b-md border-x-2 border-b-2 @2xl:block ${on === i ? 'border-now' : 'border-stroke'}`} aria-hidden />
            <span className="sr-only">: </span>
            <span className={`mt-1 block border-l-2 pl-3 @2xl:border-l-0 @2xl:pl-0 ${on === i ? 'border-now text-ink' : 'border-stroke text-muted'}`}><InlineText text={p.meaning} /></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Apart({ items }) {
  return (
    <div className="min-w-0 space-y-3">
      {arr(items).map((item, i) => <Item key={i} item={item} />)}
    </div>
  );
}
