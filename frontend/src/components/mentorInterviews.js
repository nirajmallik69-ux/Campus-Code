// Each case has two independent prompts, three choices and a shared debrief.
// The first prompt maps to choice one, the second to choice two.
const cases = [
  [
    [
      ["How would you serve support tickets in arrival order?", "How would you undo the latest edit first?", "Queue", "Stack", "Set", "Queues remove the oldest entry. Stacks remove the newest."],
      ["Which structure would you use for fast membership checks on distinct IDs?", "How would you store a score for each student ID for fast lookup?", "Hash set", "Hash map", "Unsorted list", "A set records presence. A map associates a value with each key."],
      ["How would you find a name in a sorted array by halving the search space?", "How would you locate a name in an unsorted stream with no index?", "Binary search", "Sequential scan", "Heap extraction", "Ordering lets binary search eliminate half the candidates. A raw stream may require checking every entry."]
    ],
    [
      ["How would you find the fewest transfers in an unweighted route graph?", "How would you minimize travel time with varying positive edge costs?", "BFS", "Dijkstra", "Topological ordering", "BFS expands by hop count. Dijkstra orders the frontier by cumulative cost."],
      ["How would you retain the ten largest readings in a stream?", "How would you retain the ten smallest readings in a stream?", "Bounded min-heap", "Bounded max-heap", "FIFO buffer", "Evict the least desirable retained value. For top values this is the minimum, for bottom values the maximum."],
      ["How would you answer repeated range sums on immutable data in constant time after linear preprocessing?", "How would you support both point increments and range sums in logarithmic time?", "Prefix sums", "Fenwick tree", "Sorted copy", "Prefix differences answer static queries. A Fenwick tree updates and combines logarithmically many blocks."]
    ],
    [
      ["How would you track connectivity as undirected edges arrive without deletions?", "How would you identify all mutually reachable groups in a directed graph?", "Union-find", "Tarjan SCC", "Prim", "Union-find merges components on insertion. Strong components require checking directed reachability."],
      ["Which structure supports range additions and range maximum queries in logarithmic time?", "Which static index provides constant-time range minima using overlapping power-of-two blocks?", "Lazy segment tree", "Sparse table", "Binary heap", "Lazy tags defer updates. A sparse table combines two overlapping precomputed minima."],
      ["How would you match thousands of dictionary patterns in one text scan using failure links?", "Which single-pattern algorithm reuses a prefix table after mismatches?", "Aho-Corasick", "KMP", "Quicksort", "Aho-Corasick uses a trie with failure links. KMP tracks the longest reusable prefix of one pattern."]
    ]
  ],
  [
    [
      ["What would you launch for workers needing separate address spaces?", "What would you launch for workers sharing the same heap by default?", "Processes", "Threads in one process", "File descriptors", "Processes isolate virtual memory. Threads share their process heap."],
      ["What state describes a worker waiting for disk input?", "What state describes a runnable worker waiting for a CPU?", "Blocked", "Ready", "Terminated", "A blocked worker needs an event. A ready worker only needs CPU time."],
      ["Where would a C program normally keep an automatic local array?", "Where would it normally allocate a buffer with malloc?", "Stack", "Heap", "Code segment", "Typical implementations use stack frames for automatic locals and heap storage for dynamic allocations."]
    ],
    [
      ["How would you limit a resource pool to four simultaneous borrowers?", "How would you guard a critical section with ownership restricted to one thread?", "Counting semaphore", "Mutex", "Barrier", "A semaphore tracks permits. A mutex has a single owner."],
      ["How would you share pages after fork until either process writes?", "How would you defer loading executable pages until their first access?", "Copy-on-write", "Demand paging", "Busy waiting", "Copy-on-write delays copying shared data. Demand paging delays bringing pages into memory."],
      ["Why are two workers stuck each holding the lock needed by the other?", "Why might a low-priority worker never run despite other workers completing?", "Deadlock", "Starvation", "Page fault", "A circular lock dependency can halt both workers. Starvation denies one worker progress."]
    ],
    [
      ["How would you let a low-priority lock holder temporarily run at its waiter's higher priority?", "How would you gradually raise priorities based on time spent waiting in the ready queue?", "Priority inheritance", "Aging", "Shortest job first", "Inheritance follows a lock dependency. Aging rewards waiting time."],
      ["How would you invalidate stale translations on other cores after unmapping a page?", "How would you distinguish translations across processes to reduce context-switch flushes?", "TLB shootdown", "Address space identifiers", "Disk compaction", "Shootdowns invalidate remote entries. Identifiers tag translations with their owning address space."],
      ["Why do unrelated counters on one cache line slow down when updated by different cores?", "Why can alternating writes by different cores to the very same counter cause coherence traffic?", "False sharing", "True sharing", "External fragmentation", "Coherence works on cache lines. Different variables sharing a line cause false sharing, while the same variable is truly shared."]
    ]
  ],
  [
    [
      ["How would you uniquely identify each order with a required key?", "How would you ensure an order references an existing customer?", "Primary key", "Foreign key", "Default value", "Primary keys identify rows. Foreign keys enforce references."],
      ["How would you filter purchases before grouping by store?", "How would you filter stores by total sales after grouping?", "WHERE", "HAVING", "ORDER BY", "WHERE filters input rows. HAVING filters aggregate groups."],
      ["How would you list every customer including those without orders, with customers on the left?", "How would you list only customer-order pairs that match?", "LEFT JOIN", "INNER JOIN", "CROSS JOIN", "A left join retains unmatched left rows. An inner join requires a match."]
    ],
    [
      ["How would you count every row including missing emails?", "How would you count populated emails including duplicates?", "COUNT(*)", "COUNT(email)", "COUNT(DISTINCT email)", "Counting an expression skips nulls. Counting rows includes them."],
      ["How would you assign unique sequential positions even for tied sales?", "How would you give tied sales equal positions without leaving gaps?", "ROW_NUMBER", "DENSE_RANK", "RANK", "Row numbers are unique. Dense ranks count distinct ordering values."],
      ["How would you make a successful transfer permanent at transaction end?", "How would you cancel the entire uncommitted transfer on failure?", "COMMIT", "ROLLBACK", "SAVEPOINT", "Commit finalizes a transaction. Rollback discards its uncommitted changes."]
    ],
    [
      ["Two doctors each see the other on duty and update different rows, leaving nobody on duty. Diagnose the anomaly.", "Two clients read the same balance and blindly overwrite each other's changes. Diagnose the anomaly.", "Write skew", "Lost update", "Dirty read", "Write skew violates a shared invariant through separate writes. Lost updates overwrite the same data."],
      ["Which join would you favor to match two large unsorted tables by equality when the smaller fits in memory and neither has indexes?", "Which join can stream two already ordered inputs by advancing both cursors?", "Hash join", "Merge join", "Unindexed nested loops", "Hash joins build a lookup table. Merge joins exploit matching input order."],
      ["How would you spread tenants across servers by tenant ID?", "How would you keep a second copy of the same rows on another server for failover?", "Horizontal sharding", "Replication", "Vertical partitioning", "Sharding divides rows between nodes. Replication maintains copies."]
    ]
  ],
  [
    [
      ["What defines the blueprint for a Java invoice?", "What represents a particular invoice created with new?", "Class", "Instance", "Package", "A class defines structure and behavior. Each instance carries its own state."],
      ["How would you restrict Java field access to the declaring class and its nest?", "How would you expose a method to all callers of a publicly accessible class?", "private", "public", "protected", "Private members are confined to the class nest. Public members are available to callers with access to the type."],
      ["How would you model a car owning its engine for the engine's entire lifetime?", "How would you model a car as a specialized vehicle using a base class?", "Composition", "Inheritance", "Method overloading", "Composition models ownership. Inheritance models specialization."]
    ],
    [
      ["How would you support Java methods with the same name and different parameter lists?", "How would a subclass specialize an inherited instance method with the same signature?", "Overloading", "Overriding", "Boxing", "Overloading selects among signatures. Overriding changes an inherited implementation."],
      ["How would you swap pricing algorithms at runtime through a common interface?", "How would you notify several subscribers whenever a price changes?", "Strategy", "Observer", "Singleton", "Strategies encapsulate interchangeable behavior. Observers subscribe to changes."],
      ["How would you wrap an incompatible library behind the interface your app expects?", "How would you wrap an object to add logging while preserving its existing interface?", "Adapter", "Decorator", "Builder", "An adapter translates interfaces. A decorator adds behavior behind the same interface."]
    ],
    [
      ["A subtype rejects inputs promised valid by its parent. Which design principle is violated?", "Clients must implement unrelated methods on a huge interface. Which principle is violated?", "Liskov substitution", "Interface segregation", "Dependency inversion", "Subtypes must honor parent contracts. Focused interfaces avoid forcing unused dependencies."],
      ["In Java, what resolves the overloaded signature using declared argument types?", "In Java, what selects the overriding instance implementation using the actual receiver?", "Compile-time resolution", "Runtime dispatch", "Garbage collection", "Java chooses the overload at compile time and dispatches overridden instance methods at runtime."],
      ["Which Java wildcard allows reading Numbers from a list of any Number subtype?", "Which Java wildcard lets you add Integers to lists of Integer or its supertypes?", "? extends Number", "? super Integer", "? extends Object", "Upper bounds support typed reads. Lower bounds let you safely insert the specified type."]
    ]
  ],
  [
    [
      ["How would you resolve a website name into an IP address?", "How would you automatically assign a new laptop an IPv4 configuration?", "DNS", "DHCP", "SMTP", "DNS resolves names. DHCP leases network configuration."],
      ["Which device forwards frames by MAC address within a LAN?", "Which device should be a laptop's default gateway to reach a remote subnet?", "Layer 2 switch", "Router", "Repeater", "Switches learn MAC locations. Routers use destination IP prefixes."],
      ["Which transport offers an ordered reliable byte stream?", "Which transport sends independent datagrams without built-in retransmission?", "TCP", "UDP", "ARP", "TCP handles ordering and recovery. UDP leaves delivery policies to applications."]
    ],
    [
      ["How would you indicate that a conditional GET can reuse a cached representation unchanged?", "How would you indicate that a POST created a resource successfully?", "304", "201", "204", "304 validates cached content. 201 signals creation."],
      ["Which DNS record would you publish to point an ordinary subdomain at another hostname as an alias?", "Which record would you publish to indicate the mail exchanger for a domain?", "CNAME", "MX", "AAAA", "CNAME names an alias target. MX identifies a mail destination."],
      ["How would you keep a fast TCP sender from overwhelming a slow receiver?", "How would you limit a TCP sender when the network path is overloaded?", "Flow control", "Congestion control", "Name resolution", "The receiver advertises buffer space. Congestion control responds to path conditions."]
    ],
    [
      ["Which TLS extension signals the intended hostname before the server selects a certificate?", "Which TLS extension negotiates an application protocol such as HTTP/2?", "SNI", "ALPN", "OCSP stapling", "SNI identifies the virtual host. ALPN negotiates the application protocol."],
      ["How would you distribute requests using active connection counts to favor idle servers?", "How would you map cache keys to nodes while limiting remapping when membership changes?", "Least connections", "Consistent hashing", "Round robin", "Least connections tracks current load. Consistent hashing stabilizes key placement."],
      ["How would you advertise reachable prefixes between autonomous systems using path attributes?", "Which link-state protocol would you use within an area to compute shortest paths using Dijkstra?", "BGP", "OSPF", "RIP", "BGP exchanges path information between systems. OSPF computes routes from a link-state database."]
    ]
  ]
];

export function interviewCases(topic, level) {
  return cases[topic][level].flatMap(([first, second, a, b, c, why]) => [
    [first, a, b, c, why],
    [second, b, a, c, why]
  ]);
}
