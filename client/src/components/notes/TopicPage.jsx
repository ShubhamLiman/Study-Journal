import { useMemo } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { InlineText } from '../MiniMarkdown.jsx';
import { fmtDate } from '../PageParts.jsx';
import { cardsHref, conceptHref, notesHref, problemHref, topicHref } from '../../router.js';
import { relatedPages, words } from '../../notesModel.js';
import { countCards } from '../../cardSchedule.js';
import NoteCode, { langFor } from './NoteCode.jsx';
import { CardBar, SubjectTag } from './Parts.jsx';
import { Message } from './Mistakes.jsx';

const heading = 'mb-3 text-lg font-bold text-ink';

function Back({ children }) {
  return (
    <a href={notesHref} className="inline-flex min-h-11 items-center gap-1.5 text-sm text-now hover:underline">
      <ArrowLeft size={15} aria-hidden /> {children}
    </a>
  );
}

function Table({ table, title }) {
  return (
    <div tabIndex={0} role="region" aria-label={`${title} table`} className="max-w-full overflow-x-auto rounded-xl border border-line bg-board">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="bg-ghost">
            {(table.head || []).map((h, i) => <th key={i} scope="col" className="border-b border-line px-3 py-2 font-bold text-ink">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {(table.rows || []).map((r, i) => (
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
  );
}

function FlashcardBox({ topic, log, day }) {
  const n = countCards(topic.cards, log, day);
  return (
    <section className="panel p-4">
      <h3 className="font-bold text-ink">Flashcards</h3>
      <p className="mb-2 text-sm text-muted">{n.total} {n.total === 1 ? 'card' : 'cards'}</p>
      <CardBar n={n} className="h-2" />
      <p className="mt-2 text-sm text-muted">{n.known} got it · {n.again} again · {n.new} not tried</p>
      <a href={cardsHref(topic.id)} className="mt-3 flex min-h-11 items-center justify-center rounded-lg bg-now px-4 font-bold text-on-now">
        Practise these cards
      </a>
    </section>
  );
}

function Neighbour({ topic, label, right = false }) {
  return (
    <a href={topicHref(topic.id)} className={`panel flex min-h-11 min-w-0 flex-col px-4 py-3 hover:border-now ${right ? 'col-start-2 items-end text-right' : ''}`}>
      <span className="text-sm text-muted">{label}</span>
      <span className="max-w-full font-bold text-ink wrap-anywhere"><InlineText text={topic.title} /></span>
    </a>
  );
}

export default function TopicPage({ notes, marks, day, query, topic, problems, concepts }) {
  const related = useMemo(() => (topic ? relatedPages(topic, problems, concepts) : []), [topic, problems, concepts]);
  if (!topic) {
    return (
      <div>
        <p className="text-ink">This topic is not in the notes.</p>
        <Back>All notes</Back>
      </div>
    );
  }
  const mark = words(query);
  const lang = langFor(topic.g);
  const same = notes.topics.filter((t) => t.g === topic.g); // already in taught order
  const at = same.findIndex((t) => t.id === topic.id);
  const previous = same[at - 1];
  const next = same[at + 1];

  return (
    <article>
      <Back>{mark.length ? 'Back to the results' : 'All notes'}</Back>
      <header className="mb-8 mt-2">
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-muted">
          <SubjectTag topic={topic} />
          {topic.ref && <><span aria-hidden>·</span><span className="min-w-0 wrap-anywhere">{topic.ref}</span></>}
          {topic.learned && <><span aria-hidden>·</span><span>taught {fmtDate(topic.learned)}</span></>}
        </p>
        <h2 className="mt-1 text-2xl font-bold text-ink wrap-anywhere sm:text-3xl"><InlineText text={topic.title} /></h2>
      </header>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-8">
          {topic.points.length > 0 && (
            <section>
              <h3 className={heading}>Key points</h3>
              <ul className="max-w-[70ch] list-disc space-y-3 pl-5 text-base leading-relaxed text-ink marker:text-dim">
                {topic.points.map((p, i) => <li key={i} className="wrap-anywhere"><InlineText text={p} mark={mark} /></li>)}
              </ul>
            </section>
          )}
          {topic.table && <Table table={topic.table} title={topic.title} />}
          {topic.code.length > 0 && (
            <section>
              <h3 className={heading}>Code</h3>
              <div className="space-y-4">
                {topic.code.map((c, i) => <NoteCode key={i} code={c.src} lang={lang} caption={c.caption} />)}
              </div>
            </section>
          )}
          {topic.errors.length > 0 && (
            <section>
              <h3 className={heading}>Compiler messages</h3>
              <ul className="space-y-4">
                {topic.errors.map((e, i) => <li key={i} className="min-w-0"><Message error={e} mark={mark} /></li>)}
              </ul>
            </section>
          )}
        </div>

        {/* the small margin and padding keep focus outlines inside the scrolling box */}
        <div className="min-w-0 space-y-6 lg:sticky lg:top-20 lg:-m-1 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto lg:p-1">
          {topic.cards.length > 0 && <FlashcardBox topic={topic} log={marks.log} day={day} />}
          {related.length > 0 && (
            <section className="panel p-4">
              <h3 className="mb-1 font-bold text-ink">See it run</h3>
              <ul>
                {related.map((r) => (
                  <li key={`${r.kind}-${r.slug}`}>
                    <a href={r.kind === 'problem' ? problemHref(r.slug) : conceptHref(r.slug)} className="flex min-h-11 items-center justify-between gap-3 text-now hover:underline">
                      <span className="min-w-0 wrap-anywhere">{r.title}</span>
                      <ArrowRight size={16} aria-hidden className="flex-none" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {topic.watch.length > 0 && (
            <section>
              <h3 className="mb-2 font-bold text-ink">Your mistakes</h3>
              <ul className="space-y-3">
                {topic.watch.map((w, i) => <li key={i} className="border-l-2 border-medium pl-3 text-sm text-ink wrap-anywhere"><InlineText text={w} mark={mark} /></li>)}
              </ul>
            </section>
          )}
          {topic.compare && (
            <section>
              <h3 className="mb-2 font-bold text-ink">{topic.g === 'rust' ? 'Compared with Go' : 'Compared with Rust'}</h3>
              <p className="text-sm text-ink wrap-anywhere"><InlineText text={topic.compare} mark={mark} /></p>
            </section>
          )}
        </div>
      </div>

      {(previous || next) && (
        <nav aria-label={`Other ${topic.subject} topics`} className="mt-10 grid grid-cols-2 gap-3 border-t border-line pt-5">
          {previous && <Neighbour topic={previous} label="Previous" />}
          {next && <Neighbour topic={next} label="Next" right />}
        </nav>
      )}
    </article>
  );
}
