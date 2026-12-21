// The learner's own Again / Got it marks on flashcards, saved only in this browser.
export const MARKS_KEY = 'study-journal:card-marks';
export const VIEW_KEY = 'study-journal:notes-view';
export const GROUP_KEY = 'study-journal:notes-group';

// djb2, the same as the original study-notes.html
export function hashQuestion(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export const cardKey = (topicId, question) => `${topicId}:${hashQuestion(question)}`;

export function loadJson(key, fallback) {
  try {
    const v = window.localStorage.getItem(key);
    return v === null ? fallback : JSON.parse(v);
  } catch { return fallback; }
}

export function saveJson(key, value) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}

export function loadMarks() {
  const m = loadJson(MARKS_KEY, {});
  if (!m || typeof m !== 'object' || Array.isArray(m)) return {};
  const out = {};
  for (const [k, v] of Object.entries(m)) if (v === 'again' || v === 'known') out[k] = v;
  return out;
}

export const saveMarks = (marks) => saveJson(MARKS_KEY, marks);
