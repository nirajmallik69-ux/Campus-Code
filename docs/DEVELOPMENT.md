# Local development

Use Node.js 20 or later, npm and a separate development MongoDB database. The [Express server](../backend/server.js) requires Brevo and Cloudinary settings at startup. Use development credentials for email and photo uploads.

### 1. Prepare the API

```sh
git clone https://github.com/nirajmallik69-ux/Campus-Code.git
cd Campus-Code/backend
npm ci
```

Copy [backend/.env.example](../backend/.env.example) to `backend/.env`. In PowerShell use `Copy-Item .env.example .env`. On macOS or Linux use `cp .env.example .env`. Replace the example values before starting the server.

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

Open [localhost:5173](http://localhost:5173). The web app uses `http://localhost:5000/api` by default. See the [frontend guide](../frontend/README.md) for a different API URL, production builds and logo assets.

## Explore the code

- [App routes](../frontend/src/App.jsx) cover public pages, onboarding, student accounts and administration.
- [Scheduled jobs](../backend/services/scheduler.js) handle profile syncs and academic year progression.
- [Platform services](../backend/services/) collect stats and calculate scores. [AI routes](../backend/routes/aiRoutes.js) manage mentor requests and daily credits.
- [Architecture notes](../docs/SCALABILITY_AND_MONGODB_OPTIMIZATIONS.md) cover MongoDB queries, ranking and caching.

## Daily rank history

The API saves a snapshot at midnight India time and checks for a missing snapshot when it starts. If the server is asleep, the first successful run that day records the available ranks. Days when the server never runs stay blank. An hourly check retries failed writes.

Each record holds the internal user ID, date, academic year, campus rank, year rank and total points. The first record for a student on a given day is kept. Account deletion also removes that student's history. This collection grows by one document per ranked student per day. Monitor database storage as participation grows.

The overall and year leaderboards compare each rank with its matching daily snapshot. An upward arrow means the rank number decreased. A dash means no change. Missing snapshots and platform or branch rankings have no indicator.

### Automatic leaderboard updates

The homepage listens to `GET /api/leaderboard/events` while visible. The API sends a revision after scheduled and admin bulk syncs finish recalculating ranks, and after a daily snapshot is saved. The browser refreshes the active results and campus summary on a new revision. A repeated heartbeat leaves the table alone. After 90 seconds without a heartbeat, the browser fetches updated data and reconnects.

The event stream is local to each API process. Use an unbuffered proxy for this route. If the scheduler moves to a separate worker or the API scales to multiple replicas, broadcast revisions across processes using a shared message channel.

From `backend/`, run `node --test` to run the backend tests. The snapshot integration test requires `TEST_MONGO_PORT` pointing to a local test MongoDB instance on the loopback interface. It creates and removes a uniquely named test database.
