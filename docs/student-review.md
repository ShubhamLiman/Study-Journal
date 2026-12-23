# Student review: from personal log to learning site

**Status: the interface part is built (23 Dec 2026), the content part is parked** until the site is turned from a personal
log into a professional learning experience for students.

- Built: step 1 (front door), step 3 (problem pages for learners), step 5 (small fixes), and from step 4 the folded Rust boxes.
- Open: step 2 (a DSA path), the rest of step 4 (neutral wording, a task and a quiz in lessons 35–51), checking a
  student's code on the site, the length of lesson 1, the recursion remark in stage 5, the three problems that the
  course does not link, and both questions at the end.

The text below is the review as it was written, before any of this.

**How it was done:** the live site, used as a visitor who has never programmed and wants to learn Go and DSA.
Tested in dark mode at 1440×900 and 375×812. A sample of the lessons was read closely; the others were only opened.
The site may have changed since, so check a point before fixing it.

**In short:** Go can be learned here up to lesson 34. DSA cannot be learned here yet: that half is a log of solved
problems.

## What works, keep it

- Lessons 1–34: plain language, an everyday comparison for each idea, and the order guess, watch, type, real error
  message, small task, quiz.
- The step-by-step player, on lessons and on problems.
- The calm, readable, consistent look.

## What gets in a student's way

### Arriving
- The bare address opens "DSA problems: Problems I have solved", with solved counts, O(n) badges and dates. Nothing
  says who the site is for or where to begin.
- Progress and Notes are half of the menu, and online both only say "Only on the local site". A visitor's own progress
  is not there either.

### Go, lessons 1–34
- The guess check is too strict: `hello` for `Hello!` and a missing full stop gave "0 of 2 lines are right".
- "Your turn" cannot check code. The student leaves for the Go Playground and compares by eye.
- Lesson 1 is almost 5 screens long on a laptop and 9 on a phone. No lesson says how long it takes.

### Go, lessons 35–51 (the former concept pages)
- No task, quiz or "type it yourself", just as the topics get hardest.
- They speak to the author: "your commits", "your third run printed 9 lines", "You have not reached this yet: it is
  chapter 11 of the Book". One line at the top explains it, but does not fix it.
- Every page has a Rust box, and a beginner does not know Rust.

### DSA
- O(n) is on every problem and explained nowhere. Only Binary Search explains its own O(log n).
- No page teaches arrays, hash maps, stacks, two pointers or linked lists as ideas. They are only filter buttons.
- The course says "Try to solve one yourself", but a problem page has no starter code and no hints. The full solution is
  on the same page, and Recall mode, which hides it, is off by default.
- Stage 5 says "You now know all the Go in these solutions", but the second solution of Reverse Linked List uses
  recursion, which no lesson before it teaches.
- Two Sum, Group Anagrams and Best Time to Buy and Sell Stock are not linked from the course.
- A problem page just ends: no "done" mark, no next problem.

### Phone
- In the lesson player the pinned buttons cover the "On the screen" box. Lesson 1 can be stepped to the end without
  seeing any output until you scroll.
- The top menu takes three rows.

## What to do, in the proposed order

1. **Front door.** A home page with "Start learning Go", "Start DSA" and "Continue". Online, hide Progress and Notes, or
   show the visitor's own progress. Quick, and it helps every visitor.
2. **A real DSA path.** Short lessons on "what is O(n)?", arrays, hash maps, two pointers, stacks, linked lists and
   recursion, each leading to the solved problems. This matters most for learning. Write the lesson plan first, as was
   done for Go in `go-from-zero.md`.
3. **Problem pages for learners.** Solution hidden at first, hints one at a time, starter code, "done" and "next
   problem".
4. **Lessons 35–51 for any reader.** Neutral wording, a task and a quiz on each, and the author's notes and the Rust
   boxes folded away.
5. **Small fixes.** A kinder guess check ("almost: check capitals and full stops"), the phone player, the phone menu,
   and time estimates. Quick.

A sensible start is 1 and 5 together, then the plan for 2.

## To decide first

- Does the personal log stay visible (dates, "mine", own versions, Rust notes), or does it move behind a switch or stay
  on the local site only?
- Problems are added only after the author has solved them. Does the DSA path keep to that rule, or may it include
  exercises that have not been solved yet?
