// Pure helpers of the go test player: no React, no browser code, so Node can import this file too.

const arr = (v) => (Array.isArray(v) ? v : []);

// A line that holds nothing, or only closing brackets, is never "new": it carries no idea of its own.
const QUIET_LINE = /^[\s)\]}.,;]*$/;

/**
 * 1-based numbers of the lines of `after` that are not in `before`.
 * Longest common subsequence of the lines, compared without leading and trailing spaces,
 * so a line that only moved or was re-indented is not new.
 */
export function newLines(before, after) {
  const a = String(before ?? '').split('\n').map((l) => l.trim());
  const b = String(after ?? '').split('\n').map((l) => l.trim());
  // table[i][j] = length of the LCS of a[i..] and b[j..]
  const table = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const kept = new Set();
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { kept.add(j); i++; j++; }
    else if (table[i + 1][j] >= table[i][j + 1]) i++;
    else j++;
  }
  const out = new Set();
  b.forEach((line, k) => { if (!kept.has(k) && !QUIET_LINE.test(line)) out.add(k + 1); });
  return out;
}

/** Index (in letters) of the first difference between two strings, or -1 when they are the same. */
export function compareLetters(got, want) {
  const a = Array.from(String(got ?? ''));
  const b = Array.from(String(want ?? ''));
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return i;
  return a.length === b.length ? -1 : n;
}

/** Every usable stage of every round, in order, with its round: { ...stage, roundIdx, roundNo, roundTitle, roundDate, firstInRound }. */
export function flatStages(rounds) {
  const out = [];
  let roundNo = 0;
  arr(rounds).forEach((round, roundIdx) => {
    const stages = arr(round?.stages).filter((s) => s && typeof s === 'object' && arr(s.steps).length > 0);
    if (!stages.length) return;
    roundNo += 1;
    stages.forEach((s, k) => {
      out.push({ ...s, roundIdx, roundNo, roundTitle: String(round.title ?? ''), roundDate: round.date, firstInRound: k === 0 });
    });
  });
  return out;
}

const lineWidth = (l) => String(l ?? '').replace(/\t/g, '    ').length; // a tab is drawn 4 wide
const WAITS_TAG = 6; // the room a "waits" tag takes after a line, in characters

/** The length of the longest code line of all stages, with room for the "waits" tag of the lines that get one. */
export function longestLine(stages) {
  let max = 0;
  for (const s of arr(stages)) {
    const files = arr(s?.files);
    const rows = new Map(files.map((f) => [f?.name, String(f?.code ?? '').split('\n')]));
    for (const r of rows.values()) for (const l of r) max = Math.max(max, lineWidth(l));
    for (const t of arr(s?.steps)) {
      const waits = [...(t?.call ? [{ file: files[0]?.name, line: t.call.line }] : []), ...arr(t?.waits)];
      for (const w of waits) max = Math.max(max, lineWidth(rows.get(w?.file)?.[w?.line - 1]) + WAITS_TAG);
    }
  }
  return max;
}

/** The most tests any step of the stage shows at once: the player reserves room for them. */
export function maxTests(steps) {
  return arr(steps).reduce((m, s) => Math.max(m, arr(s?.tests).length), 0);
}

/** A benchmark: Go runs a function whose name starts with Benchmark only with -bench. */
export const isBenchmark = (test) => typeof test?.name === 'string' && test.name.startsWith('Benchmark');

/** The word, the colour and the icon of one test row. tone: now, wait, true, false. icon: play, wait, check, x, timer. */
export function testWords(test) {
  const state = test?.state;
  // a panic stops the whole run, so it gets its own word (the test that was running when it came)
  if (test?.failed && state === 'done' && test?.panicked) return { word: 'panicked', tone: 'false', icon: 'x' };
  if (isBenchmark(test) && !test?.failed) {
    if (state === 'running') return { word: 'measuring', tone: 'now', icon: 'timer' };
    // the result of the measurement ("22.46 ns/op"), not "passed": a benchmark has no pass or fail line
    if (state === 'done') return { word: typeof test.measured === 'string' && test.measured.trim() ? test.measured : 'measured', tone: 'true', icon: 'timer' };
  }
  if (test?.failed) {
    if (state === 'running') return { word: 'failed, still running', tone: 'false', icon: 'x' };
    if (state === 'waiting') return { word: 'failed, waits for its subtest', tone: 'false', icon: 'x' };
    return { word: 'failed', tone: 'false', icon: 'x' };
  }
  if (state === 'running') return { word: 'running', tone: 'now', icon: 'play' };
  if (state === 'waiting') return { word: 'waits for its subtest', tone: 'wait', icon: 'wait' };
  if (state === 'done') return { word: 'passed', tone: 'true', icon: 'check' };
  return { word: 'unknown', tone: 'wait', icon: 'wait' };
}

// Only the key word of a line is coloured. "ok" and "FAIL" must stand alone, not start a longer word.
const OUTPUT_KEY = /^(\s*)(--- FAIL|--- PASS|=== RUN|panic:|FAIL|PASS|ok)(?![A-Za-z0-9_])/;
const KEY_TONE = { '--- FAIL': 'fail', FAIL: 'fail', '--- PASS': 'pass', PASS: 'pass', ok: 'pass', '=== RUN': 'run', 'panic:': 'fail' };
// the result line of a benchmark starts with its name, a dash and the number of processors: "BenchmarkRepeat-8"
const BENCH_NAME = /^(\s*)(Benchmark\S*-\d+)(?=\s)/;

/** Splits an output line: { lead, word, rest, tone }. tone: fail, pass, run or plain (then word is ''). */
export function splitOutput(line) {
  const text = String(line ?? '');
  const b = BENCH_NAME.exec(text);
  if (b) return { lead: b[1], word: b[2], rest: text.slice(b[0].length), tone: 'run' };
  const m = OUTPUT_KEY.exec(text);
  if (!m) return { lead: '', word: '', rest: text, tone: 'plain' };
  return { lead: m[1], word: m[2], rest: text.slice(m[0].length), tone: KEY_TONE[m[2]] };
}

/** fail, pass, run or plain: how the key word of an output line is coloured. */
export function outputTone(line) {
  return splitOutput(line).tone;
}
