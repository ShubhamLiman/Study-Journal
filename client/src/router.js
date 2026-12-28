import { useEffect, useState } from 'react';

// The bare address (and #/) is the home page. #/problems is the list of problems, #/problems/<slug> one of them.
// #/learn is the Go course from zero, #/learn/<id> one lesson. #/dsa and #/dsa/<id> are the same for the DSA course,
// which shares the top bar's mark with the problems. The Go concepts are lessons too; they had a section
// of their own until 23 Dec 2026, so old links (#/concepts and #/concepts/<slug>) lead to the course.
// #/linux and #/linux/<id> are the Linux course.
// #/progress is a dashboard with its own tabs: #/progress/topics, /plan and /log. #/notes is the library,
// #/notes/t/<id> one topic, #/notes/cards the flashcards (#/notes/cards/<id>: one topic's) and #/notes/mistakes.
// Anything else also shows the home page. `section` is the part the top bar marks (none of its links for home).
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
  const learn = path.match(/^\/(?:learn|concepts)(?:\/([^/?#]+))?\/?$/);
  if (learn) return learn[1] ? { name: 'page', section: 'learn', course: 'go', slug: decode(learn[1]) } : { name: 'list', section: 'learn', course: 'go' };
  const dsa = path.match(/^\/dsa(?:\/([^/?#]+))?\/?$/);
  if (dsa) return dsa[1] ? { name: 'page', section: 'problems', course: 'dsa', slug: decode(dsa[1]) } : { name: 'list', section: 'problems', course: 'dsa' };
  const linux = path.match(/^\/linux(?:\/([^/?#]+))?\/?$/);
  if (linux) return linux[1] ? { name: 'page', section: 'linux', course: 'linux', slug: decode(linux[1]) } : { name: 'list', section: 'linux', course: 'linux' };
  const m = path.match(/^\/problems(?:\/([^/?#]+))?\/?$/);
  if (m) return m[1] ? { name: 'page', section: 'problems', slug: decode(m[1]) } : { name: 'list', section: 'problems' };
  return { name: 'home', section: 'home' };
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

export const homeHref = '#/';
export const problemsHref = '#/problems';
export const learnHref = '#/learn';
export const lessonHref = (id) => `${learnHref}/${encodeURIComponent(id)}`;
export const dsaHref = '#/dsa';
export const dsaLessonHref = (id) => `${dsaHref}/${encodeURIComponent(id)}`;
export const linuxHref = '#/linux';
export const linuxLessonHref = (id) => `${linuxHref}/${encodeURIComponent(id)}`;
export const progressHref = '#/progress';
export const progressTabHref = (tab) => (tab === 'overview' ? progressHref : `${progressHref}/${tab}`);
export const notesHref = '#/notes';
export const topicHref = (id) => `${notesHref}/t/${encodeURIComponent(id)}`;
export const cardsHref = (id) => (id ? `${notesHref}/cards/${encodeURIComponent(id)}` : `${notesHref}/cards`);
export const mistakesHref = `${notesHref}/mistakes`;
export const problemHref = (slug) => `${problemsHref}/${encodeURIComponent(slug)}`;
