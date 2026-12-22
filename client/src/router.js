import { useEffect, useState } from 'react';

// #/problems and #/concepts are the two lists, #/problems/<slug> and #/concepts/<slug> one page each.
// #/learn is the course from zero, #/learn/<id> one lesson.
// #/progress is a dashboard with its own tabs: #/progress/topics, /plan and /log. #/notes is the library,
// #/notes/t/<id> one topic, #/notes/cards the flashcards (#/notes/cards/<id>: one topic's) and #/notes/mistakes.
// Anything else, such as the bare address, shows the problems. `section` is the part the top bar marks.
const PROGRESS_TABS = ['topics', 'plan', 'log'];

const decode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };

export function parseHash(hash) {
  const path = (hash || '').replace(/^#/, '') || '/';
  const notes = path.match(/^\/notes(?:\/(t|cards|mistakes))?(?:\/([^/?#]+))?\/?$/);
  if (notes) {
    const tab = notes[1] === 't' ? 'topic' : notes[1] ?? 'library';
    return { name: 'notes', section: 'notes', tab, topic: notes[2] ? decode(notes[2]) : null };
  }
  const progress = path.match(/^\/progress(?:\/([a-z]+))?\/?$/);
  if (progress) {
    return { name: 'progress', section: 'progress', tab: PROGRESS_TABS.includes(progress[1]) ? progress[1] : 'overview' };
  }
  const learn = path.match(/^\/learn(?:\/([^/?#]+))?\/?$/);
  if (learn) return learn[1] ? { name: 'page', section: 'learn', slug: decode(learn[1]) } : { name: 'list', section: 'learn' };
  const m = path.match(/^\/(problems|concepts)(?:\/([^/?#]+))?\/?$/);
  const section = m ? m[1] : 'problems';
  if (!m?.[2]) return { name: 'list', section };
  return { name: 'page', section, slug: decode(m[2]) };
}

export function useRoute() {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export const problemsHref = '#/problems';
export const conceptsHref = '#/concepts';
export const learnHref = '#/learn';
export const lessonHref = (id) => `${learnHref}/${encodeURIComponent(id)}`;
export const progressHref = '#/progress';
export const progressTabHref = (tab) => (tab === 'overview' ? progressHref : `${progressHref}/${tab}`);
export const notesHref = '#/notes';
export const topicHref = (id) => `${notesHref}/t/${encodeURIComponent(id)}`;
export const cardsHref = (id) => (id ? `${notesHref}/cards/${encodeURIComponent(id)}` : `${notesHref}/cards`);
export const mistakesHref = `${notesHref}/mistakes`;
export const problemHref = (slug) => `${problemsHref}/${encodeURIComponent(slug)}`;
export const conceptHref = (slug) => `${conceptsHref}/${encodeURIComponent(slug)}`;
