import { useRef, useState } from 'react';
import { shuffle } from '../../cardSchedule.js';
import { cardsHref } from '../../router.js';
import Decks from './Decks.jsx';
import Practice from './Practice.jsx';

/** The flashcards tab: the decks to choose from, or the practice of one deck. */
export default function Flashcards({ notes, marks, day, group, setGroup, topic }) {
  const nextId = useRef(0);
  const [returned, setReturned] = useState(false);
  const makeDeck = (name, keys, topicId) => ({ id: (nextId.current += 1), name, keys: shuffle(keys), topic: topicId });
  const topicDeck = () => (topic?.cards.length ? makeDeck(topic.title, topic.cards.map((c) => c.key), topic.id) : null);

  const addressed = topic?.id ?? null; // the topic in the address, #/notes/cards/<id>
  const [deck, setDeck] = useState(topicDeck);
  const [seen, setSeen] = useState(addressed);
  if (addressed !== seen) {
    setSeen(addressed);
    setDeck(topicDeck());
  }

  const close = () => {
    if (topic) window.location.hash = cardsHref();
    setDeck(null);
    setReturned(true);
  };

  if (deck) return <Practice key={deck.id} deck={deck} notes={notes} marks={marks} day={day} onClose={close} />;
  return (
    <Decks
      notes={notes}
      marks={marks}
      day={day}
      group={group}
      setGroup={setGroup}
      focusStart={returned}
      onStart={(name, cards) => setDeck(makeDeck(name, cards.map((c) => c.key)))}
    />
  );
}
