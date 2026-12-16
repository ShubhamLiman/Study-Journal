// Checks for data/concepts/*.json. Used by validate-data.js and test-validate-concepts.js.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkDiagram } from "./validate-diagram.js";
import { checkTestContent } from "./validate-tests.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const goDir = path.resolve(root, "..", "LEARN_GO");
const isInt = (n) => Number.isInteger(n);
const isStr = (s) => typeof s === "string" && s.length > 0;
const isObj = (o) => o && typeof o === "object" && !Array.isArray(o);
const isStrList = (a) => Array.isArray(a) && a.length > 0 && a.every(isStr);
const STATES = ["running", "ready", "blocked", "sleeping", "done", "stopped"];
const TIMER_TYPE = "<-chan time.Time"; // from time.Tick or time.After: a timer sends, not a goroutine
const DEADLOCK_HEAD = "fatal error: all goroutines are asleep - deadlock!";
const GOROUTINE_HEAD = /^goroutine 1 \[(chan send|chan receive|select|select \(no cases\)|sync\.Mutex\.Lock|sync\.WaitGroup\.Wait)\]:$/;
const CRASH_HEAD = "fatal error: ";
const OPS = ["send", "receive", "lock", "wait"];

// [{ key, val }] from the text Go prints for a map: "map[/:true /cmd/:true]". The key ends at the last colon.
function mapEntries(text) {
  const m = /^map\[(.*)\]$/s.exec(typeof text === "string" ? text : "");
  if (!m || !m[1]) return [];
  return m[1].split(" ").filter(Boolean).map((part) => {
    const at = part.lastIndexOf(":");
    return at < 0 ? { key: part, val: "" } : { key: part.slice(0, at), val: part.slice(at + 1) };
  });
}
const ABSENT_VALUES = ["false", "0", '""']; // what Go gives for a key that is not in a map

function isRealDate(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

// The Go header word for what main waits on, e.g. "chan send".
function blockKind(waitingFor) {
  if (waitingFor.length > 1) return "select";
  if (waitingFor[0]?.op === "lock") return "sync.Mutex.Lock";
  if (waitingFor[0]?.op === "wait") return "sync.WaitGroup.Wait";
  return waitingFor[0]?.op === "send" ? "chan send" : "chan receive";
}

// Checks one goroutine list against the program and returns false when it is unusable.
function checkGoroutines(s, ctx, err) {
  const gs = s.goroutines;
  if (!Array.isArray(gs) || !gs.length) return err(`"goroutines" must be a non-empty array`), false;
  let usable = true;
  const names = new Set();
  gs.forEach((g, i) => {
    if (!isObj(g) || !isStr(g.name)) { err(`goroutine ${i + 1} needs a name`); usable = false; return; }
    const gn = `goroutine "${g.name}"`;
    if (names.has(g.name)) err(`duplicate goroutine name "${g.name}"`);
    names.add(g.name);
    if (!STATES.includes(g.state)) err(`${gn}: state "${g.state}" is not one of ${STATES.join(", ")}`);
    if (!isInt(g.line) || g.line < 1 || g.line > ctx.lineCount) err(`${gn}: line ${g.line} is outside the program (1..${ctx.lineCount})`);
    if (!isObj(g.vars) || !Object.values(g.vars).every((v) => typeof v === "string")) err(`${gn}: vars must map names to strings`);
    const blocked = g.state === "blocked";
    if (blocked && !Array.isArray(g.waitingFor)) err(`${gn}: waitingFor is required when blocked`);
    else if (!blocked && g.waitingFor !== undefined) err(`${gn}: waitingFor is only allowed when blocked`);
    else if (blocked && !g.waitingFor.length) err(`${gn}: waitingFor must not be empty`);
    else if (blocked) {
      g.waitingFor.forEach((w) => {
        if (!isObj(w) || !OPS.includes(w.op)) err(`${gn}: waitingFor op must be send, receive, lock or wait`);
        else if (w.op === "wait") {
          const wg = Array.isArray(s.waitGroups) ? s.waitGroups.find((x) => x?.name === w.waitGroup) : undefined;
          if (w.channel !== undefined || w.mutex !== undefined) err(`${gn}: waitingFor wait needs a waitGroup, not a channel or a mutex`);
          else if (!isStr(w.waitGroup)) err(`${gn}: waitingFor wait needs a waitGroup name`);
          else if (!wg) err(`${gn}: waitingFor waitGroup "${w.waitGroup}" does not exist in this step`);
          else if (wg.count === 0) err(`${gn}: waits for waitGroup "${w.waitGroup}", but its count is 0`);
        }
        else if (w.op === "lock") {
          const mu = Array.isArray(s.mutexes) ? s.mutexes.find((m) => m?.name === w.mutex) : undefined;
          if (w.channel !== undefined) err(`${gn}: waitingFor lock needs a mutex, not a channel`);
          else if (!isStr(w.mutex)) err(`${gn}: waitingFor lock needs a mutex name`);
          else if (!mu) err(`${gn}: waitingFor mutex "${w.mutex}" does not exist in this step`);
          else if (mu.heldBy === null || mu.heldBy === undefined) err(`${gn}: waits for mutex "${w.mutex}", but nobody holds it`);
        } else if (w.mutex !== undefined) err(`${gn}: waitingFor ${w.op} needs a channel, not a mutex`);
        else if (!s.channels?.some?.((c) => c?.name === w.channel)) err(`${gn}: waitingFor channel "${w.channel}" does not exist in this step`);
      });
    }
    const sleeping = g.state === "sleeping";
    if (sleeping && typeof g.until !== "number") err(`${gn}: until is required when sleeping`);
    else if (!sleeping && g.until !== undefined) err(`${gn}: until is only allowed when sleeping`);
    if (g.state === "stopped" && !["main-returned", "crash"].includes(s.ending?.kind)) err(`${gn}: stopped is only allowed on the main-returned or crash step`);
    if (typeof s.clock === "number" && typeof g.until === "number" && g.until < s.clock) err(`${gn}: until ${g.until} is below the clock ${s.clock}`);
  });
  if (gs[0]?.name !== "main") err(`the first goroutine must be main`);
  const running = gs.filter((g) => g?.state === "running");
  if (running.length > 1) err(`more than one goroutine is running`);
  else if (running.length && running[0].name !== s.actor) err(`running goroutine "${running[0].name}" is not the actor`);
  return usable;
}

function checkChannels(s, err) {
  if (!Array.isArray(s.channels)) return err(`"channels" must be an array`), false;
  const names = new Set();
  s.channels.forEach((c, i) => {
    if (!isObj(c) || !isStr(c.name)) return err(`channel ${i + 1} needs a name`);
    const cn = `channel "${c.name}"`;
    if (names.has(c.name)) err(`duplicate channel name "${c.name}"`);
    names.add(c.name);
    if (!isStr(c.type)) err(`${cn}: type must be a non-empty string`);
    if (!isInt(c.capacity) || c.capacity < 0) err(`${cn}: capacity must be a non-negative integer`);
    if (c.next !== undefined) {
      if (c.type !== TIMER_TYPE) err(`${cn}: next is only allowed on a ${TIMER_TYPE} channel`);
      if (typeof c.next !== "number" || typeof s.clock !== "number") err(`${cn}: next needs a number and a clock`);
      else if (c.next < s.clock) err(`${cn}: next ${c.next} is below the clock ${s.clock}`);
    }
    if (typeof c.closed !== "boolean") err(`${cn}: closed must be true or false`);
    if (!Array.isArray(c.values) || !c.values.every((v) => typeof v === "string")) err(`${cn}: values must be an array of strings`);
    else if (isInt(c.capacity) && c.values.length > c.capacity) err(`${cn}: holds ${c.values.length} values but capacity is ${c.capacity}`);
  });
  return true;
}

// A blocked goroutine must really have to wait, and a sender and a receiver never wait together.
function checkWaiting(s, err) {
  const chan = (name) => s.channels.find((c) => c?.name === name);
  const waiting = s.goroutines.filter((g) => g?.state === "blocked" && Array.isArray(g.waitingFor));
  for (const g of waiting) {
    if (g.waitingFor.length !== 1 || ["lock", "wait"].includes(g.waitingFor[0]?.op)) continue;
    const { op, channel } = g.waitingFor[0] ?? {};
    const c = chan(channel);
    if (!c || !Array.isArray(c.values)) continue;
    if (c.closed) err(`goroutine "${g.name}" is blocked on ${op} ${op === "send" ? "to" : "from"} "${channel}", but it is closed`);
    else if (op === "send" && c.values.length < c.capacity) err(`goroutine "${g.name}" is blocked on send to "${channel}", but it is not full`);
    else if (op === "receive" && c.values.length > 0) err(`goroutine "${g.name}" is blocked on receive from "${channel}", but it is not empty`);
  }
  for (const c of s.channels) {
    const has = (g, op) => g.waitingFor.some((w) => w?.op === op && w.channel === c?.name);
    for (const a of waiting) for (const b of waiting) {
      if (a !== b && has(a, "send") && has(b, "receive")) err(`"${a.name}" waits to send and "${b.name}" waits to receive on "${c.name}": they would have met`);
    }
  }
}

function checkHandoff(s, err) {
  const h = s.handoff;
  if (h === undefined) return;
  if (!isObj(h)) return err(`handoff must be an object`);
  const c = s.channels.find((x) => x?.name === h.channel);
  if (!c) err(`handoff channel "${h.channel}" does not exist`);
  if (typeof h.value !== "string") err(`handoff value must be a string`);
  const find = (n) => s.goroutines.find((g) => g?.name === n);
  const to = find(h.to);
  if (c?.type === TIMER_TYPE) {
    if (h.from !== "timer") err(`handoff on a timer channel must come from "timer"`);
    if (!to || s.actor !== h.to) err(`handoff from a timer: the actor must be the receiver`);
    return;
  }
  const from = find(h.from);
  if (!from || !to) return err(`handoff from and to must be goroutines of this step`);
  if (from === to) err(`handoff from and to must be two different goroutines`);
  if (s.actor !== h.from && s.actor !== h.to) err(`handoff: the actor must be the sender or the receiver`);
  for (const g of [from, to]) if (g.state === "blocked") err(`handoff: "${g.name}" is still blocked afterwards`);
}

function checkEnding(s, last, err) {
  const e = s.ending;
  if (e === undefined) return last ? err(`the last step needs an ending`) : undefined;
  if (!last) return err(`only the last step may have an ending`);
  const main = s.goroutines.find((g) => g?.name === "main");
  if (e?.kind === "main-returned") {
    if (main?.state !== "done") err(`main-returned: main must be done`);
    if (s.actor !== "main") err(`main-returned: the actor must be main`);
  } else if (e?.kind === "deadlock") {
    if (s.actor !== null) err(`deadlock: actor must be null`);
    if (s.line !== null) err(`deadlock: line must be null`);
    if (!s.goroutines.every((g) => g?.state === "blocked" || g?.state === "done")) err(`deadlock: every goroutine must be blocked or done`);
    if (!s.goroutines.some((g) => g?.state === "blocked")) err(`deadlock: at least one goroutine must be blocked`);
    if (main?.state !== "blocked") err(`deadlock: main must be blocked`);
    const msg = e.message;
    if (!Array.isArray(msg) || !msg.every((l) => typeof l === "string")) return err(`deadlock: message must be an array of strings`);
    if (msg[0] !== DEADLOCK_HEAD) err(`deadlock: message[0] must be exactly "${DEADLOCK_HEAD}"`);
    const head = msg.slice(1).map((l) => l.match(GOROUTINE_HEAD)).find(Boolean);
    if (!head) err(`deadlock: message needs a line like "goroutine 1 [chan receive]:"`);
    else if (Array.isArray(main?.waitingFor) && main.waitingFor.length && head[1] !== blockKind(main.waitingFor)) {
      err(`deadlock: message says [${head[1]}] but main is blocked on ${blockKind(main.waitingFor)}`);
    }
  } else if (e?.kind === "crash") {
    const msg = e.message;
    if (!isStrList(msg)) err(`crash: message must be a non-empty array of strings`);
    else if (!msg[0].startsWith(CRASH_HEAD)) err(`crash: message[0] must start with "${CRASH_HEAD}"`);
    if (!s.goroutines.some((g) => g?.name === s.actor)) err(`crash: the actor must be a goroutine`);
    if (!s.goroutines.every((g) => g?.state === "stopped" || g?.state === "done")) err(`crash: every goroutine must be stopped or done`);
  } else {
    err(`ending.kind must be main-returned, deadlock or crash`);
  }
}

// access.key names the key of a map that is read or set.
function checkAccessKey(a, m, mn, err) {
  if (!isStr(a.key)) return err(`${mn}: access.key must be a non-empty string`);
  if (!(isStr(m.type) && m.type.startsWith("map["))) return err(`${mn}: access.key is only allowed for a map`);
  if (!isStr(a.value) || !isStr(m.value)) return; // in the middle of the access, or already reported
  const found = mapEntries(m.value).find((e) => e.key === a.key);
  if (a.op === "write") {
    if (found?.val !== a.value) err(`${mn}: a map write of key "${a.key}" needs "${a.key}:${a.value}" in value "${m.value}"`);
  } else if (a.op === "read") {
    if (found && found.val !== a.value) err(`${mn}: reading key "${a.key}" gives "${a.value}", but the map has "${found.val}"`);
    else if (!found && !ABSENT_VALUES.includes(a.value)) err(`${mn}: key "${a.key}" is not in the map, so a read must give false, 0 or "" (got "${a.value}")`);
  }
}

// Shared variables: shape of one step.
function checkMemory(s, err) {
  const names = new Set();
  let accesses = 0;
  s.memory.forEach((m, i) => {
    if (!isObj(m) || !isStr(m.name)) return err(`memory entry ${i + 1} needs a name`);
    const mn = `memory "${m.name}"`;
    if (names.has(m.name)) err(`duplicate memory name "${m.name}"`);
    names.add(m.name);
    if (!isStr(m.type)) err(`${mn}: type must be a non-empty string`);
    if (!isStr(m.value)) err(`${mn}: value must be a non-empty string`);
    const a = m.access;
    if (a === undefined) return;
    accesses += 1;
    if (!isObj(a)) return err(`${mn}: access must be an object`);
    if (a.by !== s.actor) err(`${mn}: access.by must be the actor`);
    if (!["read", "write"].includes(a.op)) err(`${mn}: access.op must be read or write`);
    // no value: the goroutine is in the middle of the access
    if (a.value === undefined) { /* nothing to compare */ }
    else if (!isStr(a.value)) err(`${mn}: access.value must be a non-empty string when present`);
    else if (isStr(m.type) && m.type.startsWith("map[")) {
      // a map access names ONE key's value, so a write must show up inside the whole map text
      if (a.op === "write" && !(isStr(m.value) && m.value.includes(":" + a.value))) err(`${mn}: a map write of "${a.value}" needs ":${a.value}" in value "${m.value}"`);
    } else if (a.value !== m.value) err(`${mn}: access.value "${a.value}" differs from value "${m.value}"`);
    if (a.key !== undefined) checkAccessKey(a, m, mn, err);
    if (a.clash !== undefined && !isStr(a.clash)) err(`${mn}: access.clash must be a goroutine name`);
    if (a.lost !== undefined && a.lost !== true) err(`${mn}: access.lost must be true when present`);
    else if (a.lost === true && a.op !== "write") err(`${mn}: access.lost is only allowed with write`);
  });
  if (accesses > 1) err(`only one memory access is allowed per step, found ${accesses}`);
}

// access.clash: Go caught a read or write while another goroutine was in the middle of a write.
function checkClash(s, prev, err) {
  for (const m of s.memory) {
    const a = m?.access;
    if (!isObj(a) || a.clash === undefined || !isStr(a.clash)) continue;
    const mn = `memory "${m.name}"`;
    if (a.clash === a.by) err(`${mn}: access.clash must be another goroutine than access.by`);
    else if (!s.goroutines.some((g) => g?.name === a.clash)) err(`${mn}: access.clash "${a.clash}" is not a goroutine in this step`);
    if (s.ending?.kind !== "crash") err(`${mn}: access.clash is only allowed on a crash step`);
    const pa = prev && Array.isArray(prev.memory) ? prev.memory.find((x) => x?.name === m.name)?.access : undefined;
    if (!pa || pa.by !== a.clash || pa.op !== "write" || pa.value !== undefined) {
      err(`${mn}: access.clash "${a.clash}" needs a write by "${a.clash}" without a value in the step before`);
    }
  }
}

// Mutexes: shape of one step.
function checkMutexes(s, err) {
  const names = new Set();
  const ended = ["crash", "main-returned", "deadlock"].includes(s.ending?.kind); // a holder may be stopped or done then
  s.mutexes.forEach((m, i) => {
    if (!isObj(m) || !isStr(m.name)) return err(`mutex ${i + 1} needs a name`);
    const mn = `mutex "${m.name}"`;
    if (names.has(m.name)) err(`duplicate mutex name "${m.name}"`);
    names.add(m.name);
    if (m.note !== undefined && !isStr(m.note)) err(`${mn}: note must be a non-empty string when present`);
    if (m.heldBy === null) return;
    const holder = s.goroutines.find((g) => g?.name === m.heldBy);
    if (!holder) err(`${mn}: heldBy must be null or the name of a goroutine of this step`);
    else if (holder.state === "done" && !ended) err(`${mn}: heldBy "${m.heldBy}" is done`);
  });
}

// WaitGroups: shape of one step.
function checkWaitGroups(s, err) {
  const names = new Set();
  s.waitGroups.forEach((w, i) => {
    if (!isObj(w) || !isStr(w.name)) return err(`waitGroup ${i + 1} needs a name`);
    if (names.has(w.name)) err(`duplicate waitGroup name "${w.name}"`);
    names.add(w.name);
    if (!isInt(w.count) || w.count < 0) err(`waitGroup "${w.name}": count must be a whole number, 0 or more`);
  });
}

// Rules that compare a step with the one before it.
function checkChange(s, prev, err) {
  const pg = prev.goroutines;
  const sg = s.goroutines;
  pg.forEach((g, i) => {
    const now = sg[i];
    if (!sg.some((x) => x?.name === g?.name)) return err(`goroutine "${g?.name}" disappeared`);
    if (now?.name !== g?.name) return err(`goroutine order changed at position ${i + 1}`);
    if (g.state === "done" && now.state !== "done") err(`goroutine "${g.name}" was done and is ${now.state} again`);
  });
  for (const pc of prev.channels) {
    const c = s.channels.find((x) => x?.name === pc?.name);
    if (!c) err(`channel "${pc?.name}" disappeared`);
    else {
      if (c.capacity !== pc.capacity) err(`channel "${c.name}": capacity changed`);
      if (pc.closed && !c.closed) err(`channel "${c.name}" was closed and is open again`);
    }
  }
  if (Array.isArray(prev.output) && Array.isArray(s.output)) {
    if (s.output.length < prev.output.length || !prev.output.every((l, i) => l === s.output[i])) err(`output must only grow`);
  }
  if (typeof s.clock === "number" && typeof prev.clock === "number" && s.clock < prev.clock) err(`clock went down`);
}

// Memory and mutexes against the step before. Only called when both steps have the list.
function checkSharedChange(s, prev, err) {
  if (Array.isArray(prev.memory) && Array.isArray(s.memory)) {
    prev.memory.forEach((pm, i) => {
      const m = s.memory[i];
      if (!s.memory.some((x) => x?.name === pm?.name)) return err(`memory "${pm?.name}" disappeared`);
      if (m?.name !== pm?.name) return err(`memory order changed at position ${i + 1}`);
      // only a write that names its value (not one still in the middle) may change the value
      if (m.value !== pm.value && !(m.access?.op === "write" && typeof m.access.value === "string")) err(`memory "${m.name}": value changed from "${pm.value}" to "${m.value}" without a write`);
    });
  }
  if (Array.isArray(prev.waitGroups) && Array.isArray(s.waitGroups)) {
    prev.waitGroups.forEach((pw, i) => {
      const w = s.waitGroups[i];
      if (w?.name !== pw?.name) return err(`waitGroup "${pw?.name}" disappeared or moved`);
      // Done takes off exactly one; wg.Go and Done are the work of the actor
      if (w.count < pw.count - 1) err(`waitGroup "${w.name}": the count fell from ${pw.count} to ${w.count}, but one step can only take off 1`);
      if (w.count !== pw.count && s.actor === null) err(`waitGroup "${w.name}": the count changed, but nobody acted`);
    });
  }
  if (Array.isArray(prev.mutexes) && Array.isArray(s.mutexes)) {
    prev.mutexes.forEach((pm, i) => {
      const m = s.mutexes[i];
      if (!s.mutexes.some((x) => x?.name === pm?.name)) return err(`mutex "${pm?.name}" disappeared`);
      if (m?.name !== pm?.name) return err(`mutex order changed at position ${i + 1}`);
      if (m.heldBy === pm.heldBy) return;
      if (pm.heldBy === null && m.heldBy !== s.actor) err(`mutex "${m.name}": locked by "${m.heldBy}", but the actor is "${s.actor}"`);
      else if (pm.heldBy !== null && m.heldBy !== null) err(`mutex "${m.name}": passed from "${pm.heldBy}" to "${m.heldBy}" without an unlock`);
      else if (pm.heldBy !== null && pm.heldBy !== s.actor) err(`mutex "${m.name}": unlocked by "${s.actor}", but "${pm.heldBy}" holds it`);
    });
    s.mutexes.forEach((m, i) => {
      if (i >= prev.mutexes.length && m?.heldBy !== null) err(`mutex "${m?.name}": a new mutex must start unlocked`);
    });
  }
}

// Open calls: which call runs, how the list changes from one step to the next.
function checkCalls(s, prev, ctx, err) {
  const calls = s.calls;
  if (!Array.isArray(calls)) return err(`"calls" must be an array`);
  if (!calls.length) return err(`"calls" must not be empty`);
  let usable = true;
  calls.forEach((c, k) => {
    const ct = `call ${k + 1}`;
    if (!isObj(c)) { err(`${ct}: must be an object`); usable = false; return; }
    if (!isStr(c.text)) { err(`${ct}: "text" must be a non-empty string`); usable = false; }
    if (!isInt(c.line) || c.line < 1 || c.line > ctx.lineCount) { err(`${ct}: line ${c.line} is outside the program (1..${ctx.lineCount})`); usable = false; }
    if (c.state !== undefined) {
      if (k !== calls.length - 1) err(`${ct}: state is only allowed on the last (innermost) call`);
      else if (!["starts", "returns"].includes(c.state)) err(`${ct}: state must be starts or returns`);
    }
  });
  if (!usable) return;
  const inner = calls[calls.length - 1];
  const starts = inner.state === "starts";
  if (starts && calls.length < 2) return err(`call ${calls.length}: a call that starts needs a caller before it`);
  // the step runs a line of the innermost call; a call that has only started has not run one, so the caller ran it
  const owner = starts ? calls[calls.length - 2] : inner;
  if (isInt(s.line) && s.line !== owner.line) {
    err(`line ${s.line} differs from the line of the call "${owner.text}" (${owner.line})${starts ? ", the caller of the call that starts" : ""}`);
  }
  if (!prev || !Array.isArray(prev.calls) || !prev.calls.length || !prev.calls.every((c) => isObj(c) && isStr(c.text))) return;
  const before = prev.calls.slice(0, prev.calls[prev.calls.length - 1].state === "returns" ? -1 : undefined);
  const same = before.every((c, k) => calls[k]?.text === c.text);
  if (!same || calls.length < before.length || calls.length > before.length + 1) {
    return err(`calls do not follow from the step before: expected ${before.length ? before.map((c) => c.text).join(" > ") : "no calls"}, optionally followed by one new call that starts`);
  }
  if (calls.length === before.length + 1 && !starts) err(`call ${calls.length}: a new call must have state "starts"`);
  // a call that waits for the one below runs no line, so its line stays
  before.forEach((c, k) => {
    if (k < before.length - 1 && k < calls.length - 1 && calls[k].line !== c.line) err(`call ${k + 1} "${c.text}": waits for the call below, so its line cannot change (${c.line} to ${calls[k].line})`);
  });
}

function checkStep(s, i, steps, ctx, err) {
  const last = i === steps.length - 1;
  if (!isObj(s)) return err(`step must be an object`);
  // The player reserves two lines for it; a longer sentence would push the drawing down.
  if (!isStr(s.explain) || s.explain.length > 110) err(`explain must be 1 to 110 characters`);
  if (!Array.isArray(s.output) || !s.output.every((l) => typeof l === "string")) err(`output must be an array of strings`);
  if ((s.clock !== undefined) !== ctx.hasClock) err(`clock must be in all steps of a trace or in none`);
  if (s.clock !== undefined && (typeof s.clock !== "number" || !Number.isFinite(s.clock))) err(`clock must be a number`);

  const channelsOk = checkChannels(s, err);
  // memory, mutexes and waitGroups: in all steps of a trace or in none
  const listsOk = {};
  for (const f of ["memory", "mutexes", "waitGroups"]) {
    if (s[f] !== undefined && !Array.isArray(s[f])) { err(`"${f}" must be an array`); listsOk[f] = false; }
    else if (ctx[f] && s[f] === undefined) { err(`"${f}" must be in all steps of a trace or in none`); listsOk[f] = false; }
    else listsOk[f] = s[f] !== undefined;
  }
  if (listsOk.memory) checkMemory(s, err);
  const callsPresent = s.calls !== undefined;
  if (ctx.calls && !callsPresent) err(`"calls" must be in all steps of a trace or in none`);
  const goroutinesOk = channelsOk && checkGoroutines(s, ctx, err);
  if (!goroutinesOk) return;
  if (callsPresent) {
    if (s.goroutines.length > 1) err(`calls are only allowed in a trace that never has more than one goroutine`);
    checkCalls(s, steps[i - 1], ctx, err);
  }
  if (listsOk.mutexes) checkMutexes(s, err);
  if (listsOk.waitGroups) checkWaitGroups(s, err);
  if (listsOk.memory) checkClash(s, steps[i - 1], err);

  const actor = s.goroutines.find((g) => g?.name === s.actor);
  if (s.actor === null) {
    if (s.ending?.kind !== "deadlock") err(`actor is null but this is not a deadlock step`);
  } else if (!actor) {
    err(`actor "${s.actor}" is not a goroutine in this step`);
  } else if (!isInt(s.line) || s.line < 1 || s.line > ctx.lineCount) {
    err(`line ${s.line} is outside the program (1..${ctx.lineCount})`);
  } else if (s.line !== actor.line) {
    err(`line ${s.line} differs from the line of "${actor.name}" (${actor.line})`);
  }
  if (!last && s.goroutines[0]?.name === "main" && s.goroutines[0].state === "done") err(`main is done before the last step`);

  checkWaiting(s, err);
  checkHandoff(s, err);
  checkEnding(s, last, err);
  const prev = steps[i - 1];
  if (prev && Array.isArray(prev.goroutines) && Array.isArray(prev.channels)) checkChange(s, prev, err);
  if (prev) checkSharedChange(s, prev, err);
  else if (listsOk.mutexes) s.mutexes.forEach((m) => { if (isObj(m) && m.heldBy !== null) err(`mutex "${m.name}": a new mutex must start unlocked`); });
}

function checkTrace(t, ti, concept, ids, errors) {
  const tn = `trace "${t?.id ?? ti}"`;
  const err = (m) => errors.push(`${tn}: ${m}`);
  if (!isObj(t)) return err(`must be an object`);
  if (!isStr(t.id)) err(`needs an id`);
  else if (ids.has(t.id)) err(`duplicate trace id`);
  ids.add(t.id);
  if (!isStr(t.label)) err(`needs a label`);
  if (!isStr(t.note)) err(`needs a note`);
  if (!["run", "wrong"].includes(t.kind)) err(`kind must be run or wrong`);
  if (t.program !== undefined && !isStr(t.program)) err(`program must be a non-empty string`);
  if (!Array.isArray(t.steps) || !t.steps.length) return err(`needs at least one step`);
  const program = isStr(t.program) ? t.program : concept.program;
  const ctx = {
    lineCount: isStr(program) ? program.split("\n").length : 0,
    hasClock: t.steps[0]?.clock !== undefined,
    memory: t.steps.some((s) => s?.memory !== undefined),
    mutexes: t.steps.some((s) => s?.mutexes !== undefined),
    waitGroups: t.steps.some((s) => s?.waitGroups !== undefined),
    calls: t.steps.some((s) => s?.calls !== undefined),
  };
  t.steps.forEach((s, i) => checkStep(s, i, t.steps, ctx, (m) => errors.push(`${tn} step ${i + 1}: ${m}`)));
}

// What one version of a concept needs; a concept without versions has it at the top level.
const CONTENT = ["explanation", "diagram", "rules", "rust", "guaranteed", "varies", "program", "traces", "learnerCodePath"];

// What every page has, whatever its player shows.
function checkIdea(c, err) {
  if (!isStr(c.explanation)) err(`"explanation" must be a non-empty string`);
  if (c.rust !== undefined && !isStr(c.rust)) err(`"rust" must be a non-empty string when present`);
  if (c.diagram !== undefined) checkDiagram(c.diagram, err);
  if (!isStrList(c.rules)) err(`"rules" must be a non-empty array of strings`);
}

function checkContent(c, err, errors, warnings, where) {
  checkIdea(c, err);
  if (!isStr(c.program)) err(`"program" must be a non-empty string`);
  for (const f of ["guaranteed", "varies"]) {
    if (!isStrList(c[f])) err(`"${f}" must be a non-empty array of strings`);
  }
  if (!Array.isArray(c.traces) || c.traces.length < 1 || c.traces.length > 3) err(`"traces" needs 1 to 3 traces`);
  else {
    const ids = new Set();
    const mine = [];
    c.traces.forEach((t, ti) => checkTrace(t, ti, c, ids, mine));
    errors.push(...mine.map((m) => where + m));
  }
  checkLearnerCode(c, err, warnings, where);
}

// optional: the learner may have read a program without saving a file. { path, commit } is an older state of a file.
function checkLearnerCode(c, err, warnings, where) {
  if (c.learnerCodePath === undefined) return;
  const paths = Array.isArray(c.learnerCodePath) ? c.learnerCodePath : [c.learnerCodePath];
  const old = (p) => isObj(p) && isStr(p.path) && typeof p.commit === "string" && /^[0-9a-f]{7,40}$/.test(p.commit);
  if (!paths.length || !paths.every((p) => isStr(p) || old(p))) return err(`"learnerCodePath" must be a path, { path, commit } or a non-empty array of them`);
  for (const p of paths) {
    const file = isStr(p) ? p : p.path;
    if (!fs.existsSync(path.resolve(goDir, file))) warnings.push(`${where}learnerCodePath "${file}" not found in ../LEARN_GO`);
  }
}

// Two or more versions of the learner's program on one page, oldest first, and a table that compares them.
function checkVersions(c, errors, warnings) {
  const err = (m) => errors.push(m);
  for (const f of CONTENT) if (c[f] !== undefined) err(`"${f}" belongs inside each version, not next to "versions"`);
  if (!Array.isArray(c.versions) || c.versions.length < 2 || c.versions.length > 4) return err(`"versions" needs 2 to 4 versions`);
  const ids = new Set();
  c.versions.forEach((v, i) => {
    const where = `version "${v?.id ?? i + 1}": `;
    const verr = (m) => err(where + m);
    if (!isObj(v)) return verr("must be an object");
    for (const f of ["id", "name", "summary"]) if (!isStr(v[f])) verr(`"${f}" must be a non-empty string`);
    if (ids.has(v.id)) verr("duplicate id");
    ids.add(v.id);
    if (!isRealDate(v.date)) verr(`"date" must be a real date (YYYY-MM-DD)`);
    checkContent(v, verr, errors, warnings, where);
  });
  const rows = c.comparison?.rows;
  if (!isObj(c.comparison) || !Array.isArray(rows) || !rows.length) return err(`"comparison" needs a non-empty array "rows"`);
  if (c.comparison.summary !== undefined && !isStr(c.comparison.summary)) err("comparison.summary must be a non-empty string when present");
  rows.forEach((r, i) => {
    if (!isObj(r) || !isStr(r.label) || !isStrList(r.values) || r.values.length !== c.versions.length) err(`comparison.rows[${i}] needs a label and one text per version`);
  });
}

// `seenNumbers` (number -> file) lets the caller catch a number used by two concept files.
export function checkConcept(c, fileName, errors, warnings, seenNumbers = new Map()) {
  const err = (m) => errors.push(m);
  for (const f of ["slug", "title", "summary"]) {
    if (!isStr(c[f])) err(`"${f}" must be a non-empty string`);
  }
  if (c.slug !== path.basename(fileName, ".json")) err(`slug "${c.slug}" does not match file name`);
  if (!isInt(c.number) || c.number < 1) err(`"number" must be a positive integer`);
  else if (seenNumbers.has(c.number)) err(`number ${c.number} is already used by ${seenNumbers.get(c.number)}`);
  else seenNumbers.set(c.number, fileName);
  if (!isRealDate(c.taughtOn)) err(`"taughtOn" must be a real date (YYYY-MM-DD)`);
  if (c.kind !== undefined && c.kind !== "test") err(`"kind" must be "test" when present`);
  // a page about tests (Learn Go with Tests) has rounds of "go test" runs instead of goroutine traces
  if (c.kind === "test") {
    checkIdea(c, err);
    checkTestContent(c, err);
    return checkLearnerCode(c, err, warnings, "");
  }
  if (!isObj(c.tour) || !isStr(c.tour.page) || !isStr(c.tour.url)) err(`"tour" needs page and url`);
  else if (!c.tour.url.startsWith("https://go.dev/tour/")) err(`tour.url must start with https://go.dev/tour/`);
  if (c.versions !== undefined) checkVersions(c, errors, warnings);
  else {
    if (c.comparison !== undefined) err(`"comparison" is only used together with "versions"`);
    checkContent(c, err, errors, warnings, "");
  }
}
