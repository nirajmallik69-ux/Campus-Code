import { generated } from "./mentorGenerators.js";
import { interviewCases } from "./mentorInterviews.js";
export { dailyChallenge } from "./dailyChallenge.js";

export const levels = ["Easy", "Medium", "Hard"];
export const topics = ["DSA", "Operating systems", "DBMS", "OOP", "Networking"];

export function goalProgress(goal, report) {
  const rank = goal.kind === "rank";
  const monthly = goal.kind === "monthly";
  const current = rank ? report.campusRank : monthly ? report.points - goal.base : report.points;
  if ((rank && !current) || (monthly && goal.month !== report.day.slice(0, 7))) return null;
  const remaining = Math.max(0, rank ? current - goal.target : goal.target - current);
  const distance = rank ? goal.base - goal.target : monthly ? goal.target : goal.target - goal.base;
  return { current, remaining, percent: Math.min(100, Math.max(0, Math.round(100 * (1 - remaining / Math.max(1, distance))))) };
}

// Each row contains the prompt, correct answer, two alternatives and feedback.
const bank = [
  [
    [
      ["Which structure suits an undo history?", "Stack", "Queue", "Min-heap", "Undo removes the latest action first. A stack gives last-in, first-out order."],
      ["What order does a standard queue preserve?", "First in, first out", "Largest first", "Most recent first", "New items join the back and leave from the front."],
      ["What is the time cost of indexing an array?", "O(1)", "O(n)", "O(log n)", "The address follows directly from the base address, index and element size."]
    ],
    [
      ["How would you find the fewest edges between two vertices in an unweighted graph?", "Breadth-first search", "Depth-first search", "Prim's algorithm", "Breadth-first search visits distance layers in increasing order."],
      ["Which structure supports eviction of the least recently used key in expected constant time with fast lookup?", "Hash map and doubly linked list", "Sorted array", "Single stack", "The map finds the node, and the list moves or removes it in constant time."],
      ["What cost do n consecutive appends to a doubling dynamic array incur from empty?", "O(n) total", "O(n²) total", "O(log n) total", "The sizes copied on growth form a geometric series bounded by a constant times n."]
    ],
    [
      ["What is the amortized cost of union or find with path compression and union by rank?", "Inverse Ackermann", "Linear", "Square root", "Rank limits tree growth and path compression flattens previously traversed chains."],
      ["How many times can an index enter and leave a monotonic deque during a sliding maximum scan?", "Once each", "Once per window containing it", "Logarithmically many", "Once removed for expiry or dominance an index is never needed again."],
      ["What condition lets a prefix sum comparison count subarrays with target sum k?", "A previous prefix equals current prefix minus k", "Both prefixes are positive", "The sequence is sorted", "Subtracting a previous prefix isolates the interval. Count matching earlier prefixes, including the empty prefix."]
    ]
  ],
  [
    [
      ["Which resource do threads in the same process normally share?", "Address space", "Stack pointer", "Program counter", "Threads see the same process memory but maintain their own execution state."],
      ["What does a context switch preserve?", "Execution state of the outgoing task", "A copy of every file", "A new physical CPU", "The kernel saves registers so a paused task can resume."],
      ["What triggers a page fault?", "Access requiring OS handling of a page mapping", "Every cache miss", "A timer tick", "An absent or disallowed mapping can trap to the operating system."]
    ],
    [
      ["Which scheduling policy rotates runnable tasks using time slices?", "Round robin", "First come first served", "Non-preemptive shortest job first", "After a time slice the runnable task returns to the queue."],
      ["How can a fixed ordering of lock acquisition prevent deadlock?", "It rules out circular wait", "It removes mutual exclusion", "It removes context switches", "If every thread acquires locks in increasing order, a wait cycle cannot close."],
      ["What is copy-on-write after fork?", "Sharing pages until a write needs a private copy", "Copying the entire address space immediately", "Rejecting writes permanently", "A write fault lets the kernel copy only a modified shared page."]
    ],
    [
      ["How does priority inheritance address priority inversion?", "Temporarily boost the lock holder", "Suspend the waiting high-priority task forever", "Delete the lock", "The holder inherits the waiting priority so medium-priority work is less likely to delay release."],
      ["Why recheck a condition in a loop after waking?", "The predicate can already be false", "The mutex has been destroyed", "Wait always returns a timeout", "Spurious wakeups or another thread consuming the resource can invalidate the predicate."],
      ["What is a TLB shootdown for?", "Invalidate stale translations on other cores", "Evict all data caches", "Free every page table", "A mapping change must become visible to other processors that cached the old translation."]
    ]
  ],
  [
    [
      ["What identifies each row uniquely and disallows nulls?", "Primary key", "View", "Default value", "A primary key enforces unique, non-null identification."],
      ["Which join keeps unmatched rows from the left table?", "Left outer join", "Inner join", "Cross join with an empty table", "A left join supplies nulls for missing right-side columns."],
      ["Which aggregate counts rows including those with null fields?", "COUNT(*)", "COUNT(nullable_column)", "SUM(nullable_column)", "COUNT(*) counts rows while COUNT(column) ignores nulls."]
    ],
    [
      ["Which ACID property makes a transaction all or nothing?", "Atomicity", "Isolation", "Durability", "Atomicity means partial modifications are rolled back if the transaction fails."],
      ["Which predicate best uses the leading column of an index on (year, score)?", "year = 2", "score > 500 alone", "name = 'Sam'", "Rows with the same year form a contiguous range in the index."],
      ["Which SQL clause filters groups after aggregation?", "HAVING", "WHERE", "ORDER BY", "WHERE filters input rows. HAVING evaluates conditions on groups."]
    ],
    [
      ["Which anomaly can snapshot isolation permit when transactions update different rows based on a shared predicate?", "Write skew", "Dirty read", "Reading uncommitted inserts", "Separate writes can avoid a direct conflict while jointly violating an invariant."],
      ["What must happen before flushing a dirty page under write-ahead logging?", "Persist the corresponding log records", "Delete the transaction log", "Finish every active transaction", "Recovery needs durable records describing changes before those pages reach disk."],
      ["What do serializable transactions guarantee?", "An outcome equivalent to some serial execution", "Every read avoids blocking", "No transaction can abort", "Serialization orders effects logically even when operations overlap in time."]
    ]
  ],
  [
    [
      ["What protects a class invariant by controlling access to its fields?", "Encapsulation", "Overloading", "Recursion", "Methods can validate changes before modifying private state."],
      ["What is an instance of a class called?", "Object", "Package", "Namespace", "An object represents a concrete instance with its own state."],
      ["Which relationship best describes a car containing an engine?", "Composition", "Method overriding", "Class inheritance", "A car has an engine as a component."]
    ],
    [
      ["What selects an overridden virtual method at runtime?", "The receiver's dynamic type", "The source file name", "The number of fields", "Dynamic dispatch resolves the implementation for the actual object."],
      ["What distinguishes overloading from overriding in Java?", "Different parameter lists", "Only changing return types", "Only changing access modifiers", "Overloaded methods share a name but differ in their parameter lists."],
      ["How can a service accept a fake clock for tests?", "Inject a clock interface", "Read the system clock directly", "Hard-code test dates", "An injected dependency supplies a controllable time source without changing the service."]
    ],
    [
      ["Which change can violate substitutability in an override?", "Strengthening a precondition", "Accepting extra valid inputs", "Providing stronger result guarantees", "Existing callers can pass any input accepted by the base contract."],
      ["What is the risk of invoking an overridable method inside a Java base constructor?", "Subclass state may be uninitialized", "Overloading is disabled", "Every field becomes immutable", "Dynamic dispatch may reach subclass code before its constructor has initialized its fields."],
      ["Why split an interface with many unrelated methods?", "Clients can depend on smaller contracts", "Every implementation must use inheritance", "It prevents all runtime errors", "Interface segregation avoids forcing clients to implement operations they do not support."]
    ]
  ],
  [
    [
      ["What does DNS commonly resolve for a web client?", "A host name to an IP address", "A file to a process ID", "An IP address to a TCP port", "A and AAAA records provide IPv4 and IPv6 addresses."],
      ["Which protocol presents a reliable ordered byte stream?", "TCP", "UDP", "ICMP", "TCP uses sequence numbers and retransmissions to deliver ordered bytes."],
      ["Which device forwards packets between IP networks?", "Router", "Repeater", "Passive hub", "A router chooses a next hop using a routing table."]
    ],
    [
      ["What is the standard TCP handshake order?", "SYN, SYN-ACK, ACK", "ACK, SYN, FIN", "FIN, ACK, SYN", "The peers exchange and acknowledge their initial sequence numbers."],
      ["What does a TCP receive window protect?", "Receiver buffer capacity", "DNS cache lifetime", "Routing table size", "Flow control limits outstanding data according to the receiver's available space."],
      ["What does an HTTP 304 response tell a caching client?", "Reuse the validated cached representation", "Retry with a new password", "Delete the resource", "A conditional request found the existing representation still valid."]
    ],
    [
      ["Why can one lost TCP segment delay multiple HTTP/2 streams?", "TCP delivers bytes in order", "Servers allow only one open stream", "DNS must be repeated", "All streams on that connection share the same ordered transport."],
      ["What happens to a sender's congestion window after packet loss in classic TCP Reno?", "It is reduced", "It always doubles", "It becomes the receiver's buffer size", "Reno treats loss as congestion and reduces its sending window."],
      ["Why can a retry of a timed-out payment POST duplicate an operation?", "The first request may already have committed", "TCP changes the request body", "A timeout guarantees rollback", "A lost response leaves execution uncertain. An idempotency key can let the server recognize a retry."]
    ]
  ]
];

function shuffle(values) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

export function pool(topic, level, mode) {
  const t = topics.indexOf(topic);
  const l = levels.indexOf(level);
  const interview = mode === "Mock interview";
  const rows = interview ? interviewCases(t, l) : [
    ...bank[t][l],
    ...Array.from({ length: 6 }, (_, v) => generated(t, l, v)).flat()
  ];
  return rows.map(([prompt, correct, b, c, explanation], id) => ({
    id, prompt, correct, explanation, options: [correct, b, c],
    family: interview ? Math.floor(id / 2) : id < 3 ? id : 3 + (id - 3) % 6
  }));
}

const fallback = new Map();

export function practiceKey(account, topic, level, mode) {
  return JSON.stringify(["practice-v1", account, topic, level, mode]);
}

export function progress(key) {
  let data = fallback.get(key);
  if (!data) {
    try { data = JSON.parse(localStorage.getItem(key)); }
    catch { data = null; }
  }
  const ids = list => Array.isArray(list) ? [...new Set(list.filter(Number.isInteger))] : [];
  return {
    seen: ids(data?.seen),
    missed: ids(data?.missed),
    sinceReview: Number.isInteger(data?.sinceReview) ? data.sinceReview : 0
  };
}

export function recordAnswer(key, item, choice) {
  const data = progress(key);
  const { id } = item;
  data.seen = [...data.seen.filter(x => x !== id), id];
  data.missed = data.missed.filter(x => x !== id);
  if (choice !== item.correct) data.missed.push(id);
  data.sinceReview = item.review ? 0 : data.sinceReview + 1;
  try {
    localStorage.setItem(key, JSON.stringify(data));
    fallback.delete(key);
  } catch { fallback.set(key, data); }
  return data;
}

export function questions(topic, level, mode = "Quiz", history = { seen: [], missed: [], sinceReview: 0 }) {
  const items = pool(topic, level, mode);
  const { seen, missed, sinceReview } = history;
  const selected = [];
  const recent = seen.slice(-3);
  const due = missed.find(id => items[id] && !recent.includes(id));
  if (sinceReview >= 6 && due !== undefined) selected.push(items[due]);

  // Prefer new prompts, then replay in least recently answered order.
  const candidates = [
    ...shuffle(items.filter(item => !seen.includes(item.id))),
    ...seen.map(id => items[id]).filter(Boolean)
  ];
  // Spread remaining variants across the rounds left in this set.
  const freshCount = candidates.filter(item => !seen.includes(item.id)).length;
  const roundsLeft = Math.ceil((freshCount + selected.length) / 3);
  while (selected.length < 3) {
    const remaining = candidates.filter(item => !selected.includes(item));
    const fresh = remaining.filter(item => !seen.includes(item.id));
    const choices = fresh.length ? fresh : remaining.slice(0, 3);
    const diverse = choices.filter(item => !selected.some(other => other.family === item.family));
    const priority = fresh.length && diverse.find(item =>
      fresh.filter(other => other.family === item.family).length >= roundsLeft
    );
    selected.push(priority || diverse[0] || choices[0]);
  }
  return selected.map(item => ({
    ...item, review: missed.includes(item.id), options: shuffle(item.options)
  }));
}
