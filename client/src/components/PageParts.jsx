import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';

const ACTS = ['wheel', 'touchmove', 'pointerdown', 'keydown', 'hashchange'];

// keep the hash router intact: scroll instead of changing the hash
export function scrollToId(id) {
  const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth', block: 'start' });
  // A smooth scroll can stop on its way. Then finish it, unless the reader took over.
  const stop = () => { clearTimeout(timer); clearInterval(watch); ACTS.forEach((e) => window.removeEventListener(e, stop)); };
  let last = null;
  const watch = setInterval(() => {
    if (window.scrollY === last) { stop(); el.scrollIntoView({ behavior: 'instant', block: 'start' }); }
    last = window.scrollY;
  }, 200);
  const timer = setTimeout(stop, 3000);
  ACTS.forEach((e) => window.addEventListener(e, stop, { passive: true }));
}

export function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * A titled page section. `tight` drops the subtitle gap for content that needs the height.
 * `aside` sits at the right end of the heading row (below the heading on narrow screens).
 */
export function Section({ id, title, subtitle, tight = false, aside = null, children }) {
  const head = (
    <div>
      <h2 id={`${id}-h`} className="text-2xl font-bold text-ink">{title}</h2>
      {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
    </div>
  );
  return (
    <section id={id} aria-labelledby={`${id}-h`}>
      {aside ? (
        <div className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6 ${tight ? 'mb-3' : 'mb-6'}`}>
          {head}
          <div className="min-w-0 flex-none">{aside}</div>
        </div>
      ) : (
        <div className={tight ? 'mb-3' : 'mb-6'}>{head}</div>
      )}
      {children}
    </section>
  );
}

/** Sticky bar of links that scroll to sections and mark the one in view. */
export function SectionNav({ sections }) {
  const [current, setCurrent] = useState(sections[0]?.id);

  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter(Boolean);
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const inView = new Set();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => (e.isIntersecting ? inView.add(e.target.id) : inView.delete(e.target.id)));
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setCurrent(vis[0].target.id);
        // nothing new came in, but the marked section went out: mark one that is still in view
        else setCurrent((c) => (inView.has(c) ? c : sections.find((s) => inView.has(s.id))?.id ?? c));
      },
      { rootMargin: '-90px 0px -60% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections]);

  return (
    <nav aria-label="Sections" className="sticky top-0 z-20 mt-8 border-b border-line bg-page/90 backdrop-blur">
      <div className="wrap flex gap-5 overflow-x-auto">
        {sections.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            onClick={(e) => { e.preventDefault(); scrollToId(s.id); }}
            aria-current={current === s.id ? 'true' : undefined}
            className={`inline-flex min-h-12 items-center whitespace-nowrap border-b-4 px-1 pt-1 text-base ${
              current === s.id ? 'border-now font-bold text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {s.label}
          </a>
        ))}
      </div>
    </nav>
  );
}

/** The frame of the two list pages: a big title, one line about it, then the list. */
export function ListPage({ title, subtitle, children }) {
  useEffect(() => { document.title = `${title} · Study Journal`; window.scrollTo(0, 0); }, [title]);
  return (
    <main className="wrap pb-28 pt-12">
      <header className="mb-10">
        <h1 className="text-4xl font-bold text-ink sm:text-5xl">{title}</h1>
        {subtitle && <p className="mt-3 max-w-5xl text-lg text-muted">{subtitle}</p>}
      </header>
      {children}
    </main>
  );
}

export function BackLink({ children, href }) {
  return (
    <a href={href} className="inline-flex min-h-9 items-center gap-1.5 text-sm text-now hover:underline">
      <ArrowLeft size={15} aria-hidden /> {children}
    </a>
  );
}
