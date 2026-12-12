# Study Journal

A small local website for studying data structures and algorithms. Each solved problem has a statement, test cases, the approach and complexity, solutions in Go, Rust, Python and Java, step-by-step traces that animate the data structures, and your own Go code. Your own code is read live from `../LEARN_DSA` (the `learnerCodePath` in each problem file), so editing a Go file there shows up on the next page load.

## Run it

PowerShell (this laptop blocks `npm.ps1`, so type `npm.cmd` rather than `npm`):

```powershell
cd C:\shubham\SIX_MONTH_CHALLANGE\STUDY_JOURNAL
npm.cmd install        # first time only
npm.cmd run dev
```

Open http://localhost:5180. One process serves both the API and the React frontend (Vite runs inside the server). Set `PORT` to use another port.

Production mode:

```powershell
npm.cmd run build      # builds the frontend into dist/
npm.cmd start          # serves dist/ and the API on http://localhost:5180
```

Check the problem data:

```powershell
npm.cmd run validate
```

## Folder layout

```
server/index.js            Express server: /api routes + Vite (dev) or dist/ (prod)
scripts/validate-data.js   checks every data/problems/*.json
data/problems/<slug>.json  one file per problem
client/                    React frontend
client/src/tracers/        one tracer per problem (<slug>.js) plus index.js, the registry
vite.config.js             Vite config
```

## Look and themes

The site uses a "whiteboard" look with a light and a dark theme. The Light/Dark switch in the top bar saves the choice in localStorage (`dsa-site:theme`; the key keeps its old name so saved choices are not lost); with no saved choice the site follows the system setting. A small script in `client/index.html` sets the theme before the first paint, using the same rule as `client/src/theme.js`.

- Colours are named tokens in `client/src/index.css` (`page`, `board`, `ink`, `muted`, `dim`, `line`, `ghost`, `stroke`, `now`, `now-soft`, `true`, `false`, ...). Light values are in `@theme`; dark values are set again under `[data-theme=dark]`. Components use only these names (`bg-board`, `text-now`), never raw colours, so both themes stay in step.
- "now" (blue) always means where the program is now: the running line, the pointed-at cell, the timeline position. Green is true, red is false.
- Fonts: Atkinson Hyperlegible Next (text), JetBrains Mono (code), Kalam (handwriting, only for notes and labels drawn on the board).
- Shared classes (`.board`, `.panel`, `.hand`, `.hand-loop`, `.code-line`) live in `@layer components`, so utility classes can override them.
- Code colours come from shiki: `github-light-default` and `github-dark-dimmed` (`client/src/highlight.js`).
- The handwritten notes beside the code in the visualizer (`v = 2`, `→ false`) are computed from the trace steps by `client/src/notes.js`; problem files need nothing extra.

API: `GET /api/problems` (summaries, sorted by `number`) and `GET /api/problems/:slug` (full problem plus `learnerCode`, or `null` if the file is missing). Problem files are read on every request, so new files appear without restarting. A file that fails to parse is skipped with a warning in the server console.

## Add a problem

1. Copy `data/problems/contains-duplicate.json` to `data/problems/<new-slug>.json`.
2. Change every field (schema below). The `slug` must equal the file name without `.json`. `number` is the order in which you solved it.
3. Write the four solutions so they have the same logical structure; this lets one trace point at the matching line in every language.
4. Write one or more traces (rules below). Give each preset trace an `input` object (see Tracers).
5. Write a tracer in `client/src/tracers/<slug>.js` (copy `contains-duplicate.js`) and register it in `client/src/tracers/index.js`. Every new problem needs one, otherwise custom inputs are unavailable.
6. Run `npm.cmd run validate` and fix every error. Reload the site.

### Trace and line-number rules

- Line numbers are 1-based and count from the first line of each solution string (imports and blank lines count).
- Every step needs `lines` for all four languages (`go`, `rust`, `python`, `java`), each between 1 and that solution's line count.
- Step like a debugger: one step per executed line. Show the loop line (new value), the `if` line (with `check`), then the return or update line.
- Every step carries the FULL current state of each structure, not a diff.
- `returned` is `null` until the final step, then the returned value.
- Explanations should be short and concrete, written for a beginner.
- Keep trace labels short (about 25 characters), so the trace tabs stay on one row; a second row pushes the controls off a 900 px high window.

## Tracers (custom inputs)

A tracer lets the visualizer run the solution on an input the user types, instead of only the preset traces. It is plain JavaScript, with no browser APIs, so the validator can import it in Node. Its shape is documented at the top of `client/src/tracers/index.js`:

- `inputName`, `placeholder`, `hint`: text for the input box.
- `parse(text)` returns `{ ok: true, args }` or `{ ok: false, error }` with a short friendly message. It never throws.
- `run(args)` simulates the Go solution and returns `{ label, steps }`, where the steps have exactly the format described below.

How custom inputs work: the UI calls `getTracer(slug)`; if there is a tracer, the user types an input, `parse` checks it, and `run` produces a fresh trace that is played like a preset one. Without a tracer the input box is not offered.

Each preset trace has an `input` field, the arguments that reproduce it, for example `"input": { "nums": [1, 2, 3, 1] }`. `npm.cmd run validate` runs the tracer on every trace that has an `input` and requires the label and every step to match the JSON exactly (key order ignored), so the hand-written traces and the tracer cannot drift apart. A problem with no tracer only gets a warning.

## Schema reference

Top-level fields:

- `slug`, `number`, `title`, `difficulty` (`Easy`, `Medium` or `Hard`), `pattern`, `tags` (array of strings).
- `source`: `{ name, url }`. `solvedOn`: `YYYY-MM-DD`. `learnerCodePath`: file path relative to `../LEARN_DSA`.
- `statement`: a tiny markdown subset: blank-line-separated paragraphs, `` `inline code` ``, `**bold**`, and lines starting with `- ` for bullets.
- `constraints`: array of strings. `examples`: `[{ input, output, explanation }]`. `testCases`: `[{ input, expected, note }]`.
- `approach`: `{ summary, steps[], time, space, alternatives: [{ name, time, space, note }] }`.
- `solutions`: `{ go, rust, python, java }`, each a code string.
- `traces`: `[{ id, label, input?, steps[] }]`, at least one trace with at least one step. `input` is the tracer arguments that reproduce the trace (required for the validator to check it against the tracer).

A step:

- `lines`: `{ go, rust, python, java }`, the executing line in each solution.
- `explain`: one plain-English sentence.
- `vars`: scalar variables to show (numbers, strings, booleans, null); may be omitted or `{}`.
- `check` (optional): `{ expr, value }` when the step evaluates a condition.
- `structures`: array of structures to draw (full state).
- `returned`: `null` or the returned value.

Structure kinds:

- `array`: `{ kind, name, values, pointers: { label: index }, highlight: [indices] }`
- `string`: `{ kind, name, value: "rat", pointers: { label: index }, highlight: [indices] }`. Drawn as one strip of letters on its own row; use it for words instead of an array of letters.
- `set`: `{ kind, name, values, highlight: [values] }`
- `map`: `{ kind, name, entries: [[key, value], ...], highlight: [keys] }`. Short keys and values (up to 4 characters) are drawn as small boxes, key on top and value below; longer ones as a table. Two maps sit side by side.
- `stack`: `{ kind, name, values (bottom first), highlight: [indices] }`

Example step:

```json
{
  "lines": { "go": 4, "rust": 6, "python": 4, "java": 8 },
  "explain": "Is 1 already in seen? No: seen is empty.",
  "vars": { "v": 1 },
  "check": { "expr": "seen[1]", "value": false },
  "structures": [
    { "kind": "array", "name": "nums", "values": [1, 2, 3, 1], "pointers": { "v": 0 }, "highlight": [0] },
    { "kind": "set", "name": "seen", "values": [], "highlight": [] }
  ],
  "returned": null
}
```
