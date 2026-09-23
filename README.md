# Campus Code 🚀

<div align="center">

![Campus Code Logo](./CC.png)

**Silicon University's Competitive Coding Leaderboard**

[![Node.js](https://img.shields.io/badge/Node.js-v18%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-5.x-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5.x-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![LeetCode](https://img.shields.io/badge/LeetCode-GraphQL-FFA116?style=for-the-badge&logo=leetcode&logoColor=black)](https://leetcode.com/)

</div>

---

## 📌 Overview

**Campus Code** is the official competitive programming leaderboard platform designed exclusively for **Silicon University**. It connects students' public LeetCode profiles to an interactive, real-time campus leaderboard.

Instead of scraping profiles or relying on third-party API rate limits, Campus Code queries LeetCode's direct GraphQL infrastructure with automated background synchronization, robust concurrency handling, deterministic multi-level ranking, and full administrative auditability.

---

## ✨ Key Features & Capabilities

### 🎓 1. Institutional Authentication & Onboarding
- **Silicon University Restricted**: Only verified `@silicon.ac.in` institutional email addresses are permitted.
- **Passwordless OTP Login**: 6-digit cryptographic OTP generated and delivered via email (Nodemailer / Brevo API), hashed with `bcrypt` in MongoDB with a 5-minute expiration.
- **Dedicated Rate Limiting**: Max 5 OTP requests per 15 minutes per IP, with a 60-second cooldown per individual email.
- **Onboarding Workflow**: First-time users register their Full Name, SIC ID, Academic Year (1 to 4), WhatsApp Number, and verified LeetCode Username, accompanied by explicit Terms & Conditions acceptance.
- **Dual JWT Token Architecture**: Short-lived access tokens (~15 mins) paired with rotating refresh tokens (~7 days) stored securely in MongoDB, supporting silent token refresh on 401 responses.

---

### 📊 2. LeetCode Integration & Scoring Engine
- **Direct GraphQL Queries**: Queries LeetCode's official GraphQL gateway (`matchedUser`, `profile.ranking`, `submitStatsGlobal.acSubmissionNum`) with browser headers and exponential backoff retry on 429 rate limits.
- **Difficulty-Weighted Points System**:
  $$\text{LeetCode Points} = (\text{Easy Solved} \times 1) + (\text{Medium Solved} \times 2) + (\text{Hard Solved} \times 3)$$
- **Global Rank Tracking**: Synchronizes each student's worldwide LeetCode rank alongside campus stats.
- **Immediate First-Time Sync**: When a student completes onboarding, their stats are synced immediately so their profile and dashboard display live numbers from day one.

---

### 🏆 3. Leaderboards & Podium
- **Overall Campus Leaderboard**: Comprehensive campus-wide rankings with pagination and client-side instant search filtering.
- **Year-Wise Batches (1st to 4th Year)**: Dedicated year tabs allowing students to compare themselves against their peers in the same graduation batch.
- **Top 3 Podium**: Visual podium showcase featuring custom avatars, animated crowns, and real-time point badges for the top 3 coders.
- **Strict Tiebreaker Algorithm**:
  1. Higher **LeetCode Points**
  2. Case-insensitive Alphabetical **Name** (A–Z via MongoDB English collation)
  3. Alphanumeric **SIC ID** (A–Z)
- **Rank Ahead Calculations**: Shared rank calculation service powering public profiles, the student dashboard, and leaderboard `/me` endpoints identically.

---

### ⏱️ 4. Robust Sync Architecture
- **Automatic Background Sync**: A scheduled `node-cron` daemon runs every 2 hours, fetching a chunk of the stalest student profiles (`syncStaleStudentsChunk`).
- **In-Process Concurrency Guard**: Ensures sync runs never overlap or hammer external endpoints.
- **Failure-Tolerant Queue**: Stamped timestamps on failure prevent broken or changed LeetCode usernames from starving subsequent students in the queue.
- **Admin Batch Sync**: Admins can trigger campus-wide forced batch synchronization (`syncAllStudents`) with controlled concurrency (`concurrency: 2`, `delayMs: 1000`) designed to complete reliably without hitting HTTP gateway timeouts.
- **Individual Student Sync**: Force-sync any student on demand via the admin panel.

---

### 📅 5. Automated Year Progression & Graduation
- **Daily Progression Job**: Runs once daily at `03:15` (`yearProgressionService.js`).
- **Automatic Year Promotion**: Promotes Year 1, 2, and 3 students to the next year once 365 days have passed since their `yearUpdatedAt` timestamp.
- **Graduation Cleanup**: When Year 4 students complete their final year (365 days as Year 4), they are graduated and permanently removed:
  - Deletes student user record
  - Deletes cached `LeetCodeStats`
  - Deletes all active sessions & `RefreshToken`s
  - Deletes uploaded Cloudinary profile pictures
- **Audit-Logged**: Every automated promotion and graduation is written to the immutable `AuditLog` collection.
- **Admin Manual Trigger**: Admins can trigger progression manually on demand via the dashboard.

---

### 🛡️ 6. Admin Control Room (`/admin`)
- **Metric Overview**: Total registered students, total synced students, last sync timestamp, and breakdown by academic year.
- **Searchable Student Table**: Fast, anchored regex search across Name, SIC ID, LeetCode Username, and Email.
- **Full Student Detail View (`/admin/students/:id`)**: Inspect solve breakdown (Easy, Medium, Hard), points, global rank, contact info, and terms acceptance timestamp.
- **Admin Editing**: Allows admins to modify name, year, contact, and LeetCode username (with automatic cache invalidation).
- **Audit Log Panel**: Displays chronological actions by admins (`edit_student`, `delete_student`, `sync_all`, `manual_year_progression_trigger`) and system automated events (`year_promoted`, `year_graduated_deleted`).

---

### 🎨 7. Modern UI/UX Design System
- **Dark Theme Aesthetic**: Built with modern CSS custom properties, glassmorphism (`backdrop-filter`), card elevations, and custom responsive layouts.
- **Animated Number Counter**: Smooth incrementing animations for points and problem solve counts.
- **Cloudinary Avatar Uploads**: Secure profile picture uploads capped at 500 KB, automatically cropped to 400×400 with facial centering.
- **Empty & Skeleton States**: Tailored loading skeletons for leaderboards, cards, and profiles to ensure zero layout shift.

---

## 🏗️ Project Architecture

```
Campus-Code/
├── CC.png                           # Project logo
├── favicon.png                      # Favicon asset
├── README.md                        # Documentation
│
├── backend/                         # Node.js / Express REST API
│   ├── config/
│   │   ├── cloudinary.js            # Cloudinary SDK configuration
│   │   ├── db.js                    # MongoDB connection lifecycle
│   │   └── email.js                 # Brevo / Nodemailer SMTP transporter
│   ├── middleware/
│   │   ├── asyncHandler.js          # Async error wrapper
│   │   ├── authMiddleware.js        # JWT token verification & user attachment
│   │   ├── errorHandler.js          # Global error handler
│   │   ├── requireAdmin.js          # Role-based admin route protection
│   │   └── upload.js                # Multer memory storage & size validation
│   ├── models/
│   │   ├── AuditLog.js              # Administrative & system action logs
│   │   ├── LeetCodeStats.js         # Cached LeetCode solve stats, rank, points
│   │   ├── OTP.js                   # Temporary hashed OTP storage (TTL)
│   │   ├── RefreshToken.js          # Persistent hashed refresh tokens
│   │   └── User.js                  # Student/Admin profiles & credentials
│   ├── routes/
│   │   ├── adminRoutes.js           # Admin stats, student CRUD, sync, audit log
│   │   ├── authRoutes.js            # OTP auth, registration, profile update
│   │   ├── leaderboardRoutes.js     # Campus & year-wise leaderboard endpoints
│   │   ├── leetcodeRoutes.js        # Student-facing stats query
│   │   └── studentRoutes.js         # Student dashboard (/me), public profile, avatar
│   ├── services/
│   │   ├── accountService.js        # Cascading account deletion helper
│   │   ├── leetcodeService.js       # Direct LeetCode GraphQL client & backoff
│   │   ├── rankService.js           # Multi-level tiebreak ranking service
│   │   ├── scheduler.js             # node-cron recurring schedules
│   │   ├── syncService.js           # Single student & batch sync engines
│   │   └── yearProgressionService.js# Annual student promotion & graduation job
│   ├── validation/
│   │   ├── adminValidation.js       # Zod schemas for admin operations
│   │   └── authValidation.js        # Zod schemas for OTP, profile, updates
│   ├── package.json
│   └── server.js                    # Express app initialization & HTTP listener
│
└── frontend/                        # React 18 + Vite SPA
    ├── public/
    │   └── _redirects               # SPA fallback rewrite rule for routing
    ├── src/
    │   ├── components/              # Modular UI components
    │   │   ├── AnimatedNumber.jsx   # Animated counter for statistics
    │   │   ├── Avatar.jsx           # Avatar with image fallback to initials
    │   │   ├── Button.jsx           # Styled button with loading state
    │   │   ├── EmptyState.jsx       # Empty and error placeholder screens
    │   │   ├── Footer.jsx           # Global footer
    │   │   ├── Input.jsx            # Form input with validation error states
    │   │   ├── Leaderboard.jsx      # Core leaderboard engine & year tabs
    │   │   ├── LeaderboardRow.jsx   # Leaderboard student row component
    │   │   ├── LoadingSkeleton.jsx  # Content loading placeholders
    │   │   ├── LockedField.jsx      # Read-only locked field displays
    │   │   ├── Modal.jsx            # Confirmation modals & dialogs
    │   │   ├── Navbar.jsx           # Navigation header with role checks
    │   │   ├── OtpInput.jsx         # 6-box OTP entry input
    │   │   ├── Podium.jsx           # Podium cards for top 3 coders
    │   │   ├── ProtectedRoute.jsx   # Client-side authentication route guards
    │   │   ├── Reveal.jsx           # Scroll reveal animation wrapper
    │   │   └── StatCard.jsx         # Card component for stats with Lucide icons
    │   ├── context/
    │   │   ├── AuthContext.jsx      # Authentication session & user state
    │   │   └── ToastContext.jsx     # Global toast notification provider
    │   ├── lib/
    │   │   ├── api.js               # Central API client with automatic token refresh
    │   │   ├── auth.js              # LocalStorage token access helpers
    │   │   └── utils.js             # Formatting, relative time, and error helpers
    │   ├── pages/                   # Application route pages
    │   │   ├── About.jsx            # Project overview & developer information
    │   │   ├── Admin.jsx            # Admin control room
    │   │   ├── AdminStudentDetail.jsx# Admin student inspection & edit view
    │   │   ├── Auth.jsx             # OTP login & email verification page
    │   │   ├── Dashboard.jsx        # Logged-in student dashboard
    │   │   ├── ErrorPage404.jsx     # Error 404 page
    │   │   ├── Home.jsx             # Public landing page with leaderboard
    │   │   ├── Onboarding.jsx       # Student profile registration & terms
    │   │   ├── Profile.jsx          # Student profile view & avatar uploader
    │   │   ├── PublicStudent.jsx    # Public shareable student profile
    │   │   └── Terms.jsx            # Terms of service and privacy rules
    │   ├── styles/
    │   │   └── global.css           # Global design system & theme variables
    │   ├── App.jsx                  # React Router DOM route definitions
    │   └── main.jsx                 # Vite React DOM entrypoint
    ├── index.html
    ├── package.json
    └── vite.config.js
```

---

## 📡 API Reference

### 🔐 Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/send-otp` | Public | Generates and sends a 6-digit OTP to `@silicon.ac.in` email. |
| `POST` | `/api/auth/verify-otp` | Public | Verifies OTP, creates base user session, returns access + refresh tokens. |
| `POST` | `/api/auth/complete-profile` | Authenticated | Registers student details, sets LeetCode username, triggers immediate sync. |
| `PATCH`| `/api/auth/update-profile` | Authenticated | Updates mutable student fields (`name`, `year`, `whatsappNumber`). |
| `POST` | `/api/auth/refresh` | Public | Exchanges a valid refresh token for a new access token. |
| `POST` | `/api/auth/logout` | Public | Revokes refresh token and terminates session. |
| `GET`  | `/api/auth/me` | Authenticated | Returns current authenticated user and stats. |

### 🏆 Leaderboard (`/api/leaderboard`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/leaderboard/campus` | Public | Paginated overall campus leaderboard (`?page=1&limit=20`). |
| `GET` | `/api/leaderboard/campus/year/:year` | Public | Paginated leaderboard filtered by academic year (1, 2, 3, or 4). |
| `GET` | `/api/leaderboard/me` | Authenticated | Returns logged-in student's campus and year rank. |

### 👨‍🎓 Students (`/api/students`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET`   | `/api/students/me` | Authenticated | Complete dashboard data for the authenticated student. |
| `GET`   | `/api/students/:sicId` | Public | Public student profile by SIC ID. |
| `PATCH` | `/api/students/:sicId/profile-picture` | Authenticated | Uploads and replaces profile picture (multipart/form-data, ≤500 KB). |

### ⚡ LeetCode (`/api/leetcode`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/leetcode/stats` | Authenticated | Returns cached stats or fetches fresh stats if cache is older than 2 hours. |

### 🛡️ Admin (`/api/admin`) — Requires Admin Role
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET`    | `/api/admin/stats` | Admin | Campus statistics summary (totals, last sync, year distribution). |
| `GET`    | `/api/admin/students` | Admin | Paginated student list with prefix search (`?page=&limit=&search=&year=`). |
| `GET`    | `/api/admin/students/:id` | Admin | Full detail view for a student, including stats and contact info. |
| `PATCH`  | `/api/admin/students/:id` | Admin | Edits student details, including modifying locked LeetCode usernames. |
| `DELETE` | `/api/admin/students/:id` | Admin | Irreversibly deletes student, stats, tokens, and Cloudinary picture. |
| `POST`   | `/api/admin/sync/student/:id` | Admin | Force-syncs an individual student regardless of cache age. |
| `POST`   | `/api/admin/sync/all` | Admin | Campus-wide forced batch synchronization with controlled concurrency. |
| `POST`   | `/api/admin/run-year-progression` | Admin | Triggers annual year promotion and graduation cleanup on demand. |
| `GET`    | `/api/admin/audit-log` | Admin | Paginated audit log of admin and automated system operations. |

---

## ⚙️ Environment Variables

### Backend Configuration (`backend/.env`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORT` | No | `5000` | Port for the Express server to listen on. |
| `MONGO_URI` | **Yes** | — | MongoDB connection string (e.g. MongoDB Atlas). |
| `JWT_SECRET` | **Yes** | — | Cryptographic secret for signing JWT access tokens. |
| `EMAIL_USER` | **Yes** | — | Sender email address for OTP delivery. |
| `BREVO_API_KEY` | **Yes** | — | Brevo (Sendinblue) SMTP key or SMTP password for emails. |
| `CLOUDINARY_CLOUD_NAME` | **Yes** | — | Cloudinary account cloud name for image uploads. |
| `CLOUDINARY_API_KEY` | **Yes** | — | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | **Yes** | — | Cloudinary API secret. |
| `FRONTEND_URL` | No | — | Allowed CORS origin(s), comma-separated for multiple. |
| `SYNC_CACHE_MINUTES` | No | `120` | Cache freshness duration in minutes (2 hours). |
| `SYNC_CHUNK_SIZE` | No | `50` | Maximum students per automatic scheduled chunk. |
| `SYNC_CONCURRENCY` | No | `2` | Simultaneous LeetCode queries per batch group. |
| `SYNC_BATCH_DELAY_MS` | No | `1500` | Pause in milliseconds between consecutive batch groups. |
| `YEAR_PROGRESSION_DAYS` | No | `365` | Days before a student is eligible for promotion/graduation. |

### Frontend Configuration (`frontend/.env`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `VITE_API_URL` | No | `/api` | Base URL of the backend API (e.g. `http://localhost:5000/api` or production URL). |

---

## 🛠️ Local Setup & Installation

### Prerequisites
- [Node.js](https://nodejs.org/) (v18.0.0 or higher)
- [MongoDB](https://www.mongodb.com/) (Local instance or free MongoDB Atlas cluster)
- Cloudinary Account (Free tier)
- SMTP Provider (e.g. Brevo free tier for sending verification OTPs)

### 1. Clone the Repository
```bash
git clone https://github.com/nirajmallik69-ux/Campus-Code.git
cd Campus-Code
```

### 2. Setup the Backend
```bash
cd backend
npm install
```

Create a `.env` file in the `backend/` directory based on the table above:
```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/campuscode?retryWrites=true&w=majority
JWT_SECRET=your_super_secret_jwt_key
EMAIL_USER=no-reply@campuscode.com
BREVO_API_KEY=your_brevo_smtp_key
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_key
CLOUDINARY_API_SECRET=your_cloudinary_secret
FRONTEND_URL=http://localhost:5173
```

Start the backend server:
```bash
npm run dev     # Starts with Node watch mode
# or
npm start       # Starts standard node server.js
```

### 3. Setup the Frontend
Open a separate terminal:
```bash
cd frontend
npm install
```

Optionally create a `.env` file in the `frontend/` directory:
```env
VITE_API_URL=http://localhost:5000/api
```

Start the development server:
```bash
npm run dev
```

The application will be running at `http://localhost:5173`!

---

## 🚢 Production Deployment

### Backend (e.g., Render, Railway, Fly.io)
1. Set the root directory to `backend`.
2. Build command: `npm install`
3. Start command: `node server.js`
4. Add all required environment variables in your provider's dashboard.
5. Setup an uptime pinger (e.g., UptimeRobot hitting `/health`) to prevent free-tier instances from idling during scheduled sync windows.

### Frontend (e.g., Vercel, Netlify, Cloudflare Pages)
1. Set the root directory to `frontend`.
2. Build command: `npm run build`
3. Output directory: `dist`
4. Environment variable: `VITE_API_URL=https://your-backend-domain.com/api`
5. Ensure SPA rewrite rules are enabled (the included `public/_redirects` handles this for Netlify/Cloudflare).

---

## 👨‍💻 Developer & Credits

- **Developer**: [Niraj Mallik](https://linkedin.com/in/nirajmallik)
- **Institution**: Silicon University
- **Repository**: [nirajmallik69-ux/Campus-Code](https://github.com/nirajmallik69-ux/Campus-Code)

---

<div align="center">
  <sub>Built with ❤️ for the competitive programmers of Silicon University.</sub>
</div>
