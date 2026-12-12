// Study Journal server: one process serves the JSON API and the React frontend.
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const problemsDir = path.join(root, "data", "problems");
const learnDir = path.resolve(root, "..", "LEARN_DSA");
const prod = process.argv.includes("--prod");
const port = Number(process.env.PORT) || 5180;

// Read every problem file from disk (called per request, so new files show up live).
function loadProblems() {
  let files = [];
  try {
    files = fs.readdirSync(problemsDir).filter((f) => f.endsWith(".json"));
  } catch {
    return [];
  }
  const problems = [];
  for (const file of files) {
    try {
      problems.push(JSON.parse(fs.readFileSync(path.join(problemsDir, file), "utf8")));
    } catch (err) {
      console.warn(`Skipping ${file}: ${err.message}`);
    }
  }
  return problems.sort((a, b) => a.number - b.number);
}

// Read the learner's Go file, only if it stays inside LEARN_DSA.
function readLearnerCode(relPath) {
  if (typeof relPath !== "string" || !relPath) return null;
  const full = path.resolve(learnDir, relPath);
  const rel = path.relative(learnDir, full);
  if (rel.startsWith("..") || path.isAbsolute(rel)) return null;
  try {
    return fs.readFileSync(full, "utf8");
  } catch {
    return null;
  }
}

const app = express();

app.get("/api/problems", (req, res) => {
  res.json(
    loadProblems().map((p) => ({
      slug: p.slug,
      number: p.number,
      title: p.title,
      difficulty: p.difficulty,
      pattern: p.pattern,
      tags: p.tags,
      solvedOn: p.solvedOn,
      time: p.approach?.time,
      space: p.approach?.space,
    }))
  );
});

app.get("/api/problems/:slug", (req, res) => {
  const problem = loadProblems().find((p) => p.slug === req.params.slug);
  if (!problem) return res.status(404).json({ error: "Problem not found" });
  res.json({ ...problem, learnerCode: readLearnerCode(problem.learnerCodePath) });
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
