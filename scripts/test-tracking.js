// Checks server/tracking.js, which reads the DATA block of the tutor's two dashboards for the
// Progress and Notes pages. Usage: node scripts/test-tracking.js
import { extractData, loadTracking } from "../server/tracking.js";

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
};
const throwsWith = (name, fn, text) => {
  try {
    fn();
    check(name, false, "no error");
  } catch (err) {
    check(name, err.message.includes(text), err.message);
  }
};

const page = (block, after = "\n(function () { document.title = DATA.asOf; })();") =>
  `<html><body><script>\n/* the data */\n${block}\n${after}\n</script></body></html>`;

// a plain block, the way both dashboards write it: unquoted keys, comments, trailing commas
const plain = extractData(page(`const DATA = {
  asOf: "2026-12-21", // a comment
  /* a block comment */
  topics: [ { id: "a", n: 1, }, ],
};`));
check("plain block", plain.asOf === "2026-12-21" && plain.topics[0].n === 1);

// a code example (template literal) with lines that are exactly "};" must not end the block early
const code = extractData(page(`const DATA = {
  topics: [
    { id: "rust", code: [ { src: \`let b = Book {
    pages: 1,
};
println!("x");\` } ] },
    { id: "go", code: [ { src: \`type T struct {
};\` } ] }
  ]
};`));
check("\"};\" inside code examples", code.topics.length === 2 && code.topics[0].code[0].src.endsWith('println!("x");'),
  JSON.stringify(code.topics.map((t) => t.id)));
check("code keeps its line breaks", code.topics[0].code[0].src.split("\n").length === 4);

// the value is plain data: JSON-safe, with no functions or prototypes from the evaluation
const json = extractData(page(`const DATA = { when: "x", list: [1, 2], nested: { a: null } };`));
check("plain JSON data", JSON.stringify(json) === '{"when":"x","list":[1,2],"nested":{"a":null}}');

// "};" inside a string or a comment does not end the block either
const inText = extractData(page(`const DATA = {
  a: "ends with };",
  // a comment with }; in it
  /* and }; here */
  b: 2
};`));
check("\"};\" inside strings and comments", inText.a === "ends with };" && inText.b === 2);

// "};" with trailing spaces still ends the block; spacing around "=" may vary
check("spacing", extractData(page("const DATA={\n  a: 1\n};  ")).a === 1);

// errors: no block, a block that never ends, a block that is broken
throwsWith("no DATA block", () => extractData("<html><script>const OTHER = {};</script></html>"), "no DATA block found");
throwsWith("no end", () => extractData(page("const DATA = {\n  a: 1,\n", "")), "has no end");
throwsWith("broken block", () => extractData(page("const DATA = {\n  a: 1 b: 2\n};")), "is not valid");

// the block cannot reach anything outside: no require, no process, no globalThis of the server
throwsWith("no process", () => extractData(page("const DATA = {\n  a: process.cwd()\n};")), "is not valid");
throwsWith("no require", () => extractData(page("const DATA = {\n  a: require('fs')\n};")), "is not valid");

// the real files, if they are there (they are on the learner's laptop, not online)
for (const kind of ["progress", "notes"]) {
  try {
    const { source, data } = loadTracking(kind);
    const topics = Array.isArray(data.topics) ? data.topics.length : 0;
    check(`${source} reads`, topics > 0 && typeof data.asOf === "string", `${topics} topics, as of ${data.asOf}`);
  } catch (err) {
    check(`${kind} file`, err.status === 404, err.message);
  }
}

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
