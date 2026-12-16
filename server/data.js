// The site's data, read from data/. Used by the local server (on every request, so new files show up
// live) and by scripts/export-api.js (once per build, for a host without a server).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Every JSON file of a data folder, sorted by number. A file that fails to parse is skipped.
function loadJsonDir(dir) {
  let files = [];
  try {
    files = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
  } catch {
    return [];
  }
  const items = [];
  for (const file of files) {
    try {
      items.push(JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")));
    } catch (err) {
      console.warn(`Skipping ${file}: ${err.message}`);
    }
  }
  return items.sort((a, b) => a.number - b.number);
}

export const loadProblems = () => loadJsonDir(path.join(root, "data", "problems"));
export const loadConcepts = () => loadJsonDir(path.join(root, "data", "concepts"));

// One line per problem for the list. With several approaches, time/space are the last (best) one's.
export function summarizeProblem(p) {
  const list = Array.isArray(p.approaches) ? p.approaches.filter((a) => a && typeof a === "object") : [];
  const best = list.length ? list[list.length - 1] : p.approach;
  return {
    slug: p.slug,
    number: p.number,
    title: p.title,
    difficulty: p.difficulty,
    pattern: p.pattern,
    tags: p.tags,
    solvedOn: p.solvedOn,
    time: best?.time,
    space: best?.space,
    ...(list.length ? { approaches: list.map((a) => ({ name: a.name, time: a.time, space: a.space })) } : {}),
  };
}

// One line per concept for the list.
export function summarizeConcept(c) {
  const versions = Array.isArray(c.versions) ? { versions: c.versions.length } : {};
  return { slug: c.slug, number: c.number, title: c.title, summary: c.summary, taughtOn: c.taughtOn, tour: c.tour, chapter: c.chapter, ...versions };
}
