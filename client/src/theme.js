import { useCallback, useEffect, useSyncExternalStore } from 'react';

// Light/dark theme. With no saved choice the site follows the system setting.
// client/index.html runs the same logic inline before the first paint, so there is no flash.
export const THEME_KEY = 'dsa-site:theme';
const MEDIA = '(prefers-color-scheme: dark)';

function saved() {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

function systemTheme() {
  return typeof window !== 'undefined' && window.matchMedia?.(MEDIA).matches ? 'dark' : 'light';
}

export function resolveTheme() {
  return saved() || systemTheme();
}

function apply(theme) {
  document.documentElement.dataset.theme = theme;
}

const listeners = new Set();
function emit() { listeners.forEach((fn) => fn()); }
function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const getSnapshot = () => document.documentElement.dataset.theme || resolveTheme();

/** Returns [theme, setTheme]; theme is 'light' or 'dark'. */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, () => 'light');

  // follow the system setting while the user has not picked a theme
  useEffect(() => {
    const mq = window.matchMedia?.(MEDIA);
    if (!mq) return undefined;
    const onChange = () => {
      if (!saved()) { apply(systemTheme()); emit(); }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const setTheme = useCallback((next) => {
    try { localStorage.setItem(THEME_KEY, next); } catch { /* ignore */ }
    apply(next);
    emit();
  }, []);

  return [theme, setTheme];
}
