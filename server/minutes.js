// About how long a lesson takes, worked out from its content (an estimate, nobody was timed): reading at 150 words a
// minute, 6 seconds for each step of a run (10 on a concept page), typing 90 characters a minute, and a fixed time for
// each thing to do. A project is planned and corrected too: six times the typing.
// Rounded to 5 minutes.
const list = (v) => (Array.isArray(v) ? v : []);
const words = (...texts) => texts.flat(3).filter((t) => typeof t === "string").join(" ").split(/\s+/).filter(Boolean).length;
const chars = (code) => String(code ?? "").replace(/\s+/g, " ").length;
const round = (m) => Math.max(5, Math.round(m / 5) * 5);

const READ = 150;
const STEP = 0.1;
const HARD_STEP = 1 / 6;
const TYPE = 90;

/** A beginner lesson or a project (a file in data/course/lessons). */
export function lessonMinutes(l) {
  const read = words(l.goal, l.idea, l.picture, l.brief, l.given, l.typing, l.slow?.text, l.cost?.text, l.when, l.solve?.text, list(l.words).map((w) => [w.word, w.meaning]),
    list(l.mistakes).map((m) => Object.values(m)), list(l.plan), list(l.setup).map((s) => Object.values(s))) / READ;
  if (l.terminal) return terminalMinutes(l, read);
  if (l.brief) return round(read + 6 * (chars(l.solution) / TYPE) + 2 * list(l.test).length);
  const guess = l.program ? 2 : 0;
  return round(read + guess + list(l.trace).length * STEP + chars(l.program) / TYPE
    + 2 * list(l.change).length + 2 * list(l.setup).length + (l.task ? 6 : 0) + 0.5 * list(l.check).length);
}

// A lesson in the terminal: every command is watched once, and typed once at 15 seconds each.
function terminalMinutes(l, read) {
  const steps = list(l.terminal.steps);
  const more = words(steps.map((s) => s.explain), list(l.apart).flatMap((a) => list(a.parts).map((p) => p.meaning)), l.task?.text) / READ;
  const run = (steps.length + list(l.task?.commands).length) * 0.25 + list(l.change).length;
  return round(read + more + run + (l.tryit ? 2 : 0) + (l.setup ? 5 : 0) + (l.task ? 3 : 0) + (l.brief ? 10 : 0) + 0.5 * list(l.check).length);
}

/** A concept page: reading, and one walk through every run. With versions, all of them. */
export function conceptMinutes(c) {
  const parts = Array.isArray(c.versions) ? c.versions : [c];
  const read = words(c.summary, parts.map((v) => [v.explanation, list(v.rules), list(v.guaranteed), list(v.varies)]),
    list(c.reading).map((r) => [r.text, r.meaning])) / READ;
  const runs = [...parts.flatMap((v) => list(v.traces)), ...list(c.rounds).flatMap((r) => list(r.stages))];
  const todo = c.practice ? 6 + 0.5 * list(c.practice.check).length : 0;
  return round(read + runs.reduce((n, r) => n + list(r.steps).length, 0) * HARD_STEP + todo);
}
