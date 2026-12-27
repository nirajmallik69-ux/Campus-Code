import catalog from "./dailyCatalog.json" with { type: "json" };

// Topic guidance is original. Only the named challenge links go off site.
const hints = {
  Array: "Trace a tiny array and identify which running values can replace a repeated scan.",
  Stack: "What information becomes usable in reverse order? Decide exactly when to pop.",
  Queue: "Think about processing items in arrival order. Which entries are expired?",
  String: "Mark character boundaries on a short example. Check repeats, empty input and the final character.",
  Math: "Write down the first few cases and look for a recurring arithmetic pattern or invariant.",
  "Hash Table": "Try indexing the information you keep looking up. Decide whether the value should be a count, a position or a set.",
  "Two Pointers": "Choose the range between two indices. What can you safely discard when you advance one?",
  "Binary Search": "Find an ordered range or a monotone feasibility check. State which half you can eliminate.",
  "Binary Search Tree": "Use the subtree ordering. Consider which branch can be ruled out or whether sorted traversal helps.",
  Tree: "Decide what each child should return to its parent and how a leaf handles the base case.",
  "Linked List": "Draw the links and save the next pointer before changing any edge.",
  "Dynamic Programming": "Define a state for the smallest remaining subproblem. List its transitions and base cases before filling a table.",
  Greedy: "Try a local choice on a small case. Justify it by showing how an optimal solution can adopt that choice.",
  Sort: "After sorting, what becomes adjacent? Preserve the original indices if the result needs them.",
  "Binary Heap": "Keep the next best candidate at the root and work out when it must be replaced.",
  Graph: "Identify vertices, allowed transitions and edge costs before selecting a traversal.",
  "Depth-First Search": "Describe what one recursive call visits and when a node should be marked seen.",
  "Breadth-First Search": "Choose a starting frontier and expand one layer at a time. Track states when adding them.",
  Backtracking: "Try one decision, recurse, then undo it. Which partial choices are impossible to complete?",
  Recursion: "Write a base case and identify the smaller input that makes each recursive call terminate.",
  Simulation: "List state changes in order and check whether any updates must happen simultaneously.",
  "Bit Manipulation": "Write a small input in binary. Check which bits need to be counted, compared or toggled.",
  Design: "List each operation and its desired cost. Choose a representation that preserves those guarantees.",
  Geometry: "Draw the coordinates. Look for symmetry, squared distances or orientation tests to avoid precision loss.",
  "Constructive Algorithms": "Build a solution for the smallest valid size. Identify a rule that preserves the constraints when extending it."
};

export function dailyChallenge(day, level) {
  const entries = catalog[level];
  const index = Math.floor(Date.parse(day) / 86400000);
  const [name, slug, topic, hint, solution] = entries[((index % entries.length) + entries.length) % entries.length];
  return { name, topic, hint: hint || hints[topic], solution, url: "https://leetcode.com/problems/" + slug + "/" };
}
