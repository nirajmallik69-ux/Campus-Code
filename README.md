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
> Anyone can [browse the leaderboard](https://campus-code-switch.vercel.app/#leaderboard). Only Silicon University students can register. Complete your profile to compare students and use Campus Bot.

---

## How do I join?

1. Open [Student Login](https://campus-code-switch.vercel.app/auth) and enter your `@silicon.ac.in` email.
2. Enter the one-time code from your inbox.
3. Complete your profile with your SIC ID and at least one coding handle.

> [!TIP]
> Check each username before you confirm. Only an administrator can change a linked handle.

## Screenshots

<sub>All screenshots use fictional student profiles and sample scores.</sub>

<img width="100%" src="docs/images/campus-code.png" alt="Campus Code home page with the top three students and their daily rank changes">

### Campus leaderboard

Filter by year, branch or platform. The arrows show rank changes since the first snapshot of the day in IST. The leaderboard updates automatically after each two-hour sync.

<img width="100%" src="docs/images/rankings.png" alt="Dark mode leaderboard with daily rank changes, platform filters and the Compare Students button">

### Head-to-head comparison

Select [Compare Students](https://campus-code-switch.vercel.app/compare) to compare ranks, points and solves across all five platforms. Copy the link to share the same students and metric with another registered student.

<img width="100%" src="docs/images/compare.png" alt="Head-to-head comparison showing a 43-point gap and scores on each platform">

### Campus Bot

Ask about your rank, the gap to the top 10 or your progress over the past week. On mobile, open **Campus Bot** from the navigation menu. On desktop, select the robot and expand the chat for more space to read code.

<p align="center">
  <img width="358" src="docs/images/campus-bot.png" alt="Campus Bot showing a student's rank, profile and sync shortcuts, and the points for three Medium solves">
</p>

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

Campus Bot uses synced scores and daily snapshots for supported ranking, comparison and progress questions. These answers cost no AI credits and remain available after you reach your daily limit.

Coding help and personalized study plans use Gemini. Students get 10 AI credits per day by default. Credits reset at midnight IST. Regenerating a completed AI answer uses one credit.

Chat history and feedback stay in the current browser tab until you sign out or close the tab. You can keep up to 12 conversations with the latest 20 exchanges in each. For AI requests, Campus Bot sends your question and up to four recent exchanges to Gemini. Personalized study plans also include a summary of your coding stats.

</details>

## How do I run Campus Code locally?

Follow the [development guide](docs/DEVELOPMENT.md) to start the Express API and React app. The [architecture notes](docs/SCALABILITY_AND_MONGODB_OPTIMIZATIONS.md) explain how rankings, caching and background updates work.

## Contributing

Want to send a fix? Read [CONTRIBUTING](.github/CONTRIBUTING.md).

> [!WARNING]
> **Direct pushes by AI agents are not allowed.** You may use AI to help write code. Review the diff, test the change and push it yourself. See the [AI contribution rules](.github/CONTRIBUTING.md#llm-usage).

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
| [Google Gemini](backend/services/geminiService.js) | Coding help and personalized study plans |
| [Brevo and Resend](backend/config/email.js) | Sign-in codes and email notifications |
| [Cloudinary](backend/routes/studentRoutes.js) | Profile photo uploads and removal |

## License

Campus Code is licensed under the [GNU General Public License v3.0](LICENSE).

Built by [Niraj Mallik](https://linkedin.com/in/nirajmallik) · Powered by [SWITCH](https://switchclub.netlify.app/)

## Star History

<a href="https://github.com/nirajmallik69-ux/Campus-Code/stargazers">
  <img width="100%" alt="Campus Code star history on GitHub" src="https://raw.githubusercontent.com/nirajmallik69-ux/Campus-Code/star-history/stars.svg">
</a>

<sub>The [daily chart](.github/workflows/star-history.yml) groups current [GitHub stargazers](https://github.com/nirajmallik69-ux/Campus-Code/stargazers) by the date they starred the repository (UTC).</sub>

<div align="center">
  <sub>If Campus Code helps you track your progress, consider starring the repository.</sub>
</div>
