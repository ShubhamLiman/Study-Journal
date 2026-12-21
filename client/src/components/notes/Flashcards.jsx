import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { InlineText } from '../MiniMarkdown.jsx';
import NoteCode, { langFor } from './NoteCode.jsx';
import { subjectOf } from './subjects.js';
import { loadMarks, saveMarks } from '../../notesMarks.js';

const btn = 'inline-flex min-h-11 items-center justify-center rounded-xl border-2 px-4 font-bold hover:bg-ghost';

export default function Flashcards({ allCards, topics, group, groupName }) {
  const [topic, setTopic] = useState('all');
  const [onlyAgain, setOnlyAgain] = useState(false);
  const [marks, setMarks] = useState(loadMarks);
  const [order, setOrder] = useState([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [armed, setArmed] = useState(false);
  const cardRef = useRef(null);
  const timer = useRef(null);
  const marksRef = useRef(marks);
  marksRef.current = marks;

  const byKey = useMemo(() => Object.fromEntries(allCards.map((c) => [c.key, c])), [allCards]);
  const topicOptions = useMemo(() => topics.filter((t) => (group === 'all' || t.g === group) && t.cards?.length), [topics, group]);

  const deckSource = useCallback((tp, again) => allCards.filter((c) =>
    (group === 'all' || c.topic.g === group) &&
    (tp === 'all' || c.topic.id === tp) &&
    (!again || marksRef.current[c.key] === 'again')), [allCards, group]);

  const buildDeck = useCallback((tp, again) => {
    setOrder(deckSource(tp, again).map((c) => c.key));
    setIndex(0);
    setFlipped(false);
  }, [deckSource]);

  // a new subject resets the topic (as in the original), and builds the first deck
  useEffect(() => { setTopic('all'); buildDeck('all', onlyAgain); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [group, allCards]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const deck = order.map((k) => byKey[k]).filter(Boolean);
  const n = deck.length;
  const known = deck.filter((c) => marks[c.key] === 'known').length;
  const again = deck.filter((c) => marks[c.key] === 'again').length;
  const card = n ? deck[Math.min(index, n - 1)] : null;

  const move = useCallback((d) => {
    if (!order.length) return;
    setIndex((i) => (i + d + order.length) % order.length);
    setFlipped(false);
  }, [order.length]);

  const flip = useCallback(() => { setFlipped((f) => !f); cardRef.current?.focus(); }, []);

  const markCard = useCallback((m) => {
    const key = order[index];
    if (!key) return;
    const next = { ...marksRef.current, [key]: m };
    marksRef.current = next;
    setMarks(next);
    saveMarks(next);
    if (onlyAgain && m === 'known') {
      const o = order.filter((_, i) => i !== index);
      setOrder(o);
      setIndex(index >= o.length ? 0 : index);
      setFlipped(false);
    } else move(1);
  }, [order, index, onlyAgain, move]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'select' || tag === 'input' || tag === 'textarea') return;
      if (tag === 'button' && (e.key === ' ' || e.key === 'Enter')) return;
      if (e.key === ' ' || e.key === 'Enter') { if (!card) return; e.preventDefault(); flip(); }
      else if (e.key === 'ArrowRight') move(1);
      else if (e.key === 'ArrowLeft') move(-1);
      else if (e.key === '1') markCard('again');
      else if (e.key === '2') markCard('known');
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [card, flip, move, markCard]);

  const shuffle = () => {
    const a = [...order];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    setOrder(a); setIndex(0); setFlipped(false);
  };

  const clear = () => {
    if (!armed) {
      setArmed(true);
      timer.current = setTimeout(() => setArmed(false), 3000);
      return;
    }
    clearTimeout(timer.current);
    setArmed(false);
    marksRef.current = {};
    setMarks({});
    saveMarks({});
    buildDeck(topic, onlyAgain);
  };

  const s = card ? subjectOf(card.topic.g) : null;
  const mark = card ? marks[card.key] : null;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-w-0 items-center gap-2 text-muted">
          <span>Topic</span>
          <select
            value={topic}
            onChange={(e) => { setTopic(e.target.value); buildDeck(e.target.value, onlyAgain); }}
            className="min-h-11 max-w-full rounded-xl border-2 border-line bg-board px-3 text-ink"
          >
            <option value="all">All topics{group === 'all' ? '' : ` in ${groupName(group)}`}</option>
            {topicOptions.map((t) => (
              <option key={t.id} value={t.id}>{group === 'all' ? `${groupName(t.g)} · ` : ''}{t.title} ({t.cards.length})</option>
            ))}
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2 text-ink">
          <input type="checkbox" checked={onlyAgain} className="h-5 w-5 accent-medium"
            onChange={(e) => { setOnlyAgain(e.target.checked); buildDeck(topic, e.target.checked); }} />
          Only cards marked Again
        </label>
        <button type="button" onClick={shuffle} className={`${btn} border-line text-ink`}>Shuffle</button>
        <button type="button" onClick={clear} className={`${btn} border-line text-ink`}>{armed ? 'Click again to clear' : 'Clear marks'}</button>
      </div>

      <div className="mt-5">
        <div
          role="img"
          aria-label={n ? `${known} of ${n} cards marked Got it, ${again} marked Again` : 'No cards'}
          className="flex h-3 w-full overflow-hidden rounded-full border border-line bg-ghost"
        >
          {n > 0 && <><i className="block h-full bg-true" style={{ width: `${(known / n) * 100}%` }} /><i className="block h-full bg-medium" style={{ width: `${(again / n) * 100}%` }} /></>}
        </div>
        <p className="mt-2 text-sm tabular-nums text-muted" aria-live="polite">
          {n ? `${index + 1} / ${n} · ${known} got it · ${again} again` : '0 cards'}
        </p>
      </div>

      {!card ? (
        <div className="panel mt-4 px-6 py-12 text-center text-muted">
          {onlyAgain ? 'No cards marked Again in this selection. Untick the box to see all cards.' : 'No cards in this selection yet.'}
        </div>
      ) : (
        <>
          <div
            ref={cardRef}
            id="card"
            tabIndex={0}
            role="button"
            aria-label={`Flashcard. Press Space to ${flipped ? 'hide' : 'show'} the answer.`}
            onClick={flip}
            className={`panel mt-4 min-h-64 cursor-pointer border-l-4 p-5 sm:p-8 ${s.border}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-muted"><span className={`font-bold ${s.text}`}>{groupName(card.topic.g)}</span> · {card.topic.title}</span>
              {mark && (
                <span className={`rounded-full border-2 px-3 font-bold ${mark === 'known' ? 'border-true text-true' : 'border-medium text-medium'}`}>
                  {mark === 'known' ? 'Got it' : 'Again'}
                </span>
              )}
            </div>
            <p className="mt-4 text-xl font-bold text-ink"><InlineText text={card.q} /></p>
            {flipped && (
              <div className="mt-5 space-y-3 border-t border-line pt-4 text-lg text-ink" aria-live="polite">
                <p><InlineText text={card.a} /></p>
                {/* scrolling a long code line must not flip the card */}
                {card.code && <div onClick={(e) => e.stopPropagation()}><NoteCode code={card.code} lang={langFor(card.topic.g)} /></div>}
              </div>
            )}
            <p className="mt-6 text-sm text-dim">{flipped ? 'Click to hide the answer' : 'Answer in your head first, then click or press Space'}</p>
          </div>
          <div className="mt-4 grid grid-cols-4 gap-2 sm:flex sm:justify-center sm:gap-3">
            <button type="button" aria-label="Previous card" onClick={() => move(-1)} className={`${btn} border-line text-ink sm:min-w-20`}>←</button>
            <button type="button" onClick={() => markCard('again')} className={`${btn} border-medium text-medium sm:min-w-28`}>Again</button>
            <button type="button" onClick={() => markCard('known')} className={`${btn} border-true text-true sm:min-w-28`}>Got it</button>
            <button type="button" aria-label="Next card" onClick={() => move(1)} className={`${btn} border-line text-ink sm:min-w-20`}>→</button>
          </div>
          <p className="mt-3 text-center text-sm text-dim">
            Keys: <kbd className="kbd">Space</kbd> flip · <kbd className="kbd">1</kbd> Again · <kbd className="kbd">2</kbd> Got it · <kbd className="kbd">←</kbd> <kbd className="kbd">→</kbd> move
          </p>
        </>
      )}
    </div>
  );
}
