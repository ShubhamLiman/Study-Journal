import { useEffect, useState } from 'react';

// #/problems and #/concepts are the two lists, #/problems/<slug> and #/concepts/<slug> one page each.
// #/progress is a dashboard with its own tabs: #/progress/topics, /plan and /log. #/notes is a single page.
// Anything else, such as the bare address, shows the problems. `section` is the part the top bar marks.
const PROGRESS_TABS = ['topics', 'plan', 'log'];

export function parseHash(hash) {
  const path = (hash || '').replace(/^#/, '') || '/';
  if (/^\/notes\/?$/.test(path)) return { name: 'notes', section: 'notes' };
  const progress = path.match(/^\/progress(?:\/([a-z]+))?\/?$/);
  if (progress) {
    return { name: 'progress', section: 'progress', tab: PROGRESS_TABS.includes(progress[1]) ? progress[1] : 'overview' };
  }
  const m = path.match(/^\/(problems|concepts)(?:\/([^/?#]+))?\/?$/);
  const section = m ? m[1] : 'problems';
  if (!m?.[2]) return { name: 'list', section };
  let slug = m[2];
  try { slug = decodeURIComponent(slug); } catch { /* keep raw */ }
  return { name: 'page', section, slug };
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
export const progressHref = '#/progress';
export const progressTabHref = (tab) => (tab === 'overview' ? progressHref : `${progressHref}/${tab}`);
export const notesHref = '#/notes';
export const problemHref = (slug) => `${problemsHref}/${encodeURIComponent(slug)}`;
export const conceptHref = (slug) => `${conceptsHref}/${encodeURIComponent(slug)}`;
