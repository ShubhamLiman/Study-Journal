// Study Journal server: one process serves the JSON API and the React frontend.
import express from "express";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { lessonsForProblem, loadConcepts, loadCourse, loadProblems, root, summarizeConcept, summarizeProblem } from "./data.js";
import { TRACKING, loadTracking } from "./tracking.js";

const learnDir = path.resolve(root, "..", "LEARN_DSA");
const goDir = path.resolve(root, "..", "LEARN_GO");
const prod = process.argv.includes("--prod");
const port = Number(process.env.PORT) || 5180;

// True when target is a real child of base (base itself does not count).
function isInside(base, target) {
  const rel = path.relative(base, target);
  return rel !== "" && rel !== ".." && !rel.startsWith(".." + path.sep) && !path.isAbsolute(rel);
}

// Read a learner's Go file, only if it stays inside rootDir (also after following links).
// Returns null for a bad path, a missing file or anything outside.
function readLearnerCode(rootDir, relPath) {
  if (typeof relPath !== "string" || !relPath || path.isAbsolute(relPath)) return null;
  const full = path.resolve(rootDir, relPath);
  if (!isInside(rootDir, full)) return null;
  try {
    const realFull = fs.realpathSync(full);
    if (!isInside(fs.realpathSync(rootDir), realFull)) return null;
    return fs.readFileSync(realFull, "utf8");
  } catch {
    return null;
  }
}

// The same file as it was in an older commit, read from the folder's Git history ("git show" changes nothing).
// Returns null for a bad path or commit, or when Git cannot find it.
function readOldLearnerCode(rootDir, relPath, commit) {
  if (typeof relPath !== "string" || !/^[0-9a-f]{7,40}$/.test(commit ?? "")) return null;
  if (path.isAbsolute(relPath) || !isInside(rootDir, path.resolve(rootDir, relPath))) return null;
  try {
    return execFileSync("git", ["-C", rootDir, "show", `${commit}:${relPath}`], {
      encoding: "utf8", timeout: 5000, windowsHide: true, stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return null;
  }
}

// learnerCodePath is a path, { path, commit } for an older state of a file, or a list of them.
const readGoFiles = (paths) => [].concat(paths ?? []).map((p) => (typeof p === "string"
  ? { path: p, code: readLearnerCode(goDir, p) }
  : { path: p.path, commit: p.commit, code: readOldLearnerCode(goDir, p.path, p.commit) }));

const app = express();

// The frontend asks for /api/....json, because a host without a server has real files with those names
// (scripts/export-api.js). Here the ending is optional.
app.use("/api", (req, res, next) => {
  req.url = req.url.replace(/\.json(?=$|\?)/, "");
  next();
});

app.get("/api/problems", (req, res) => {
  res.json(loadProblems().map(summarizeProblem));
});

app.get("/api/problems/:slug", (req, res) => {
  const problem = loadProblems().find((p) => p.slug === req.params.slug);
  if (!problem) return res.status(404).json({ error: "Problem not found" });
  // an approach the learner has since replaced is read from an older commit
  const old = (a) => (a?.learnerCommit ? { ...a, learnerCode: readOldLearnerCode(learnDir, problem.learnerCodePath, a.learnerCommit) } : a);
  res.json({
    ...problem,
    ...(Array.isArray(problem.approaches) ? { approaches: problem.approaches.map(old) } : {}),
    learnerCode: readLearnerCode(learnDir, problem.learnerCodePath),
    taughtIn: lessonsForProblem(problem.slug),
  });
});

app.get("/api/concepts", (req, res) => {
  res.json(loadConcepts().map(summarizeConcept));
});

app.get("/api/concepts/:slug", (req, res) => {
  const concept = loadConcepts().find((c) => c.slug === req.params.slug);
  if (!concept) return res.status(404).json({ error: "Concept not found" });
  if (Array.isArray(concept.versions)) {
    return res.json({ ...concept, versions: concept.versions.map((v) => ({ ...v, learnerCode: readGoFiles(v.learnerCodePath) })) });
  }
  res.json({ ...concept, learnerCode: readGoFiles(concept.learnerCodePath) });
});

// the courses: Learn Go, Learn DSA and Learn Linux
for (const [name, kind] of [["course", "go"], ["dsa", "dsa"], ["linux", "linux"]]) {
  app.get(`/api/${name}`, (req, res) => {
    const { outline } = loadCourse(kind);
    if (!outline) return res.status(404).json({ error: "No course found" });
    res.json(outline);
  });

  app.get(`/api/${name}/:id`, (req, res) => {
    const { lessons } = loadCourse(kind);
    if (!Object.hasOwn(lessons, req.params.id)) return res.status(404).json({ error: "Lesson not found" });
    res.json(lessons[req.params.id]);
  });
}

// The tutor's two dashboards, read live from the folder above (server/tracking.js).
for (const kind of Object.keys(TRACKING)) {
  app.get(`/api/${kind}`, (req, res) => {
    try {
      res.json({ localOnly: false, ...loadTracking(kind) });
    } catch (err) {
      res.status(err.status || 500).json({ error: err.message });
    }
  });
}

// Any other /api/* path is a JSON 404.
app.use("/api", (req, res) => res.status(404).json({ error: "Not found" }));

if (prod) {
  const dist = path.join(root, "dist");
  const index = path.join(dist, "index.html");
  app.use(express.static(dist));
  // SPA fallback: any other GET gets index.html.
  app.use((req, res) => {
    if (req.method !== "GET") return res.status(404).end();
    if (!fs.existsSync(index)) {
      return res.status(503).type("text").send('No build found. Run "npm run build" first.');
    }
    res.sendFile(index);
  });
} else {
  // Dev: Vite runs in middleware mode on this same port.
  const { createServer } = await import("vite");
  const vite = await createServer({
    configFile: path.join(root, "vite.config.js"),
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
}

app.listen(port, () => console.log(`Study Journal running at http://localhost:${port}`));
