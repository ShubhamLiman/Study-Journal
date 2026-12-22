// Checks the pure functions of the Notes pages: client/src/cardSchedule.js (when a flashcard comes back)
// and client/src/notesModel.js (what the pages show). Usage: node scripts/test-notes.js
import {
  SIZES, STEPS, addDays, answer, countCards, currentKey, dailySet, goBack, isDue, markCard,
  readLog, sessionResult, shuffle, startSession, statusOf, today, upcoming,
} from "../client/src/cardSchedule.js";
import { buildNotes, byDay, mistakeDay, mistakesByTopic, relatedPages, searchTopics, words } from "../client/src/notesModel.js";
import { loadTracking } from "../server/tracking.js";

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
};
const same = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `${JSON.stringify(got)}`);
const DAY = "2026-12-22";
const entry = (mark, box, due, at = null) => ({ mark, box, at, due });

// ---- readLog ----
for (const junk of [undefined, null, 5, "x", [], [1, 2], true]) same(`readLog of ${JSON.stringify(junk)}`, readLog(junk, junk, DAY), {});
same("readLog drops bad entries", readLog({
  a: null, b: 3, c: "known", d: { mark: "maybe", due: DAY }, e: { mark: "known" }, f: { mark: "known", due: "soon" },
}, {}, DAY), {});
same("readLog keeps a good entry", readLog({ a: entry("known", 2, "2026-12-30", DAY) }, {}, DAY), { a: entry("known", 2, "2026-12-30", DAY) });
const limits = readLog({
  hi: entry("known", 99, DAY), lo: entry("known", -3, DAY), frac: entry("known", 2.5, DAY), at: entry("again", 0, DAY, "junk"),
}, null, DAY);
same("readLog limits the box", [limits.hi.box, limits.lo.box, limits.frac.box], [STEPS.length - 1, 0, 0]);
check("readLog drops a bad answer day", limits.at.at === null);
const old = readLog({}, { a: "known", b: "again", c: "nonsense" }, DAY);
same("old marks are due now", old, { a: entry("known", 1, DAY), b: entry("again", 0, DAY) });
check("new entry wins over the old mark", readLog({ a: entry("known", 3, "2027-01-01") }, { a: "again" }, DAY).a.box === 3);

// ---- dates ----
same("addDays over a month end", addDays("2026-11-30", 1), "2026-12-01");
same("addDays over a year end", addDays("2026-12-31", 1), "2027-01-01");
same("addDays 35 days", addDays("2026-12-22", 35), "2027-01-26");
same("addDays leap day", [addDays("2028-02-28", 1), addDays("2028-02-28", 2), addDays("2027-02-28", 1)], ["2028-02-29", "2028-03-01", "2027-03-01"]);
same("addDays backwards", addDays("2027-01-01", -1), "2026-12-31");
check("today is a day", /^\d{4}-\d{2}-\d{2}$/.test(today()));
same("sizes", SIZES, [10, 20, 40]);

// ---- answer ----
same("again", answer(entry("known", 4, DAY), "again", { day: DAY }), entry("again", 0, DAY, DAY));
same("new card known", answer(undefined, "known", { day: DAY }), entry("known", 1, "2026-12-23", DAY));
let e;
const gaps = [];
let day = DAY;
for (let i = 0; i < 7; i++) {
  e = answer(e, "known", { day });
  gaps.push((Date.parse(e.due) - Date.parse(day)) / 864e5);
  day = e.due;
}
same("intervals 1, 3, 7, 16, 35 and no further", gaps, [1, 3, 7, 16, 35, 35, 35]);
check("box stops at 5", e.box === 5);
same("early practice keeps the box", answer(entry("known", 3, "2026-12-27"), "known", { day: DAY }), entry("known", 3, "2026-12-29", DAY));
same("overdue card moves up one box", answer(entry("known", 2, "2026-12-01"), "known", { day: DAY }).box, 3);
same("missed then known gives tomorrow", answer(entry("known", 4, DAY), "known", { missed: true, day: DAY }), entry("known", 1, "2026-12-23", DAY));
same("known after an again starts at box 1", answer(entry("again", 0, DAY), "known", { day: DAY }).box, 1);

// ---- counting ----
const card = (key, learned = DAY) => ({ key, topic: { learned } });
const cards = [card("k"), card("a"), card("n"), card("later")];
const log = { k: entry("known", 1, DAY, DAY), a: entry("again", 0, "2026-12-20"), later: entry("known", 2, "2026-12-25"), gone: entry("again", 0, DAY) };
same("countCards", countCards(cards, log, DAY), { total: 4, known: 2, again: 1, new: 1, due: 2, today: 1 });
check("statusOf and isDue", statusOf(log, "n") === "new" && !isDue(log, "n", DAY) && !isDue(log, "later", DAY) && isDue(log, "a", DAY));
const items = Array.from({ length: 30 }, (_, i) => i);
const mixed = shuffle(items);
check("shuffle keeps the items", [...mixed].sort((a, b) => a - b).join() === items.join() && items[0] === 0 && mixed !== items);

// ---- dailySet ----
const pile = (due, fresh) => {
  const l = {};
  const c = [];
  for (let i = 0; i < due; i++) { c.push(card(`d${i}`)); l[`d${i}`] = entry("known", 1, addDays(DAY, -i)); }
  for (let i = 0; i < fresh; i++) c.push(card(`f${i}`, addDays(DAY, -i)));
  return [c, l];
};
const quota = (due, fresh, size) => { const [c, l] = pile(due, fresh); const s = dailySet(c, l, DAY, size); return [s.due.length, s.fresh.length]; };
same("many due: a quarter is still new", quota(100, 100, 20), [15, 5]);
same("quarter is rounded up", quota(100, 100, 10), [7, 3]);
same("none due", quota(0, 100, 20), [0, 20]);
same("few due", quota(4, 100, 20), [4, 16]);
same("few new", quota(100, 2, 20), [18, 2]);
same("no new", quota(100, 0, 20), [20, 0]);
same("size bigger than the pile", quota(3, 4, 40), [3, 4]);
same("nothing at all", quota(0, 0, 20), [0, 0]);
const [pc, pl] = pile(10, 10);
pl.d3 = entry("again", 0, DAY);
const set = dailySet(pc, pl, DAY, 40);
const keys = [...set.due, ...set.fresh].map((c) => c.key);
check("no duplicates", new Set(keys).size === keys.length && keys.length === 20);
same("Again first, then longest overdue", set.due.slice(0, 3).map((c) => c.key), ["d3", "d9", "d8"]);
same("new cards come from the latest topics", dailySet(pc, pl, DAY, 40).fresh.slice(0, 2).map((c) => c.key), ["f0", "f1"]);
check("a card not yet due is left out", dailySet(cards, log, DAY, 20).due.every((c) => c.key !== "later"));

// ---- upcoming ----
const up = upcoming(cards, log, DAY);
same("upcoming days", [up.length, up[0].day, up[6].day], [7, DAY, "2026-12-28"]);
same("upcoming counts", up.map((d) => d.n), [2, 0, 0, 1, 0, 0, 0]);

// ---- sessions ----
const run = (s, m) => markCard(s, m, DAY);
const start = startSession(["a", "b", "c"], {});
let r = run(start, "again");
same("again goes to the end once", r.session.queue, ["a", "b", "c", "a"]);
check("start is not changed", start.queue.length === 3 && start.pos === 0 && currentKey(start) === "a");
same("again entry", r.entry, entry("again", 0, DAY, DAY));
let s = run(run(r.session, "known").session, "known").session;
check("the missed card comes back", currentKey(s) === "a");
r = run(s, "again");
same("again twice queues it once more, once", r.session.queue, ["a", "b", "c", "a", "a"]);
r = run(r.session, "known");
same("known after a miss gives tomorrow", r.entry, entry("known", 1, "2026-12-23", DAY));
check("session ends", currentKey(r.session) === null && run(r.session, "known") === null);
same("result", sessionResult(r.session), { size: 3, done: 3, right: 2, missed: ["a"] });

// back and correct: again -> known
s = run(start, "again").session;
s = goBack(s);
check("goBack", currentKey(s) === "a" && s.pos === 0);
check("goBack at the first card stays", goBack(s) === s);
r = run(s, "known");
same("correcting Again leaves no copy", r.session.queue, ["a", "b", "c"]);
same("correcting Again counts as first time right", [r.entry, r.session.first.a], [entry("known", 1, "2026-12-23", DAY), "known"]);
// known -> again
s = goBack(run(start, "known").session);
r = run(s, "again");
same("correcting Got it queues once", r.session.queue, ["a", "b", "c", "a"]);
same("correcting Got it entry", [r.entry, r.session.first.a], [entry("again", 0, DAY, DAY), "again"]);
r = run(goBack(r.session), "again");
same("marking Again again keeps one copy", r.session.queue, ["a", "b", "c", "a"]);
// a corrected mark is not counted twice
const had = { a: entry("known", 2, DAY) };
s = run(startSession(["a"], had), "known").session;
same("corrected Got it keeps one step", run(goBack(s), "known").entry.box, 3);
const half = run(run(startSession(["a", "b", "c"], {}), "again").session, "known").session;
same("result half way", sessionResult(half), { size: 3, done: 1, right: 1, missed: ["a"] });
check("empty session", currentKey(startSession([], {})) === null);

// ---- buildNotes ----
for (const junk of [undefined, null, {}, { topics: 4, groups: "x" }]) same(`buildNotes of ${JSON.stringify(junk)}`, buildNotes(junk), { asOf: null, groups: [], topics: [], cards: [] });
const bare = buildNotes({
  groups: [null, { id: "go", name: "Go" }, { id: "empty", name: "Empty" }],
  topics: [null, { title: "no id" }, { id: "t", g: "go", title: "Bare" }, { id: "u", g: "zzz", cards: [null, {}, { q: "Why?" }] }],
});
same("topics without an id are dropped", bare.topics.map((t) => t.id), ["t", "u"]);
check("missing lists become empty", ["points", "code", "errors", "watch", "cards"].every((k) => Array.isArray(bare.topics[0][k])));
same("subject names", bare.topics.map((t) => t.subject), ["Go", "zzz"]);
same("empty groups are dropped", bare.groups.map((g) => g.id), ["go"]);
check("cards get a key and a topic", bare.cards.length === 1 && bare.cards[0].key.startsWith("u:") && bare.cards[0].topic === bare.topics[1]);
const dated = buildNotes({ topics: [{ id: "a", learned: "2026-12-01" }, { id: "b" }, { id: "c", learned: "2026-12-05" }, { id: "d", learned: "2026-12-05" }] });
same("byDay newest first", byDay(dated.topics).map((d) => [d.day, d.topics.map((t) => t.id)]), [["2026-12-05", ["d", "c"]], ["2026-12-01", ["a"]], ["", ["b"]]]);

// ---- search ----
const searchable = buildNotes({
  topics: [
    { id: "chan", title: "Channels", learned: "2026-12-01", points: ["A **send** waits for a `receive`."], watch: ["Forgot to close the channel (3 Dec)"], code: [{ caption: "buffered", src: "ch := make(chan int, 2)\nch <- 1" }] },
    { id: "slice", title: "Slices", learned: "2026-12-05", points: ["append(s, x) returns a slice", "a channel of slices"], cards: [{ q: "What is `len`?", a: "The count" }] },
  ],
}).topics;
const found = (q) => searchTopics(searchable, q).map((x) => x.topic.id);
same("search: empty", [found(""), found("   ")], [[], []]);
same("search: any case", found("CHANNELS"), ["chan"]);
same("search: a title match comes first", found("channel"), ["chan", "slice"]);
same("search: several words in one place", found("waits send"), ["chan"]);
same("search: words spread over a topic", [found("buffered receive"), searchTopics(searchable, "buffered receive")[0].hits], [["chan"], []]);
same("search: markdown is ignored", [found("a send waits for a receive"), found("`len`"), found("**send**")], [["chan"], ["slice"], ["chan"]]);
same("search: regex characters", [found("append(s,"), found("(s"), found("[").length, found(".*").length], [["slice"], ["slice"], 0, 0]);
same("search: a line of code", searchTopics(searchable, "make(chan")[0].hits, [{ kind: "code", text: "ch := make(chan int, 2)" }]);
check("search: no more than max hits", searchTopics(searchable, "a", 1).every((x) => x.hits.length <= 1 && x.count >= x.hits.length));
same("words", words("  A `B` **c** "), ["a", "b", "c"]);

// ---- mistakes ----
same("mistakeDay", mistakeDay("wrong index (3 Dec)", "2026-12-01"), "2026-12-03");
same("mistakeDay over a year end", mistakeDay("again (4 Jan)", "2026-12-28"), "2027-01-04");
same("mistakeDay takes the last date", mistakeDay("(1 Dec) and again (9 dec)", "2026-12-01"), "2026-12-09");
same("mistakeDay without a date", [mistakeDay("no date here", "2026-12-01"), mistakeDay("(3 Dec)", undefined), mistakeDay("12 Decimals", "2026-12-01")], [null, null, null]);
const wrong = buildNotes({
  topics: [
    { id: "old", learned: "2026-12-01", watch: ["slip (2 Dec)"] },
    { id: "none", learned: "2026-12-20" },
    { id: "late", learned: "2026-11-01", watch: ["slip", "later slip (21 Dec)"] },
    { id: "nodate", learned: "2026-12-10", watch: ["slip"] },
  ],
}).topics;
same("mistakesByTopic order", mistakesByTopic(wrong).map((m) => [m.topic.id, m.day]), [["late", "2026-12-21"], ["nodate", "2026-12-10"], ["old", "2026-12-02"]]);

// ---- related pages ----
const problems = [{ slug: "two-sum", title: "Two Sum" }, { slug: "sum", title: "Three Sum" }];
const concepts = [
  { slug: "g", title: "Goroutines", tour: { page: "1" } },
  { slug: "s", title: "Select", tour: { page: "5 and 6" } },
  { slug: "m", title: "Mutex", tour: { page: "9" } },
  { slug: "d", title: "DI", chapter: { page: "Dependency Injection" } },
  { slug: "a", title: "Arrays", chapter: { page: "Arrays and slices" } },
];
const slugs = (topic) => relatedPages(topic, problems, concepts).map((p) => p.slug);
same("related: dsa title", slugs({ g: "dsa", title: "Two Sum with a map" }), ["two-sum"]);
same("related: tour page", slugs({ g: "go", ref: "A Tour of Go, concurrency 1" }), ["g"]);
same("related: tour range", slugs({ g: "go", ref: "A Tour of Go, concurrency 5-9" }), ["s", "m"]);
same("related: tour en dash", slugs({ g: "go", ref: "A Tour of Go, concurrency 1–5" }), ["g", "s"]);
same("related: book chapter", slugs({ g: "go", ref: "Learn Go with Tests: Dependency Injection" }), ["d"]);
same("related: chapter with &", slugs({ g: "go", ref: "Learn Go with Tests: Arrays & slices" }), ["a"]);
same("related: other subjects and missing lists", [slugs({ g: "rust", ref: "A Tour of Go, concurrency 1" }), relatedPages({ g: "go" }, undefined, null)], [[], []]);

// ---- the real notes, when the file is next to the site ----
let real = null;
try {
  real = loadTracking("notes").data;
} catch (err) {
  if (err.status !== 404) check("study-notes.html can be read", false, err.message);
  else console.log("skip study-notes.html is not there");
}
if (real) {
  const n = buildNotes(real);
  console.log(`     ${n.topics.length} topics, ${n.cards.length} cards`);
  const dup = n.cards.map((c) => c.key).filter((k, i, all) => all.indexOf(k) !== i);
  check("card keys are unique", !dup.length, dup.join(", "));
  check("topic ids are unique", new Set(n.topics.map((t) => t.id)).size === n.topics.length);
  const lost = n.topics.filter((t) => !searchTopics(n.topics, t.title).some((x) => x.topic === t)).map((t) => t.id);
  check("every topic is found by its title", !lost.length, lost.join(", "));
  check("every topic has a known group", n.topics.every((t) => n.groups.some((g) => g.id === t.g)));
  check("every card has an answer", n.cards.every((c) => typeof c.a === "string" && c.a));
}

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
