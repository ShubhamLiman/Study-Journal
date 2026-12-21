import { useEffect, useState } from 'react';

// #/problems and #/concepts are the two lists, #/problems/<slug> and #/concepts/<slug> one page each.
// #/progress and #/notes are single pages (the tutor's two dashboards). Anything else, such as the bare
// address, shows the problems. `section` is the part the top bar marks.
const SINGLE = ['progress', 'notes'];

export function parseHash(hash) {
  const path = (hash || '').replace(/^#/, '') || '/';
  const single = path.match(/^\/(progress|notes)\/?$/);
  if (single && SINGLE.includes(single[1])) return { name: single[1], section: single[1] };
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
export const notesHref = '#/notes';
export const problemHref = (slug) => `${problemsHref}/${encodeURIComponent(slug)}`;
export const conceptHref = (slug) => `${conceptsHref}/${encodeURIComponent(slug)}`;
