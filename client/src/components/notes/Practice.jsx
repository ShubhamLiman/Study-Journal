import { useEffect, useMemo, useRef, useState } from 'react';
import { STEPS, currentKey, goBack, markCard, sessionResult, shuffle, startSession } from '../../cardSchedule.js';
import { topicHref } from '../../router.js';
import { InlineText } from '../MiniMarkdown.jsx';
import NoteCode, { langFor } from './NoteCode.jsx';
import { SubjectTag } from './Parts.jsx';

const btn = 'inline-flex min-h-11 items-center justify-center rounded-lg border px-4 font-bold';
const quiet = `${btn} border-line bg-board text-ink enabled:hover:bg-ghost disabled:text-dim`;
const answerBtn = 'flex h-16 flex-col items-center justify-center rounded-lg border-2 font-bold leading-tight hover:bg-ghost';
const MARK_NAME = { again: 'Again', known: 'Got it' };

// shows the whole practice screen: on a phone the page title would push the buttons out of view
function useInView() {
  const ref = useRef(null);
  useEffect(() => {
    const box = ref.current?.getBoundingClientRect();
    if (box && (box.top < 0 || box.bottom > window.innerHeight)) ref.current.scrollIntoView({ behavior: 'instant' });
  }, []);
  return ref;
}

function Summary({ session, byKey, onAgain, onDone }) {
  const top = useInView();
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const r = sessionResult(session);
  const practised = Object.keys(session.first).length;
  const missed = r.missed.map((k) => byKey.get(k)).filter(Boolean);
  return (
    <div ref={top} className="mx-auto max-w-3xl scroll-mt-16 space-y-4">
      <section className="panel p-5 sm:p-8">
        <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold text-ink">{r.right} of {practised} known at the first try</h2>
        {practised < r.size && <p className="mt-1 text-muted">You practised {practised} of {r.size} cards.</p>}
        <div className="mt-5 flex flex-wrap gap-3">
          {missed.length > 0 && <button type="button" onClick={() => onAgain(r.missed)} className={quiet}>Practise the missed ones again</button>}
          <button type="button" onClick={onDone} className={`${btn} border-now bg-now px-8 text-on-now`}>Done</button>
        </div>
      </section>
      {missed.length > 0 && (
        <section className="panel min-w-0">
          <h3 className="border-b border-line px-5 py-3 text-lg font-bold text-ink">Missed cards</h3>
          <ul className="divide-y divide-line">
            {missed.map((c) => (
              <li key={c.key} className="min-w-0 px-5 py-3 wrap-anywhere">
                <p className="font-bold text-ink"><InlineText text={c.q} /></p>
                <p className="mt-1 text-ink"><InlineText text={c.a} /></p>
                <a href={topicHref(c.topic.id)} className="inline-flex min-h-11 items-center text-sm text-now underline underline-offset-4">Notes: {c.topic.title}</a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Card({ card, shown, marked, later, onShow, onMark, showRef, knownRef }) {
  return (
    // tall enough for the longest answer, so the buttons stay where they are when it is shown
    <section className="panel flex min-h-[36rem] min-w-0 flex-col p-5 sm:min-h-[27.5rem] sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
        <p className="min-w-0 text-muted wrap-anywhere">
          <SubjectTag topic={card.topic} /> ·{' '}
          {shown ? <a href={topicHref(card.topic.id)} className="underline underline-offset-4 hover:text-ink">{card.topic.title}</a> : card.topic.title}
        </p>
        {marked && <p className="text-muted">You marked this {MARK_NAME[marked]}</p>}
      </div>
      <div className="min-w-0 flex-1 pb-6" aria-live="polite">
        <p className="mt-5 text-xl font-bold text-ink wrap-anywhere sm:text-2xl"><InlineText text={card.q} /></p>
        {shown && (
          <div className="pop-in mt-5 space-y-3 border-t border-line pt-4 text-lg text-ink">
            <p className="wrap-anywhere"><InlineText text={card.a} /></p>
            {card.code && <NoteCode code={card.code} lang={langFor(card.topic.g)} />}
          </div>
        )}
      </div>
      {shown ? (
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => onMark('again')} className={`${answerBtn} border-medium text-medium`}>
            Again<span className="text-sm font-normal">later in this set</span>
          </button>
          <button ref={knownRef} type="button" onClick={() => onMark('known')} className={`${answerBtn} border-true text-true`}>
            Got it<span className="text-sm font-normal">{later}</span>
          </button>
        </div>
      ) : (
        <button ref={showRef} type="button" onClick={onShow} className="h-16 w-full rounded-lg bg-now font-bold text-on-now">Show the answer</button>
      )}
    </section>
  );
}

/** One deck, one card at a time. Every mark is saved at once. */
export default function Practice({ deck, notes, marks, day, onClose }) {
  const byKey = useMemo(() => new Map(notes.cards.map((c) => [c.key, c])), [notes]);
  const [session, setSession] = useState(() => startSession(deck.keys.filter((k) => byKey.has(k)), marks.log));
  const [shown, setShown] = useState(false);
  const [ended, setEnded] = useState(false);
  const top = useInView();
  const showRef = useRef(null);
  const knownRef = useRef(null);

  const key = currentKey(session);
  const card = key === null ? null : byKey.get(key);
  const over = ended || !card;

  useEffect(() => {
    if (!over) (shown ? knownRef : showRef).current?.focus({ preventScroll: true });
  }, [over, shown, session.pos]);

  const show = () => setShown(true);
  const mark = (m) => {
    const marked = markCard(session, m, day);
    if (!marked) return;
    marks.save(marked.key, marked.entry);
    setSession(marked.session);
    setShown(false);
  };
  const back = () => { setSession(goBack(session)); setShown(false); };
  const end = () => (Object.keys(session.last).length ? setEnded(true) : onClose());
  const again = (keys) => { setSession(startSession(shuffle(keys), marks.log)); setEnded(false); setShown(false); };

  // no dependency list: the handler always needs the card that is on screen
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      const el = e.target;
      if (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return;
      // a held key must not run through the cards
      if (e.repeat && [' ', 'Enter', '1', '2'].includes(e.key)) { e.preventDefault(); return; }
      if (e.key === 'Escape') { e.preventDefault(); if (over) onClose(); else end(); return; }
      if (over) return;
      if (e.key === ' ' || e.key === 'Enter') {
        if (el.tagName === 'BUTTON' || (e.key === 'Enter' && el.tagName === 'A')) return; // it acts by itself
        e.preventDefault();
        if (!shown) show();
      } else if (e.key === '1' && shown) mark('again');
      else if (e.key === '2' && shown) mark('known');
      else if (e.key === 'ArrowLeft') back();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  if (over) return <Summary session={session} byKey={byKey} onAgain={again} onDone={onClose} />;

  const { done, size } = sessionResult(session);
  const repeats = new Set(session.queue.slice(session.pos).filter((k) => session.last[k] === 'again')).size;
  const next = markCard(session, 'known', day).entry;
  const later = STEPS[next.box] === 1 ? 'tomorrow' : `in ${STEPS[next.box]} days`;

  return (
    <div ref={top} className="mx-auto max-w-3xl scroll-mt-16">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold text-ink wrap-anywhere">{deck.name}</h2>
          <p className="text-sm tabular-nums text-muted">{done} of {size} done{repeats > 0 && ` · ${repeats} to repeat`}</p>
        </div>
        <button type="button" onClick={end} className={quiet}>End</button>
      </div>
      <div aria-hidden className="mb-4 mt-2 h-1.5 overflow-hidden rounded-full bg-frame">
        <i className="block h-full bg-now" style={{ width: `${(done / size) * 100}%` }} />
      </div>
      <Card card={card} shown={shown} marked={session.last[key]} later={later} onShow={show} onMark={mark} showRef={showRef} knownRef={knownRef} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <button type="button" onClick={back} disabled={session.pos === 0} className={quiet}>Back</button>
        <p className="hidden text-sm text-muted sm:block">
          <kbd className="kbd">Space</kbd> show · <kbd className="kbd">1</kbd> Again · <kbd className="kbd">2</kbd> Got it · <kbd className="kbd">←</kbd> back · <kbd className="kbd">Esc</kbd> end
        </p>
      </div>
    </div>
  );
}
