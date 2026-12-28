// The site's data, read from data/. Used by the local server (on every request, so new files show up
// live) and by scripts/export-api.js (once per build, for a host without a server).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { conceptMinutes, lessonMinutes } from "./minutes.js";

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
const courseDir = path.join(root, "data", "course");
// A concept page, with its task, quiz and the author's notes from data/course/practice added as "practice".
export function loadConcepts() {
  const extra = new Map(loadJsonDir(path.join(courseDir, "practice")).map((p) => [p.id, p]));
  return loadJsonDir(path.join(root, "data", "concepts")).map((c) => (extra.has(c.slug) ? { ...c, practice: extra.get(c.slug) } : c));
}

const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (err) {
    if (err.code !== "ENOENT") console.warn(`Skipping ${path.basename(file)}: ${err.message}`);
    return null;
  }
};

// The courses: "go" (Learn Go) in data/course, "dsa" (Learn DSA) in data/dsa and "linux" in data/linux. Only the first has concept pages.
const COURSE_DIRS = { go: courseDir, dsa: path.join(root, "data", "dsa"), linux: path.join(root, "data", "linux") };

// A course: course.json with a number for every lesson (projects have none) and "ready" for
// every lesson that has a file in lessons/. After the lessons of a stage come its concept pages ("pages", then the harder
// ones, "later"), numbered on. The problems of a stage get their titles. Lessons come back separately, by id; for a
// concept page that is only its place in the course ("concept": true), its content is in data/concepts.
export function loadCourse(kind = "go") {
  const dir = COURSE_DIRS[kind];
  const course = readJson(path.join(dir, "course.json"));
  if (!course || !Array.isArray(course.lessons)) return { outline: null, lessons: {} };
  const files = {};
  let number = 0;
  const concepts = new Map(loadConcepts().map((c) => [c.slug, c]));
  const pagesOf = (s, key, harder) => (Array.isArray(s[key]) ? s[key] : []).filter((slug) => concepts.has(slug))
    .map((slug) => ({ id: slug, stage: s.number, title: concepts.get(slug).title, goal: concepts.get(slug).summary, minutes: conceptMinutes(concepts.get(slug)), concept: true, ...harder }));
  const entries = course.stages.flatMap((s) => [
    ...course.lessons.filter((l) => l.stage === s.number), ...pagesOf(s, "pages"), ...pagesOf(s, "later", { harder: true }),
  ]);
  const list = entries.map((l) => {
    if (l.concept) return { ...l, number: ++number, ready: true };
    const file = /^[a-z0-9-]+$/.test(l.id) ? readJson(path.join(dir, "lessons", `${l.id}.json`)) : null;
    if (file) files[l.id] = file;
    return { ...l, number: l.project ? null : ++number, ready: Boolean(file), ...(file ? { minutes: lessonMinutes(file) } : {}) };
  });
  const problems = new Map(loadProblems().map((p) => [p.slug, p]));
  // the problem at the end of a lesson (Learn DSA): { slug, text } in the file, with title and difficulty here
  const solveOf = (l) => {
    const p = problems.get(files[l.id]?.solve?.slug);
    return p ? { solve: { slug: p.slug, title: p.title, difficulty: p.difficulty, text: files[l.id].solve.text } } : {};
  };
  const brief = (l) => (l ? { id: l.id, title: l.title, number: l.number, project: Boolean(l.project), ready: l.ready, stage: l.stage } : null);
  const lessons = {};
  list.forEach((l, i) => {
    if (!l.ready) return;
    const stageTitle = course.stages.find((s) => s.number === l.stage)?.title;
    lessons[l.id] = { course: kind, ...files[l.id], ...l, ...solveOf(l), project: Boolean(l.project), stageTitle, previous: brief(list[i - 1]), next: brief(list[i + 1]) };
  });
  // the pages are lessons in the list now
  const stages = course.stages.map(({ pages, later, ...s }) => (Array.isArray(s.problems) ? { ...s, problems: s.problems.map((slug) => ({ slug, title: problems.get(slug)?.title ?? slug })) } : s));
  return { outline: { course: kind, ...course, stages, lessons: list.map((l) => ({ ...l, ...solveOf(l) })) }, lessons };
}

// The lessons of Learn DSA that end with this problem: [{ id, number, title }].
export function lessonsForProblem(slug) {
  return (loadCourse("dsa").outline?.lessons ?? []).filter((l) => l.solve?.slug === slug).map(({ id, number, title }) => ({ id, number, title }));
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
