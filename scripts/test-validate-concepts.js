// Breaks a copy of channels.json one rule at a time and checks the right error appears.
// Usage: node scripts/test-validate-concepts.js
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkConcept } from "./validate-concepts.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(root, "data", "concepts", "channels.json");
const original = JSON.parse(fs.readFileSync(file, "utf8"));

function run(concept, seen = new Map()) {
  const errors = [];
  checkConcept(concept, "channels.json", errors, [], seen);
  return errors;
}

// Trace 0: main waits first. Trace 1: a sender waits first. Trace 2: deadlock.
const step = (c, t, i) => c.traces[t].steps[i];
const gor = (c, t, i, name) => step(c, t, i).goroutines.find((g) => g.name === name);
const MAIN_WAITS = [0, 4]; // main blocked on receive, channel empty
const SENDER_WAITS = [1, 12]; // "sum A" blocked on send
const HANDOFF = [0, 13];
const DEADLOCK = [2, 2];
const LAST = [0, 28];
const TIMER = "<-chan time.Time";

// [name, change, text the error must contain]
const cases = [
  ["slug differs from file name", (c) => { c.slug = "other"; }, "does not match file name"],
  ["title missing", (c) => { delete c.title; }, `"title" must be a non-empty string`],
  ["summary wrong type", (c) => { c.summary = 5; }, `"summary" must be a non-empty string`],
  ["explanation empty", (c) => { c.explanation = ""; }, `"explanation" must be a non-empty string`],
  ["program missing", (c) => { delete c.program; }, `"program" must be a non-empty string`],
  ["number zero", (c) => { c.number = 0; }, "positive integer"],
  ["number not an integer", (c) => { c.number = 1.5; }, "positive integer"],
  ["number used twice", (c) => c, "is already used", () => new Map([[2, "other.json"]])],
  ["taughtOn not a date", (c) => { c.taughtOn = "10 Dec 2026"; }, "real date"],
  ["taughtOn impossible date", (c) => { c.taughtOn = "2026-02-31"; }, "real date"],
  ["tour url elsewhere", (c) => { c.tour.url = "https://example.com/tour/1"; }, "tour.url must start"],
  ["tour page missing", (c) => { delete c.tour.page; }, `"tour" needs page and url`],
  ["no traces", (c) => { c.traces = []; }, "1 to 3 traces"],
  ["four traces", (c) => { c.traces.push(c.traces[0], c.traces[1]); }, "1 to 3 traces"],
  ["duplicate trace id", (c) => { c.traces[1].id = c.traces[0].id; }, "duplicate trace id"],
  ["kind unknown", (c) => { c.traces[0].kind = "fun"; }, "kind must be run or wrong"],
  ["rust not a string", (c) => { c.rust = 3; }, `"rust" must be a non-empty string`],
  ["rules empty", (c) => { c.rules = []; }, `"rules" must be a non-empty array`],
  ["guaranteed empty", (c) => { c.guaranteed = []; }, `"guaranteed" must be a non-empty array`],
  ["varies has a number", (c) => { c.varies = ["a", 1]; }, `"varies" must be a non-empty array`],
  ["learnerCodePath wrong type", (c) => { c.learnerCodePath = 7; }, `"learnerCodePath" must be`],

  ["actor not a goroutine", (c) => { step(c, ...MAIN_WAITS).actor = "ghost"; }, `actor "ghost" is not a goroutine`],
  ["null actor outside deadlock", (c) => { step(c, ...MAIN_WAITS).actor = null; }, "actor is null but this is not a deadlock step"],
  ["line outside program", (c) => { step(c, ...MAIN_WAITS).line = 99; }, "outside the program"],
  ["line differs from actor", (c) => { step(c, ...MAIN_WAITS).line = 18; }, "differs from the line"],
  ["goroutine line outside program", (c) => { gor(c, ...MAIN_WAITS, "sum A").line = 99; }, "outside the program"],
  ["trace program is shorter", (c) => { c.traces[2].program = "package main"; }, "outside the program"],
  ["explain empty", (c) => { step(c, ...MAIN_WAITS).explain = ""; }, "explain must be 1 to 110"],
  ["explain too long", (c) => { step(c, ...MAIN_WAITS).explain = "x".repeat(111); }, "explain must be 1 to 110"],

  ["main not first", (c) => { const g = step(c, 0, 5).goroutines; g.unshift(g.pop()); }, "first goroutine must be main"],
  ["duplicate goroutine name", (c) => { gor(c, 0, 5, "sum B").name = "sum A"; }, "duplicate goroutine name"],
  ["goroutine disappears", (c) => { step(c, 0, 6).goroutines.pop(); }, "disappeared"],
  ["goroutine order changes", (c) => { const g = step(c, 0, 6).goroutines; [g[1], g[2]] = [g[2], g[1]]; }, "order changed"],
  ["state unknown", (c) => { gor(c, ...MAIN_WAITS, "sum A").state = "napping"; }, "is not one of"],
  ["two goroutines running", (c) => { gor(c, 0, 5, "sum A").state = "running"; }, "more than one goroutine is running"],
  ["running goroutine is not the actor", (c) => { gor(c, ...MAIN_WAITS, "sum A").state = "running"; }, "is not the actor"],
  ["done goroutine comes back", (c) => { gor(c, 0, 16, "sum B").state = "ready"; }, "again"],
  ["stopped before main returns", (c) => { gor(c, ...MAIN_WAITS, "sum A").state = "stopped"; }, "stopped is only allowed"],
  ["blocked without waitingFor", (c) => { delete gor(c, ...MAIN_WAITS, "main").waitingFor; }, "waitingFor is required"],
  ["waitingFor on a ready goroutine", (c) => { gor(c, ...MAIN_WAITS, "sum A").waitingFor = [{ op: "send", channel: "c" }]; }, "waitingFor is only allowed"],
  ["waitingFor empty", (c) => { gor(c, ...MAIN_WAITS, "main").waitingFor = []; }, "waitingFor must not be empty"],
  ["waitingFor op invalid", (c) => { gor(c, ...MAIN_WAITS, "main").waitingFor[0].op = "peek"; }, "op must be send or receive"],
  ["waitingFor channel missing", (c) => { gor(c, ...MAIN_WAITS, "main").waitingFor[0].channel = "zz"; }, `channel "zz" does not exist`],
  ["sleeping without until", (c) => { gor(c, ...MAIN_WAITS, "sum A").state = "sleeping"; }, "until is required"],
  ["until on a ready goroutine", (c) => { gor(c, ...MAIN_WAITS, "sum A").until = 5; }, "until is only allowed"],
  ["vars hold a number", (c) => { gor(c, ...MAIN_WAITS, "main").vars.n = 5; }, "vars must map names to strings"],

  ["capacity negative", (c) => { step(c, ...MAIN_WAITS).channels[0].capacity = -1; }, "capacity must be a non-negative integer"],
  ["capacity changes", (c) => { step(c, 0, 6).channels[0].capacity = 1; }, "capacity changed"],
  ["value in an unbuffered channel", (c) => { step(c, ...MAIN_WAITS).channels[0].values = ["1"]; }, "holds 1 values but capacity is 0"],
  ["value is a number", (c) => { step(c, ...MAIN_WAITS).channels[0].values = [1]; }, "values must be an array of strings"],
  ["closed channel reopens", (c) => { step(c, 0, 5).channels[0].closed = true; }, "is open again"],
  ["channel disappears", (c) => { step(c, 0, 6).channels = []; }, `channel "c" disappeared`],

  ["send blocks on a channel with room", (c) => {
    const ch = step(c, ...SENDER_WAITS).channels[0];
    ch.capacity = 1;
    for (let i = 12; i < 25; i++) if (c.traces[1].steps[i]) c.traces[1].steps[i].channels[0].capacity = 1;
  }, "but it is not full"],
  ["send blocks on a closed channel", (c) => { step(c, ...SENDER_WAITS).channels[0].closed = true; }, "but it is closed"],
  ["receive blocks on a full channel", (c) => {
    const ch = step(c, ...MAIN_WAITS).channels[0];
    ch.capacity = 1;
    ch.values = ["4"];
  }, "but it is not empty"],
  ["receive blocks on a closed channel", (c) => { step(c, ...MAIN_WAITS).channels[0].closed = true; }, "but it is closed"],
  ["sender and receiver wait together", (c) => {
    const s = step(c, ...MAIN_WAITS);
    const a = s.goroutines.find((g) => g.name === "sum A");
    a.state = "blocked";
    a.waitingFor = [{ op: "send", channel: "c" }];
  }, "they would have met"],
  ["select receive meets a waiting sender", (c) => {
    const s = step(c, ...SENDER_WAITS);
    s.goroutines[0].state = "blocked";
    s.goroutines[0].waitingFor = [{ op: "receive", channel: "c" }, { op: "send", channel: "c" }];
  }, "they would have met"],

  ["handoff channel missing", (c) => { step(c, ...HANDOFF).handoff.channel = "zz"; }, `handoff channel "zz" does not exist`],
  ["handoff value is a number", (c) => { step(c, ...HANDOFF).handoff.value = -5; }, "handoff value must be a string"],
  ["handoff from is unknown", (c) => { step(c, ...HANDOFF).handoff.from = "ghost"; }, "must be goroutines of this step"],
  ["handoff to itself", (c) => { step(c, ...HANDOFF).handoff.to = "sum B"; }, "two different goroutines"],
  ["handoff actor is a bystander", (c) => { const h = step(c, ...HANDOFF).handoff; h.from = "sum A"; h.to = "main"; }, "the actor must be the sender or the receiver"],
  ["handoff leaves the receiver blocked", (c) => {
    const g = gor(c, ...HANDOFF, "main");
    g.state = "blocked";
    g.waitingFor = [{ op: "receive", channel: "c" }];
  }, "is still blocked afterwards"],

  ["next on an ordinary channel", (c) => { c.traces[0].steps.forEach((s) => { s.clock = 0; }); step(c, ...MAIN_WAITS).channels[0].next = 100; }, "next is only allowed on"],
  ["next without a clock", (c) => { Object.assign(step(c, ...MAIN_WAITS).channels[0], { type: TIMER, next: 100 }); }, "next needs a number and a clock"],
  ["next below the clock", (c) => { c.traces[0].steps.forEach((s) => { s.clock = 200; }); Object.assign(step(c, ...MAIN_WAITS).channels[0], { type: TIMER, next: 100 }); }, "is below the clock"],
  ["a goroutine sends on a timer channel", (c) => { step(c, ...HANDOFF).channels[0].type = TIMER; }, `must come from "timer"`],
  ["a timer sends but the actor is not the receiver", (c) => { const s = step(c, ...HANDOFF); s.channels[0].type = TIMER; s.handoff.from = "timer"; }, "the actor must be the receiver"],
  ["a timer sends on an ordinary channel", (c) => { step(c, ...HANDOFF).handoff.from = "timer"; }, "must be goroutines of this step"],

  ["output shrinks", (c) => { step(c, ...LAST).output = []; }, "output must only grow"],
  ["output is rewritten", (c) => { step(c, ...LAST).output = ["other"]; }, "output must only grow"],
  ["output holds a number", (c) => { step(c, 0, 3).output = [1]; }, "output must be an array of strings"],

  ["clock in one step only", (c) => { step(c, 0, 3).clock = 5; }, "clock must be in all steps"],
  ["clock goes down", (c) => { c.traces[0].steps.forEach((s, i) => { s.clock = i === 5 ? 1 : 10; }); }, "clock went down"],
  ["clock is not a number", (c) => { c.traces[0].steps.forEach((s) => { s.clock = "5"; }); }, "clock must be a number"],
  ["until below the clock", (c) => {
    c.traces[0].steps.forEach((s) => { s.clock = 100; });
    const g = gor(c, ...MAIN_WAITS, "sum A");
    g.state = "sleeping";
    g.until = 50;
  }, "is below the clock"],

  ["last step has no ending", (c) => { delete step(c, ...LAST).ending; }, "the last step needs an ending"],
  ["ending in the middle", (c) => { step(c, 0, 3).ending = { kind: "main-returned" }; }, "only the last step may have an ending"],
  ["ending kind unknown", (c) => { step(c, ...LAST).ending.kind = "crash"; }, "ending.kind must be"],
  ["main-returned with main not done", (c) => { gor(c, ...LAST, "main").state = "ready"; }, "main must be done"],
  ["main-returned with another actor", (c) => { const s = step(c, ...LAST); s.actor = "sum A"; s.line = 11; }, "the actor must be main"],
  ["main done too early", (c) => { gor(c, 0, 24, "main").state = "done"; }, "main is done before the last step"],
  ["deadlock with an actor", (c) => { const s = step(c, ...DEADLOCK); s.actor = "main"; s.line = 12; }, "actor must be null"],
  ["deadlock with a line", (c) => { step(c, ...DEADLOCK).line = 12; }, "line must be null"],
  ["deadlock with a running goroutine", (c) => { gor(c, ...DEADLOCK, "main").state = "ready"; delete gor(c, ...DEADLOCK, "main").waitingFor; }, "every goroutine must be blocked or done"],
  ["deadlock where main is done", (c) => { const g = gor(c, ...DEADLOCK, "main"); g.state = "done"; delete g.waitingFor; }, "at least one goroutine must be blocked"],
  ["deadlock where only a helper is blocked", (c) => {
    const s = step(c, ...DEADLOCK);
    s.goroutines.push({ name: "helper", state: "blocked", line: 6, waitingFor: [{ op: "receive", channel: "c" }], vars: {} });
    const m = s.goroutines[0];
    m.state = "done";
    delete m.waitingFor;
  }, "main must be blocked"],
  ["deadlock message[0] changed", (c) => { step(c, ...DEADLOCK).ending.message[0] = "fatal error: deadlock"; }, "message[0] must be exactly"],
  ["deadlock without a goroutine line", (c) => { step(c, ...DEADLOCK).ending.message = ["fatal error: all goroutines are asleep - deadlock!"]; }, "message needs a line like"],
  ["deadlock header does not fit main", (c) => { step(c, ...DEADLOCK).ending.message[2] = "goroutine 1 [chan send]:"; }, "but main is blocked on chan receive"],
];

let failed = 0;
const report = (ok, name, extra = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "pass" : "FAIL"} ${name}${extra}`);
};

const clean = run(structuredClone(original));
report(clean.length === 0, "channels.json passes", clean.length ? `: ${clean.join("; ")}` : "");

for (const [name, change, expected, seed] of cases) {
  const copy = structuredClone(original);
  let errors;
  try {
    change(copy);
    errors = run(copy, seed ? seed() : new Map());
  } catch (e) {
    report(false, name, `: test crashed: ${e.message}`);
    continue;
  }
  const hit = errors.some((m) => m.includes(expected));
  report(hit, name, hit ? "" : `: wanted "${expected}", got ${errors.length ? errors.slice(0, 3).join(" | ") : "no errors"}`);
}

console.log(`\n${cases.length + 1 - failed} of ${cases.length + 1} passed.`);
process.exit(failed ? 1 : 0);
