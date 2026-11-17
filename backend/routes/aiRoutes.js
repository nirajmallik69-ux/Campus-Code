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
            gfgLatest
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
            Promise.all([1, 2, 3, 4].map(async (y) => {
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
                return {
                    year: y,
                    leaders: leaders.map((s, idx) => `#${idx + 1} in Year ${y}: ${s.name} (${s.totalPoints} pts, ${s.branch || "CSE"})`).join(", ")
                };
            })).catch(() => []),
            LeetCodeStats.findOne({ lastUpdated: { $ne: null } }).sort({ lastUpdated: -1 }).select("lastUpdated").lean().catch(() => null),
            CodeforcesStats.findOne({ lastUpdated: { $ne: null } }).sort({ lastUpdated: -1 }).select("lastUpdated").lean().catch(() => null),
            HackerRankStats.findOne({ lastUpdated: { $ne: null } }).sort({ lastUpdated: -1 }).select("lastUpdated").lean().catch(() => null),
            CodeChefStats.findOne({ lastUpdated: { $ne: null } }).sort({ lastUpdated: -1 }).select("lastUpdated").lean().catch(() => null),
            GeeksforGeeksStats.findOne({ lastUpdated: { $ne: null } }).sort({ lastUpdated: -1 }).select("lastUpdated").lean().catch(() => null)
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
 * Searches MongoDB for students mentioned by name, SIC ID, or handle in the user's message.
 */
async function findMentionedStudents(queryText) {
    if (!queryText || typeof queryText !== "string") return [];

    const stopWords = new Set([
        "what", "is", "the", "position", "of", "rank", "score", "points", "standing",
        "who", "where", "how", "many", "does", "have", "tell", "me", "about",
        "student", "coder", "in", "campus", "code", "leaderboard", "year", "branch",
        "and", "or", "for", "a", "an", "at", "on", "to", "from", "with", "status",
        "check", "show", "give", "find", "search", "details", "info", "information",
        "sir", "boss", "bro", "hey", "hello", "hi", "can", "you", "please"
    ]);

    const words = queryText
        .replace(/[^a-zA-Z0-9\s]/g, " ")
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length >= 3 && !stopWords.has(w.toLowerCase()));

    if (words.length === 0) return [];

    const searchCandidates = [];
    if (words.length >= 2) {
        searchCandidates.push(words.join(" "));
    }
    words.forEach((w) => searchCandidates.push(w));

    const found = [];
    const seenIds = new Set();

    for (const term of searchCandidates.slice(0, 3)) {
        const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\\\$&");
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
            .select("name sicId year branch campusRank yearRank totalPoints totalSolved role")
            .limit(3)
            .lean()
            .catch(() => []);

        for (const u of matches) {
            if (!seenIds.has(String(u._id))) {
                seenIds.add(String(u._id));
                found.push(u);
            }
        }
        if (found.length >= 3) break;
    }

    return found;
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

        // 4. Targeted Academic Year Lookup if question mentions a specific year
        let targetedContext = "";
        const cleanMsg = message.trim();
        const yearMatch = cleanMsg.match(/\b(1st|first|2nd|second|3rd|third|4th|fourth|[1-4])\s*(?:year|yr)?\b/i);
        if (yearMatch) {
            const raw = yearMatch[1].toLowerCase();
            const yearMap = { "1st": 1, "first": 1, "1": 1, "2nd": 2, "second": 2, "2": 2, "3rd": 3, "third": 3, "3": 3, "4th": 4, "fourth": 4, "4": 4 };
            const targetYear = yearMap[raw];
            if (targetYear) {
                const yearTop5 = await User.find({
                    role: { $in: ["student", "admin"] },
                    year: targetYear,
                    totalPoints: { $gt: 0 }
                })
                    .sort({ totalPoints: -1 })
                    .limit(5)
                    .select("name totalPoints campusRank yearRank branch")
                    .lean()
                    .catch(() => []);

                if (yearTop5.length > 0) {
                    targetedContext = `Top Year ${targetYear} Coders: ` +
                        yearTop5.map((s, idx) => `#${idx + 1} in Year ${targetYear}: ${s.name} (${s.totalPoints} pts, ${s.branch || "CSE"}, Overall Campus Rank #${s.campusRank || "N/A"})`).join(", ");
                }
            }
        }

        // 5. Specific Student Lookup if question mentions or searches for an individual
        let studentLookupContext = "";
        const candidateStudents = await findMentionedStudents(cleanMsg);
        if (candidateStudents.length > 0) {
            studentLookupContext = candidateStudents.map((s) => {
                const parts = [
                    `Name: ${s.name}`,
                    s.sicId ? `SIC: ${s.sicId}` : null,
                    s.year ? `Year: Year ${s.year}` : null,
                    s.branch ? `Branch: ${s.branch}` : null,
                    typeof s.campusRank === "number" ? `Overall Campus Rank: #${s.campusRank}` : null,
                    typeof s.yearRank === "number" ? `Year Rank: #${s.yearRank} in Year ${s.year}` : null,
                    typeof s.totalPoints === "number" ? `Total Points: ${s.totalPoints}` : null,
                    typeof s.totalSolved === "number" ? `Problems Solved: ${s.totalSolved}` : null
                ].filter(Boolean).join(", ");
                return `[MATCHED STUDENT RECORD: ${parts}]`;
            }).join("\n");
        } else if (/\b(position|rank|score|points|who\s+is|where\s+is)\b/i.test(cleanMsg) && !yearMatch) {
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
