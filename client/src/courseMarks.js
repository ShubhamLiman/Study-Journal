// Which lessons are done, kept in this browser only.
import { useCallback, useSyncExternalStore } from 'react';
import { loadJson, saveJson } from './notesMarks.js';

const KEY = 'study-journal:course-done';

function read() {
  const v = loadJson(KEY, []);
  return new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
}

// one shared set, so every part of the page that shows a mark changes at once
let current = null;
const listeners = new Set();
const snapshot = () => (current ??= read());
const publish = (next) => { current = next; listeners.forEach((l) => l()); };
const onStorage = (e) => { if (e.key === KEY || e.key === null) publish(read()); }; // another tab

function subscribe(listener) {
  if (!listeners.size) { window.addEventListener('storage', onStorage); current = read(); }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener('storage', onStorage);
  };
}

export function useDone() {
  const done = useSyncExternalStore(subscribe, snapshot, snapshot);
  const setDone = useCallback((id, on) => {
    const next = new Set(snapshot());
    if (on) next.add(id); else next.delete(id);
    saveJson(KEY, [...next]);
    publish(next);
  }, []);
  return { done, setDone };
}
