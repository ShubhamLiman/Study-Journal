// Pure helpers for the terminal pictures. All paths are relative to the home folder; "" is home itself.

export const HOME = '/home/asha';

const parts = (p) => String(p ?? '').split('/').filter(Boolean);
/** The last name of a path. */
export const nameOf = (p) => parts(p).at(-1) ?? '';
export const parentOf = (p) => parts(p).slice(0, -1).join('/');

export function absolutePath(p) {
  const s = String(p ?? '');
  if (s.startsWith('/')) return s;
  return s ? `${HOME}/${s}` : HOME;
}

export function promptPath(cwd) {
  const s = String(cwd ?? '');
  if (s.startsWith('/')) return s;
  return s ? `~/${s}` : '~';
}

/** What stands before a command: the folder, and on a real Linux also who types and on which computer. */
export const promptOf = ({ cwd, user, host }) => (user ? `${user}@${host}:${user === 'root' && cwd === '' ? '/root' : promptPath(cwd)}${user === 'root' ? '#' : '$'} ` : `${promptPath(cwd)} $ `);

/** The way from the folder fromDir to "to": "../a/b", "." for itself, "b" for a child. */
export function relativePath(fromDir, to) {
  const a = parts(fromDir);
  const b = parts(to);
  let same = 0;
  while (same < a.length && same < b.length && a[same] === b[same]) same++;
  return [...a.slice(same).map(() => '..'), ...b.slice(same)].join('/') || '.';
}

/**
 * The rows to draw for one step. before and after are states { tree: [[path, size|null]], files: { path: text } }.
 * Every entry of after is a row, and every entry that is gone since before stays as a ghost in its old place.
 */
export function diffTree(before, after, run = '') {
  const oldTree = before?.tree ?? [];
  const newTree = after?.tree ?? [];
  const oldSizes = new Map(oldTree);
  const newPaths = new Set(newTree.map(([path]) => path));
  const moved = /^\s*mv(\s|$)/.test(run ?? '');

  // the names inside each folder, in order
  const kids = new Map();
  const listOf = (dir) => {
    if (!kids.has(dir)) kids.set(dir, []);
    return kids.get(dir);
  };
  newTree.forEach(([path]) => listOf(parentOf(path)).push(path));
  // a ghost goes after the entry that stood before it
  oldTree.forEach(([path], i) => {
    if (newPaths.has(path)) return;
    const dir = parentOf(path);
    const list = listOf(dir);
    const earlier = oldTree.slice(0, i).map(([p]) => p).reverse().find((p) => parentOf(p) === dir && list.includes(p));
    list.splice(earlier === undefined ? 0 : list.indexOf(earlier) + 1, 0, path);
  });

  const sizes = new Map(newTree);
  const rows = [];
  const walk = (dir) => (kids.get(dir) ?? []).forEach((path) => {
    const gone = !newPaths.has(path);
    const size = gone ? oldSizes.get(path) : sizes.get(path);
    const folder = size === null;
    let state = 'same';
    if (gone) state = 'gone';
    else if (!oldSizes.has(path)) state = 'new';
    else if (oldSizes.get(path) !== size || (!folder && before?.files?.[path] !== after?.files?.[path])) state = 'changed';
    const segs = parts(path);
    rows.push({ path, name: segs.at(-1), depth: segs.length - 1, folder, state, moved });
    walk(path);
  });
  walk('');
  return rows;
}
