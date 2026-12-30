# Study Journal

A small website for studying. The bare address is a home page for newcomers (`pages/HomePage.jsx`) that leads to its parts:

- **Learn DSA** (`#/dsa`, one lesson at `#/dsa/<id>`): a course on data structures and algorithms, for somebody who knows stages 1 to 3 of Learn Go.
- **All problems** (`#/problems`, one problem at `#/problems/<slug>`): problems already solved. It belongs to the DSA part of the menu.
- **Learn Go** (`#/learn`, one lesson at `#/learn/<id>`): a course for somebody who has never programmed, with short lessons and a project after most stages. Its last two stages are the Go concepts, as numbered lessons: ideas the learner has been taught, each with a run to watch. A concept from A Tour of Go has a player that shows every goroutine and channel step by step; one from Learn Go with Tests has a player that steps through `go test`.
- **Progress** (`#/progress`): the tutor's progress dashboard, `../learning-progress.html`, as a page of the site.
- **Notes** (`#/notes`): the tutor's notes and flashcards, `../study-notes.html`, as a page of the site.

Each solved problem has a statement, test cases, the approach and complexity, solutions in Go, Rust, Python and Java, step-by-step traces that animate the data structures, and your own Go code. Your own code is read live from `../LEARN_DSA` (the `learnerCodePath` in each problem file), so editing a Go file there shows up on the next page load. Concept pages do the same with `../LEARN_GO`. The site only ever reads those two folders and the two dashboard files behind Progress and Notes, and never writes to any of them.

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

## Online copy

The site also runs on Vercel, which only serves files. So `npm run build` ends with `scripts/export-api.js`, which writes every API answer into `dist/api/` as a `.json` file, and the frontend always asks for those names. `vercel.json` holds the settings. The online copy leaves out "My Go" and "Your code", because those are read live from folders on the laptop. For the same reason the Progress and Notes pages only work locally: the menu leaves them out online (`client/src/localSite.js` looks at the host name), and on a direct visit `dist/api/progress.json` and `dist/api/notes.json` say `localOnly: true`, so the pages say where to see them.

## Progress and Notes

These two pages show the tutor's dashboards, which sit one folder above the site: `learning-progress.html` ("Hired by July") and `study-notes.html` ("Notebook"). The tutor keeps updating those files at every wrap-up, and the site follows: `server/tracking.js` reads the `const DATA = { ... };` block of each file on every request (cached until the file changes) and serves it as `/api/progress` and `/api/notes`. Nothing is copied, so there is nothing to update here. Both files are only read, never written.

- The DATA block is JavaScript, not JSON (comments, unquoted keys, code examples in template literals). It is evaluated in an empty context with a time limit; its end is the first `};` that gives a valid object, so a `};` inside a code example does not cut it short.
- If a file is missing the page says so (404); if it is half-saved or broken the page shows the error with a Retry button (503).
- The pages follow the DATA fields as the tutor's files define them (see the comment above each DATA block). A new optional field simply does not show until the page learns about it; a missing one is skipped.
- Progress is the site's own design, with four tabs. Overview has the key figures, the study heatmap, the tracks, what is next and three small charts. Topics, Plan and Log hold the detail, in rows that open. Changing this page never changes the tutor's file.
- `client/src/progressCalc.js` holds the schedule and pace maths, the same as the original dashboard's. `client/src/dashboardCalc.js` holds what the Overview adds: heatmap, streaks, weekly hours, the DSA line. Both are pure functions of `(DATA, today)`. `pages/ProgressPage.jsx` and `components/progress/` draw them.
- The heatmap uses recorded data only: a day counts when it has a session, its colour is the hours in the `hours` log, and days from before the time log are hatched as "studied, not timed". A streak is a run of days with a record; today only breaks it once the day is over.
- Notes is the site's own design too, with three tabs. Notes is a library (by day taught, with a search over everything) and one page per topic (`#/notes/t/<id>`). Flashcards has the daily set, decks and the practice screen (`#/notes/cards/<id>` starts one topic). Mistakes lists the recorded pitfalls and compiler messages of all topics. `pages/NotesPage.jsx` is the frame, `components/notes/` the screens, and `client/src/notesModel.js` works out what they show. A topic links to the problem or concept page about the same thing when its title (DSA) or its `ref` (Go: Tour concurrency pages, Learn Go with Tests chapters) names it.
- Flashcards come back at growing intervals: `client/src/cardSchedule.js`. Got it brings a card back after 1, 3, 7, 16 and then 35 days, Again starts it over, and a missed card is repeated in the same set. The marks are kept in this browser only (`localStorage`, key `study-journal:card-log`, by topic id and a hash of the question, so an edited question counts as new). They are self-ratings, not evidence. Marks from before 22 Dec 2026 (key `study-journal:card-marks`) are still read, as cards that are due.
- `node scripts/test-tracking.js` checks the reader, and `node scripts/test-notes.js` the notes model and the card schedule.

## Check the data files

```powershell
npm.cmd run validate
```

## Folder layout

```
server/index.js            Express server: /api routes + Vite (dev) or dist/ (prod)
server/data.js             reads data/; shared by the server and the export
scripts/export-api.js      writes dist/api/*.json for the online copy
scripts/validate-data.js   checks every file in data/ (concept rules are in validate-concepts.js, test pages in validate-tests.js, lessons in validate-course.js and validate-linux.js)
scripts/run-course.js      runs every program of the course with Go and compares the results
scripts/run-shell.js       runs every command of the Linux course in Git Bash and compares the answers
scripts/run-practice.js    does the task of every concept page with Go and compares the results
data/problems/<slug>.json  one file per problem
data/concepts/<slug>.json  one file per Go concept
data/course/                the course: course.json (the order) and lessons/<id>.json
data/linux/                the Linux course, in the same shape
client/                    React frontend
client/src/tracers/        one tracer per problem (<slug>.js) plus index.js, the registry
vite.config.js             Vite config
```

## Look and themes

The site uses a "whiteboard" look with a light and a dark theme. The Light/Dark switch in the top bar saves the choice in localStorage (`dsa-site:theme`; the key keeps its old name so saved choices are not lost); with no saved choice the site follows the system setting. A small script in `client/index.html` sets the theme before the first paint, using the same rule as `client/src/theme.js`.

- Colours are named tokens in `client/src/index.css` (`page`, `board`, `ink`, `muted`, `dim`, `line`, `ghost`, `stroke`, `now`, `now-soft`, `true`, `false`, ...). Light values are in `@theme`; dark values are set again under `[data-theme=dark]`. Components use only these names (`bg-board`, `text-now`), never raw colours, so both themes stay in step.
- "now" (blue) always means where the program is now: the running line, the pointed-at cell, the timeline position. Green is true, red is false. Amber (`wait`) is a goroutine that is blocked or sleeping.
- Fonts: Atkinson Hyperlegible Next (text), JetBrains Mono (code), Kalam (handwriting, only for notes and labels drawn on the board).
- Shared classes (`.wrap`, `.board`, `.panel`, `.hand`, `.hand-loop`, `.code-line`) live in `@layer components`, so utility classes can override them.
- Every page is as wide as `.wrap` in `client/src/index.css`: 80% of the window, and never less than 69rem when the window has room for it.
- Scrolling inside the players goes through `client/src/follow.js`. A smooth scroll can stop half way and leave the running line out of view, so every move is finished after a moment. Use `scrollBox` or `keepInBox` there, never `scrollTo` with `smooth` on its own.
- Below the `lg` width the players are stacked. `StepText` in `PlaybackControls.jsx` then shows the explanation (and in a lesson the last printed line) right above the buttons, which stay at the bottom of the window.
- Code colours come from shiki: `github-light-default` and `github-dark-dimmed` (`client/src/highlight.js`).
- The handwritten notes beside the code in the visualizer (`v = 2`, `→ false`) are computed from the trace steps by `client/src/notes.js`; problem files need nothing extra. A variable that is there from the first step, such as `target`, is an input and gets no note.

API: `GET /api/problems` (summaries, sorted by `number`) and `GET /api/problems/:slug` (full problem plus `learnerCode`, or `null` if the file is missing). `GET /api/concepts` and `GET /api/concepts/:slug` do the same for concepts, with `learnerCode` as a list of `{ path, code }` (the course page does not use the list, the Notes page does). Data files are read on every request, so new files appear without restarting. A file that fails to parse is skipped with a warning in the server console.

## Add a problem

1. Copy `data/problems/contains-duplicate.json` to `data/problems/<new-slug>.json`.
2. Change every field (schema below). The `slug` must equal the file name without `.json`. `number` is the order in which you solved it.
3. Write the four solutions so they have the same logical structure; this lets one trace point at the matching line in every language.
4. Write one or more traces (rules below). Give each preset trace an `input` object (see Tracers).
5. Write `hints` and `starter` for a reader who solves it first. Compile the starter as it is, then run it with the solution filled in: every printed result must equal its `want`.
6. Write a tracer in `client/src/tracers/<slug>.js` (copy `contains-duplicate.js`) and register it in `client/src/tracers/index.js`. Every new problem needs one, otherwise custom inputs are unavailable.
7. Run `npm.cmd run validate` and fix every error. Reload the site.

On the page the approach, the run and the solutions are covered until the reader asks (switch "Hide the solution", `localStorage` key `dsa-site:recall`, on unless it is `0`). "Done" is the reader's own mark (`client/src/problemMarks.js`, key `study-journal:problems-done`), not `solvedOn`.

### A problem solved in more than one way

When the learner coded two or more approaches (example: `data/problems/two-sum.json`), the page compares them, and a switch picks the one to run and to read. In the JSON, `approaches` and `comparison` take the place of `approach`, `solutions` and `traces`:

- `approaches`: `[{ id, name, learnerFunc, summary, steps[], time, space, note, solutions, traces }]`, from the first idea to the best one (the problem list shows the time and space of the last).
  - `learnerFunc` is the name of the learner's own function. "My Go" shows only that function, cut live out of `learnerCodePath`.
  - `learnerCommit` (optional): a commit of `../LEARN_DSA`, for an approach that the learner has since replaced in the file. "My Go" then shows the function as it was in that commit (read with `git show`, which changes nothing).
  - `date` (optional): the day the learner wrote it, shown on the card.
  - `note` is one line for the comparison table.
  - Every approach needs the same traces: same `id`, `title` and `input`, in the same order. That way the input stays when the learner switches.
- `comparison`: `{ summary, growth: { note, sizes[], rows: [{ approach, unit, counts[] }] }, alternatives[] }`. `growth` is a small table of the work for different input sizes, one row per approach.
- Write one tracer per approach and register it as `"<slug>/<approach-id>"`. All of them must accept the same input.
- `noSolution` (optional): `{ rust: "why" }` for a language in which the approach does not work as it is. That language then has no solution and no line numbers, and its Solutions tab shows the reason (example: the recursive approach of `reverse-linked-list.json`).

### Trace and line-number rules

- Line numbers are 1-based and count from the first line of each solution string (imports and blank lines count).
- Every step needs `lines` for all four languages (`go`, `rust`, `python`, `java`), each between 1 and that solution's line count.
- Step like a debugger: one step per executed line. Show the loop line (new value), the `if` line (with `check`), then the return or update line. An inner loop may skip the steps of its header when the step inside already says what changed (see `group-anagrams.js`).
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
- `hints`: three strings, from a nudge to almost the whole idea. `starter`: a complete Go program with the empty function (`// Write your code here.`, then a return that compiles) and a `main` that prints each result beside the one it should be.
- `approach`: `{ summary, steps[], time, space, alternatives: [{ name, time, space, note }] }`.
- `solutions`: `{ go, rust, python, java }`, each a code string.
- `traces`: `[{ id, label, title?, input?, steps[] }]`, at least one trace with at least one step. The tab shows `title` when there is one, else `label`; use short titles when there are four or more traces. `input` is the tracer arguments that reproduce the trace (required for the validator to check it against the tracer).

A step:

- `lines`: `{ go, rust, python, java }`, the executing line in each solution.
- `explain`: one plain-English sentence.
- `vars`: scalar variables to show (numbers, strings, booleans, null); may be omitted or `{}`.
- `check` (optional): `{ expr, value }` when the step evaluates a condition.
- `structures`: array of structures to draw (full state).
- `returned`: `null` or the returned value (an array is fine).

Structure kinds:

- `array`: `{ kind, name, values, pointers: { label: index }, highlight: [indices] }`. Leave `pointers` out for an array that never has one: it then takes less height (see `next` in `beautiful-array.json`)
- `list`: `{ kind, name, nodes: [{ id, val, next }], pointers: { name: id or null }, highlight: [ids] }`. A linked list (see `reverse-linked-list.json`). The nodes are drawn in the order given and never move; `next` is the id of a neighbour or `null`, so a reversal shows as arrows that turn around. A pointer that is `null` points to the nil box at the end.
  - With `layout: "rows"` and `cols` (1 to 8), every node also has `row` (0 top, 1 middle, 2 bottom) and `col` (0 to cols - 1), and `next` may be any node: the arrows are straight lines between the rows, also backwards (see `odd-even-linked-list.json`, and `merge-two-sorted-lists.json`, where the dummy is in the middle row, list1 on top and list2 below, and each node's column is its place in the merged list). A node keeps its row, column and value in every step of a trace, and `cols` stays the same. Pointer names stand above nodes in rows 0 and 1 and below nodes in row 2; the nil box is in the middle row, one column after the last.
  - With `layout: "cycle"`, the nodes stand in one row and each points to the one after it; only the last one is free: its `next` is `null`, or the id of any node, itself included (see `linked-list-cycle.json`). That arrow back runs below the row. The nil box is only drawn when the last node points to nil. Up to 8 nodes stay in view.
- `tree`: `{ kind, name, nodes: [{ id, val, left, right }], open: [ids], highlight: [ids], results: [[id, value], ...], legend?, nil?: { parent, side } }`. A binary tree of at most 4 levels (see `maximum-depth-of-binary-tree.json`). The first node is the root; `left` and `right` are ids or `null`. `highlight` is the node of the running call, `open` the nodes of all open calls, and `results` the answers so far, written in green beside their nodes. `nil` draws the missing child that the running call is at (`parent: null` for an empty tree). When `left` and `right` change between steps, the nodes glide to their new places (see `invert-binary-tree.json`). `legend` is the line under the tree that says what green means; without it, green is a depth. Tracers for trees read and build the input with `client/src/tracers/tree.js`.
- `range`: `{ kind, name, target?, values, ends: { p1: index, p2: index }, pointers: { mid: index }, highlight: [indices], rounds: [[first, last], ...], size }`. A sorted list that is searched by halving (see `binary-search.json`). `ends` mark the part that is still possible and may stand one place outside the list (-1 or the length); values outside them fade. `rounds` is that part at the start of every round so far, drawn as a bar, and `size` is the number of rounds in the whole run, so the drawing does not move. `target` is the value that is looked for, named in the title.
- `bars`: `{ kind, name, values, pointers, highlight: [indices], labels?: { value, index }, compare?: [a, b] }`. A chart with one bar per value (0 or more), on its own row. `labels` names the two rows of numbers under the bars, for example `price` and `day`; `count: false` in it leaves out the number of bars in the title (when bar 0 is not a thing to count). `compare` (with a before b) draws a line from the top of bar a to bar b, and marks the part of b above it with the difference.
- `string`: `{ kind, name, value: "rat", pointers: { label: index }, highlight: [indices] }`. Drawn as one strip of letters on its own row; use it for words instead of an array of letters. More than 12 letters get narrower cells, so that two pointers stay in view. `inline: true` lets another drawing stand beside it.
- `set`: `{ kind, name, values, highlight: [values] }`
- `map`: `{ kind, name, entries: [[key, value], ...], highlight: [keys] }`. Short keys and values (up to 4 characters) are drawn as small boxes, key on top and value below; longer ones as a table. Two maps sit side by side.
- `stack`: `{ kind, name, values (bottom first), highlight: [indices], size? }`. Drawn as a pile with the last value on top. `size` is the highest the pile gets in the whole run: that much room stays free, so the drawing does not move. `plain: true` writes text values without quotes, for labels such as `head = 4` (the open calls of a recursion).
- `words`: `{ kind, name, values, highlight: [index], done }`. A row of words; the first `done` words are dimmed.
- `counts`: `{ kind, name, entries: [["a", 1], ...], highlight: [letters] }`. The 26 counters of a word; list only letters above 0, in alphabetical order.
- `groups`: `{ kind, name, entries: [{ key?, words }], highlight: [index] }`. One row per group; `key` is a list of letter counts like `entries` above, and is left out for an answer list.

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

## Learn Go (the course from zero)

`#/learn` is a course for somebody who has never programmed; `#/learn/<id>` is one lesson. Two kinds of page share the list. A lesson is written for beginners and has a small task. A concept page explains something the learner has been taught, but its text speaks to any reader. What is about the learner's own runs and mistakes stands in `authorNotes`, folded away at the end. Old addresses, `#/concepts` and `#/concepts/<slug>`, still work.

- `data/course/course.json`: the stages, and every lesson in order with its title and goal. A lesson is numbered by its place in the list; projects have no number. A stage may list `problems`: DSA problems of this site whose Go solutions use only what is taught by then (compare them with `adds`). The course page and the end of the stage link to them. `pages` and `later` list concept pages (`data/concepts`), in reading order. They follow the lessons of the stage as lessons with a number (`later` ones are marked "Harder"), and `/api/course/<slug>` gives their place in the course with `concept: true`. Every concept must be in one of these lists.
- `data/course/lessons/<id>.json`: the content of one lesson. A lesson without a file is shown as "not written yet" and has no link, so a stage can be added lesson by lesson.
- `server/minutes.js`: about how long each lesson takes, worked out from its content (`minutes` in the API). An estimate: nobody was timed.
- `client/src/guessCheck.js`: compares a guess with the output line by line: same, almost (only capitals, punctuation, quotes or spaces differ) or different.
- `client/src/courseMarks.js`: which lessons are done, kept in this browser only (`localStorage`, key `study-journal:course-done`).

### Rules for a lesson

1. One main idea. Everyday words, short sentences, no word that has not been explained. Read it as somebody who has never seen code.
2. Nothing is used before it is taught, in no program of the lesson, not even in the broken ones.
3. The programs in the course are run, not guessed. `node scripts/run-course.js` runs all of them with the Go on this computer (in a temporary folder) and compares output, error messages, formatting and the order in which things are taught. For the traces, `scripts/course-trace.go` writes a copy of the program that reports every line while it runs: the lines, the function, the boxes and the printed text of each step must be the same, and notes such as `16 >= 18 is false` are worked out again. With lesson ids, `node scripts/run-course.js if count`, it runs only those. With `--steps` it prints what the program of a lesson really does, step by step, as JSON: `line`, `in`, `vars` and `print` for a new `trace`, so that only the sentences are left to write.
4. Lessons with `"where": "playground"` show messages as the [Go Playground](https://go.dev/play/) prints them (`./prog.go:6:22: ...`). The Playground tidies up the imports when you press Run, so try a broken program there: with `fmt.println` it removes the import and shows another message than Go on a computer. All other lessons show them as Go on Windows does (`.\main.go:7:9: ...`).
5. `metOn` only for a mistake that is recorded in `SESSION_LOG.md` or `study-notes.html`, with its date.
6. Run `npm.cmd run validate`.

### Lesson schema

Texts may use `` `code` ``, `**bold**` and `- ` lists. Code is Go source with tabs and a newline at the end.

| Field | Needed | What it is |
|---|---|---|
| `id` | yes | same as the file name and as in `course.json` |
| `where` | yes | `playground`, `computer` or `any` (either) |
| `adds` | yes | what this lesson teaches, in the words of `scripts/course-features.go`; `[]` for nothing new |
| `remember` | not in the first lesson | `{ from, question, answer }`: one question about the earlier lesson `from` |
| `idea` | yes | the explanation |
| `picture` | yes | one comparison with everyday life |
| `words` | yes | 1 to 5 of `{ word, meaning }` |
| `program`, `output` | yes | the program to read, and exactly what it prints |
| `trace` | yes | one entry for each line that runs, see below |
| `typing` | no | extra help for typing it in; the first lesson explains the Playground there |
| `change` | yes | 1 to 3 of `{ do, then, code?, prints? }`: something to change, and what happens then. If the change is a big one, `code` shows the whole new program and `prints` its output (both or neither) |
| `mistakes` | yes | 1 or 2 of `{ title, about, fix, metOn? }` and either `code`, `shows: { kind, text }` and `fixed`, or `commands` |
| `task` | yes | `{ text, expected, note?, hints, solution, commands? }` with 2 hints |
| `check` | yes | 3 of `{ question, options, answer, why }`; `answer` counts from 0 |

- **`shows.kind`**: `error` (what Go says), `output` (what it prints), `endless` (a program that never stops: the first lines, and then a line `...`), `crash` (what it prints until it panics, and then everything Go says, `exit status 2` included; the folder is always `C:/Users/asha/hello/`) or `varies` (the lines come in another order each time: `text` is one run and `again` another, and both must really happen).
- **`trace`**: `{ line, explain, in?, vars?, note?, print? }`. One entry for each line that runs, so a line in a loop comes again in every round, and the check of a loop also when it says no. In a program with more than one function, `in` names the one that runs, and `vars` are the boxes of that function. The step for the line with `return` is the last one of its function; then comes the line of the call again, with the answer. A function without `return` ends with its `}`. The lines of a function that is written inside another one belong to the outer one (`in`). A line with `defer` comes twice: when it runs, and again when the function has ended and the kept call runs. The state is the one after the line has run. `vars` is every box that exists then, as `{ name, value, type? }`, with the value as Go would write it (`"Asha"`, `1.62`). In place of `value`, a list has `items`, a text that the program looks at letter by letter has `letters`, a map has `pairs` (`[key, value]`, sorted by key), a struct has `fields` (`[name, value]`), a list of structs has `columns` (the field names) and `rows`, and a pointer has `to: { name }`, the box it goes to. If that box belongs to another function, `to` also has `in` and what the box holds now (`value` or `fields`). An error is written as its text, nothing is `nil`, a function is `a function`, and a value that is held as an interface looks as in the program (`Square{Side: 5}`). `look` marks the positions (in a map the keys, in a struct the fields) that the line reads or writes; a `range` keeps its mark for the whole round. A list that looks at the values of another box has `part: { of, from }` and is drawn as a bracket under it. `type` is only given from the lesson about types on (`constant` for a `const`). A pointer to a struct that has a pointer to its own kind (a linked list, a tree) has `node`, the number of a struct in the `nodes` of the step: `{ chain: [[value, next]] }` or `{ tree: [[value, left, right]] }`, with numbers from 0 in the order they came up, or `null`. They are drawn with arrows, and stay even when nothing points to them any more. In a program with a function that calls itself, each step has `depth`, the number of open calls (`main` is 1), and the player lists these calls. `print` holds the lines this step prints. `note` is a few characters shown beside the code (24 at most), such as `20 * 3 = 60`. `explain` has 130 characters at most, so that it fits in the space the player keeps for it.
- **`waiting`** (optional, `true`): the player also shows the boxes of the functions that wait for the running one, so that a copy and its original can be compared. A change through a pointer appears in the waiting box at once.
- **`markers`** (optional): 1 to 3 names of boxes that hold a position. The player writes these names below the cells of a list, so that you see them move.
- **`commands`**: a list of `{ run, see? }`: what you type in the terminal and what it answers.
- **A lesson at the computer** has `setup` in place of `program`, `output` and `trace`: a list of `{ title, text, link?: { text, url }, commands?, file?, code?, after? }`.
- **A lesson with several files** is a lesson at the computer whose steps name a `file` for their `code`. It needs `folder`, the name of the project. With `startsFrom` it goes on with the files of an earlier lesson. A mistake may have `files` (`{ "price.go": code }`, only the files that are different) next to its `commands`, and the task has `files`, `folder` and `commands` in place of `solution`; the last command answers what is `expected`. `run-course.js` writes the files step by step into a folder and compares the answer of every `go` command. The seconds of a test may differ.
- **A project** (`"project": true` in `course.json`) has only `id`, `where`, `adds: []`, `remember`, `brief`, `given?`, `expected`, `uses` (lesson ids), `plan` (3 to 6 steps), `hints` (2 to 5), `solution`, `test` (1 to 3 of `{ do, then }`) and `extra?`.

The API: `/api/course` is `course.json` with `number` and `ready` added to every lesson; `/api/course/<id>` is the lesson file with `title`, `goal`, `stage`, `stageTitle`, `number`, `project`, `previous` and `next` (`{ id, title, number, project, ready, stage }` or null) added.

## Learn DSA

The course at `#/dsa` uses the same lessons, pages and checks as Learn Go. What differs between the courses on the pages (addresses, texts, done marks) is in `client/src/courses.js`.

- `data/dsa/course.json`: the stages and the lessons, as in Learn Go. A stage has `needs`: the last stage of Learn Go that it builds on. There are no concept pages (`pages`, `later`). A stage without a written lesson is listed under "Coming next".
- `data/dsa/lessons/<id>.json`: a lesson or a project with the fields of Learn Go, and for a lesson also:
  - `slow` (optional): `{ text, code, output }`, the first program anybody would write.
  - `cost`: `{ text, sizes, rows }`. `sizes` are three list lengths such as `"1,000"`. A row is `{ name, counts, time?, memory? }` with the steps for the three sizes, and `time` and `memory` such as `"O(n)"` once lesson 2 has taught that.
  - `when` (optional): the words in a problem that point to this idea.
  - `solve` (optional): `{ slug, text }`, the problem of this site to solve after the lesson, and one sentence that leads to it. The problem page then says in which lesson it is taught.
- `node scripts/run-course.js --dsa` runs every program and compares every trace. A program may use what the first `needs` stages of Learn Go teach, and what the earlier DSA lessons add.
- A lesson never gives a problem away: it uses another, smaller example. Only problems that are on this site are named.
- The API: `/api/dsa` and `/api/dsa/<id>`, as `/api/course`. The done marks have the key `study-journal:dsa-done`.

If you change the rules in `scripts/validate-course.js`, run `node scripts/test-validate-course.js`. For the files in `data/course/practice`, run `node scripts/test-validate-practice.js`.

## Learn Linux

The course at `#/linux` is for somebody who has never opened a terminal. It shares the list, the done marks (key `study-journal:linux-done`) and the frame of the lesson page with the other courses; the sections of a lesson and the terminal player are in `client/src/components/terminal`. The lessons are written for beginners and are no record of what the author has learned.

- `data/linux/course.json`: stages and lessons, as in Learn Go. A stage with written lessons has a `card`: `{ run, does }` for each of its commands. The course page and the project show it.
- `data/linux/lessons/<id>.json`: `id`, `remember`, `idea`, `picture`, `words` and `check` as in Learn Go, and:

| Field | What it is |
|---|---|
| `prepare` | the lines a student pastes to make the practice files. Every part of a lesson starts with them, in the folder where they end |
| `fixed` | lines that only the checker runs after `prepare`: fixed dates, so that `ls -l` answers the same every day |
| `terminal` | the player: `view` (the picture, see below), `watch?` (files whose content is shown) and `steps` of `{ run, explain, answer?, stop?, clear?, varies?, write?, find? }`. `answer` is typed when the command asks, `stop` is Ctrl+C, `wait` gives a picture some seconds before it looks, `varies` is for an answer that changes, such as `date`: its `out` is an example, `write` is the text that is saved in the file named last in `run` (for `nano save.sh`) |
| `apart` | commands taken apart: `{ run, parts: [{ text, meaning }] }`; the parts together are the command |
| `tryit` | optional, something to play with, on the files of the player, see below |
| `setup` | optional steps `{ title, text, link?, commands? }` |
| `machines` | only for a lesson that needs a real Ubuntu (stages 5 and 6): `["ubuntu"]`, or `["laptop", "server"]`. Every part of the lesson then runs in new machines, see below |
| `online` | `true` if its commands need the internet |
| `prepareServer` | as `prepare`, for the server |
| `change` | 2 or 3 of `{ do, then, before?, commands? }` |
| `mistakes` | 1 or 2 of `{ title, about, before?, commands?, fix, fixed? }` |
| `task` | `{ text, before?, hints, commands, proof?, check? }`: `proof` is a command whose answer shows that it worked, `check` a sentence |

The pictures (`view`), in `client/src/components/terminal`:

| View | It shows | It needs |
|---|---|---|
| `way` | the way of a command from the keyboard to the answer | |
| `tree` | the folders | `light?`: light up what the command finds |
| `page` | one file with the lines that a command shows | `page`: the file. `find` in a step: the pattern whose hits are marked |
| `flow` | what comes out of each part of a pipe | |
| `hoses` | where results and errors go | |
| `change` | the text before and after | `page` |
| `rail` | the parts around `&&`, `\|\|` and `;`, which ran and which were skipped | |
| `vars` | variables as boxes, and what a program gets | `names`: the variables |
| `script` | a script and the lines that ran | `script`: the file, `names` |
| `map` | the folders of the whole system, and where you are | `folders`: `{ path, what }` |
| `questions` | the questions to ask when something is broken | `questions`: `{ ask, run }`; in a step `at` (which question), `says` and `good` |

These need `machines`, because they read a real Linux after every command (`scene`):

| View | It shows | It needs |
|---|---|---|
| `rights` | the nine switches of a file, and who may do what | `names`: the users, `files` |
| `people` | users, their groups, and what they may open | `names`, `files` |
| `package` | the way of a program from the store to the computer | `names`: the packages |
| `processes` | the programs that run | |
| `disk` | what fills a folder, and deleted files that are still open | `folder` |
| `doors` | the ports, who waits behind them, and how a knock ended | |
| `keys` | which files are on the laptop and which on the server | `files` |
| `service` | the state of a service, now and at the next start | `names`: the services, `on?`: which machine |

The things to play with (`tryit.kind`): `walk` (a small terminal with `goals`), `paths` (two places and the paths between them), `danger` (what a command would delete), `wildcard` (which files a pattern finds), `pager` (the keys of `less`), `grep`, `pipe` (switch parts off), `plug` (send results and errors somewhere), `rail` (decide what works), `script` (line by line) `fits` (does it fit the usage line), `rights` (nine switches with `goals`) and `cases` (find the cause: `checks` to run, and `cases` that are each broken by their `before`). The fields of each are in `TRY` in `scripts/validate-linux.js`.

A command is `{ run, see?, answer?, varies?, write?, norun? }`. `norun` marks one that is only there as a warning: it is never run. A project has `brief`, `given`, `uses`, `plan`, `hints`, `terminal` (the solution), `proof`, `test` and `extra?`.

**Every answer on the page is real.** Write only `run` and the texts, then

```powershell
node scripts/run-shell.js --write make-files
```

runs the commands of that lesson in Git Bash and fills in `out`, `see`, `exit`, `cwd`, `begin`, `tree`, `files` and what the pictures need (`lit`, `flow`, `streams`, `rail`, `vars`, `trace`, and the answers of `pipe`, `plug` and `script`). How those are measured is in `scripts/shell-probes.js`. Without `--write` it compares them with the page, and without a name it does all lessons. The commands run in an empty temporary home folder, which is deleted afterwards (`scripts/shell-box.js`). Your user name and that folder appear as `asha` and `/home/asha`. It refuses to delete at an absolute path.

A lesson with `machines` changes users, programs and services, so it never runs in Git Bash. `scripts/run-ubuntu.js` runs it in a WSL Ubuntu that is there only for checking. For each part of a lesson it starts new machines (`systemd-nspawn`) on a copy of a small Ubuntu, types the commands into a real terminal and deletes the machines afterwards; `scripts/ubuntu/machine.py` does this. Its user is `asha` with the password `password`. To set it up once (about 2.5 GB):

```powershell
wsl --install Ubuntu-26.04 --name journal-check --no-launch
```

```powershell
wsl -d journal-check -u root --exec bash scripts/ubuntu/setup.sh
```

Without it, `run-shell.js` checks the other lessons and says which ones it did not check. `JOURNAL_WSL` names another WSL Ubuntu.

The rules are in `scripts/validate-linux.js`; if you change them, run `node scripts/test-validate-linux.js`.

## Go concepts

The task, the quiz and the author's notes of a page are in `data/course/practice/<slug>.json`: `{ id, task, check, authorNotes? }`. `task` and `check` are as in a lesson, and `task.given` (optional) is a program to start with: a string, or `{ "file.go": code }`. A task never uses something a later page teaches, and its answer is the same in every run. `node scripts/run-practice.js [slugs]` does all the tasks with the Go on this computer.

Add a concept only after a tutor session has taught it. Nothing about a concept may be guessed: every program must compile and behave exactly as traced, and anything about the learner's own runs or mistakes must come from `SESSION_LOG.md` or `study-notes.html`.

### Add a concept

1. Copy `data/concepts/channels.json` to `data/concepts/<new-slug>.json` and change every field (schema below).
2. Keep the program short: 2 or 3 rounds of a loop instead of 10, so that a trace has about 25 to 35 steps. If it is a shorter version of a longer program, say so in `note`. What happened to the learner goes into `authorNotes`, not into the page.
3. Put the program in a scratch folder (never inside `../LEARN_GO`) and run it with `go run`. If its output can vary, run it many times and note what changes. For a deadlock, copy the message Go really prints.
4. Write one to three traces: the normal run, and a "goes wrong" run if the learner met one. If the order can vary, give two traces with two possible orders, and fill `guaranteed` and `varies`. `data/concepts/` has examples of every case: sleeping (`goroutines`), slots (`buffered-channels`), `close` (`range-and-close`), `select`, timers (`default-selection`), recursion (`equivalent-binary-trees`), a shared variable (`data-races`), locks (`mutex`), a crash (`safe-counter`), open calls and a `WaitGroup` (versions 1 and 2 of `web-crawler`).
5. Add a `diagram` (schema below): one still picture that shows the idea at a glance, usually how it goes well next to how it goes wrong.
6. Put the slug into `data/course/course.json`, where it belongs in the order: `pages` of stage 6 (tests) or 7 (concurrency), or `later` for a hard one.
7. Run `npm.cmd run validate` and fix every error. Reload the site.

If you change the rules in `scripts/validate-concepts.js`, run `node scripts/test-validate-concepts.js` and `node scripts/test-validate-diagram.js`: they break correct data in every known way and check that each mistake is caught.

### A concept with two or more versions

When the learner writes the program again in a better way, keep both versions on one page (example: `data/concepts/web-crawler.json`). The page then starts with a card for each version and a table of what changed, and a switch picks the version that the rest of the page shows. In the JSON, `versions` and `comparison` take the place of `explanation`, `diagram`, `rules`, `rust`, `guaranteed`, `varies`, `program`, `traces` and `learnerCodePath`:

- `versions`: 2 to 4 of `{ id, name, date, summary, ... }`, oldest first, each with its own copy of the fields above. `date` is the day the learner wrote it.
- `comparison`: `{ summary?, rows: [{ label, values }] }`, with one text in `values` for each version.
- The file in `../LEARN_GO` holds only the newest version. For an older one, `learnerCodePath` is `{ "path": "...", "commit": "15b8c80" }`: the server reads the file as it was in that commit (`git show`, which changes nothing).

### A page about tests (Learn Go with Tests)

A chapter of Learn Go with Tests is one page with `"kind": "test"` (example: `data/concepts/go-test.json`). Its player shows both files, the tests, `got` and `want` letter by letter, and the terminal. A track on top holds every moment of the chapter: rounds of red, green and (if there was one) refactor, as the learner really did them.

When the learner goes on with the same chapter, add the new rounds to its page. A new chapter gets a new page with the next `number`, and its slug goes at the end of `pages` of stage 6 in `data/course/course.json`, or of stage 7 when its code needs goroutines and channels.

1. Read the commits in `../LEARN_GO/lgwt` and the session log. A stage that was committed is the learner's own code; one in between is put together from the log or, when the log does not describe it, follows the book's order with the learner's code (say which in `programNote`).
2. Put the files of every stage in a scratch folder and run its command there. Run it inside the folder of the package, because `go test ./...` prints other lines. Copy the output into `output` exactly. A benchmark's numbers change every run: use one real run and say so in `programNote`.
3. Write the steps in the order things really happen. With `-v`, `t.Errorf` prints at once, without it when the test ends, and the result lines of subtests come after the line of their test. To be sure, add a print in front of every line of a copy and compare.
4. An example (`func ExampleAdd`) is a test without `t`: `got` is what it prints (set it on the `fmt.Print` line), `want` is what its `// Output:` comment says (on that line, where it also passes or fails). Go reads the comment in any case (`//output:` works too); without it, the example is compiled but never run.
5. A benchmark (`func BenchmarkX(b *testing.B)`) runs only with `go test -bench=.` (or `-bench=. -benchmem`). Tests run first, silently. `go test` prints `goos:`, `goarch:`, `pkg:` and `cpu:` after the benchmark has run, together with its result line. Show one turn of `for b.Loop()` and skip the rest.
6. A panic (for example `v[1:]` on an empty slice) stops the whole test program. The step on the line that panics gets `panic: true`; in it, the running test gets `failed`, `state: "done"` and `panicked: true`, and so does its test. Only the last step (the tool) comes after it, with the real output, stack trace included, ending in `fail`.

In the JSON, the fields below take the place of `tour`, `program`, `traces`, `guaranteed` and `varies`:

- `chapter`: `{ page, url }`. A project of the learner's own has `project` in its place (see `data/concepts/wordstat.json`): `{ text, file: { name, code }, runs: [{ command, output, meaning }] }`, the main file around the tested code and what the finished program really answered. The page shows it under the player.
- `rounds`: 1 to 8 of `{ title, date, stages }`, one per lesson. A stage is `{ id, phase, note, command, files, steps }`: `phase` is `red`, `green`, `refactor` or `try` (an experiment, which may end in any way; a refactor may follow a green stage, a refactor, or a try that passed), `note` says in one line what changed, `command` is `go test`, `go test -v`, `go test -bench=.` or `go test -bench=. -benchmem`, and `files` is the test file and then the code file, each `{ name, code }`. The page marks the lines that are new compared with the stage before. Optional in a stage:
  - `commit`: the learner's commit in `../LEARN_GO` that has exactly this code. The page shows it.
  - `label`: the name of an experiment on its tab, for example `With t.Helper()`.
  - `names`: `{ got, want }`, what the test calls the two values, for example `sum` and `expected`. A line may set two names (`got, err := f()`): then `returned` is both answers, `"text", nil`, and `got` is the first.
  - `focus`: `"test"` gives the test file more room, when the stage is about the test itself.
- `updatedOn` (optional): the day the learner went on with this chapter.
- `programNote` (optional): one line under the player. `reading`: `[{ text, meaning }]`, lines of output and what they say.

A step is one line that runs, or one thing `go test` does itself, with the FULL state after it:

- `file` and `line`: what runs now; both `null` when `go test` acts (building, the final result). `explain`: at most 110 characters.
- `tests`: the tests that have started: `{ name, depth, state, failed? }`. `depth` is 0 for a test and 1 for a subtest, `state` is `running`, `waiting` (for a subtest) or `done`, and `failed` is `true` from the moment `t.Errorf` marks it. A done benchmark may have `measured`, for example `"22.52 ns/op, 1 allocs/op"` (each part must be in its result line); a test that panicked has `panicked: true`.
- `compare`: `{ got, want, result? }`, `null` until the variable exists; `result` is `same` or `different` once they are compared. Write values as `%v` and `%g` print them: `want := []int{3, 9}` is `[3 9]`, `want := 72.0` is `72`, `want := Bitcoin(10)` is `10`, or `10 BTC` when the type has a `String` method. `want := 5 * time.Second` is `5s`. `want := fastURL`, the address of a test server, is an address such as `http://127.0.0.1:61522`, the one in the recorded output. A map over several lines cannot be shown: leave both `null` and use notes (see `check-websites.json`). A text between backticks over several lines is written with `\n` for each line end. When the answer is checked where it comes back, without a variable (`if shape.Area() != want`), `got` is set in the step after `returned`.
- `call` (only while the tested function runs): `{ text, line, returned? }`, the call, the line of the test that waits, and the answer.
- `notes`: `{ file, line, text, tone }`, handwriting beside the code; `tone` is `var`, `true` or `false`.
- `waits` (optional): `[{ file, line }]`, lines that wait while something they called is running, such as a helper. The line of `call` is marked anyway.
- `skipped: true` (optional): lines that work as before ran between the step before and this one, and are not shown. Such a step may pass whole tests at once.
- `output`: every line printed so far. When the program prints without a line end, what comes next continues that last line, as in the real output. `ending`, on the last step only: `{ "kind": "pass" }`, `fail` or `build-failed`.

A helper may be a function (`func assertX(t testing.TB, ...)`) or a closure in the test (`checkSums := func(t testing.TB, ...)`); with `t.Helper()` as its first line, its failures name the line that called it.

Code lines may be 84 characters wide (a tab counts as 4), but keep them at 74 or less unless they are the learner's own. The player widens the code column for long lines (over 59, 62 and 66 characters, where a line with a `waits` tag counts 6 more), and above 66 it also makes the code a pixel smaller, so that a `waits` tag still fits. A file with a line over 74 is one more pixel smaller, in its own pane only. A note beside a very long line does not fit: leave it out. When a stage has many tests and the column is short, the tests panel scrolls and the terminal keeps its room.

The rules are checked by `scripts/validate-tests.js`; after changing them, run `node scripts/test-validate-tests.js`.

### Trace rules

- One step is one event by one goroutine: it runs one line, or does one channel operation. The step carries the FULL state after that event.
- Every trace is only one possible run, and the page says so. When only one thing can happen next (the two sides of an unbuffered channel meeting, a `select` with one ready case, everyone else waiting), say that in `explain`. Never present one order as certain when it is not.
- `explain` is one short sentence (at most 110 characters, because the player reserves two lines for it).

### Concept schema

- `slug` (same as the file name), `number` (the order in which it was learned), `title`, `summary` (one line for the concept list), `tour`: `{ page, url }`, `taughtOn`: `YYYY-MM-DD`, from `SESSION_LOG.md`.
- `learnerCodePath` (optional): a path relative to `../LEARN_GO`, `{ path, commit }` for an older state of a file, or an array of these. Leave it out when the learner read the program but has no file of their own; the page then has no "Your code" section.
- `diagram` (optional): the still picture, described below.
- `explanation`: the same tiny markdown as `statement`. `rules`: array of one-line strings. `rust` (optional): one line of contrast with Rust.
- `guaranteed` and `varies`: what is the same in every run, and what can change.
- `program`: the Go source the traces run. `traces`: one to three of `{ id, label, kind, note, program?, steps[] }`. `kind` is `run` or `wrong`; a trace's own `program` replaces the concept's for that trace. Keep `label` to about 25 characters and `note` to about 120.

A step:

- `actor`: the goroutine that acted, and `line`: the line it ran. Both are `null` only on a deadlock step, where the Go runtime acts.
- `explain`: one sentence; `code` and **bold** are allowed.
- `goroutines`: all goroutines started so far, `main` first: `{ name, state, line, waitingFor?, until?, vars }`.
  - `state`: `running`, `ready`, `blocked`, `sleeping`, `done` or `stopped` (unfinished when `main` returned or the program crashed).
  - `waitingFor`, only when blocked: `[{ "op": "send" or "receive", "channel": "c" }]`, with one entry per case when blocked in a `select`, `[{ "op": "lock", "mutex": "mu" }]` when waiting in `mu.Lock()`, or `[{ "op": "wait", "waitGroup": "wg" }]` when waiting in `wg.Wait()`.
  - `until`, only when sleeping: the clock time in ms when it wakes up.
  - `vars`: name to text, written the way Go prints it. The page shows the text as it is.
- `channels`: `{ name, type, capacity, values, closed, next? }`, with `values` oldest first. Capacity 0 never holds values. Two or more channels share rows of two.
  - A channel from `time.Tick` or `time.After` has the type `<-chan time.Time`, capacity 0, and `next`: the clock time in ms of its next value (left out when no more will come). Its `handoff` comes from `"timer"`.
- `handoff` (optional): `{ channel, value, from, to }`, when a value goes straight from a sender to a receiver.
- `memory` (optional, in every step of the trace or in none): variables that several goroutines use: `{ name, type, value, access? }`, with `value` as it is after the step.
  - `access`: what the actor does to it in this step: `{ by, op, value? }`, with `op` `read` or `write`. For a map, `value` is the value of one key, and `key` may name it. Without `value` the goroutine is in the middle of the access.
  - `lost: true` marks a write that wipes out another goroutine's update. `clash`: the goroutine that is writing at the same moment, only on a crash step.
- `mutexes` (optional, in every step or in none): `{ name, heldBy, note? }`, with `heldBy` a goroutine or `null`. A copied mutex is an entry of its own.
- `waitGroups` (optional, in every step or in none): `{ name, count }`, with `count` the goroutines that are not finished yet.
- `calls` (optional, in every step or in none, only when `main` is the only goroutine): the open calls, outermost first: `{ text, line, state? }`, for example `Crawl("/pkg/", 3)`. The last one has `state` `starts` in the step that calls it and `returns` in its last step. The player then shows the calls instead of the goroutines.
- `output`: every line printed so far. `clock` (optional): simulated time in ms, in every step of the trace or in none.
- `ending`, on the last step only: `{ "kind": "main-returned" }`, `{ "kind": "deadlock", "message": [...] }` or `{ "kind": "crash", "message": ["fatal error: ..."] }` with the lines exactly as Go prints them.

Example step:

```json
{
  "actor": "sum B", "line": 10,
  "explain": "`sum B` sends -5. `main` is already waiting, so they meet and the value goes straight across.",
  "goroutines": [
    { "name": "main", "state": "ready", "line": 19, "vars": { "1st value": "-5" } },
    { "name": "sum B", "state": "running", "line": 10, "vars": { "sum": "-5" } }
  ],
  "channels": [{ "name": "c", "type": "chan int", "capacity": 0, "values": [], "closed": false }],
  "handoff": { "channel": "c", "value": "-5", "from": "sum B", "to": "main" },
  "output": []
}
```

The `diagram` has a `title`, a `caption` (one or two sentences) and one to three `panels`. A panel without a `kind` is a timeline that runs from left to right:

- `{ title, tone, columns, result, rows }`. `tone` is `good` or `bad`, `columns` is 2 to 12 (six fit without sideways scrolling), `result` is one short line. With `"time": false` there is no arrow of time under the rows, for a picture of parts and not of moments.
- A row is one goroutine, or with `"kind": "value"` one variable over time: `{ label, kind?, blocks }`.
- A block is `{ from, to, text, tone? }`. `from` and `to` are column numbers, both included. `tone` is `hold` (holds the lock), `pass` (a value is handed over; give the sender and the receiver the same column), `wait` or `bad`. The blocks of a `value` row follow each other without a gap, up to the last column.

Other kinds of panels, with the same `title`, `tone` and `result` (see `web-crawler.json`):

- `"kind": "graph"`: boxes and arrows. `columns` and `rows` set the grid, `nodes` are `{ id, label, x, y, note? }` and `edges` are `{ from, to, back?, bend? }`. A `back` edge is drawn as a dashed red curve. `tone` may be `plain`.
- `"kind": "cycle"`: 2 to 4 steps that start again, on a row of its own (see `go-test.json`). `steps` are `{ label, text, tone }`, with `tone` `red`, `green` or `now`. The panel's `tone` may be `plain`.
- `"kind": "tree"`: who calls whom, in call order. `nodes` are `{ depth, label, note, tone? }`, with `tone` `stop` (returns at once) or `bad`.
