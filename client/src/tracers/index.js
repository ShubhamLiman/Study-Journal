// Tracers turn a custom input into visualizer steps, so the learner can watch any input run.
// Pure JavaScript (no browser APIs): the validator imports these files in Node too.
//
// A tracer is an object:
// {
//   inputName:   "nums",                       // shown before the input box, e.g. "nums ="
//   placeholder: "[1, 2, 3, 1]",               // example shown in the empty input box
//   hint:        "Up to 20 integers, e.g. [5, 3, 5]",
//   parse(text)  -> { ok: true, args } | { ok: false, error: "friendly message" }
//   run(args)    -> { label: "nums = [5, 3, 5]  →  true", steps: [ ...steps ] }
// }
// Steps use exactly the same shape as the "steps" of a trace in data/problems/<slug>.json:
// { lines: { go, rust, python, java }, explain, vars, check?, structures, returned }.
// For every preset trace that has an "input" object, run(input) must reproduce that trace's
// label and steps exactly; scripts/validate-data.js checks this.

import { bestTimeToBuyAndSellStockTracer } from "./best-time-to-buy-and-sell-stock.js";
import { binarySearchTracer } from "./binary-search.js";
import { containsDuplicateTracer } from "./contains-duplicate.js";
import { groupAnagramsTracer } from "./group-anagrams.js";
import { twoSumBruteTracer, twoSumMapTracer, twoSumOnePassTracer } from "./two-sum.js";
import { validAnagramTracer } from "./valid-anagram.js";
import { validPalindromeTracer } from "./valid-palindrome.js";
import { validParenthesesTracer } from "./valid-parentheses.js";
import { reverseListLoopTracer, reverseListRecursiveTracer } from "./reverse-linked-list.js";
import { mergeTwoSortedListsTracer } from "./merge-two-sorted-lists.js";
import { linkedListCycleTracer } from "./linked-list-cycle.js";
import { invertBinaryTreeTracer } from "./invert-binary-tree.js";
import { maximumDepthOfBinaryTreeTracer } from "./maximum-depth-of-binary-tree.js";
import { sameTreeTracer } from "./same-tree.js";
import { climbingStairsBottomUpTracer, climbingStairsMemoTracer, climbingStairsPlainTracer } from "./climbing-stairs.js";
import { beautifulArrayTracer } from "./beautiful-array.js";
import { oddEvenLinkedListTracer } from "./odd-even-linked-list.js";
import { minCostClimbingStairsTracer } from "./min-cost-climbing-stairs.js";
import { houseRobberTracer } from "./house-robber.js";
import { houseRobberIITracer } from "./house-robber-ii.js";

// Register each new problem's tracer here, keyed by its slug. A problem with several approaches has
// one tracer per approach, keyed "slug/approach-id"; all of them must accept the same input.
const TRACERS = {
  "best-time-to-buy-and-sell-stock": bestTimeToBuyAndSellStockTracer,
  "binary-search": binarySearchTracer,
  "contains-duplicate": containsDuplicateTracer,
  "group-anagrams": groupAnagramsTracer,
  "two-sum/brute-force": twoSumBruteTracer,
  "two-sum/map": twoSumMapTracer,
  "two-sum/one-pass": twoSumOnePassTracer,
  "valid-anagram": validAnagramTracer,
  "valid-palindrome": validPalindromeTracer,
  "valid-parentheses": validParenthesesTracer,
  "reverse-linked-list/loop": reverseListLoopTracer,
  "reverse-linked-list/recursive": reverseListRecursiveTracer,
  "merge-two-sorted-lists": mergeTwoSortedListsTracer,
  "linked-list-cycle": linkedListCycleTracer,
  "maximum-depth-of-binary-tree": maximumDepthOfBinaryTreeTracer,
  "invert-binary-tree": invertBinaryTreeTracer,
  "same-tree": sameTreeTracer,
  "climbing-stairs/recursion": climbingStairsPlainTracer,
  "climbing-stairs/memo": climbingStairsMemoTracer,
  "climbing-stairs/bottom-up": climbingStairsBottomUpTracer,
  "beautiful-array": beautifulArrayTracer,
  "odd-even-linked-list": oddEvenLinkedListTracer,
  "min-cost-climbing-stairs": minCostClimbingStairsTracer,
  "house-robber": houseRobberTracer,
  "house-robber-ii": houseRobberIITracer,
};

/** Returns the tracer for a problem (or for one of its approaches), or null if it has none yet. */
export function getTracer(slug, approachId = null) {
  return TRACERS[approachId ? `${slug}/${approachId}` : slug] ?? null;
}
