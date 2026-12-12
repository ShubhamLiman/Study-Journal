import { useEffect, useState } from 'react';

export function parseHash(hash) {
  const path = (hash || '').replace(/^#/, '') || '/';
  const m = path.match(/^\/(problems|concepts)\/([^/?#]+)\/?$/);
  if (m) {
    let slug = m[2];
    try { slug = decodeURIComponent(slug); } catch { /* keep raw */ }
    return { name: m[1] === 'problems' ? 'problem' : 'concept', slug };
  }
  return { name: 'list' };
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

export const problemHref = (slug) => `#/problems/${encodeURIComponent(slug)}`;
export const conceptHref = (slug) => `#/concepts/${encodeURIComponent(slug)}`;
