// The learner's own Again / Got it marks on flashcards, saved only in this browser.
export const LOG_KEY = 'study-journal:card-log'; // see cardSchedule.js
export const MARKS_KEY = 'study-journal:card-marks'; // the earlier format, read once more so that no mark is lost
export const SIZE_KEY = 'study-journal:card-set-size';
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
