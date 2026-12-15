// Breaks a copy of channels.json one rule at a time and checks the right error appears.
// Usage: node scripts/test-validate-concepts.js
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkConcept } from "./validate-concepts.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(root, "data", "concepts", "channels.json");
const original = JSON.parse(fs.readFileSync(file, "utf8"));

function run(concept, seen = new Map(), fileName = "channels.json") {
  const errors = [];
  checkConcept(concept, fileName, errors, [], seen);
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
  ["waitingFor op invalid", (c) => { gor(c, ...MAIN_WAITS, "main").waitingFor[0].op = "peek"; }, "op must be send, receive, lock or wait"],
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
  ["ending kind unknown", (c) => { step(c, ...LAST).ending.kind = "explosion"; }, "ending.kind must be"],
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

// ---- A small concept with a shared variable and a mutex, written here so no data file is needed. ----
const G = (name, state, line, extra = {}) => ({ name, state, line, vars: {}, ...extra });
const WAIT_MU = { waitingFor: [{ op: "lock", mutex: "mu" }] };
const mem = (value, access) => [{ name: "count", type: "int", value, ...(access ? { access } : {}) }];
const mu = (heldBy) => [{ name: "mu", heldBy }];
function S(actor, line, gs, memory, mutexes, output = [], extra = {}) {
  const st = { actor, line, explain: "A step.", goroutines: gs, channels: [], output, ...extra };
  if (memory) st.memory = memory;
  if (mutexes) st.mutexes = mutexes;
  return st;
}
const w = (by, value, lost) => ({ by, op: "write", value, ...(lost ? { lost: true } : {}) });

function makeBase() {
  const main = (state, line) => G("main", state, line);
  const done = [main("done", 6), G("A", "done", 10), G("B", "done", 10)];
  const lock = [
    S("main", 5, [main("running", 5), G("A", "ready", 8), G("B", "ready", 8)], mem("0"), mu(null)),
    S("A", 8, [main("ready", 6), G("A", "running", 8), G("B", "ready", 8)], mem("0"), mu("A")),
    S("B", 8, [main("ready", 6), G("A", "ready", 9), G("B", "blocked", 8, WAIT_MU)], mem("0"), mu("A")),
    S("A", 9, [main("ready", 6), G("A", "running", 9), G("B", "blocked", 8, WAIT_MU)], mem("1", w("A", "1")), mu("A")),
    S("A", 10, [main("ready", 6), G("A", "done", 10), G("B", "ready", 8)], mem("1"), mu(null)),
    S("B", 8, [main("ready", 6), G("A", "done", 10), G("B", "running", 8)], mem("1"), mu("B")),
    S("B", 9, [main("ready", 6), G("A", "done", 10), G("B", "running", 9)], mem("2", w("B", "2")), mu("B")),
    S("B", 10, [main("ready", 6), G("A", "done", 10), G("B", "done", 10)], mem("2"), mu(null)),
    S("main", 6, done, mem("2"), mu(null), ["2"], { ending: { kind: "main-returned" } }),
  ];
  const dead = [
    S("main", 3, [main("running", 3)], undefined, mu(null)),
    S("main", 4, [main("running", 4)], undefined, mu("main")),
    S("main", 5, [G("main", "blocked", 5, WAIT_MU)], undefined, mu("main")),
    S(null, null, [G("main", "blocked", 5, WAIT_MU)], undefined, mu("main"), [],
      { ending: { kind: "deadlock", message: ["fatal error: all goroutines are asleep - deadlock!", "", "goroutine 1 [sync.Mutex.Lock]:"] } }),
  ];
  // a map written by one goroutine while another reads it: Go stops the program
  const mm = (value, access) => [{ name: "c.v", type: "map[string]int", value, ...(access ? { access } : {}) }];
  const race = [
    S("A", 6, [main("ready", 5), G("A", "running", 6), G("B", "ready", 6)], mm("map[]", { by: "A", op: "read", value: "7" }), mu(null)),
    S("A", 7, [main("ready", 5), G("A", "running", 7), G("B", "ready", 6)], mm("map[]", { by: "A", op: "write" }), mu("A")),
    S("B", 6, [main("stopped", 5), G("A", "stopped", 7), G("B", "stopped", 6)], mm("map[]", { by: "B", op: "read", clash: "A" }), mu("A"),
      [], { ending: { kind: "crash", message: ["fatal error: concurrent map read and map write"] } }),
  ];
  const trace = (id, kind, steps) => ({ id, label: id, note: "A note.", kind, steps });
  return {
    slug: "demo", title: "Demo", summary: "A demo.", explanation: "An explanation.", number: 99, taughtOn: "2026-12-13",
    program: Array.from({ length: 12 }, (_, i) => `// line ${i + 1}`).join("\n"),
    tour: { page: "Mutex", url: "https://go.dev/tour/concurrency/9" },
    rules: ["a"], guaranteed: ["b"], varies: ["c"],
    traces: [trace("lock", "run", lock), trace("race", "wrong", race), trace("dead", "wrong", dead)],
  };
}

const T = (c, t, i) => c.traces[t].steps[i];
const lockStep = (c, i) => T(c, 0, i);
const CRASH_LAST = [1, 2];
// the first step of the race trace writes one key of the map
const mapWrite = (c, v) => {
  const a = T(c, 1, 0).memory[0].access;
  a.op = "write";
  a.value = v;
  for (let i = 0; i < 3; i++) T(c, 1, i).memory[0].value = `map[k:${v}]`;
};
const sharedCases = [
  ["a map write names one key", (c) => { mapWrite(c, "1"); }, null],
  ["a map write the map does not show", (c) => { mapWrite(c, "1"); T(c, 1, 0).memory[0].access.value = "9"; }, "a map write of"],
  ["a read with a key value", (c) => { T(c, 1, 2).memory[0].access.value = "7"; }, null],
  ["a write without a value changes the value", (c) => { T(c, 1, 2).memory[0].value = "map[k:1]"; }, "without a write"],
  ["a plain write with a value changes the value", (c) => { const m = lockStep(c, 3).memory[0]; delete m.access.value; }, "without a write"],
  ["clash names the actor itself", (c) => { T(c, 1, 2).memory[0].access.clash = "B"; }, "another goroutine than"],
  ["clash names a stranger", (c) => { T(c, 1, 2).memory[0].access.clash = "ghost"; }, "is not a goroutine in this step"],
  ["clash without a crash", (c) => { delete T(c, 1, 2).ending; T(c, 1, 2).goroutines.forEach((g) => { g.state = "ready"; }); }, "only allowed on a crash step"],
  ["clash without a write before", (c) => { delete T(c, 1, 1).memory[0].access; }, "in the step before"],
  ["clash after a write with a value", (c) => { T(c, 1, 1).memory[0].access.value = "k:1"; T(c, 1, 1).memory[0].value = "map[k:1]"; T(c, 1, 2).memory[0].value = "map[k:1]"; }, "in the step before"],
  ["learnerCodePath may be left out", (c) => { delete c.learnerCodePath; }, null],
  ["learnerCodePath empty list", (c) => { c.learnerCodePath = []; }, `"learnerCodePath" must be`],

  ["memory is not an array", (c) => { lockStep(c, 2).memory = "x"; }, `"memory" must be an array`],
  ["memory missing in one step", (c) => { delete lockStep(c, 2).memory; }, `"memory" must be in all steps`],
  ["mutexes is not an array", (c) => { lockStep(c, 2).mutexes = {}; }, `"mutexes" must be an array`],
  ["mutexes missing in one step", (c) => { delete lockStep(c, 2).mutexes; }, `"mutexes" must be in all steps`],
  ["memory entry disappears", (c) => { lockStep(c, 3).memory = []; }, `memory "count" disappeared`],
  ["memory order changes", (c) => {
    c.traces[0].steps.forEach((s) => s.memory.push({ name: "other", type: "int", value: "0" }));
    const m = lockStep(c, 3).memory;
    [m[0], m[1]] = [m[1], m[0]];
  }, "memory order changed"],
  ["duplicate memory name", (c) => { const m = lockStep(c, 1).memory; m.push({ ...m[0] }); }, "duplicate memory name"],
  ["memory name empty", (c) => { lockStep(c, 1).memory[0].name = ""; }, "memory entry 1 needs a name"],
  ["memory type empty", (c) => { lockStep(c, 1).memory[0].type = ""; }, "type must be a non-empty string"],
  ["memory value is a number", (c) => { lockStep(c, 1).memory[0].value = 0; }, "value must be a non-empty string"],
  ["memory value changes without a write", (c) => { lockStep(c, 2).memory[0].value = "5"; }, "without a write"],
  ["memory value changes on a read", (c) => { const m = lockStep(c, 2).memory[0]; m.value = "5"; m.access = { by: "B", op: "read", value: "5" }; }, "without a write"],

  ["access by someone else", (c) => { lockStep(c, 3).memory[0].access.by = "B"; }, "access.by must be the actor"],
  ["access op unknown", (c) => { lockStep(c, 3).memory[0].access.op = "peek"; }, "access.op must be read or write"],
  ["access value differs", (c) => { lockStep(c, 3).memory[0].access.value = "9"; }, "differs from value"],
  ["access value is a number", (c) => { lockStep(c, 3).memory[0].access.value = 1; }, "access.value must be a non-empty string"],
  ["lost is false", (c) => { lockStep(c, 3).memory[0].access.lost = false; }, "access.lost must be true"],
  ["lost on a read", (c) => { T(c, 1, 0).memory[0].access.lost = true; }, "only allowed with write"],
  ["two accesses in one step", (c) => { lockStep(c, 3).memory.push({ name: "other", type: "int", value: "0", access: { by: "A", op: "read", value: "0" } }); }, "only one memory access"],

  ["duplicate mutex name", (c) => { const m = lockStep(c, 1).mutexes; m.push({ ...m[0] }); }, "duplicate mutex name"],
  ["mutex name empty", (c) => { lockStep(c, 1).mutexes[0].name = ""; }, "mutex 1 needs a name"],
  ["mutex note empty", (c) => { lockStep(c, 1).mutexes[0].note = ""; }, "note must be a non-empty string"],
  ["mutex held by a stranger", (c) => { lockStep(c, 1).mutexes[0].heldBy = "ghost"; }, "heldBy must be null or the name"],
  ["mutex held by a done goroutine", (c) => { lockStep(c, 5).mutexes[0].heldBy = "A"; }, 'heldBy "A" is done'],
  ["mutex disappears", (c) => { lockStep(c, 3).mutexes = []; }, 'mutex "mu" disappeared'],
  ["mutex locked by someone who is not the actor", (c) => { lockStep(c, 1).mutexes[0].heldBy = "B"; }, "but the actor is"],
  ["mutex passed on without an unlock", (c) => { lockStep(c, 2).mutexes[0].heldBy = "B"; }, "without an unlock"],
  ["mutex unlocked by someone else", (c) => { const s = lockStep(c, 4); s.actor = "main"; s.line = 6; }, "unlocked by"],
  ["new mutex starts locked", (c) => { lockStep(c, 0).mutexes[0].heldBy = "main"; }, "must start unlocked"],

  ["lock wait without a mutex", (c) => { gor(c, 0, 2, "B").waitingFor = [{ op: "lock" }]; }, "needs a mutex name"],
  ["lock wait with a channel", (c) => { gor(c, 0, 2, "B").waitingFor = [{ op: "lock", mutex: "mu", channel: "c" }]; }, "needs a mutex, not a channel"],
  ["lock wait for a missing mutex", (c) => { gor(c, 0, 2, "B").waitingFor[0].mutex = "zz"; }, 'mutex "zz" does not exist'],
  ["lock wait for a free mutex", (c) => { lockStep(c, 2).mutexes[0].heldBy = null; }, "but nobody holds it"],
  ["send wait with a mutex", (c) => { gor(c, 0, 2, "B").waitingFor = [{ op: "send", mutex: "mu" }]; }, "needs a channel, not a mutex"],

  ["crash message empty", (c) => { T(c, ...CRASH_LAST).ending.message = []; }, "message must be a non-empty array"],
  ["crash message without the fatal head", (c) => { T(c, ...CRASH_LAST).ending.message = ["oops"]; }, 'must start with "fatal error: "'],
  ["crash with a stranger as actor", (c) => { T(c, ...CRASH_LAST).actor = "ghost"; }, "the actor must be a goroutine"],
  ["crash with a goroutine still alive", (c) => { gor(c, ...CRASH_LAST, "main").state = "ready"; }, "must be stopped or done"],
  ["crash before the last step", (c) => { T(c, 1, 0).ending = { kind: "crash", message: ["fatal error: x"] }; }, "only the last step may have an ending"],
  ["stopped on an ordinary step", (c) => { gor(c, 1, 0, "main").state = "stopped"; }, "stopped is only allowed"],
  ["deadlock header does not fit a lock wait", (c) => { T(c, 2, 3).ending.message[2] = "goroutine 1 [chan receive]:"; }, "but main is blocked on sync.Mutex.Lock"],
];

// ---- A recursive function with open calls and a map of seen pages: one goroutine, so calls instead of lanes. ----
const call = (text, line, state) => ({ text, line, ...(state ? { state } : {}) });
const seen = (value, access) => [{ name: "visited", type: "map[string]bool", value, ...(access ? { access } : {}) }];
const key = (op, k, value) => ({ by: "main", op, key: k, value });
function makeCallsBase() {
  const M = () => call("main()", 10); // a fresh object in every step, so a test can change one step
  const C2 = (line, state) => call('Crawl("/", 2)', line, state);
  const C1 = (line, state) => call('Crawl("/", 1)', line, state);
  const mainG = (state, line) => [G("main", state, line)];
  const st = (line, calls, memory, extra) => S("main", line, mainG(extra?.ending ? "done" : "running", line), memory, undefined, [], { calls, ...extra });
  const steps = [
    st(10, [M(), C2(3, "starts")], seen("map[]")),
    st(4, [M(), C2(4)], seen("map[]", key("read", "/", "false"))),
    st(5, [M(), C2(5)], seen("map[/:true]", key("write", "/", "true"))),
    st(6, [M(), C2(6), C1(3, "starts")], seen("map[/:true]")),
    st(4, [M(), C2(6), C1(4, "returns")], seen("map[/:true]", key("read", "/", "true"))),
    st(7, [M(), C2(7, "returns")], seen("map[/:true]")),
    st(11, [call("main()", 11, "returns")], seen("map[/:true]"), { ending: { kind: "main-returned" } }),
  ];
  return {
    slug: "crawl-demo", title: "Crawl", summary: "A demo.", explanation: "An explanation.", number: 98, taughtOn: "2026-12-14",
    program: Array.from({ length: 12 }, (_, i) => `// line ${i + 1}`).join("\n"),
    tour: { page: "Exercise: Web Crawler", url: "https://go.dev/tour/concurrency/10" },
    rules: ["a"], guaranteed: ["b"], varies: ["c"],
    traces: [{ id: "run", label: "run", note: "A note.", kind: "run", steps }],
  };
}

const callStep = (c, i) => T(c, 0, i);
const callCases = [
  ["a read of a key that is in the map gives its value", (c) => { callStep(c, 4).memory[0].access.value = "true"; }, null],
  ["calls in one step only", (c) => { delete callStep(c, 2).calls; }, `"calls" must be in all steps`],
  ["calls is not an array", (c) => { callStep(c, 2).calls = "main()"; }, `"calls" must be an array`],
  ["calls is empty", (c) => { callStep(c, 2).calls = []; }, `"calls" must not be empty`],
  ["a call is a string", (c) => { callStep(c, 2).calls[0] = "main()"; }, "call 1: must be an object"],
  ["call text empty", (c) => { callStep(c, 2).calls[0].text = ""; }, `"text" must be a non-empty string`],
  ["call line outside the program", (c) => { callStep(c, 2).calls[0].line = 99; }, "outside the program"],
  ["call line is a string", (c) => { callStep(c, 2).calls[0].line = "10"; }, "outside the program"],
  ["call state unknown", (c) => { callStep(c, 2).calls[1].state = "waits"; }, "state must be starts or returns"],
  ["state on a call that is not the innermost", (c) => { callStep(c, 2).calls[0].state = "returns"; }, "only allowed on the last"],
  ["the only call starts", (c) => { const s = callStep(c, 6); s.calls = [call("main()", 11, "starts")]; }, "needs a caller"],
  ["step line differs from the innermost call", (c) => { callStep(c, 2).line = 6; callStep(c, 2).goroutines[0].line = 6; }, "differs from the line of the call"],
  ["a call that starts: step line is its own line", (c) => { const s = callStep(c, 3); s.line = 3; s.goroutines[0].line = 3; }, "the caller of the call that starts"],
  ["a call vanishes without returning", (c) => { callStep(c, 2).calls = [call("main()", 10)]; callStep(c, 2).line = 10; callStep(c, 2).goroutines[0].line = 10; }, "calls do not follow"],
  ["two calls start in one step", (c) => { const s = callStep(c, 3); s.calls.push(call('Crawl("/pkg/", 1)', 3, "starts")); s.calls[2] = call('Crawl("/", 1)', 3); }, "calls do not follow"],
  ["a call goes away after a step that did not return", (c) => { const s = callStep(c, 5); s.calls = [call("main()", 10), call('Crawl("/", 2)', 7)]; s.line = 7; }, "calls do not follow"],
  ["a call is renamed", (c) => { callStep(c, 2).calls[1].text = 'Crawl("/pkg/", 2)'; }, "calls do not follow"],
  ["a new call without starts", (c) => { const s = callStep(c, 3); delete s.calls[2].state; s.line = 3; s.goroutines[0].line = 3; }, 'must have state "starts"'],
  ["a waiting call changes its line", (c) => { callStep(c, 3).calls[0].line = 11; }, "waits for the call below"],
  ["calls in a trace with two goroutines", (c) => { callStep(c, 2).goroutines.push(G("helper", "ready", 8)); }, "never has more than one goroutine"],

  ["access.key is empty", (c) => { callStep(c, 1).memory[0].access.key = ""; }, "access.key must be a non-empty string"],
  ["access.key is a number", (c) => { callStep(c, 1).memory[0].access.key = 5; }, "access.key must be a non-empty string"],
  ["access.key on a plain variable", (c) => { c.traces[0].steps.forEach((s) => { s.memory[0].type = "int"; s.memory[0].value = "0"; }); callStep(c, 1).memory[0].access.value = "0"; }, "access.key is only allowed for a map"],
  ["a map write of another key", (c) => { callStep(c, 2).memory[0].access.key = "/cmd/"; }, 'a map write of key "/cmd/"'],
  ["a map write with the wrong value", (c) => { callStep(c, 2).memory[0].access.value = "false"; }, 'a map write of key "/"'],
  ["a read of a key that is in the map gives another value", (c) => { callStep(c, 4).memory[0].access.value = "false"; }, 'but the map has "true"'],
  ["a read of a key that is not in the map gives true", (c) => { callStep(c, 1).memory[0].access.value = "true"; }, "is not in the map"],
  ["a read of a missing key gives 0", (c) => { callStep(c, 1).memory[0].access.value = "0"; }, null],
  ["a read of a missing key gives an empty string", (c) => { callStep(c, 1).memory[0].access.value = '""'; }, null],
  ["a read of a key that is not in the map gives false", (c) => { callStep(c, 1).memory[0].access.key = "/x/"; }, null],
];

// web-crawler.json has two versions; version 2 uses a WaitGroup. Its first run: main waits in step 9,
// "pkg" starts a goroutine in step 16, "root" is the last one to finish in step 33.
const crawler = JSON.parse(fs.readFileSync(path.join(root, "data", "concepts", "web-crawler.json"), "utf8"));
const vStep = (c, i) => c.versions[1].traces[0].steps[i - 1];
const waitingMain = (c) => vStep(c, 9).goroutines[0];
const versionCases = [
  ["one version only", (c) => { c.versions.pop(); }, "needs 2 to 4 versions"],
  ["versions not a list", (c) => { c.versions = {}; }, "needs 2 to 4 versions"],
  ["content next to versions", (c) => { c.program = "package main"; }, `"program" belongs inside each version`],
  ["duplicate version id", (c) => { c.versions[1].id = c.versions[0].id; }, "duplicate id"],
  ["version without a name", (c) => { delete c.versions[0].name; }, `"name" must be a non-empty string`],
  ["version without a summary", (c) => { c.versions[1].summary = ""; }, `"summary" must be a non-empty string`],
  ["version with a wrong date", (c) => { c.versions[1].date = "15 Dec"; }, `"date" must be a real date`],
  ["version without rules", (c) => { delete c.versions[1].rules; }, `version "at-the-same-time": "rules" must be`],
  ["version without a program", (c) => { delete c.versions[0].program; }, `"program" must be a non-empty string`],
  ["version without traces", (c) => { c.versions[0].traces = []; }, "1 to 3 traces"],
  ["an error in a trace names the version", (c) => { vStep(c, 3).line = 99; }, `version "at-the-same-time": trace "parallel" step 3`],
  ["comparison missing", (c) => { delete c.comparison; }, `"comparison" needs`],
  ["comparison row with one text", (c) => { c.comparison.rows[0].values.pop(); }, "comparison.rows[0] needs"],
  ["comparison without versions", (c) => { Object.assign(c, c.versions[0], { id: undefined, name: undefined, date: undefined, versions: undefined }); }, "only used together with"],
  ["commit is not a hash", (c) => { c.versions[0].learnerCodePath.commit = "HEAD~1"; }, `"learnerCodePath" must be`],
  ["commit is missing", (c) => { delete c.versions[0].learnerCodePath.commit; }, `"learnerCodePath" must be`],
  ["old and current files in one list", (c) => { c.versions[0].learnerCodePath = [c.versions[0].learnerCodePath, "concurrency/webcrawler/main.go"]; }, null],

  ["waitGroups missing in one step", (c) => { delete vStep(c, 5).waitGroups; }, `"waitGroups" must be in all steps`],
  ["waitGroups not a list", (c) => { vStep(c, 5).waitGroups = {}; }, `"waitGroups" must be an array`],
  ["waitGroup without a name", (c) => { delete vStep(c, 5).waitGroups[0].name; }, "waitGroup 1 needs a name"],
  ["two waitGroups with one name", (c) => { vStep(c, 5).waitGroups.push({ name: "wg", count: 0 }); }, "duplicate waitGroup name"],
  ["count below 0", (c) => { vStep(c, 5).waitGroups[0].count = -1; }, "whole number, 0 or more"],
  ["count is text", (c) => { vStep(c, 5).waitGroups[0].count = "2"; }, "whole number, 0 or more"],
  ["count falls by 2", (c) => { vStep(c, 18).waitGroups[0].count = 2; }, "one step can only take off 1"],
  ["waitGroup disappears", (c) => { vStep(c, 20).waitGroups = []; }, "disappeared or moved"],
  ["waits although the count is 0", (c) => { vStep(c, 9).waitGroups[0].count = 0; }, "but its count is 0"],
  ["waits for an unknown waitGroup", (c) => { waitingMain(c).waitingFor[0].waitGroup = "other"; }, `waitGroup "other" does not exist`],
  ["waits without a name", (c) => { delete waitingMain(c).waitingFor[0].waitGroup; }, "needs a waitGroup name"],
  ["waits for a waitGroup and a channel", (c) => { waitingMain(c).waitingFor[0].channel = "c"; }, "needs a waitGroup, not a channel"],
];

let failed = 0;
const report = (ok, name, extra = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "pass" : "FAIL"} ${name}${extra}`);
};

const suites = [
  { label: "channels.json", original, cases, file: "channels.json" },
  { label: "the mutex demo", original: makeBase(), cases: sharedCases, file: "demo.json" },
  { label: "the crawl demo", original: makeCallsBase(), cases: callCases, file: "crawl-demo.json" },
  { label: "web-crawler.json", original: crawler, cases: versionCases, file: "web-crawler.json" },
];
let total = 0;
for (const { label, original: base, cases: list, file } of suites) {
  const clean = run(structuredClone(base), new Map(), file);
  total += 1;
  report(clean.length === 0, `${label} passes`, clean.length ? `: ${clean.join("; ")}` : "");
  for (const [name, change, expected, seed] of list) {
    total += 1;
    const copy = structuredClone(base);
    let errors;
    try {
      change(copy);
      errors = run(copy, seed ? seed() : new Map(), file);
    } catch (e) {
      report(false, name, `: test crashed: ${e.message}`);
      continue;
    }
    if (expected === null) { report(errors.length === 0, name, errors.length ? `: ${errors.slice(0, 3).join(" | ")}` : ""); continue; }
    const hit = errors.some((m) => m.includes(expected));
    report(hit, name, hit ? "" : `: wanted "${expected}", got ${errors.length ? errors.slice(0, 3).join(" | ") : "no errors"}`);
  }
}

console.log(`\n${total - failed} of ${total} passed.`);
process.exit(failed ? 1 : 0);
