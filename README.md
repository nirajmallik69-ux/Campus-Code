<a href="https://campus-code-switch.vercel.app/"><img width="100%" src="docs/images/campus-code.png" alt="Campus Code homepage with sample rankings"></a>

<div align="center">

  <sub>Campus Code brings five coding platforms into one leaderboard for Silicon University students.</sub>

  <p>
    <a href="https://campus-code-switch.vercel.app/#leaderboard"><img alt="View leaderboard" src="https://img.shields.io/badge/View_leaderboard-2146b6?style=flat-square" height="24"></a>
    <a href="https://campus-code-switch.vercel.app/auth"><img alt="Student login" src="https://img.shields.io/badge/Student_login-202739?style=flat-square" height="24"></a>
    <a href="https://github.com/nirajmallik69-ux/Campus-Code/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/nirajmallik69-ux/Campus-Code?style=flat-square&amp;color=2146b6&amp;labelColor=202739" height="24"></a>
  </p>
</div>

> [!NOTE]
> Anyone can [browse the leaderboard](https://campus-code-switch.vercel.app/#leaderboard). You need a Silicon University email to join.

---

## How do I join?

1. Open [Student Login](https://campus-code-switch.vercel.app/auth) and enter your `@silicon.ac.in` email.
2. Enter the one-time code from your inbox.
3. Complete your profile with your SIC ID and at least one coding handle.

> [!TIP]
> Check each username before you confirm. Only an administrator can change a linked handle.

## Screenshots

Filter the leaderboard by year, branch or platform. Select a student to see their public profile.

<img width="100%" src="docs/images/rankings.png" alt="Dark mode leaderboard showing the top three students, platform filters and scores">

<sub>Both screenshots use sample profiles and scores.</sub>

## FAQ

<details>
  <summary>Which platforms can I link?</summary>

LeetCode, Codeforces, HackerRank, CodeChef and GeeksforGeeks. You can join with just one account.

</details>

<details>
  <summary>How is my rank calculated?</summary>

Campus Code adds the points from your linked profiles. For example, three Medium problems on LeetCode earn six points. CodeChef uses your contest rating and solve count. See the [scoring rules and tie-breakers](docs/SCORING.md).

</details>

<details>
  <summary>Why hasn't my latest solve appeared?</summary>

Campus Code checks for updates every two hours. If a solve is still missing after the next sync, check the username on your profile.

</details>

<details>
  <summary>What does Campus Bot do?</summary>

Campus Bot is an AI mentor that answers questions about your coding progress. Students get 10 questions a day by default. Credits reset at midnight IST.

</details>

## How do I run Campus Code locally?

Follow the [development guide](docs/DEVELOPMENT.md) to start the Express API and React app. The [architecture notes](docs/SCALABILITY_AND_MONGODB_OPTIMIZATIONS.md) explain how rankings, caching and background updates work.

## Contributing

[Report a bug](https://github.com/nirajmallik69-ux/Campus-Code/issues/new) with the steps to reproduce it, your browser and what you expected to happen. Remove personal information from screenshots.

For a code change, open a pull request explaining what changed and how you tested it. Include before and after screenshots for visual changes.

---

Built by [Niraj Mallik](https://linkedin.com/in/nirajmallik) · Powered by [SWITCH](https://switchclub.netlify.app/)
