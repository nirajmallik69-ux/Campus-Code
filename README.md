<div align="center">

  <a href="https://campus-code-switch.vercel.app/">
    <img src="frontend/public/campus-code-logo.png" width="390" alt="Campus Code — Code. Compete. Climb.">
  </a>

  <br>

  <sub>Campus Code brings five coding platforms into one leaderboard for Silicon University students.</sub>

  <p>
    <a href="https://campus-code-switch.vercel.app/#leaderboard"><img alt="View leaderboard" src="https://img.shields.io/badge/View_leaderboard-2146b6?style=flat-square" height="24"></a>
    <a href="https://campus-code-switch.vercel.app/auth"><img alt="Student login" src="https://img.shields.io/badge/Student_login-202739?style=flat-square" height="24"></a>
    <a href="https://github.com/nirajmallik69-ux/Campus-Code/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/nirajmallik69-ux/Campus-Code?style=flat-square&amp;color=2146b6&amp;labelColor=202739" height="24"></a>
    <a href="LICENSE"><img alt="GPL v3.0" src="https://img.shields.io/badge/License-GPL%20v3-2146b6?style=flat-square&amp;labelColor=202739" height="24"></a>
  </p>
</div>

> [!NOTE]
> Anyone can [browse the leaderboard](https://campus-code-switch.vercel.app/#leaderboard). You need to be a Silicon University's student to join.

---

## How do I join?

1. Open [Student Login](https://campus-code-switch.vercel.app/auth) and enter your `@silicon.ac.in` email.
2. Enter the one-time code from your inbox.
3. Complete your profile with your SIC ID and at least one coding handle.

> [!TIP]
> Check each username before you confirm. Only an administrator can change a linked handle.

## Screenshots

Filter the leaderboard by year, branch or platform. Select a student to see their public profile.

<img width="100%" src="docs/images/campus-code.png" alt="Campus Code homepage in light mode with sample rankings">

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

Want to send a fix? Read [CONTRIBUTING](.github/CONTRIBUTING.md).

> [!WARNING]
> AI written code is fine, blind AI slop is not. Read it, run it and understand it before you send it.

Found a bug? Report it on [issues](https://github.com/nirajmallik69-ux/Campus-Code/issues) with your browser version, device, the page you were on and what went wrong. A screenshot or screen recording helps. Hide any personal details first.

## Projects behind Campus Code

| Project | Used for |
| --- | --- |
| [React](https://react.dev/) and [Vite](https://vite.dev/) | Building the web app |
| [Express](https://expressjs.com/) and [Node.js](https://nodejs.org/) | API requests and scheduled updates |
| [MongoDB](https://www.mongodb.com/) and [Mongoose](https://mongoosejs.com/) | Profiles, scores and ranks |
| [Redis](https://redis.io/) | Leaderboard caching |
| [GSAP](https://gsap.com/), [Motion](https://motion.dev/) and [Phosphor](https://phosphoricons.com/) | Animations and interface icons |

### APIs and services

> [!NOTE]
> Campus Code is an independent project. We have no affiliation with LeetCode, Codeforces, HackerRank, CodeChef, GeeksforGeeks or any other third-party service listed below. None of these services sponsors or endorses Campus Code.

| Source | What Campus Code uses |
| --- | --- |
| [LeetCode](backend/services/leetcodeService.js) | GraphQL profile data and accepted problems by difficulty |
| [Codeforces](backend/services/codeforcesService.js) | User profiles, accepted submissions and problem ratings |
| [HackerRank](backend/services/hackerrankService.js) | Public profiles, badges, challenge history and [HackerRank Stats](https://hackerrank-stats.tashif.codes/) |
| [CodeChef](backend/services/codechefService.js) | Public profile pages and [CP Rating API](https://cp-rating-api.vercel.app/) for fallback lookups |
| [GeeksforGeeks](backend/services/geeksforgeeksService.js) | Profile and practice endpoints for solved problems by difficulty |
| [Google Gemini](backend/services/geminiService.js) | Campus Bot responses |
| [Brevo and Resend](backend/config/email.js) | Sign-in codes and email notifications |
| [Cloudinary](backend/routes/studentRoutes.js) | Profile photo uploads and removal |

## License

Campus Code is licensed under the [GNU General Public License v3.0](LICENSE).

Built by [Niraj Mallik](https://linkedin.com/in/nirajmallik) · Powered by [SWITCH](https://switchclub.netlify.app/)

## Star History

<a href="https://www.star-history.com/?repos=nirajmallik69-ux%2FCampus-Code&amp;type=date&amp;legend=top-left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=nirajmallik69-ux/Campus-Code&amp;type=date&amp;theme=dark&amp;legend=top-left">
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=nirajmallik69-ux/Campus-Code&amp;type=date&amp;legend=top-left">
    <img width="100%" alt="Campus Code GitHub stars over time" src="https://api.star-history.com/chart?repos=nirajmallik69-ux/Campus-Code&amp;type=date&amp;legend=top-left">
  </picture>
</a>

<div align="center">
  <sub>If Campus Code helps you track your progress, consider starring the repository.</sub>
</div>
