import { memo } from 'react';
import { InlineText } from '../MiniMarkdown.jsx';
import { fmtDate } from '../PageParts.jsx';
import NoteCode, { langFor } from './NoteCode.jsx';
import { subjectOf } from './subjects.js';

function Cards({ cards, lang }) {
  return (
    <details className="rounded-xl border border-line">
      <summary className="flex min-h-11 cursor-pointer items-center px-4 font-bold text-ink">Self-test · {cards.length} cards</summary>
      <ul className="space-y-2 border-t border-line p-3">
        {cards.map((c, i) => (
          <li key={i}>
            <details className="rounded-lg border border-line bg-ghost/50">
              <summary className="flex min-h-11 cursor-pointer items-center px-3 py-2 text-ink"><span><InlineText text={c.q} /></span></summary>
              <div className="space-y-3 border-t border-line px-3 py-3 text-ink">
                <p><InlineText text={c.a} /></p>
                {c.code && <NoteCode code={c.code} lang={lang} />}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </details>
  );
}

function NoteArticle({ topic: t, groupName }) {
  const s = subjectOf(t.g);
  const lang = langFor(t.g);
  return (
    <article id={`t-${t.id}`} className={`panel min-w-0 border-l-4 p-5 sm:p-6 ${s.border}`} aria-labelledby={`t-${t.id}-h`}>
      <p className="text-sm text-muted">
        <span className={`font-bold ${s.text}`}>{groupName}</span>
        {t.ref ? ` · ${t.ref}` : ''}{t.learned ? ` · first taught ${fmtDate(t.learned)}` : ''}
      </p>
      <h2 id={`t-${t.id}-h`} className="mt-1 text-2xl font-bold text-ink">{t.title}</h2>

      {t.points?.length > 0 && (
        <ul className="mt-4 list-disc space-y-2 pl-5 text-ink marker:text-dim">
          {t.points.map((p, i) => <li key={i}><InlineText text={p} /></li>)}
        </ul>
      )}

      {t.table && (
        <div tabIndex={0} role="region" aria-label={`${t.title} table`} className="mt-5 max-w-full overflow-x-auto rounded-xl border border-line">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-ghost">
                {(t.table.head || []).map((h, i) => <th key={i} scope="col" className="border-b border-line px-3 py-2 font-bold text-ink">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {(t.table.rows || []).map((r, i) => (
                <tr key={i} className="border-b border-line last:border-b-0">
                  {r.map((c, j) => (
                    <td key={j} className="px-3 py-2 align-top text-ink">
                      {j ? <code className="whitespace-pre-wrap rounded-md border border-line bg-ghost px-1.5 py-0.5 font-mono text-[0.9em] text-now-ink">{c}</code> : c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {t.code?.length > 0 && (
        <div className="mt-5 space-y-4">
          {t.code.map((c, i) => <NoteCode key={i} code={c.src} lang={lang} caption={c.caption} />)}
        </div>
      )}

      {t.compare && (
        <div className={`mt-5 rounded-xl border border-dashed p-4 ${t.g === 'rust' ? 'border-go bg-go/10' : 'border-rust bg-rust/10'}`}>
          <h3 className="font-bold text-ink">{t.g === 'rust' ? 'Compared with Go' : 'Compared with Rust'}</h3>
          <p className="mt-1 text-ink"><InlineText text={t.compare} /></p>
        </div>
      )}

      {t.errors?.length > 0 && (
        <div className="mt-5">
          <h3 className="font-bold text-ink">Compiler messages you have met</h3>
          <dl className="mt-2 space-y-3">
            {t.errors.map((e, i) => (
              <div key={i} className="min-w-0">
                <dt className="max-w-full overflow-x-auto rounded-lg border border-line bg-ghost px-3 py-2 font-mono text-sm text-false"><span className="whitespace-pre">{e.msg}</span></dt>
                <dd className="mt-1 pl-1 text-ink"><InlineText text={e.meaning} /></dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {t.watch?.length > 0 && (
        <div className="mt-5 rounded-xl border border-medium/60 bg-medium/10 p-4">
          <h3 className="font-bold text-ink">Your pitfalls</h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-ink marker:text-medium">
            {t.watch.map((w, i) => <li key={i}><InlineText text={w} /></li>)}
          </ul>
        </div>
      )}

      {t.cards?.length > 0 && <div className="mt-5"><Cards cards={t.cards} lang={lang} /></div>}
    </article>
  );
}

export default memo(NoteArticle);
