// Runs the commands of a lesson about a real Linux in throwaway machines (scripts/ubuntu/machine.py). They live in a
// WSL Ubuntu that is there only for checking; its name is "journal-check", or what JOURNAL_WSL says.
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";

const NAME = process.env.JOURNAL_WSL ?? "journal-check";
const AT_ONCE = 6;
const script = fileURLToPath(new URL("./ubuntu/machine.py", import.meta.url));
const inWsl = (p) => p.replace(/^([A-Za-z]):/, (_, d) => `/mnt/${d.toLowerCase()}`).replaceAll("\\", "/");

const wsl = (args, input = "") => new Promise((done, fail) => {
  const child = execFile("wsl.exe", ["-d", NAME, "-u", "root", "--exec", ...args], { encoding: "utf8", maxBuffer: 1 << 26, timeout: 240_000 }, (e, out, err) => (e ? fail(new Error((err || e.message).trim().slice(-600))) : done(out)));
  child.stdin.on("error", () => {});
  child.stdin.end(input);
});

export const findUbuntu = () => (process.platform === "win32" ? wsl(["test", "-d", "/srv/journal/ready"]).then(() => true, () => false) : Promise.resolve(false));

let free = AT_ONCE;
const queue = [];
async function turn(work) {
  if (free > 0) free--;
  else await new Promise((go) => queue.push(go));
  try { return await work(); } finally { if (queue.length) queue.shift()(); else free++; }
}

// what the picture of a view reads after every command
const SCENES = {
  rights: (t) => ({ kind: "rights", names: t.names, files: t.files }),
  people: (t) => ({ kind: "people", names: t.names, files: t.files }),
  package: (t) => ({ kind: "package", names: t.names }),
  processes: () => ({ kind: "processes" }),
  disk: (t) => ({ kind: "disk", folder: t.folder }),
  doors: () => ({ kind: "doors" }),
  keys: (t) => ({ kind: "exists", files: t.files }),
  service: (t) => ({ kind: "service", names: t.names, on: t.on }),
};

/** The part of a scene that is the same in every run: process numbers and sizes are not. */
export function gist(view, scene) {
  if (view === "processes") return scene.map(({ user, run }) => `${user} ${run}`).sort();
  if (view === "disk") return { parts: scene.parts.map(([name]) => name).sort(), held: scene.held > 0 };
  if (view === "service") return Object.fromEntries(Object.entries(scene).map(([k, v]) => [k, v && { ...v, pid: v.pid > 0 }]));
  if (view === "package") return Object.fromEntries(Object.entries(scene).map(([k, v]) => [k, { listed: !!v.listed, installed: !!v.installed }]));
  return scene;
}

/** As runShell in shell-box.js, for a lesson with "machines". Its commands may need a password: `answer` has one line for each question. */
export async function runUbuntu(lesson, { prepare, commands, watch = [], view, terminal = {} }) {
  const job = { machines: lesson.machines, online: lesson.online, prepare, prepareServer: lesson.prepareServer, commands, watch, scene: SCENES[view]?.(terminal) };
  const [result] = JSON.parse(await turn(() => wsl(["python3", inWsl(script), "-"], JSON.stringify([job]))));
  if (result.error) throw new Error(result.error);
  return result;
}
