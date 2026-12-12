import { useCallback, useEffect, useState } from 'react';

export const SPEEDS = [0.5, 1, 2];
const BASE_MS = 1400;

/**
 * Stepping state shared by the DSA visualizer and the concept player.
 * rootRef: the element whose visibility turns the keyboard on (always on without IntersectionObserver).
 * canPlay=false: auto-play and the Space key are off.
 */
export default function usePlayback({ length, rootRef, canPlay = true }) {
  const last = length - 1;
  const [step, setStep] = useState(0);
  const [playing, setPlayingRaw] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [active, setActive] = useState(false);

  const setPlaying = useCallback((v) => setPlayingRaw(canPlay ? v : false), [canPlay]);
  const goTo = useCallback((i) => setStep(Math.max(0, Math.min(last, i))), [last]);
  const next = useCallback(() => setStep((s) => Math.min(last, s + 1)), [last]);
  const back = useCallback(() => setStep((s) => Math.max(0, s - 1)), []);
  const reset = useCallback(() => { setStep(0); setPlayingRaw(false); }, []);
  const togglePlay = useCallback(() => {
    if (!canPlay) return;
    if (playing) setPlayingRaw(false);
    else { if (step >= last) setStep(0); setPlayingRaw(true); }
  }, [canPlay, playing, step, last]);

  // auto-play
  useEffect(() => {
    if (!playing) return undefined;
    if (!canPlay || step >= last) { setPlayingRaw(false); return undefined; }
    const id = setTimeout(next, BASE_MS / speed);
    return () => clearTimeout(id);
  }, [playing, canPlay, step, speed, last, next]);

  // keyboard: active when the player is on screen
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setActive(true); return undefined; }
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, [rootRef]);
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target;
      const tag = t?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return;
      if (e.key === ' ' && (tag === 'BUTTON' || tag === 'A')) return; // let focused buttons activate normally
      switch (e.key) {
        case 'ArrowRight': next(); break;
        case 'ArrowLeft': back(); break;
        case 'Home': goTo(0); break;
        case 'End': goTo(last); break;
        case ' ': if (canPlay) setPlayingRaw((p) => (step >= last ? false : !p)); break;
        default: return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, next, back, goTo, last, step, canPlay]);

  return { step, setStep, goTo, next, back, reset, playing, setPlaying, togglePlay, speed, setSpeed, last, canPlay };
}
