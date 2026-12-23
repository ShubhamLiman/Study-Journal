# Go from zero: the lesson plan

For someone who has never written a line of Go, or of any language. 34 short lessons and 5 small projects, one after the other. They end where the Go concepts section begins, so nobody has to start in the middle.

**Time:** about 25 minutes for a lesson and an hour for a project, so roughly 20 hours before the first Go concepts page. This is an estimate; nobody has followed the plan yet.

**You need:** a browser. The first six lessons run in the [Go Playground](https://go.dev/play/). Installing Go is lesson 7, when there is already something worth installing it for.

## How every lesson works

The same steps every time, so the reader only has to learn the Go.

1. **Remember.** One question about an earlier lesson.
2. **The idea.** A few short sentences and an everyday comparison. Every new word is explained where it first appears.
3. **Read it.** One small program.
4. **Guess.** What will it print? Write it down before looking.
5. **Watch it run.** Step through the program line by line and see the values change.
6. **Type it yourself.** Then change something and run it again. (Lessons 7, 33 and 34 have a list to follow instead of steps 3 to 6.)
7. **A mistake to know.** What it looks like, and how to fix it.
8. **Your turn.** One small task with the expected output, two hints, and a solution that stays hidden until asked for.

Each stage ends with a project that teaches nothing new. It only uses what the reader already has, which shows whether it has stuck.

## Rules for writing the lessons

- One main idea in each lesson.
- Nothing is used before it is taught. A script checks this for every program.
- Every program is run before it goes on the page. Error messages are copied from the Go Playground in the first six lessons, and from Go itself after that.
- "Met by the author" marks a mistake from the author's own study notes.

## Stage 1: First steps

**At the end:** You can write a small program from an empty page and print neat results.

### 1. Say hello

Run a Go program and make it print your own words.

- **New:** a program is a list of steps; `main` is where it starts; `fmt.Println` prints one line
- **Mistake to know:** A missing quote at the end of the text. Go then reports two problems on one line; the first one says where to look.
- **Your turn:** Print three lines: your name, your city, and one thing you like.

### 2. Words and numbers

Print text and sums together on one line.

- **New:** quotes mean text, no quotes mean a value to work out; commas print a space; `//` starts a comment
- **Mistake to know:** Ending the text with a space, `"Total: "`. The comma adds one too, so two spaces come out. *(Met by the author, 23 Nov.)*
- **Your turn:** Let Go work out the hours in a week and the minutes in a day, and print each with a label.

### 3. Give a value a name

Keep a value under a name, use it, and change it.

- **New:** `:=` makes a new variable; `=` changes one that exists; names look like `totalPrice`
- **Mistakes to know:** Using `:=` a second time for the same name, and making a variable that nothing uses.
- **Your turn:** A phone battery is at 80. Print it, take away 15, and print it again.

### 4. Kinds of values

Tell text, whole numbers, decimals and yes/no values apart.

- **New:** four types: `string`, `int`, `float64`, `bool`; `var visits int` starts empty, at 0; `+` joins two texts
- **Mistake to know:** Joining text and a number with `+`. Go never mixes types for you.
- **Your turn:** Describe a book: title, pages, price, and whether it is in stock. Add a `var` for copies sold and print them all.

### 5. Dividing numbers

Split an amount, and get a decimal answer when you want one.

- **New:** `/` on whole numbers drops the rest; `%` gives the rest; `float64(n)` turns a whole number into a decimal; `const` never changes
- **Mistake to know:** Dividing a decimal by a whole-number variable.
- **Your turn:** Turn 500 seconds into minutes and seconds. Then share a bill of 250 between 4 people, with the decimals.

### 6. Fill in the blanks

Print a sentence exactly the way you want it.

- **New:** `Printf` fills blanks in a text; `%s` text, `%d` whole number, `%.2f` two decimals; `\n` ends the line
- **Mistake to know:** Leaving out `\n`. The next line sticks to this one. *(Met by the author, 7 Dec.)*
- **Your turn:** From three variables, print: `Asha is 31 years old and 1.62 m tall.`

### 7. Go on your own computer

Install Go, make a project folder and run a program from it.

- **New:** install and check with `go version`; `go mod init` marks a folder as a project; `go run .` runs it; an error names the file, the line and the column
- **Mistake to know:** Running `go mod init` in the wrong folder. The program may still run, which hides the mistake; `go env GOMOD` shows which project Go is using. *(Met by the author, 27 Nov.)*
- **Your turn:** Make a second project in a folder of its own, and run your sentence from lesson 6 in it.

### Project: Shop receipt

A receipt for three items, with the subtotal, 5% tax and the total. Change a price or a count at the top, and every line below must stay right.

## Stage 2: Decide and repeat

**At the end:** You can make a program choose, repeat and split its work into functions.

### 8. Make a choice

Run some lines only when a condition is true.

- **New:** `if`, `else if`, `else`; compare with `==` `!=` `<` `>` `<=` `>=`; `&&` means and, `||` means or; a name made inside `{ }` stays inside
- **Mistakes to know:** Using a name outside the `{ }` it was made in *(met by the author, 25 Nov)*, and one `=` in a question.
- **Your turn:** From a temperature, print Cold (below 10), Nice (below 25) or Hot. Try 9, 10, 24 and 25.

### 9. Repeat a number of times

Do the same steps many times, but write them only once.

- **New:** `for` has a start, a check and a step; `i++` adds 1; `total += i` adds to a running total
- **Mistake to know:** One round too many: from 0 with `i <= 3` runs 4 times, not 3. *(Met by the author, 25 Nov.)*
- **Your turn:** Add up all the numbers from 1 to 100. The answer is 5050.

### 10. Repeat until it is done

Repeat when you do not know the number of rounds.

- **New:** `for` with only a check; `for { }` never stops by itself; `break` leaves the loop; Ctrl+C stops a program that hangs
- **Mistake to know:** A loop that never ends, because nothing inside it changes what the check asks. The lesson also shows that the check only comes before a round, so 400 a week ends at 1200, not at 1000.
- **Your turn:** You get 1 rupee, and it doubles every day. After how many days do you have more than 1000?

### 11. Choose from many

Pick one of several answers without a long chain of ifs.

- **New:** `switch` compares one value with each `case`; only the first match runs; `default` is for everything else
- **Mistake to know:** Forgetting that the program goes on after the switch. The line below it always prints; what you want on all other days belongs in `default`. *(Met by the author, 26 Nov.)*
- **Your turn:** A traffic light is `"red"`, `"yellow"` or `"green"`. Print stop, wait or go, and "broken light" for anything else.

### 12. Give a job a name

Write a function once and use it many times.

- **New:** a function is a named list of steps; a parameter is a blank the caller fills in; nothing runs until you call it
- **Mistake to know:** Calling a function without the values it needs. Go shows what you gave (`have`) and what it wants (`want`).
- **Your turn:** Write `printTable(n int)`, which prints n x 1 to n x 5. Call it for 3 and for 8.

### 13. Functions that answer

Get a value back from a function, or two.

- **New:** the type after `( )` says what comes back; `return` gives the answer and ends the function; a function can return two values
- **Mistakes to know:** A path through the function that returns nothing, and an answer that nobody uses *(met by the author, 25 Nov)*.
- **Your turn:** Write `isEven(n int) bool` and `biggest(a, b int) int`. Print a few answers from each.

### Project: Savings planner

How many months until you can buy something, shown month by month. It must also give a sensible answer when you save nothing, or already have enough.

## Stage 3: Many values

**At the end:** You can keep lists and look things up, and count anything.

### 14. Keep a list

Keep many values under one name, and add more later.

- **New:** a slice is a list: `[]int{20, 35, 10}`; counting starts at 0; `len` counts, `append` adds
- **Mistakes to know:** Asking for a value that is not there. This is a crash while running (a panic), not a compile error. And calling `append` without keeping the longer list.
- **Your turn:** Start with an empty list of names (`var names []string`), add three, then print the first, the last and how many there are.

### 15. Go through a list

Do something with every value in a list.

- **New:** `range` gives the position and the value; `_` throws away the one you do not need; the value is a copy
- **Mistakes to know:** Only one name before `range`: that is the position, not the value. And changing the copy: `p = p * 2` changes nothing in the list; `prices[i] = p * 2` does.
- **Your turn:** From a week of temperatures, print the highest, and how many days were over 30.

### 16. A part of a list

Take the first few or the last few values.

- **New:** `list[1:3]` takes the positions 1 and 2, not 3; leave a side empty for "from the start" or "to the end"; a part looks at the same values; it is not a copy
- **Mistakes to know:** Taking the part for a separate copy. Change it, and the whole list shows the change. *(Met by the author, 27 Nov.)* And one value too few: `[0:2]` for the first three.
- **Your turn:** From six scores, highest first, print the top three, the others, and the last two.

### 17. Inside a text

Look at the letters and the words of a text.

- **New:** a letter is stored as a number; `string(r)` shows the letter again; single quotes for one letter: `'a'`; `strings.Fields` cuts a text into words; two imports
- **Mistakes to know:** Printing a letter and getting a number. Use `string(...)` around it. *(Met by the author, 25 Nov.)* And double quotes around one letter: `r == "a"`.
- **Your turn:** Count the letter a in `"banana"`, and the words in `"Go is fun to learn"`.

### 18. Look it up by name

Find a value by a word instead of a position.

- **New:** a map keeps pairs: a key and its value; a missing key gives the empty value, no error; `age, ok := ages["Meena"]` tells you if it is there
- **Mistake to know:** Writing into a map that was never made. `var ages map[string]int` is nil: reading works, writing crashes.
- **Your turn:** A shop has 5 apples and 2 pears. Sell one apple, remove the pears, and check if there are mangoes.

### 19. Count with a map

Count how often each word appears.

- **New:** `make(map[string]int)` makes an empty map; `counts[w]++` works because a missing key starts at 0; a map has no fixed order
- **Mistake to know:** Relying on the order of `range` over a map. It can change on every run. (`Println` sorts the keys, a loop does not.)
- **Your turn:** Count how often each letter appears in `"mississippi"`.

### Project: Vote counter

Count votes from one line of text and name the winner. It must say so when there is a tie, and when nobody voted.

**The reader can now also follow these DSA problems:** Contains Duplicate, Valid Anagram, Valid Palindrome and Binary Search. The course links to them. (Valid Parentheses has to wait for lesson 25: its solution uses `continue`.)

## Stage 4: Your own types

**At the end:** You can describe real things in code and give them behaviour.

### 20. Describe a thing

Keep the facts about one thing together.

- **New:** a struct is a form with named fields; a dot reaches one field: `b.Pages`; a field you leave out starts empty
- **Mistakes to know:** Writing the name of a field with a small letter. And no comma after the last field when every field has its own line.
- **Your turn:** Make a `Player` with a name and points. Put three players in a list and print the ones with more than 50 points.

### 21. Copies

Know when you are changing the original and when only a copy.

- **New:** `b := a` copies the whole struct; a function gets a copy too; to keep a change, return it and store it
- **Mistakes to know:** Expecting `addPages(a, 20)` to change `a`. It changed its own copy, and the copy is gone. *(Met by the author, 27 Nov.)* And changing the copy that `range` gives you.
- **Your turn:** Write `discount(p Product, percent int) Product`, which returns a cheaper product. Print the old and the new price.

### 22. Pointers

Let a function change your value, not a copy of it.

- **New:** a pointer is an address: where a value lives; `&x` gives the address; `*p` goes to that address
- **Mistakes to know:** Giving the value where an address is wanted. The fix is `&b`. And following a pointer that was never filled (`nil`), which crashes.
- **Your turn:** Write `reset(points *int)`, which sets a number back to 0, and use it on your own variable.

### 23. Methods

Attach a function to the thing it works on.

- **New:** a method is a function that belongs to a type; the value before the dot arrives as `r`; `room.Area()` reads like a question to the room
- **Mistakes to know:** Passing the value again: `room.Area(room)`. It already arrives through the dot. *(Met by the author, 21 Dec.)* And calling it like a function: `Area(room)`.
- **Your turn:** Give a `Book` with `Pages` and `PagesRead` two methods: `PagesLeft() int` and `Finished() bool`.

### 24. Methods that change things

Write a method whose change stays.

- **New:** `(t Tank)` works on a copy; `(t *Tank)` works on the original; use the same kind for all methods of a type
- **Mistake to know:** Forgetting the `*`. There is no error at all; the change is just lost.
- **Your turn:** Make a `Lamp` with `Brightness`. Write `Brighter()` (up by 10, never over 100) and `Off()`.

### Project: Small library

A shelf you can add books to, lend books from, and print. Lending must fail politely when the book is already lent, or is not on the shelf.

## Stage 5: Ready for trouble

**At the end:** You can handle bad input, and write code that works for many types.

### 25. When it can fail

Notice a problem and handle it, instead of using a wrong value.

- **New:** a function that can fail also returns an `error`; `err != nil` means something went wrong; check it on the very next line; `continue` skips to the next round of a loop
- **Mistakes to know:** Expecting "no error" to print as `nil`. It prints `<nil>`. *(Met by the author, 7 Dec.)* And throwing the error away with `_`.
- **Your turn:** Add up the numbers in `[]string{"10", "abc", "25"}`. Skip what is not a number, and say so.

### 26. Report a problem yourself

Write a function that says what went wrong.

- **New:** `errors.New("...")` makes an error; return the error last; return `nil` when all is well
- **Mistake to know:** Forgetting the `nil` when all is well.
- **Your turn:** Write `divide(a, b int) (int, error)` that reports a problem when b is 0. Call it both ways.

### 27. Nothing there: nil

Read a crash message, and stop the crash.

- **New:** `nil` means "points to nothing"; going to a nil address crashes the program; the crash names the file and the line
- **Mistake to know:** Using the answer without checking for `nil`.
- **Your turn:** Use `find` to add 10 pages to "Tea". For "Coffee", print a message instead of crashing.

### 28. Different things, one list

Write one function that works for several types.

- **New:** an interface lists the methods it needs; any type with those methods fits, by itself; fields do not count, only methods
- **Mistake to know:** Using a type that does not have the method. *(Met by the author, 4 Dec.)*
- **Your turn:** Make a `Dog` and a `Cat`, each with `Speak() string`. Put both in one list and let each speak.

### 29. Print it your way

Decide how your own type looks when it is printed.

- **New:** `Println` uses your `String()` method if there is one; `Sprintf` makes a text instead of printing it; this is an interface at work
- **Mistake to know:** Expecting `{Go Basics 120}` although the type has a `String()` method. *(Met by the author, 7 Dec.)*
- **Your turn:** Make a football `Score` with home and away goals that prints as `3-1`.

### 30. Hand over a function

Give a function to another function.

- **New:** a function can sit in a variable; no `( )` when you hand it over; `( )` calls it; a function can be written on the spot
- **Mistake to know:** Writing `double()` when handing it over. That calls it at once.
- **Your turn:** Write `keep(numbers []int, test func(int) bool) []int`, which keeps the numbers that pass. Keep the even ones.

### 31. Functions that remember

Make a function that keeps its own number between calls.

- **New:** a function can use names from around it; it uses the real variable, not a copy; each one you make remembers for itself
- **Mistake to know:** Thinking `next := newCounter()` already counts. It only makes the counter; each `next()` counts. *(Met by the author, 2 Dec.)*
- **Your turn:** Write `newTotal() func(int) int`: each call adds a number and returns the total so far.

### 32. Do this last

Say now what must happen when the function ends.

- **New:** `defer` waits until the function ends; `!` means "not"; it also runs after an early `return`; several run in reverse order
- **Mistake to know:** Expecting several defers in the order you wrote them. The last one runs first. *(Met by the author, 26 Nov.)*
- **Your turn:** Write a function that prints "start", does some work, and always prints "end", even when it returns early.

### Project: Order checker

Read order lines such as `tea 2 20`, add up the good ones and explain the bad ones. One bad line must never stop the others. Every problem must name its line.

## Stage 6: Prove that it works

**At the end:** You can test your code, and you are ready for Learn Go with Tests.

### 33. More than one file

Split a program into files that work together.

- **New:** one folder is one package; all files in it see each other; a capital first letter lets other packages use a name
- **Mistakes to know:** Running only one file with `go run main.go`. Use `go run .` for the whole folder. And forgetting that every file needs its own imports.
- **Your turn:** Move the functions of your Order checker into a file of their own. Nothing else may change.

### 34. Your first test

Let Go check your function for you.

- **New:** a test compares `got` with `want`; the file ends in `_test.go`, the name starts with `Test`; silence is good: a test only speaks when it fails
- **Mistakes to know:** Swapping `got` and `want` in the message. It then sends you looking in the wrong place. *(Met by the author, 22 Dec.)* And a test name with a small letter: it never runs.
- **Your turn:** Write tests for `parse` from the Order checker: one good line and one bad line. Then break `parse` and watch a test fail.

**Then these Go concepts pages, in this order:** Testing with go test → Integers: more checks, and examples → Iteration: loops, benchmarks and examples → Arrays and slices: Sum, SumAll and SumAllTails → Structs, methods and interfaces → Pointers and errors.

## Stage 7: Several things at once

**At the end:** You can run work side by side, safely.

No new lessons are needed. Read these Go concepts pages in this order: Goroutines → Channels → Buffered channels → Range and close → Select → Default selection → Data races → sync.Mutex → SafeCounter.

Harder, for later: Equivalent Binary Trees and Web Crawler.

## What is different from the path the author took

The author started with A Tour of Go on 23 November and finished it on 15 December.

- **Starts lower.** Go's official first tutorial asks for "some programming experience". This plan asks for none.
- **Lists and maps come before pointers.** The Tour starts with pointers, before there is anything useful to point at. Here they arrive when a function needs to change a struct.
- **Errors come early in stage 5,** before interfaces, because real programs meet bad input first.
- **Left out for now:** square roots, picture exercises, rot13, readers, type assertions and generics. None of them is needed to reach the Go concepts pages.

## Not covered yet

Reading from the keyboard, reading files and command-line options. They are not in the author's notes yet. They would make a good stage of their own later, because they turn the projects into tools people can use.
