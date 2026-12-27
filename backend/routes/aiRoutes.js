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
const { askGeminiMentor, localReply } = require("../services/geminiService");
const { getCampusRank, getYearRank } = require("../services/rankService");

const DAILY_LIMIT = parseInt(process.env.AI_DAILY_LIMIT, 10) || 10;

// Formats a Date object or ISO string into readable Indian Standard Time (IST).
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

// Returns today's date formatted as YYYY-MM-DD in Indian Standard Time (IST).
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

// Calculates next midnight timestamp in Indian Standard Time (IST).
function getNextMidnightIST() {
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

async function accountStatus(userId, date) {
    const [user, usage] = await Promise.all([
        User.findById(userId).select("role year branch campusRank yearRank totalPoints totalSolved").lean(),
        AiUsage.findOne({ userId, date }).lean()
    ]);
    if (!user) return null;
    const isAdmin = user.role === "admin";
    const count = isAdmin ? 0 : usage?.count || 0;
    return { user, credits: creditInfo(isAdmin, count) };
}

function creditInfo(isAdmin, count) {
    return {
        isAdmin,
        creditsUsed: count,
        dailyLimit: isAdmin ? 9999 : DAILY_LIMIT,
        remainingCredits: isAdmin ? 9999 : Math.max(0, DAILY_LIMIT - count),
        resetsAt: getNextMidnightIST()
    };
}

router.get("/credits", authenticateToken, asyncHandler(async (req, res) => {
    const account = await accountStatus(req.user.userId, getTodayISTString());
    if (!account) return res.status(401).json({ message: "Please sign in again." });
    res.json(account.credits);
}));

// Comprehensive list of English stop words and conversational filler words
// so user queries like "what are the stats of sriya pradhan?" cleanly isolate
// the student name ["sriya", "pradhan"].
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

// Searches MongoDB for students mentioned by name, SIC ID, or handle in the user's message.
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
        const andFilter = tokens.slice(0, 5).map((t) => ({ name: new RegExp(t, "i") }));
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
    if (!found.length) {
        for (const token of tokens.slice(0, 3)) {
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

    return found.slice(0, 3);
}

// Resolves targeted queries for batches, branches, degrees, platforms, and leaderboard rankings.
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

const platforms = { LeetCodeStats, CodeforcesStats, HackerRankStats, CodeChefStats, GeeksforGeeksStats };

async function campusContext(cleanMsg, user, userId) {
    const sic = /\b\d{2}[a-z]{2,5}\d{1,4}\b/i.test(cleanMsg);
    const personal = /\b(my|me|i|mine)\b/i.test(cleanMsg);
    const sync = /\b(sync\w*|last updated|not updated)\b/i.test(cleanMsg);
    const lookup = sic || (!sync && /\b(who is|where is|profile of|stats of|rank of|points of|\w+'s (rank|stats|points))\b/i.test(cleanMsg));
    if (!sync && !lookup && !/\b(campus|students?|admins?|users?|leaderboard|rank[s]?|standing|points|score|top\s*\d*|registered|registrations|podium|stats|my progress|my profile|my rating|have i solved)\b/i.test(cleanMsg)) {
        return null;
    }

    const context = {};
    if (personal) {
        const { year, branch, campusRank, yearRank, totalPoints, totalSolved } = user;
        context.viewer = { year, branch, campusRank, yearRank, totalPoints, totalSolved };
    }
    if (sync) {
        const times = await Promise.all(Object.entries(platforms).map(async ([name, model]) => {
            const query = personal ? model.findOne({ userId }) : model.findOne({ lastUpdated: { $ne: null } }).sort({ lastUpdated: -1 });
            const stats = await query.select("lastUpdated lastSyncStatus").lean();
            return [name, stats ? [formatISTDate(stats.lastUpdated), stats.lastSyncStatus] : "Unavailable"];
        }));
        context[personal ? "viewerSync" : "latestCampusSync"] = Object.fromEntries(times);
    }
    if (/\b(how many|count|number of|total|distribution|breakdown)\b/i.test(cleanMsg) && /\b(students?|admins?|users?|registered|registrations)\b/i.test(cleanMsg)) {
        const role = /\badmins?\b/i.test(cleanMsg) ? "admin" : "student";
        context.countsByYear = await User.aggregate([
            { $match: { role } },
            { $group: { _id: "$year", count: { $sum: 1 } } }
        ]);
        context[role + "Count"] = context.countsByYear.reduce((n, item) => n + item.count, 0);
    }
    const targetedContext = sic || sync ? "" : await resolveTargetedQueryContext(cleanMsg);
    if (targetedContext) context.leaders = targetedContext;
    if (lookup && !targetedContext && !/\b(my|mine)\b/i.test(cleanMsg)) context.matches = await studentMatches(cleanMsg);
    return context;
}

async function studentMatches(cleanMsg) {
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
        return enrichedCandidates;
    }
    return [];
}

const pending = new Set();

function dailyLimit(res, credits) {
    return res.status(429).json({
        ...credits, code: "DAILY_LIMIT",
        message: "Daily credits used. They reset at midnight IST."
    });
}

router.post("/chat", authenticateToken, asyncHandler(async (req, res) => {
    const userId = req.user.userId;
    const { message, history } = req.body || {};
    if (typeof message !== "string" || !message.trim() || message.trim().length > 1500) {
        return res.status(400).json({ message: "Please enter a question of up to 1500 characters." });
    }
    if (pending.has(userId)) {
        return res.status(409).json({ message: "A reply is already in progress. Please wait a moment." });
    }

    pending.add(userId);
    const controller = new AbortController();
    const cancel = () => controller.abort();
    res.once("close", cancel);
    try {
        const date = getTodayISTString();
        const account = await accountStatus(userId, date);
        if (!account) return res.status(401).json({ message: "Please sign in again." });
        const { user, credits } = account;
        if (!credits.remainingCredits) return dailyLimit(res, credits);

        const question = message.trim();
        const local = localReply(question);
        if (local) return res.json({ ...credits, reply: local, local: true });
        if (res.destroyed) return;
        const context = await campusContext(question, user, userId);
        if (res.destroyed) return;
        let result;
        try {
            result = await askGeminiMentor({ userId, message: question, history, context, signal: controller.signal });
        } catch {
            if (res.destroyed) return;
            return res.status(503).json({
                message: "Campus Bot is busy. No credit was used. Please try again in a moment."
            });
        }
        if (res.destroyed) return;
        if (credits.isAdmin || result.cached) return res.json({ ...credits, ...result });

        // Enforce the cap on the database write too, including across server instances.
        let usage;
        try {
            usage = await AiUsage.findOneAndUpdate(
                { userId, date, count: { $lt: DAILY_LIMIT } },
                { $inc: { count: 1 }, $set: { lastUsedAt: new Date() } },
                { upsert: true, returnDocument: "after" }
            );
        } catch (err) {
            if (err.code !== 11000) throw err;
            return dailyLimit(res, creditInfo(false, DAILY_LIMIT));
        }
        return res.json({ ...creditInfo(false, usage.count), ...result });
    } finally {
        res.off("close", cancel);
        pending.delete(userId);
    }
}));

module.exports = router;
