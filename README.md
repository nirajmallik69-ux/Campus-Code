<p align="center">
  <a href="https://campus-code-switch.vercel.app/"><img src="frontend/public/campus-code-logo.png" width="390" alt="Campus Code — Code. Compete. Climb."></a>
</p>

<p align="center">
  <a href="https://campus-code-switch.vercel.app/#leaderboard">View leaderboard</a> ·
  <a href="https://campus-code-switch.vercel.app/auth">Student login</a> ·
  <a href="https://campus-code-switch.vercel.app/about">About</a> ·
  <a href="#local-development">Local development</a>
</p>

# Campus Code

Campus Code combines results from five coding platforms into one leaderboard for Silicon University. Check the top three, compare your campus and year ranks, or open a student's public profile to see where their points came from.

## Getting ranked

1. Sign in with your `@silicon.ac.in` email and the one-time code sent to your inbox.
2. Complete your profile with your SIC ID and at least one coding handle. **Check the spelling before confirming.** An administrator must correct a locked handle.
3. Open your dashboard to review your stats. The server schedules a sync every two hours, so a new solve may take time to appear.
4. Use **All Years**, **Year 1–4** or **IMCA Final** on the leaderboard. Share your profile at `/student/<sicId>`.

**Campus Bot** is the AI mentor. Signed-in students can ask about their coding progress. The default allowance is 10 questions per day and resets at midnight in India.

## How points work

The leaderboard adds points from all linked accounts. The same solve count can produce different scores depending on the platform and difficulty.

| Platform | Scoring |
| --- | --- |
| LeetCode | Easy earns 1 point, Medium 2 and Hard 3. |
| Codeforces | Each distinct accepted problem earns 1 point up to rating 1200, 2 for 1201–1699 and 3 from 1700. For unrated problems, the index determines the tier (A/B, C, or other). |
| HackerRank | Easy, Medium and Hard earn 1, 2 and 3 points. If only a total is available, the server estimates the split. It rounds 60% up for Easy and 30% down for Medium, then assigns the remainder to Hard. |
| CodeChef | Below rating 700 or unrated, every 10 solves earn 1 point. At 700–1599, every 4 earn 1 point. At 1600 or above, each solve earns 1 point. Only complete groups count. |
| GeeksforGeeks | Easy, Medium and Hard earn 1, 2 and 3 points. School and Basic earn zero. |

For example, 19 CodeChef solves at a rating of 1100 earn **4 points**. Three more Medium solves on LeetCode add **6 points**, for a total of **10**.

When scores tie, [the ranking service](backend/services/rankService.js) compares Hard counts, then Medium counts, highest first. It breaks remaining ties by name and then SIC ID, both in ascending order without regard to case.

## Local development

Use Node.js 20 or later, npm and a separate development MongoDB database. The [Express server](backend/server.js) requires Brevo and Cloudinary settings at startup. Use development credentials for email and photo uploads.

### 1. Prepare the API

```sh
git clone https://github.com/nirajmallik69-ux/Campus-Code.git
cd Campus-Code/backend
npm ci
```

Copy [backend/.env.example](backend/.env.example) to `backend/.env`. In PowerShell use `Copy-Item .env.example .env`. On macOS or Linux use `cp .env.example .env`. Replace the example values before starting the server.

| Setting | Purpose |
| --- | --- |
| `MONGO_URI`, `JWT_SECRET` | Development database URI and a unique signing secret |
| `EMAIL_USER`, `BREVO_API_KEY` | Verified sender and Brevo key for sign-in codes |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Profile photo uploads |
| `PORT`, `FRONTEND_URL` | The API defaults to port 5000. The server already allows `http://localhost:5173`. Set additional origins as a comma-separated list. |
| `REDIS_URL` | Optional shared cache. Leave blank for in-memory caching. |
| `GEMINI_API_KEY`, `AI_DAILY_LIMIT` | Configure Campus Bot. Remove unused example keys, including numbered backup keys. |

Run `npm run dev` in `backend/`. Open [the health endpoint](http://localhost:5000/api/health) to check the API and database connection.

### 2. Start the web app

In a second terminal, from the repository root, run the following commands.

```sh
cd frontend
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). The web app uses `http://localhost:5000/api` by default. See the [frontend guide](frontend/README.md) for a different API URL, production builds and logo assets.

## Explore the code

- [App routes](frontend/src/App.jsx) cover public pages, onboarding, student accounts and administration.
- [Scheduled jobs](backend/services/scheduler.js) handle profile syncs and academic year progression.
- [Platform services](backend/services/) collect stats and calculate scores. [AI routes](backend/routes/aiRoutes.js) manage mentor requests and daily credits.
- [Architecture notes](docs/SCALABILITY_AND_MONGODB_OPTIMIZATIONS.md) cover MongoDB queries, ranking and caching.

Built by [Niraj Mallik](https://linkedin.com/in/nirajmallik) · Powered by [SWITCH](https://switchclub.netlify.app/)
