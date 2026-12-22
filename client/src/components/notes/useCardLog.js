import { useCallback, useRef, useState } from 'react';
import { readLog, today } from '../../cardSchedule.js';
import { LOG_KEY, MARKS_KEY, loadJson, saveJson } from '../../notesMarks.js';

/** The learner's own card marks, kept only in this browser. save(key, entry) writes one card; clear() forgets all. */
export default function useCardLog() {
  const [log, setLog] = useState(() => readLog(loadJson(LOG_KEY, {}), loadJson(MARKS_KEY, {}), today()));
  const ref = useRef(log);
  const write = useCallback((next) => { ref.current = next; setLog(next); saveJson(LOG_KEY, next); }, []);
  const save = useCallback((key, entry) => write({ ...ref.current, [key]: entry }), [write]);
  const clear = useCallback(() => { saveJson(MARKS_KEY, {}); write({}); }, [write]);
  return { log, save, clear };
}
