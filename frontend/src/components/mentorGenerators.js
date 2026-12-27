// Pure question factories. Values and distractors are derived together so the
// displayed explanation always refers to the numbers in the prompt.
function calc(prompt, correct, reason, low = correct - 1, high = correct + 1) {
  return [prompt, String(correct), String(low), String(high), reason + " Answer: " + correct + "."];
}

export function generated(topic, difficulty, variant) {
  const n = variant + 3;
  const k = n + 2;
  const p = 2 ** n;
  const triangle = n * (n + 1) / 2;
  const sum = (a, b) => a + b;
  const values = [n, k, n - 1, k * 2];
  const trace = values.join(", ");
  const code = source => "\n\n" + source;
  const factories = [
    [
      () => [
        calc("Trace Python. What is printed?" + code("a = [" + trace + "]\nprint(a[-2] + a[0])"), 2*n-1, "Index -2 reads the penultimate element. Add it to the first."),
        calc("A stack receives " + n + " pushes followed by two pops. How many items remain if it started empty?", n-2, "Subtract the two removals from the number of pushes."),
        calc("Debug this Python loop. For a list of length " + k + ", how many valid accesses occur before the first IndexError?" + code("for i in range(len(a) + 1):\n    print(a[i])"), k, "Indices zero through length minus one work. Remove the extra + 1."),
        calc("How many comparisons does a full unsuccessful linear search of " + 3*n + " entries make, comparing the key once per entry?", 3*n, "An unsuccessful linear search examines every item."),
        calc("Trace Python. What is printed?" + code("x = " + n + "\nfor i in range(3):\n    x += i\nprint(x)"), n+3, "The loop adds zero, one and two."),
        calc("How many edges are in a tree with " + p + " vertices?", p-1, "A tree has one fewer edge than vertices.")
      ],
      () => [
        calc("Count the calls to visit in this Python loop." + code("for i in range(1, " + (n+1) + "):\n    for j in range(i):\n        visit(j)"), triangle, "The inner loop runs 1 through " + n + " times. This is quadratic growth.", n*n, triangle-1),
        calc("A sorted array has " + (p-1) + " distinct elements. How many midpoint probes can a successful standard binary search need in the worst case?", n, "The balanced decision tree has log2(length + 1) levels."),
        calc("Trace the Python slice. What is printed?" + code("a = [" + trace + "]\nprint(sum(a[::2]))"), values.filter((_,i)=>i%2===0).reduce(sum), "The step of two selects positions zero and two."),
        calc("A connected undirected graph has " + (n+4) + " vertices and " + (2*n+5) + " edges. How many edges are outside a spanning tree?", n+2, "Subtract V minus one tree edges from E."),
        calc("Debug a ring buffer. Its capacity is " + k + " and the last slot is occupied. Which divisor wraps (index + 1) % divisor to zero and visits every slot exactly once per cycle?", k, "Take the remainder modulo the capacity, not the last valid index."),
        calc("How many length-" + n + " contiguous windows fit in an array of length " + (3*n+1) + "?", 2*n+2, "The last start index is length minus width. Include start zero.")
      ],
      () => [
        calc("A full recursion tree splits " + p + " items into equal halves down to singletons. How many calls are made including leaves?", 2*p-1, "A full binary tree has one fewer internal node than leaves.", p, p*n),
        calc("For " + n + " items, how many ordered pairs (S,T) of subsets satisfy T contained in S, allowing equality?", 3**n, "Each item belongs to neither set, S alone, or both sets.", p, p*p),
        calc("A graph has " + k + " vertices. How many entries are in a subset DP table indexed by every vertex subset paired with one endpoint inside that subset?", k*2**(k-1), "Choose the endpoint and any subset of the remaining vertices.", k*2**k, 2**k),
        calc("A bottom-up merge sort on " + p + " elements copies each element once per merge level. How many such element copies occur?", n*p, "Multiply the array length by its base-two logarithm.", p-1, p*(n+1)),
        calc("Trace this Python loop. How many iterations occur?" + code("x = " + (p-1) + "\nwhile x:\n    x &= x - 1"), n, "Each pass clears the least significant set bit. The input has " + n + " ones."),
        calc("An array of " + k + " zeros is scanned for zero-sum subarrays. A prefix-count implementation forgets the initial empty prefix. How many subarrays does it miss?", k, "It misses exactly the subarrays starting at index zero. Seed frequency zero with one.")
      ]
    ],
    [
      () => [
        calc(n + " processes each start 3 threads including the main thread. How many threads exist?", 3*n, "Multiply the process count by the number of threads per process."),
        calc("A process uses " + n + " full pages of 4 KiB each. How many KiB is this?", 4*n, "Page count times page size gives the allocation."),
        calc("A job waits " + k + " ms, runs for " + n + " ms and exits without I/O. What is its turnaround time in ms?", n+k, "Turnaround includes both waiting and execution."),
        calc("A counting semaphore starts at " + k + ". After three successful waits and one signal, what is its value?", k-2, "Each wait subtracts one and each signal adds one."),
        calc("A single CPU is idle for " + n*5 + " ms in a 100 ms interval. What is its utilization percentage?", 100-n*5, "Subtract idle time from the interval, then divide by the interval length.", n*5, 100-n*5-5),
        calc("A scheduler switches between tasks " + n + " times. Each switch costs 4 microseconds. What is the total overhead in microseconds?", n*4, "Add one switch cost for each transition.")
      ],
      () => [
        calc("A " + (4*n+1) + " KiB process uses 4 KiB pages. How many pages must be allocated?", n+1, "Round the number of pages up to cover the final partial page."),
        calc("Round robin uses a 4 ms quantum. An uninterrupted CPU-bound job requires " + (4*n-2) + " ms. How many slices does it use?", n, "Divide the total burst by the quantum and round up."),
        calc("Under FCFS, " + k + " jobs arrive together and each runs for 2 ms. What is the last job's waiting time in ms?", (k-1)*2, "Every preceding job contributes two milliseconds."),
        calc("Virtual addresses have " + (n+20) + " bits. With 4 KiB pages, how many virtual page number bits remain?", n+8, "A 4 KiB page needs twelve offset bits."),
        calc("A CPU spends " + n + " ms computing and 2 ms switching on every cycle. What is the cycle length in microseconds?", (n+2)*1000, "Add both times and convert milliseconds to microseconds.", n*1000, n+2),
        calc("A FIFO cache with " + n + " frames receives the distinct pages 1 through " + k + " in order, then page 1 again. How many faults occur from empty?", k+1, "All distinct pages fault and the oldest page was evicted before its reuse.")
      ],
      () => [
        calc("Each of " + n + " processes may need 4 units of one reusable resource. What minimum pool guarantees at least one can finish even if each holds 3?", 3*n+1, "One additional unit beyond three per process permits a completion and release."),
        calc("A TLB lookup takes 5 ns, a RAM access 100 ns and a miss adds one RAM access. With " + (100-n) + "% hits, what is the mean access time in ns?", 105+n, "Pay 105 ns always and 100 ns more on the miss fraction."),
        calc("A " + (n+24) + "-bit virtual space uses a flat page table, 4 KiB pages and four-byte entries. How many KiB does the full table occupy?", 2**(n+4), "Subtract 12 offset bits, multiply entry count by four, then divide bytes by 1024.", 2**(n+3), 2**(n+5)),
        calc("An algorithm spends " + n*10 + "% of its time in a perfectly parallel section. With two cores and no overhead, how many ms remain from 100 ms?", 100-n*5, "Only the parallel fraction is halved."),
        calc("After fork, " + k + " resident pages are shared copy-on-write. The child writes to " + n + " distinct pages, parent writes none. How many physical data pages back both processes now?", k+n, "Each distinct child write adds one private copy."),
        calc("A disk spins at " + n*1000 + " RPM. What is the mean rotational wait in ms, rounded to two decimals?", Number((30/n).toFixed(2)), "Mean delay is half a revolution, or 30000 divided by RPM.", Number((60/n).toFixed(2)), Number((15/n).toFixed(2)))
      ]
    ],
    [
      () => [
        calc("A table has " + k + " rows and two NULL amounts. What does COUNT(amount) return?", k-2, "COUNT(column) ignores null values."),
        calc("A Cartesian product joins " + n + " rows to " + k + " rows. How many result rows?", n*k, "Every left row pairs with each right row."),
        calc("A query selects three columns from " + k + " qualifying rows without DISTINCT. How many result rows?", k, "Projection preserves rows unless duplicates are removed."),
        calc("One transaction inserts " + k + " rows into an empty table then rolls back. A second transaction commits " + n + " inserts. How many rows remain?", n, "The first transaction's inserts are undone."),
        calc("A relation has " + n + " columns and a two-column primary key. How many columns are outside that key?", n-2, "Subtract the two key attributes from the degree."),
        calc("A table contains the integers 1 to " + k + " once each. How many rows match WHERE id BETWEEN 2 AND " + n + "?", n-1, "BETWEEN includes both endpoints.")
      ],
      () => [
        calc("A left join has " + n + " matched left rows with three matches each and two unmatched left rows. How many result rows?", 3*n+2, "Each unmatched left row still produces one result."),
        calc("There are " + k + " distinct non-null group keys plus four null keys. How many groups does SQL GROUP BY produce?", k+1, "Null grouping keys form one additional group."),
        calc("A table has " + n*100 + " records. A page holds 32 records with no spanning. How many pages are required?", Math.ceil(n*100/32), "Round the number of pages up."),
        calc("One table has " + k + " unique IDs and another has " + n + ". Exactly two IDs overlap. How many distinct IDs does UNION return?", k+n-2, "Add the sizes and subtract the overlap once."),
        calc("Debug SELECT COUNT(*) FROM T WHERE x = NULL in standard SQL. T contains " + n + " NULLs. How many rows does the corrected IS NULL condition match?", n, "Equality with NULL is unknown. IS NULL selects every null entry."),
        calc("A table stores amounts 1 through " + n + " once each. What is SUM(amount) over all rows?", triangle, "Use the arithmetic series formula n times (n plus one) divided by two.")
      ],
      () => [
        calc("A B+ tree has " + n + " internal levels with four children per internal node. How many full leaf pages?", 4**n, "Multiply by the fanout once per internal level.", 4**(n-1), 4**(n+1)),
        calc("External merge sort starts with " + p + " runs. With binary merging, how many merge passes are required?", n, "Each pass halves the run count."),
        calc("A block nested-loop join uses " + k + " buffers, reserving two. Outer has " + (n*n+1) + " pages. How many inner scans?", n+1, "Each block holds buffers minus two outer pages. Divide and round up."),
        calc("An equijoin has one matching key with " + n + " copies on the left and " + k + " on the right. How many pairs does SELECT DISTINCT left.id, right.id yield if both IDs are unique row identifiers?", n*k, "All matching row pairs have distinct identifier pairs."),
        calc("A relation has " + n + " attributes, one single-attribute candidate key and no other candidate keys. How many superkeys?", p/2, "Include the key and independently select any subset of the other attributes.", p, p-1),
        calc("A serial transaction log has " + k + " committed operations and " + n + " uncommitted operations, all updates already flushed before a crash. In an undo-only recovery model how many updates must be undone?", n, "Undo all changes belonging to incomplete transactions.")
      ]
    ],
    [
      () => [
        calc("A class has one static counter and two instance fields. Across " + n + " objects, how many field slots exist including the static field?", 2*n+1, "Static state is shared. Each object owns two instance fields."),
        calc("Python trace: what is printed?" + code("class Box:\n    size = " + n + "\nb = Box()\nb.size += 2\nprint(b.size)"), k, "The instance reads the class default and writes its own value."),
        calc("An object starts at " + k + " and its decrement method subtracts one. After three calls what is its value?", k-3, "Method calls update the same object's state."),
        calc("A Java array of length " + n + " is filled with references to one existing object. How many entries reference it?", n, "Copying references creates aliases for the same instance."),
        calc("A constructor increments a shared count by two. From zero, how much is recorded after " + k + " constructions?", 2*k, "All instances update one class-level counter."),
        calc("A base class exposes " + n + " public methods. A subclass adds two and overrides one. Counting these method signatures only, how many public methods are available?", k, "An override replaces an implementation without adding another signature.")
      ],
      () => [
        calc("A virtual method returns " + n + " in Base and twice that in Derived. A base reference holds a Derived. What is returned?", 2*n, "Runtime dispatch selects the override."),
        calc("A shallow copy shares a list of length " + k + ". The copy appends two items. What length does the original see?", k+2, "Both objects reference the same mutable list."),
        calc("A deep copy duplicates an independent list with " + n + " elements. Three items are appended to the copy. How many elements remain in the original?", n, "An independent copy isolates subsequent mutations."),
        calc("In Java, constructing a child runs a base initializer adding " + n + " to a counter and a child initializer multiplying it by 3. Starting at zero, what is the result?", 3*n, "The base initializer runs before the child initializer."),
        calc("A Java interface declares " + k + " abstract methods. A superclass already implements two. How many more must a concrete subclass implement?", k-2, "Inherited compatible methods satisfy part of the contract."),
        calc("A decorator adds 2 to a wrapped return value per layer. With " + n + " layers and an initial result of 4, what is returned?", 2*n+4, "Each decorator applies its transformation once.")
      ],
      () => [
        calc("An observer list starts with " + k + " listeners. Each event notifies a snapshot and one listener unsubscribes after each event. How many callbacks across the first three events?", 3*k-3, "Add the original count, one fewer and two fewer."),
        calc("A composite has " + n + " levels of binary branching. Each leaf returns 3 and internal nodes sum children. What does the root return?", p*3, "Each level doubles the number of leaves.", p, p*6),
        calc("An adapter converts a " + k + " second timeout to milliseconds and a decorator then adds 250 ms. What reaches the service?", k*1000+250, "Conversion precedes adding the millisecond offset.", k*1000, k+250),
        calc("Debug repeated registration. A single callback is added twice per setup during " + n + " setups to a list allowing duplicates. How many excess invocations occur on one event if exactly one was intended?", 2*n-1, "Subtract one intended invocation from the registration count."),
        calc("A base contract accepts every integer at least zero. A subtype rejects all values below " + k + ". How many valid base inputs are now rejected?", k, "Zero through the new minimum minus one are lost, violating substitutability."),
        calc("A reference-counted object starts with " + n + " strong owners. Two owners release and one weak reference is added. How many strong owners remain?", n-2, "Weak references do not retain the object.")
      ]
    ],
    [
      () => [
        calc("How many bits are in a payload of " + k + " bytes?", k*8, "A byte contains eight bits."),
        calc("A link sends 3 megabits per second for " + n + " seconds. How many megabits are sent?", n*3, "Throughput times elapsed time gives transferred data."),
        calc("An IPv4 prefix is /" + (32-n) + ". How many host bits remain?", n, "Subtract the prefix length from 32."),
        calc("A client sends " + k + " requests with one response each. How many application messages are exchanged?", k*2, "Each exchange has two messages."),
        calc("A one-way path takes " + n + " ms. If the return path takes 4 ms with no processing delay, what is the RTT in ms?", n+4, "Add forward and reverse delays."),
        calc("A payload of " + n*100 + " bytes gains a 20-byte header. How many bytes are transmitted?", n*100+20, "Add the header size to the payload length.")
      ],
      () => [
        calc("How many ordinary usable host addresses in an IPv4 /" + (32-n) + " subnet, excluding network and broadcast?", p-2, "Two of the addresses are reserved."),
        calc("A packet starts with TTL " + k + " and crosses three routers. What TTL remains?", k-3, "Each forwarding router reduces TTL by one."),
        calc("TCP sends " + n*100 + " bytes starting at sequence 500. What next sequence number is acknowledged after complete in-order receipt?", 500+100*n, "The acknowledgment indicates the next expected byte."),
        calc("A stop-and-wait protocol takes " + k + " ms per successful transaction. How long for " + n + " transactions in ms?", n*k, "No transactions overlap, so their times add."),
        calc("How many /" + (24+n) + " address blocks fit in one /24 block?", p, "Each additional prefix bit doubles the block count.", p/2, p*2),
        calc("A 100 Mbps link has RTT " + n + " ms. How many kilobits are in the bandwidth-delay product using decimal units?", 100*n, "One Mbps times one millisecond equals one kilobit.")
      ],
      () => [
        calc("TCP slow start begins at one segment and doubles each RTT. At the end of " + n + " RTTs with no loss or cap, how many segments are in the window?", p, "Double once per round trip.", p-1, p*2),
        calc("A " + n*1480 + "-byte IPv4 payload crosses a 1500-byte MTU. With 20-byte headers, what is the final fragment offset in eight-byte units?", (n-1)*185, "Each prior fragment carries 1480 bytes or 185 offset units.", n*185, (n-1)*1480),
        calc("A selective repeat protocol has " + n + "-bit sequence numbers. What is the maximum equal sender and receiver window size avoiding ambiguity?", p/2, "The sequence space must cover two windows.", p-1, p),
        calc("An ideal store-and-forward path has " + n + " links. Four equal packets each take 2 ms per link. Ignoring all other delays, when does the fourth packet arrive in ms?", 2*(n+3), "The first packet takes all link times, then three more serialization intervals."),
        calc("A timeout estimator uses new SRTT = (7 × old SRTT + sample) / 8. With old 80 ms and sample " + (80+8*n) + " ms, what is the new SRTT in ms?", 80+n, "Add one eighth of the difference between sample and old estimate."),
        calc("A 1 Gbps path has " + n + " ms RTT. How many decimal kilobytes of window fill this path?", n*125, "Multiply bandwidth by delay and convert bits to bytes.", n*1000, n*250)
      ]
    ]
  ];
  return factories[topic][difficulty]();
}
