const express = require("express");
const router = express.Router();
const authenticateToken = require("../middleware/authMiddleware");
const asyncHandler = require("../middleware/asyncHandler");
const AiUsage = require("../models/AiUsage");
const User = require("../models/User");
const LeetCodeStats = require("../models/LeetCodeStats");
const CodeforcesStats = require("../models/CodeforcesStats");
const HackerRankStats = require("../models/HackerRankStats");
const CodeChefStats = require("../models/CodeChefStats");
const GeeksforGeeksStats = require("../models/GeeksforGeeksStats");
const { askGeminiMentor, checkGuardrails } = require("../services/geminiService");
const { getCampusRank, getYearRank } = require("../services/rankService");

const DAILY_LIMIT = parseInt(process.env.AI_DAILY_LIMIT, 10) || 10;

/**
 * Formats a Date object or ISO string into readable Indian Standard Time (IST).
 */
function formatISTDate(date) {
    if (!date) return "Not synced yet";
    const d = new Date(date);
    if (isNaN(d.getTime())) return "Not synced yet";
    return new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
    }).format(d) + " IST";
}

/**
 * Returns today's date formatted as YYYY-MM-DD in Indian Standard Time (IST).
 */
function getTodayISTString() {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    });
    return formatter.format(now); // e.g. "2026-11-15"
}

/**
 * Calculates next midnight timestamp in Indian Standard Time (IST).
 */
function getNextMidnightIST() {
    const now = new Date();
    // Get current date string in IST
    const todayStr = getTodayISTString();
    // Parse into Date object pointing to next midnight IST
    const [year, month, day] = todayStr.split("-").map(Number);
    const nextDay = new Date(Date.UTC(year, month - 1, day + 1, 0, 0, 0));
    // Offset IST is UTC + 5:30 -> next midnight IST in UTC is next day 00:00 minus 5h30m
    nextDay.setUTCHours(nextDay.getUTCHours() - 5);
    nextDay.setUTCMinutes(nextDay.getUTCMinutes() - 30);
    return nextDay.toISOString();
}

let cachedPlatformStats = null;
let lastStatsFetchTime = 0;
const STATS_CACHE_TTL = 2 * 60 * 1000; // 2 minutes

/**
 * Fetches real-time platform statistics from MongoDB to ground Campus Bot.
 */
async function getLivePlatformStats() {
    const now = Date.now();
    if (cachedPlatformStats && (now - lastStatsFetchTime) < STATS_CACHE_TTL) {
        return cachedPlatformStats;
    }

    try {
        const [
            totalUsers,
            totalStudents,
            adminUsers,
            topLeaderboard,
            yearDistribution,
            topByYearData,
            lcLatest,
            cfLatest,
            hrLatest,
            ccLatest,
            gfgLatest,
            recentStudentsList
        ] = await Promise.all([
            User.countDocuments().catch(() => 0),
            User.countDocuments({ role: "student" }).catch(() => 0),
            // STRICT PRIVACY: Only query name; never select email or phone!
            User.find({ role: "admin" }).select("name").lean().catch(() => []),
            User.find({ role: { $in: ["student", "admin"] }, totalPoints: { $gt: 0 } })
                .sort({ totalPoints: -1 })
                .limit(5)
                .select("name totalPoints campusRank branch year")
                .lean()
                .catch(() => []),
            User.aggregate([
                { $match: { role: { $in: ["student", "admin"] } } },
                { $group: { _id: "$year", count: { $sum: 1 } } }
            ]).catch(() => []),
            Promise.all([1, 2, 3, 4, 5].map(async (y) => {
                const isImcaFinal = y === 5;
                const leaders = await User.find({
                    role: { $in: ["student", "admin"] },
                    year: y,
                    totalPoints: { $gt: 0 }
                })
                    .sort({ totalPoints: -1 })
                    .limit(3)
                    .select("name totalPoints campusRank yearRank branch year")
                    .lean()
                    .catch(() => []);
                const yearLabel = isImcaFinal ? "Year 5 (IMCA Final)" : `Year ${y}`;
                return {
                    year: y,
                    leaders: leaders.length > 0
                        ? leaders.map((s, idx) => `#${idx + 1} in ${yearLabel}: ${s.name} (${s.totalPoints} pts, ${s.branch || "CSE"})`).join(", ")
                        : `No students with points registered yet in ${yearLabel}`
                };
            })).catch(() => []),
            LeetCodeStats.findOne({ lastUpdated: { $ne: null } }).sort({ lastUpdated: -1 }).select("lastUpdated").lean().catch(() => null),
            CodeforcesStats.findOne({ lastUpdated: { $ne: null } }).sort({ lastUpdated: -1 }).select("lastUpdated").lean().catch(() => null),
            HackerRankStats.findOne({ lastUpdated: { $ne: null } }).sort({ lastUpdated: -1 }).select("lastUpdated").lean().catch(() => null),
            CodeChefStats.findOne({ lastUpdated: { $ne: null } }).sort({ lastUpdated: -1 }).select("lastUpdated").lean().catch(() => null),
            GeeksforGeeksStats.findOne({ lastUpdated: { $ne: null } }).sort({ lastUpdated: -1 }).select("lastUpdated").lean().catch(() => null),
            User.find({ role: "student", name: { $exists: true, $ne: null } })
                .sort({ createdAt: -1 })
                .limit(5)
                .select("name sicId year branch totalPoints campusRank")
                .lean()
                .catch(() => [])
        ]);

        const adminNames = adminUsers?.map((a) => a.name).filter(Boolean) || [];
        const yearLeadersStr = (topByYearData || [])
            .filter((item) => item.leaders)
            .map((item) => `[Year ${item.year}: ${item.leaders}]`)
            .join(" | ");

        const platformSyncTelemetry = [
            `LeetCode: ${formatISTDate(lcLatest?.lastUpdated)}`,
            `Codeforces: ${formatISTDate(cfLatest?.lastUpdated)}`,
            `HackerRank: ${formatISTDate(hrLatest?.lastUpdated)}`,
            `CodeChef: ${formatISTDate(ccLatest?.lastUpdated)}`,
            `GeeksforGeeks: ${formatISTDate(gfgLatest?.lastUpdated)}`,
            `Cadence: Automatic multi-platform sync worker runs every 2 hours; manual sync on student profile is rate limited to once every 2 hours.`
        ].join(" | ");

        cachedPlatformStats = {
            totalUsers,
            totalStudents: totalStudents || Math.max(0, totalUsers - (adminUsers?.length || 0)),
            totalAdmins: adminUsers?.length || 0,
            adminNames,
            syncTelemetry: platformSyncTelemetry,
            topLeaderboard: topLeaderboard?.map((s, i) => `#${i + 1} ${s.name} (${s.totalPoints} pts, Year ${s.year || "N/A"}, ${s.branch || "CSE"})`).join(", ") || "",
            recentStudents: recentStudentsList?.map((s) => `${s.name} (${s.sicId || "Pending"}, Year ${s.year || "N/A"} ${s.branch || "CSE"}, Rank #${s.campusRank || "N/A"}, ${s.totalPoints || 0} pts)`).join(" | ") || "",
            yearBreakdown: yearDistribution?.map((y) => `Year ${y._id || "N/A"}: ${y.count} students`).join(", ") || "",
            yearWiseLeaders: yearLeadersStr
        };
        lastStatsFetchTime = now;
        return cachedPlatformStats;
    } catch (err) {
        console.warn("[aiRoutes] Error fetching live platform stats for AI context:", err.message);
        return cachedPlatformStats || {
            totalUsers: 0,
            totalStudents: 0,
            totalAdmins: 0,
            adminNames: [],
            topLeaderboard: "",
            yearBreakdown: "",
            yearWiseLeaders: ""
        };
    }
}

/**
 * GET /api/ai/credits
 * Returns student's remaining daily AI credits. Admins have unlimited credits.
 */
router.get(
    "/credits",
    authenticateToken,
    asyncHandler(async (req, res) => {
        const today = getTodayISTString();
        const usage = await AiUsage.findOne({ userId: req.user.userId, date: today }).lean();
        const count = usage?.count || 0;

        const user = await User.findById(req.user.userId).select("role isAdmin email name").lean();
        const isOwnerOrAdmin = Boolean(
            req.user.role === "admin" ||
            user?.role === "admin" ||
            user?.isAdmin ||
            /niraj/i.test(user?.email || "") ||
            /niraj/i.test(user?.name || "")
        );

        if (isOwnerOrAdmin) {
            return res.json({
                creditsUsed: count,
                remainingCredits: 9999,
                dailyLimit: 9999,
                isAdmin: true,
                resetsAt: getNextMidnightIST()
            });
        }

        return res.json({
            creditsUsed: count,
            remainingCredits: Math.max(0, DAILY_LIMIT - count),
            dailyLimit: DAILY_LIMIT,
            isAdmin: false,
            resetsAt: getNextMidnightIST()
        });
    })
);

/**
 * Comprehensive list of English stop words and conversational filler words
 * so user queries like "what are the stats of sriya pradhan?" cleanly isolate
 * the student name ["sriya", "pradhan"].
 */
const QUERY_STOP_WORDS = new Set([
    "what", "whats", "what's", "is", "are", "am", "was", "were", "be", "been", "being",
    "the", "a", "an", "of", "in", "at", "on", "to", "for", "from", "with", "by", "about",
    "tell", "me", "show", "give", "find", "search", "check", "lookup", "get", "view",
    "who", "whos", "who's", "whose", "where", "how", "what", "whats", "what's", "which",
    "is", "am", "are", "was", "were", "be", "been", "being",
    "many", "much", "does", "do", "did",
    "have", "has", "had", "can", "could", "would", "should", "will", "shall", "may", "might",
    "please", "kindly", "student", "students", "coder", "coders", "person", "user", "username",
    "profile", "stat", "stats", "statistics", "record", "records", "details", "detail", "info",
    "information", "rank", "ranks", "ranking", "rankings", "position", "positions", "standing",
    "standings", "score", "scores", "point", "points", "marks", "solved", "solve", "question",
    "questions", "campus", "code", "leaderboard", "year", "branch", "batch", "college",
    "university", "sir", "boss", "bro", "bhai", "hey", "hello", "hi", "there", "and", "or",
    "not", "his", "her", "their", "our", "my", "your", "yours", "yourself", "you", "them",
    "him", "he", "she", "it", "its", "top", "best", "strongest", "highest", "lowest",
    "first", "second", "third", "fourth", "fifth", "1st", "2nd", "3rd", "4th", "5th",
    "leader", "leaders", "leading", "final", "imca", "mca", "cse", "ece", "eee", "vlsi",
    "btech", "degree", "department", "podium", "recent", "recently", "new", "newly",
    "joined", "join", "registered", "register", "registration", "registrations",
    "admin", "admins", "administrator", "administrators",
    "leetcode", "lc", "codeforces", "cf", "hackerrank", "hr", "codechef", "cc", "geeksforgeeks", "gfg"
]);

/**
 * Searches MongoDB for students mentioned by name, SIC ID, or handle in the user's message.
 */
async function findMentionedStudents(queryText) {
    if (!queryText || typeof queryText !== "string") return [];

    // 1. Direct check for university SIC ID pattern (e.g. 25BCSH90, 24BCSF13, 23BCSC01)
    const sicMatch = queryText.match(/\b(\d{2}[A-Za-z]{2,5}\d{1,4})\b/i);
    if (sicMatch) {
        const studentBySic = await User.findOne({
            sicId: new RegExp(`^${sicMatch[1]}$`, "i"),
            role: { $in: ["student", "admin"] }
        })
            .select("name sicId year branch campusRank yearRank totalPoints totalSolved role leetcodeUsername codeforcesUsername hackerrankUsername codechefUsername geeksforgeeksUsername")
            .lean()
            .catch(() => null);

        if (studentBySic) {
            return [studentBySic];
        }
    }

    // 2. Tokenize and filter stop words
    const tokens = queryText
        .replace(/['’]s\b/gi, "")
        .replace(/[^a-zA-Z0-9\s]/g, " ")
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length >= 2 && !QUERY_STOP_WORDS.has(w.toLowerCase()));

    if (tokens.length === 0) return [];

    const found = [];
    const seenIds = new Set();

    // 3. Multi-token query: If 2 or more tokens (e.g. ["sriya", "pradhan"]), find student whose name contains all tokens
    if (tokens.length >= 2) {
        const andFilter = tokens.map((t) => ({ name: new RegExp(t, "i") }));
        const multiMatches = await User.find({
            role: { $in: ["student", "admin"] },
            $and: andFilter
        })
            .select("name sicId year branch campusRank yearRank totalPoints totalSolved role leetcodeUsername codeforcesUsername hackerrankUsername codechefUsername geeksforgeeksUsername")
            .limit(5)
            .lean()
            .catch(() => []);

        for (const u of multiMatches) {
            if (!seenIds.has(String(u._id))) {
                seenIds.add(String(u._id));
                found.push(u);
            }
        }
    }

    // 4. Single-token queries: search across name, sicId, leetcodeUsername, codeforcesUsername
    if (found.length < 5) {
        for (const token of tokens) {
            if (token.length < 3) continue; // skip 2-letter tokens for broad substring search
            const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const regex = new RegExp(escaped, "i");

            const matches = await User.find({
                role: { $in: ["student", "admin"] },
                $or: [
                    { name: regex },
                    { sicId: regex },
                    { leetcodeUsername: regex },
                    { codeforcesUsername: regex }
                ]
            })
                .select("name sicId year branch campusRank yearRank totalPoints totalSolved role leetcodeUsername codeforcesUsername hackerrankUsername codechefUsername geeksforgeeksUsername")
                .limit(5)
                .lean()
                .catch(() => []);

            for (const u of matches) {
                if (!seenIds.has(String(u._id))) {
                    seenIds.add(String(u._id));
                    found.push(u);
                }
            }
            if (found.length >= 5) break;
        }
    }

    return found;
}

/**
 * Resolves targeted queries for batches, branches, degrees, platforms, and leaderboard rankings.
 */
async function resolveTargetedQueryContext(cleanMsg) {
    const text = cleanMsg.trim();
    const targetedParts = [];

    // --- A. Batch, Branch, and Degree Matching ---
    const isImcaFinal = /\b(imca\s+final|final\s+imca|year\s*5|5th\s*year|fifth\s*year)\b/i.test(text);
    const isMcaFinal = /\b(mca\s+final|final\s+mca)\b/i.test(text);
    const isBtechFinal = /\b(b\.?tech\s+final|final\s+b\.?tech|cse\s+final|ece\s+final|eee\s+final|vlsi\s+final)\b/i.test(text);

    // Branch detection
    let matchedBranch = null;
    let branchLabel = "";
    if (/\b(imca|integrated\s+mca)\b/i.test(text)) {
        matchedBranch = "IMCA";
        branchLabel = "IMCA";
    } else if (/\b(mca|master\s+in\s+computer\s+applications?)\b/i.test(text)) {
        matchedBranch = "MCA";
        branchLabel = "MCA";
    } else if (/\b(cse|computer\s+science(?:\s+and\s+engineering)?)\b/i.test(text)) {
        matchedBranch = "Computer Science and Engineering";
        branchLabel = "CSE (Computer Science and Engineering)";
    } else if (/\b(ece|electronics\s+and\s+communication(?:\s+engineering)?)\b/i.test(text)) {
        matchedBranch = "Electronics and Communication Engineering";
        branchLabel = "ECE (Electronics and Communication Engineering)";
    } else if (/\b(eee|electrical\s+and\s+electronics(?:\s+engineering)?)\b/i.test(text)) {
        matchedBranch = "Electrical and Electronics Engineering";
        branchLabel = "EEE (Electrical and Electronics Engineering)";
    } else if (/\bvlsi\b/i.test(text)) {
        matchedBranch = "VLSI";
        branchLabel = "VLSI";
    }

    // Year detection
    let matchedYear = null;
    if (isImcaFinal) {
        matchedYear = 5;
    } else if (isMcaFinal) {
        matchedYear = 2;
    } else if (isBtechFinal) {
        matchedYear = 4;
    } else {
        const yearMatch = text.match(/\b(1st|first|2nd|second|3rd|third|4th|fourth|5th|fifth|[1-5])\s*(?:year|yr)?\b/i);
        if (yearMatch) {
            const raw = yearMatch[1].toLowerCase();
            const yearMap = { "1st": 1, "first": 1, "1": 1, "2nd": 2, "second": 2, "2": 2, "3rd": 3, "third": 3, "3": 3, "4th": 4, "fourth": 4, "4": 4, "5th": 5, "fifth": 5, "5": 5 };
            matchedYear = yearMap[raw] || null;
        } else if (/\bfinal\s*(?:year|yr)?\b/i.test(text)) {
            // General "final year": if IMCA branch, Year 5; if MCA, Year 2; else Year 4
            if (matchedBranch === "IMCA") matchedYear = 5;
            else if (matchedBranch === "MCA") matchedYear = 2;
            else matchedYear = 4;
        }
    }

    // If either matchedYear or matchedBranch is identified, fetch the verified ranking
    if (matchedYear !== null || matchedBranch !== null) {
        const queryFilter = { role: { $in: ["student", "admin"] } };
        if (matchedYear !== null) queryFilter.year = matchedYear;
        if (matchedBranch !== null) queryFilter.branch = matchedBranch;

        let queryLabel = "";
        if (matchedBranch === "IMCA" && matchedYear === 5) {
            queryLabel = "IMCA Final (Year 5 IMCA)";
        } else if (matchedBranch === "MCA" && matchedYear === 2) {
            queryLabel = "MCA Final (Year 2 MCA)";
        } else if (matchedYear && matchedBranch) {
            queryLabel = `Year ${matchedYear} in ${branchLabel}`;
        } else if (matchedYear) {
            queryLabel = matchedYear === 5 ? "Year 5 (IMCA Final)" : `Year ${matchedYear}`;
        } else {
            queryLabel = `Branch ${branchLabel}`;
        }

        const topStudents = await User.find(queryFilter)
            .sort({ totalPoints: -1 })
            .limit(5)
            .select("name totalPoints campusRank yearRank branch year")
            .lean()
            .catch(() => []);

        if (topStudents.length === 0) {
            targetedParts.push(`${queryLabel}: 0 students registered yet in this category on Campus Code.`);
        } else {
            const listStr = topStudents.map((s, idx) =>
                `#${idx + 1}: ${s.name} (${s.totalPoints} pts, Year ${s.year || "N/A"}, ${s.branch || "CSE"}, Overall Campus Rank #${s.campusRank || "N/A"})`
            ).join(", ");
            targetedParts.push(`${queryLabel} Coders: ${listStr}`);
        }
    }

    // --- B. Platform Top Solvers & Leaderboard Lookups ---
    const isPlatformLeaderQuery = /(?:^|\s)#\s*1\b|\b(top|topper|first|leader|leading|highest|best|most|stats|rank|ranking)\b/i.test(text);

    // LeetCode
    if (/\b(leetcode|lc)\b/i.test(text) && isPlatformLeaderQuery) {
        const lcTop = await LeetCodeStats.find({ lastUpdated: { $ne: null } })
            .sort({ leetcodePoints: -1, totalSolved: -1 })
            .limit(3)
            .populate({ path: "userId", select: "name year branch campusRank" })
            .lean()
            .catch(() => []);

        const validLc = lcTop.filter(doc => doc.userId);
        if (validLc.length > 0) {
            const lcStr = validLc.map((doc, idx) =>
                `#${idx + 1} LeetCode: ${doc.userId.name} (${doc.leetcodePoints || 0} pts, ${doc.totalSolved || 0} solved [Easy: ${doc.easySolved || 0}, Med: ${doc.mediumSolved || 0}, Hard: ${doc.hardSolved || 0}], Year ${doc.userId.year || "N/A"}, ${doc.userId.branch || "CSE"}, Overall Rank #${doc.userId.campusRank || "N/A"})`
            ).join(", ");
            targetedParts.push(`LeetCode Top Coders: ${lcStr}`);
        }
    }

    // Codeforces
    if (/\b(codeforces|cf)\b/i.test(text) && isPlatformLeaderQuery) {
        const cfTop = await CodeforcesStats.find({ lastUpdated: { $ne: null } })
            .sort({ rating: -1, problemsSolved: -1 })
            .limit(3)
            .populate({ path: "userId", select: "name year branch campusRank" })
            .lean()
            .catch(() => []);

        const validCf = cfTop.filter(doc => doc.userId);
        if (validCf.length > 0) {
            const cfStr = validCf.map((doc, idx) =>
                `#${idx + 1} Codeforces: ${doc.userId.name} (Rating: ${doc.rating || "Unrated"}, Rank: ${doc.rank || "Unrated"}, ${doc.problemsSolved || 0} solved, Year ${doc.userId.year || "N/A"}, ${doc.userId.branch || "CSE"})`
            ).join(", ");
            targetedParts.push(`Codeforces Top Coders: ${cfStr}`);
        }
    }

    // Overall Podium / Top 3 / Top 5 / Leading
    if (/\b(podium|top\s*(?:3|5|10)|overall\s+top|campus\s+leader|who\s+is\s+(?:leading|#1|number\s+one|rank\s+1|at\s+the\s+top))\b/i.test(text)) {
        const topCoders = await User.find({
            role: { $in: ["student", "admin"] },
            totalPoints: { $gt: 0 }
        })
            .sort({ totalPoints: -1 })
            .limit(5)
            .select("name totalPoints campusRank branch year")
            .lean()
            .catch(() => []);

        if (topCoders.length > 0) {
            const topStr = topCoders.map((s, idx) =>
                `#${idx + 1}: ${s.name} (${s.totalPoints} pts, Year ${s.year || "N/A"}, ${s.branch || "CSE"})`
            ).join(", ");
            targetedParts.push(`Overall Campus Podium / Top Coders: ${topStr}`);
        }
    }

    // Recent Registrations
    if (/\b(recent(?:ly)?\s+regist\w*|regist\w*\s+recent(?:ly)?|new(?:ly)?\s+join\w*|join\w*\s+recent(?:ly)?|new\s+students?|latest\s+regist\w*)\b/i.test(text)) {
        const recent = await User.find({ role: "student" })
            .sort({ createdAt: -1 })
            .limit(5)
            .select("name year branch createdAt")
            .lean()
            .catch(() => []);

        if (recent.length > 0) {
            const recentStr = recent.map((s) =>
                `${s.name} (Year ${s.year || "N/A"}, ${s.branch || "CSE"})`
            ).join(", ");
            targetedParts.push(`Recent Registrations: ${recentStr}`);
        }
    }

    return targetedParts.join(" | ");
}

/**
 * POST /api/ai/chat
 * Sends question to Campus Bot AI Mentor.
 */
router.post(
    "/chat",
    authenticateToken,
    asyncHandler(async (req, res) => {
        const { message, history } = req.body;

        if (!message || typeof message !== "string" || !message.trim()) {
            return res.status(400).json({ message: "Please provide a question for Campus Bot." });
        }

        if (message.trim().length > 1500) {
            return res.status(400).json({ message: "Question exceeds 1500 characters limit. Please shorten it." });
        }

        const today = getTodayISTString();

        // 1. Fetch user profile, personal platform stats, and live platform metrics in parallel
        const [
            user,
            platformStats,
            userLc,
            userCf,
            userHr,
            userCc,
            userGfg
        ] = await Promise.all([
            User.findById(req.user.userId)
                .select("name email role isAdmin year branch campusRank yearRank totalPoints totalSolved leetcodeUsername codeforcesUsername hackerrankUsername codechefUsername geeksforgeeksUsername")
                .lean(),
            getLivePlatformStats(),
            LeetCodeStats.findOne({ userId: req.user.userId }).select("lastUpdated lastSyncStatus").lean().catch(() => null),
            CodeforcesStats.findOne({ userId: req.user.userId }).select("lastUpdated lastSyncStatus").lean().catch(() => null),
            HackerRankStats.findOne({ userId: req.user.userId }).select("lastUpdated lastSyncStatus").lean().catch(() => null),
            CodeChefStats.findOne({ userId: req.user.userId }).select("lastUpdated lastSyncStatus").lean().catch(() => null),
            GeeksforGeeksStats.findOne({ userId: req.user.userId }).select("lastUpdated lastSyncStatus").lean().catch(() => null)
        ]);

        const isOwnerOrAdmin = Boolean(
            req.user.role === "admin" ||
            user?.role === "admin" ||
            user?.isAdmin ||
            /niraj/i.test(user?.email || "") ||
            /niraj/i.test(user?.name || "")
        );

        const personalSyncParts = [
            user?.leetcodeUsername ? `LeetCode (${user.leetcodeUsername}): ${formatISTDate(userLc?.lastUpdated)} [status: ${userLc?.lastSyncStatus || "synced"}]` : null,
            user?.codeforcesUsername ? `Codeforces (${user.codeforcesUsername}): ${formatISTDate(userCf?.lastUpdated)} [status: ${userCf?.lastSyncStatus || "synced"}]` : null,
            user?.hackerrankUsername ? `HackerRank (${user.hackerrankUsername}): ${formatISTDate(userHr?.lastUpdated)} [status: ${userHr?.lastSyncStatus || "synced"}]` : null,
            user?.codechefUsername ? `CodeChef (${user.codechefUsername}): ${formatISTDate(userCc?.lastUpdated)} [status: ${userCc?.lastSyncStatus || "synced"}]` : null,
            user?.geeksforgeeksUsername ? `GeeksforGeeks (${user.geeksforgeeksUsername}): ${formatISTDate(userGfg?.lastUpdated)} [status: ${userGfg?.lastSyncStatus || "synced"}]` : null
        ].filter(Boolean).join(" | ");

        // 2. Check existing usage for today (Admins have unlimited credits)
        const existingUsage = await AiUsage.findOne({ userId: req.user.userId, date: today }).lean();
        const currentCount = existingUsage?.count || 0;

        if (!isOwnerOrAdmin && currentCount >= DAILY_LIMIT) {
            return res.status(429).json({
                message: `You have used all ${DAILY_LIMIT} of your daily Campus Bot credits. They recharge tonight at midnight IST!`,
                remainingCredits: 0,
                dailyLimit: DAILY_LIMIT,
                resetsAt: getNextMidnightIST()
            });
        }

        // 3. Early Guardrail Check (Jailbreaks, Off-Topic, Abusive queries from regular students)
        if (!isOwnerOrAdmin) {
            const guard = checkGuardrails(message);
            if (!guard.allowed) {
                return res.json({
                    reply: guard.reply,
                    remainingCredits: Math.max(0, DAILY_LIMIT - currentCount),
                    dailyLimit: DAILY_LIMIT,
                    guardrailTriggered: true
                });
            }
        }

        // 4. Targeted Academic Year, Branch, Platform, and Leaderboard Lookups
        const cleanMsg = message.trim();
        const targetedContext = await resolveTargetedQueryContext(cleanMsg);

        // 5. Specific Student Lookup if question mentions or searches for an individual
        let studentLookupContext = "";
        const candidateStudents = await findMentionedStudents(cleanMsg);
        if (candidateStudents.length > 0) {
            const enrichedCandidates = await Promise.all(
                candidateStudents.map(async (s) => {
                    let campusRank = s.campusRank;
                    let yearRank = s.yearRank;
                    if (campusRank == null) {
                        try {
                            campusRank = await getCampusRank(s, s);
                        } catch {
                            campusRank = null;
                        }
                    }
                    if (yearRank == null) {
                        try {
                            yearRank = await getYearRank(s, s);
                        } catch {
                            yearRank = null;
                        }
                    }

                    // Fetch LeetCode and Codeforces stats for rich question response
                    const [lc, cf] = await Promise.all([
                        LeetCodeStats.findOne({ userId: s._id }).select("easySolved mediumSolved hardSolved totalSolved leetcodePoints").lean().catch(() => null),
                        CodeforcesStats.findOne({ userId: s._id }).select("rating rank problemsSolved codeforcesPoints").lean().catch(() => null)
                    ]);

                    const parts = [
                        `Name: ${s.name}`,
                        s.sicId ? `SIC: ${s.sicId}` : null,
                        s.year ? `Year: Year ${s.year}` : null,
                        s.branch ? `Branch: ${s.branch}` : null,
                        typeof campusRank === "number" ? `Overall Campus Rank: #${campusRank}` : null,
                        typeof yearRank === "number" ? `Year Rank: #${yearRank} in Year ${s.year}` : null,
                        typeof s.totalPoints === "number" ? `Total Points: ${s.totalPoints}` : null,
                        lc ? `LeetCode: @${s.leetcodeUsername || "linked"} (Easy Solved: ${lc.easySolved || 0}, Medium Solved: ${lc.mediumSolved || 0}, Hard Solved: ${lc.hardSolved || 0}, Total Solved: ${lc.totalSolved || 0}, Points: ${lc.leetcodePoints || 0})` : null,
                        cf ? `Codeforces: @${s.codeforcesUsername || "linked"} (Rating: ${cf.rating || "Unrated"}, Solved: ${cf.problemsSolved || 0})` : null
                    ].filter(Boolean).join(", ");

                    return `[MATCHED STUDENT RECORD: ${parts}]`;
                })
            );
            studentLookupContext = enrichedCandidates.join("\n");
        } else if (/\b(position|rank|score|points|who\s+is|where\s+is|stats|stat|tell\s+me\s+about|profile\s+of)\b/i.test(cleanMsg) && !targetedContext) {
            studentLookupContext = `[DATABASE SEARCH RESULT: No registered student found matching query "${cleanMsg}". Do NOT invent a fake rank or points.]`;
        }

        // 6. Query AI Mentor with multi-key pool, automatic model fallback, live metrics, and caching
        let result;
        try {
            result = await askGeminiMentor({
                message: cleanMsg,
                history: Array.isArray(history) ? history : [],
                student: {
                    name: user?.name,
                    year: user?.year,
                    branch: user?.branch,
                    campusRank: user?.campusRank,
                    yearRank: user?.yearRank,
                    totalPoints: user?.totalPoints,
                    totalSolved: user?.totalSolved,
                    role: user?.role,
                    isAdmin: isOwnerOrAdmin,
                    personalSyncStatus: personalSyncParts || "No linked handles"
                },
                platformStats: {
                    ...platformStats,
                    targetedContext,
                    studentLookupContext
                }
            });
        } catch (aiErr) {
            console.error("[aiRoutes] AI service error:", aiErr);
            // Sanitize any error so internal names (Gemini, Google, keys, quota) never leak to client
            const safeMsg = (aiErr?.message && !/gemini|google|api_?key|quota|resource|model/i.test(aiErr.message))
                ? aiErr.message
                : "Campus Bot AI service is currently busy or experiencing high campus traffic. Please try again in a few moments.";
            return res.status(503).json({ message: safeMsg });
        }

        // 7. Verify reply validity before charging credits
        if (!result || !result.reply || typeof result.reply !== "string" || result.reply.trim().length < 5) {
            return res.status(502).json({
                message: "Campus Bot could not complete your response. No credits were deducted. Please ask again!"
            });
        }

        // 8. Increment student's daily usage counter atomically ONLY on successful response
        let newCount = currentCount;
        if (!isOwnerOrAdmin) {
            const updatedUsage = await AiUsage.findOneAndUpdate(
                { userId: req.user.userId, date: today },
                { $inc: { count: 1 }, $set: { lastUsedAt: new Date() } },
                { upsert: true, returnDocument: "after" }
            );
            newCount = updatedUsage?.count || (currentCount + 1);
        }

        return res.json({
            reply: result.reply,
            cached: Boolean(result.cached),
            creditsUsed: isOwnerOrAdmin ? 0 : newCount,
            remainingCredits: isOwnerOrAdmin ? 9999 : Math.max(0, DAILY_LIMIT - newCount),
            dailyLimit: isOwnerOrAdmin ? 9999 : DAILY_LIMIT,
            isAdmin: isOwnerOrAdmin,
            resetsAt: getNextMidnightIST()
        });
    })
);

module.exports = router;
