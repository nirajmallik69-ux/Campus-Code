# How points work

The leaderboard adds points from all linked accounts. The same solve count can produce different scores depending on the platform and difficulty.

| Platform | Scoring |
| --- | --- |
| LeetCode | Easy earns 1 point, Medium 2 and Hard 3. |
| Codeforces | Each distinct accepted problem earns 1 point up to rating 1200, 2 for 1201–1699 and 3 from 1700. For unrated problems, the index determines the tier (A/B, C, or other). |
| HackerRank | Easy, Medium and Hard earn 1, 2 and 3 points. If only a total is available, the server estimates the split. It rounds 60% up for Easy and 30% down for Medium, then assigns the remainder to Hard. |
| CodeChef | Below rating 700 or unrated, every 10 solves earn 1 point. At 700–1599, every 4 earn 1 point. At 1600 or above, each solve earns 1 point. Only complete groups count. |
| GeeksforGeeks | Easy, Medium and Hard earn 1, 2 and 3 points. School and Basic earn zero. |

For example, 19 CodeChef solves at a rating of 1100 earn **4 points**. Three more Medium solves on LeetCode add **6 points**, for a total of **10**.

When scores tie, [the ranking service](../backend/services/rankService.js) compares Hard counts, then Medium counts, highest first. It breaks remaining ties by name and then SIC ID, both in ascending order without regard to case.
