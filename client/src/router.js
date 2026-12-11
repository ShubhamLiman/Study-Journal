import { useEffect, useState } from 'react';

export function parseHash(hash) {
  const path = (hash || '').replace(/^#/, '') || '/';
  const m = path.match(/^\/problems\/([^/?#]+)\/?$/);
  if (m) {
    let slug = m[1];
    try { slug = decodeURIComponent(slug); } catch { /* keep raw */ }
    return { name: 'problem', slug };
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
