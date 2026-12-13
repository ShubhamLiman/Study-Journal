// Study Journal server: one process serves the JSON API and the React frontend.
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const problemsDir = path.join(root, "data", "problems");
const conceptsDir = path.join(root, "data", "concepts");
const learnDir = path.resolve(root, "..", "LEARN_DSA");
const goDir = path.resolve(root, "..", "LEARN_GO");
const prod = process.argv.includes("--prod");
const port = Number(process.env.PORT) || 5180;

// Read every JSON file in a data folder (called per request, so new files show up live).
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

const loadProblems = () => loadJsonDir(problemsDir);
const loadConcepts = () => loadJsonDir(conceptsDir);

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

// One line per problem for the list. With several approaches, time/space are the last (best) one's.
function summarize(p) {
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

app.get("/api/problems", (req, res) => {
  res.json(loadProblems().map(summarize));
});

app.get("/api/problems/:slug", (req, res) => {
  const problem = loadProblems().find((p) => p.slug === req.params.slug);
  if (!problem) return res.status(404).json({ error: "Problem not found" });
  res.json({ ...problem, learnerCode: readLearnerCode(learnDir, problem.learnerCodePath) });
});

app.get("/api/concepts", (req, res) => {
  res.json(
    loadConcepts().map((c) => ({
      slug: c.slug,
      number: c.number,
      title: c.title,
      summary: c.summary,
      taughtOn: c.taughtOn,
      tour: c.tour,
    }))
  );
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
