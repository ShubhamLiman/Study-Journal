// The Progress and Notes pages show the tutor's two dashboards, learning-progress.html and
// study-notes.html, which sit one folder above the site. This reads the `const DATA = { ... };` block
// of each, on every request, so the pages follow the tutor's wrap-ups with nothing copied.
// Only the local server does this: those files are not part of the site's repository.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { root } from "./data.js";

const folder = path.resolve(root, "..");

export const TRACKING = {
  progress: { file: "learning-progress.html", title: "Hired by July" },
  notes: { file: "study-notes.html", title: "Notebook" },
};

// The DATA block is a JavaScript object (comments, template literals, unquoted keys), not JSON.
// Its end is the first "};" that gives an object that parses: a "};" inside a code example (a
// template literal), a string or a comment leaves that literal or comment open, so the cut fails to
// parse and the next candidate is tried.
export function extractData(html) {
  const start = html.search(/const DATA\s*=\s*\{/);
  if (start < 0) throw new Error("no DATA block found");
  const open = html.indexOf("{", start);
  const ends = /\};/g;
  ends.lastIndex = open;
  let m;
  let lastError = null;
  while ((m = ends.exec(html))) {
    const src = html.slice(open, m.index + 1);
    try {
      // a fresh context with nothing in it; the timeout stops a runaway expression
      const value = vm.runInNewContext(`(${src})`, Object.create(null), { timeout: 2000 });
      if (value && typeof value === "object") return JSON.parse(JSON.stringify(value));
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(lastError ? `the DATA block is not valid (${lastError.message})` : "the DATA block has no end");
}

const cache = new Map(); // file -> { mtimeMs, size, data }

/**
 * The DATA of one dashboard with where it came from, or an error with an HTTP status:
 * 404 when the file is not there, 503 when it cannot be read (for example half-saved).
 */
export function loadTracking(kind) {
  const { file } = TRACKING[kind];
  const full = path.join(folder, file);
  let stat;
  try {
    stat = fs.statSync(full);
  } catch {
    const err = new Error(`${file} was not found next to the site`);
    err.status = 404;
    throw err;
  }
  const hit = cache.get(full);
  if (hit && hit.mtimeMs === stat.mtimeMs && hit.size === stat.size) return hit.result;
  let data;
  try {
    data = extractData(fs.readFileSync(full, "utf8"));
  } catch (err) {
    const e = new Error(`Couldn't read ${file}: ${err.message}`);
    e.status = 503;
    throw e;
  }
  const result = { source: file, modified: stat.mtime.toISOString(), data };
  cache.set(full, { mtimeMs: stat.mtimeMs, size: stat.size, result });
  return result;
}
