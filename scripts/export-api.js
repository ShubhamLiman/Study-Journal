// Writes every API answer as a file into dist/api, so the built site also works on a host that only
// serves files (Vercel). Runs at the end of "npm run build". The learner's own code is left out on
// purpose: it lives in other folders and is only shown by the local server. So are the tutor's two
// dashboards behind the Progress and Notes pages: online those pages only say where to see them.
import fs from "node:fs";
import path from "node:path";
import { lessonsForProblem, loadConcepts, loadCourse, loadProblems, root, summarizeConcept, summarizeProblem } from "../server/data.js";
import { TRACKING } from "../server/tracking.js";

const out = path.join(root, "dist", "api");

function write(name, value) {
  const file = path.join(out, `${name}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value));
}

const problems = loadProblems();
const concepts = loadConcepts();
const course = loadCourse();
const dsa = loadCourse("dsa");
const linux = loadCourse("linux");
if (!problems.length || !concepts.length || !course.outline || !dsa.outline || !linux.outline) {
  console.error("export-api: no problems, no concepts or a course missing in data/");
  process.exit(1);
}

fs.rmSync(out, { recursive: true, force: true });
write("problems", problems.map(summarizeProblem));
write("concepts", concepts.map(summarizeConcept));
for (const p of problems) write(`problems/${p.slug}`, { ...p, taughtIn: lessonsForProblem(p.slug) });
for (const c of concepts) write(`concepts/${c.slug}`, c);
write("course", course.outline);
for (const [id, lesson] of Object.entries(course.lessons)) write(`course/${id}`, lesson);
write("dsa", dsa.outline);
for (const [id, lesson] of Object.entries(dsa.lessons)) write(`dsa/${id}`, lesson);
write("linux", linux.outline);
for (const [id, lesson] of Object.entries(linux.lessons)) write(`linux/${id}`, lesson);
for (const [kind, { file }] of Object.entries(TRACKING)) write(kind, { localOnly: true, source: file });
console.log(`dist/api: ${problems.length} problems, ${concepts.length} concepts and ${Object.keys(course.lessons).length} + ${Object.keys(dsa.lessons).length} + ${Object.keys(linux.lessons).length} lessons written`);
