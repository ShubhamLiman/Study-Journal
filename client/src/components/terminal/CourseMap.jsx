// The Linux course as a folder tree that fills up: a tick for every lesson that is done.
// The list of lessons below says the same in words, so a screen reader skips the drawing.
export default function CourseMap({ stages, lessons, done }) {
  return (
    <div aria-hidden className="min-w-0 overflow-hidden rounded-xl bg-ghost px-4 py-3 font-mono text-sm leading-7">
      <div className="font-bold text-ink">~/linux</div>
      {stages.map((s, i) => {
        const own = lessons.filter((l) => l.stage === s.number);
        const last = i === stages.length - 1;
        const written = own.some((l) => l.ready);
        return (
          <div key={s.number} className={written ? 'text-ink' : 'text-dim'}>
            <div className="truncate"><span className="text-dim">{last ? '└─ ' : '├─ '}</span>{s.number}-{s.title.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, '')}/</div>
            {written && own.map((l, k) => (
              <div key={l.id} className={`truncate ${done.has(l.id) ? 'font-bold text-true' : 'text-muted'}`}>
                <span className="font-normal text-dim whitespace-pre">{last ? '   ' : '│  '}{k === own.length - 1 ? '└─ ' : '├─ '}</span>{l.id}{done.has(l.id) && ' ✓'}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
