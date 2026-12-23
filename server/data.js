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

const courseDir = path.join(root, "data", "course");
const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (err) {
    if (err.code !== "ENOENT") console.warn(`Skipping ${path.basename(file)}: ${err.message}`);
    return null;
  }
};

// The course from zero: course.json with a number for every lesson (projects have none) and "ready" for
// every lesson that has a file in lessons/. The problems of a stage get their titles. Lessons come back separately, by id.
export function loadCourse() {
  const course = readJson(path.join(courseDir, "course.json"));
  if (!course || !Array.isArray(course.lessons)) return { outline: null, lessons: {} };
  const files = {};
  let number = 0;
  const list = course.lessons.map((l) => {
    const file = /^[a-z0-9-]+$/.test(l.id) ? readJson(path.join(courseDir, "lessons", `${l.id}.json`)) : null;
    if (file) files[l.id] = file;
    return { ...l, number: l.project ? null : ++number, ready: Boolean(file) };
  });
  const brief = (l) => (l ? { id: l.id, title: l.title, number: l.number, project: Boolean(l.project), ready: l.ready, stage: l.stage } : null);
  const lessons = {};
  list.forEach((l, i) => {
    if (!l.ready) return;
    const stageTitle = course.stages.find((s) => s.number === l.stage)?.title;
    lessons[l.id] = { ...files[l.id], ...l, project: Boolean(l.project), stageTitle, previous: brief(list[i - 1]), next: brief(list[i + 1]) };
  });
  const titles = new Map(loadProblems().map((p) => [p.slug, p.title]));
  const named = (slugs, names) => slugs.map((slug) => ({ slug, title: names.get(slug) ?? slug }));
  const concepts = new Map(loadConcepts().map((c) => [c.slug, c.title]));
  const stages = course.stages.map((s) => ({
    ...s,
    ...(Array.isArray(s.problems) ? { problems: named(s.problems, titles) } : {}),
    ...(Array.isArray(s.pages) ? { pages: named(s.pages, concepts) } : {}),
    ...(Array.isArray(s.later) ? { later: named(s.later, concepts) } : {}),
  }));
  return { outline: { ...course, stages, lessons: list }, lessons };
}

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
