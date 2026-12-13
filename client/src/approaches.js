// Pure helpers for problems that can show more than one approach.

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four'];
export const numberWord = (n) => NUMBER_WORDS[n] ?? String(n);

/**
 * One list for both data shapes. An old problem (top-level approach/solutions/traces) gives one
 * entry with id null.
 */
export function approachesOf(problem) {
  if (!problem || typeof problem !== 'object') return [];
  if (Array.isArray(problem.approaches) && problem.approaches.length > 0) {
    return problem.approaches.filter((a) => a && typeof a === 'object');
  }
  const ap = problem.approach && typeof problem.approach === 'object' ? problem.approach : {};
  return [{
    id: null,
    name: ap.name || 'Chosen approach',
    learnerFunc: problem.learnerFunc,
    summary: ap.summary,
    steps: ap.steps,
    time: ap.time ?? problem.time,
    space: ap.space ?? problem.space,
    solutions: problem.solutions,
    traces: problem.traces,
  }];
}

/**
 * The source of `func <name>(` up to and including the first following line that is exactly `}`,
 * without the comment above it. null when it is not found.
 */
export function extractFunc(code, name) {
  if (typeof code !== 'string' || !name) return null;
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  const head = `func ${name}(`;
  const start = lines.findIndex((l) => l.startsWith(head));
  if (start < 0) return null;
  for (let i = start; i < lines.length; i += 1) {
    if (lines[i] === '}') return lines.slice(start, i + 1).join('\n');
  }
  return null;
}
