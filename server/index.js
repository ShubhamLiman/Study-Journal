// Study Journal server: one process serves the JSON API and the React frontend.
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { loadConcepts, loadProblems, root, summarizeConcept, summarizeProblem } from "./data.js";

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
  res.json({ ...problem, learnerCode: readLearnerCode(learnDir, problem.learnerCodePath) });
});

app.get("/api/concepts", (req, res) => {
  res.json(loadConcepts().map(summarizeConcept));
});

app.get("/api/concepts/:slug", (req, res) => {
  const concept = loadConcepts().find((c) => c.slug === req.params.slug);
  if (!concept) return res.status(404).json({ error: "Concept not found" });
  const learnerCode = [].concat(concept.learnerCodePath ?? []).map((p) => ({ path: p, code: readLearnerCode(goDir, p) }));
  res.json({ ...concept, learnerCode });
});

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
