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

## 📖 Overview

**Campus Code** is the official competitive programming leaderboard platform designed exclusively for **Silicon University**. It connects students' public **LeetCode**, **Codeforces**, **HackerRank**, **CodeChef**, and **GeeksforGeeks** profiles to an interactive, real-time campus leaderboard.

Instead of unreliable manual updates, Campus Code queries platform APIs and background sync workers with automated concurrency handling, deterministic multi-level ranking, composite scoring, and full administrative auditability.

---

## ⚡ Key Features & Capabilities

### 🔐 1. Institutional Authentication & Onboarding
- **Silicon University Restricted**: Only verified `@silicon.ac.in` institutional email addresses are permitted.
- **Passwordless OTP Login**: 6-digit cryptographic OTP generated and delivered via email (Nodemailer / Brevo API), hashed with `bcrypt` in MongoDB with a 5-minute expiration.
- **Dedicated Rate Limiting**: Max 4 OTP requests per 15 minutes per email and 120 per 15 minutes per IP, with a 60-second cooldown per individual email.
- **Onboarding Workflow**: First-time users register their Full Name, SIC ID, Academic Year (1 to 4), WhatsApp Number, and at least one coding handle (LeetCode, Codeforces, HackerRank, CodeChef, or GeeksforGeeks), with explicit Terms & Conditions acceptance.
- **Dual JWT Token Architecture**: Short-lived access tokens (~15 mins) paired with long-lived refresh tokens (~30 days) stored securely in MongoDB, supporting silent token refresh on 401 responses.
- **Handle Locking & Integrity**: Once a student links a platform username, it is locked against self-modification to preserve leaderboard fairness; only administrators can change or unlock handles.

---

### 🏆 2. Multi-Platform Integration & Scoring Engine
- **LeetCode GraphQL Integration**:
  - Direct GraphQL queries (`matchedUser`, `profile.ranking`, `submitStatsGlobal.acSubmissionNum`) with browser headers and exponential backoff retry.
  - Points:
    $$\text{LeetCode Points} = (\text{Easy Solved} \times 1) + (\text{Medium Solved} \times 2) + (\text{Hard Solved} \times 3)$$
- **Codeforces REST API Integration**:
  - Official Codeforces API (`user.info`, `user.status`) with deduplicated AC problem tracking and rating tier classification.
  - Points:
    $$\text{Codeforces Points} = (\text{Easy [\le 1200]} \times 1) + (\text{Medium [1201–1699]} \times 2) + (\text{Hard [\ge 1700]} \times 3)$$
- **CodeChef Integration (Quantized Integer Ladder)**:
  - Scrapes contest rating, star tier, and verified total solved count.
  - Quantized points based on the student's verified **Profile Contest Rating** (strictly integer-quantized, 0 decimals):
    - **Profile Contest Rating < 700 (Unrated Practice)**: $\lfloor \text{Solved} / 10 \rfloor$ (1 pt for every 10 solved problems)
    - **Profile Contest Rating 700–1599**: $\lfloor \text{Solved} / 4 \rfloor$ (1 pt for every 4 solved problems)
    - **Profile Contest Rating ≥ 1600**: $\text{Solved} \times 1$ (1 pt for each question / 2 pts for every 2 questions)
- **GeeksforGeeks Integration**:
  - Direct profile API querying solved counts across difficulty tiers.
  - Points:
    $$\text{GFG Points} = (\text{Easy Solved} \times 1) + (\text{Medium Solved} \times 2) + (\text{Hard Solved} \times 3)$$
    *(Note: School and Basic problems award 0 points to prevent low-tier farming).*
- **HackerRank REST API Integration**:
  - Direct HackerRank REST API (`/badges`, `/profile`) for verified challenge counts with balanced difficulty weighting.
  - Points:
    $$\text{HackerRank Points} = (\text{Easy} \times 1) + (\text{Medium} \times 2) + (\text{Hard} \times 3)$$
- **Composite Score**: Overall leaderboard rank is determined by the total points across all linked platforms.
- **Immediate First-Time Sync**: When a student links a profile, their stats sync immediately so their profile and dashboard display live numbers from day one.
- **Pre-Registration Confirmation**: Onboarding and profile settings feature verification modals warning that platform handles are locked and can only be altered by an admin.

---

### 📊 3. Leaderboards & Podium
- **Platform Filtering Tabs**: Filter leaderboards by **Overall** (Composite), **🟧 LeetCode**, **🟦 Codeforces**, **🟩 HackerRank**, **🟤 CodeChef**, and **🟢 GeeksforGeeks**.
- **Year-Wise Batches (1st to 4th Year)**: Dedicated year tabs allowing students to compare themselves against their peers in the same graduation batch.
- **Platform Badge Indicators**: Row badges display the student's active platforms with direct links to their external coding profiles.
- **Top 3 Podium**: Visual podium showcase featuring custom avatars, podium ranks, and real-time point badges for the top 3 coders.
- **Strict Tiebreaker Algorithm**:
  1. Higher **Total Points**
  2. Higher **Hard Problems Solved**
  3. Higher **Medium Problems Solved**
  4. Case-insensitive Alphabetical **Name** (A–Z)
  5. Alphanumeric **SIC ID** (A–Z)
- **Rank Ahead Calculations**: Shared rank calculation service powering public profiles, the student dashboard, and leaderboard `/me` endpoints identically.

---

### 🔄 4. Robust Sync Architecture
- **Automatic Background Sync**: A scheduled `node-cron` daemon runs every 2 hours, fetching a chunk of the stalest student profiles across all platforms.
- **In-Process Concurrency Guard**: Ensures sync runs never overlap or hammer external endpoints.
- **Failure-Tolerant Queue**: Stamped timestamps on failure prevent broken or changed handles from starving subsequent students in the queue.
- **Admin Batch Sync**: Admins can trigger campus-wide forced batch synchronization (`syncAllStudents`) with controlled concurrency designed to complete reliably without hitting HTTP timeouts.
- **Individual Student Sync**: Force-sync all linked platforms for any student on demand via the admin panel.

---

### 🎓 5. Automated Year Progression & Graduation
- **Annual Progression Trigger**: Runs on **August 10th** (the start of Silicon University's odd semester) via `yearProgressionService.js`.
- **SIC-Driven Academic Promotion**: Determines standing dynamically using student SIC admission batch:
  - **Regular B.Tech**: Years 1 → 4 (graduates after Year 4)
  - **Lateral Entry B.Tech**: Enters Year 2 → 4 (graduates after Year 4)
  - **MCA**: Years 1 → 2 (graduates after Year 2)
  - **IMCA**: Years 1 → 5 (graduates after Year 5)
- **Graduation Cleanup**: When students surpass their degree's maximum year on the August 10 session boundary, they are graduated and permanently removed:
  - Deletes student user record
  - Deletes cached stats across all platforms (`LeetCodeStats`, `CodeforcesStats`, `HackerRankStats`, `CodeChefStats`, `GeeksforGeeksStats`)
  - Deletes all active sessions & `RefreshToken`s
  - Deletes uploaded Cloudinary profile pictures
- **Audit-Logged**: Every automated promotion and graduation is written to the immutable `AuditLog` collection.
- **Admin Manual Trigger**: Admins can trigger progression manually on demand via the dashboard.

---

### 🛡️ 6. Admin Control Room (`/admin`)
- **Metric Overview**: Total registered students, total synced students, last sync timestamp, and breakdown by academic year.
- **Searchable Student Table**: Fast, anchored regex search across Name, SIC ID, LeetCode, Codeforces, HackerRank, CodeChef, GeeksforGeeks, and Email.
- **Full Student Detail View (`/admin/students/:id`)**: Inspect solve breakdown across platforms, points, ratings, contact info, and terms acceptance timestamp.
- **Admin Editing**: Allows admins to modify name, year, contact, and platform handles (LeetCode, Codeforces, HackerRank, CodeChef, GeeksforGeeks) with automatic cache recalculation.
- **Audit Log Panel**: Displays chronological actions by admins (`edit_student`, `delete_student`, `sync_all`, `manual_year_progression_trigger`) and system automated events (`year_promoted`, `year_graduated_deleted`).

---

### 🎨 7. Modern UI/UX Design System
- **Dark Theme Aesthetic**: Built with modern CSS custom properties, glassmorphism (`backdrop-filter`), card elevations, and custom responsive layouts.
- **Animated Number Counter**: Smooth incrementing animations for points and problem solve counts.
- **Cloudinary Avatar Uploads**: Secure profile picture uploads capped at 500 KB, automatically cropped to 400×400 with facial centering.
- **Empty & Skeleton States**: Tailored loading skeletons for leaderboards, cards, and profiles to ensure zero layout shift.

---

##  Project Architecture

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
│   │   ├── CodeChefStats.js         # Cached CodeChef solve stats, rating, points
│   │   ├── CodeforcesStats.js       # Cached Codeforces solve stats, rating, points
│   │   ├── GeeksForGeeksStats.js    # Cached GFG solve stats, coding score, points
│   │   ├── HackerRankStats.js       # Cached HackerRank solve stats, badges, points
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
│   │   ├── codechefService.js       # CodeChef scraper & quantized integer scoring
│   │   ├── codeforcesService.js     # Codeforces REST API client & scoring
│   │   ├── geeksforgeeksService.js  # GeeksforGeeks API client & scoring
│   │   ├── hackerrankService.js     # HackerRank scraper & scoring engine
│   │   ├── leetcodeService.js       # Direct LeetCode GraphQL client & backoff
│   │   ├── pointsMigrationService.js# One-time/startup points recalculation engine
│   │   ├── rankService.js           # Multi-level composite ranking service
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

### Prerequisites
- [Node.js](https://nodejs.org/) (v20.0.0 or higher)
- [MongoDB](https://www.mongodb.com/) (Local instance or free MongoDB Atlas cluster)
- Cloudinary Account (Free tier)
- SMTP Provider (e.g. Brevo free tier for sending verification OTPs)

## 👨‍💻 Developer & Credits

- **Developer**: [Niraj Mallik](https://linkedin.com/in/nirajmallik)
- **Repository**: [nirajmallik69-ux/Campus-Code](https://github.com/nirajmallik69-ux/Campus-Code)

---
