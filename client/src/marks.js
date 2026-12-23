// A set of ids that are marked done, kept in this browser only. makeMarks(key) gives a hook: { done, setDone }.
import { useCallback, useSyncExternalStore } from 'react';
import { loadJson, saveJson } from './notesMarks.js';

export function makeMarks(key) {
  const read = () => {
    const v = loadJson(key, []);
    return new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
  };
  // one shared set, so every part of the page that shows a mark changes at once
  let current = null;
  const listeners = new Set();
  const snapshot = () => (current ??= read());
  const publish = (next) => { current = next; listeners.forEach((l) => l()); };
  const onStorage = (e) => { if (e.key === key || e.key === null) publish(read()); }; // another tab

  function subscribe(listener) {
    if (!listeners.size) { window.addEventListener('storage', onStorage); current = read(); }
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) window.removeEventListener('storage', onStorage);
    };
  }

  return function useMarks() {
    const done = useSyncExternalStore(subscribe, snapshot, snapshot);
    const setDone = useCallback((id, on) => {
      const next = new Set(snapshot());
      if (on) next.add(id); else next.delete(id);
      saveJson(key, [...next]);
      publish(next);
    }, []);
    return { done, setDone };
  };
}
