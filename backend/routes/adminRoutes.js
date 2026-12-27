const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const User = require("../models/User");
const LeetCodeStats = require("../models/LeetCodeStats");
const CodeforcesStats = require("../models/CodeforcesStats");
const HackerRankStats = require("../models/HackerRankStats");
const CodeChefStats = require("../models/CodeChefStats");
const GeeksforGeeksStats = require("../models/GeeksforGeeksStats");
const AuditLog = require("../models/AuditLog");
const { permanentlyDeleteStudent } = require("../services/accountService");
const { runYearProgression } = require("../services/yearProgressionService");
const { refreshAllCampusRanks } = require("../services/rankService");
const { fetchWithCoalescing, ADMIN_STATS_KEY, clearAdminStats } = require("../services/cacheService");

// A malformed :id (wrong length/characters) would otherwise reach
// Mongoose and throw a CastError, which the generic error handler
// reports as a 500. Checking it here up front keeps that a clean,
// expected 400 instead of looking like a server fault.
const requireValidObjectId = (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({
            message: "Invalid student id."
        });
    }
    next();
};

const escapeRegex = (s) => (s ? String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : "");

const authenticateToken = require("../middleware/authMiddleware");
const requireAdmin = require("../middleware/requireAdmin");
const asyncHandler = require("../middleware/asyncHandler");

const {
    listStudentsQuerySchema,
    adminUpdateStudentSchema
} = require("../validation/adminValidation");

const {
    syncStudentStats,
    syncStudentCodeforcesStats,
    syncStudentHackerRankStats,
    syncStudentCodeChefStats,
    syncStudentGeeksforGeeksStats,
    syncStudentAllPlatforms,
    syncAllStudents,
    clearResolvedSyncFailure
} = require("../services/syncService");
const { validateHackerRankUser } = require("../services/hackerrankService");
const { extractCleanHandle } = require("../utils/handleUtils");

// Every admin route requires a valid token AND the admin role.
router.use(authenticateToken, requireAdmin);
router.use("/contributors", require("./contributorRoutes").admin);


// ======================================================
// GET /api/admin/stats
// Dashboard overview - cheap counts/aggregations only.
// ======================================================
router.get(
    "/stats",
    asyncHandler(async (req, res) => {
        const statsPayload = await fetchWithCoalescing(ADMIN_STATS_KEY, async () => {
            const [
                byYear,
                lcSyncedUsers,
                cfSyncedUsers,
                hrSyncedUsers,
                ccSyncedUsers,
                gfgSyncedUsers,
                lcLast,
                cfLast,
                hrLast,
                ccLast,
                gfgLast
            ] = await Promise.all([
                User.aggregate([
                    { $match: { role: { $in: ["student", "admin"] } } },
                    { $group: {
                        _id: "$year",
                        count: { $sum: 1 },
                        admins: { $sum: { $cond: [{ $eq: ["$role", "admin"] }, 1, 0] } }
                    } },
                    { $sort: { _id: 1 } }
                ]),

                LeetCodeStats.distinct("userId", { lastUpdated: { $ne: null }, lastSyncStatus: { $ne: "failed" } }),
                CodeforcesStats.distinct("userId", { lastUpdated: { $ne: null }, lastSyncStatus: { $ne: "failed" } }),
                HackerRankStats.distinct("userId", { lastUpdated: { $ne: null }, lastSyncStatus: { $ne: "failed" } }),
                CodeChefStats.distinct("userId", { lastUpdated: { $ne: null }, lastSyncStatus: { $ne: "failed" } }),
                GeeksforGeeksStats.distinct("userId", { lastUpdated: { $ne: null }, lastSyncStatus: { $ne: "failed" } }),

                LeetCodeStats.findOne({ lastUpdated: { $ne: null } })
                    .sort({ lastUpdated: -1 })
                    .select("lastUpdated leetcodeUsername")
                    .lean(),
                CodeforcesStats.findOne({ lastUpdated: { $ne: null } })
                    .sort({ lastUpdated: -1 })
                    .select("lastUpdated codeforcesUsername")
                    .lean(),
                HackerRankStats.findOne({ lastUpdated: { $ne: null } })
                    .sort({ lastUpdated: -1 })
                    .select("lastUpdated hackerrankUsername")
                    .lean(),
                CodeChefStats.findOne({ lastUpdated: { $ne: null } })
                    .sort({ lastUpdated: -1 })
                    .select("lastUpdated codechefUsername")
                    .lean(),
                GeeksforGeeksStats.findOne({ lastUpdated: { $ne: null } })
                    .sort({ lastUpdated: -1 })
                    .select("lastUpdated geeksforgeeksUsername")
                    .lean()
            ]);

            const allSyncedUserIds = new Set([
                ...lcSyncedUsers.map(String),
                ...cfSyncedUsers.map(String),
                ...hrSyncedUsers.map(String),
                ...ccSyncedUsers.map(String),
                ...gfgSyncedUsers.map(String)
            ]);

            const syncCandidates = [
                lcLast && { at: lcLast.lastUpdated, username: lcLast.leetcodeUsername, platform: "LeetCode" },
                cfLast && { at: cfLast.lastUpdated, username: cfLast.codeforcesUsername, platform: "Codeforces" },
                hrLast && { at: hrLast.lastUpdated, username: hrLast.hackerrankUsername, platform: "HackerRank" },
                ccLast && { at: ccLast.lastUpdated, username: ccLast.codechefUsername, platform: "CodeChef" },
                gfgLast && { at: gfgLast.lastUpdated, username: gfgLast.geeksforgeeksUsername, platform: "GeeksforGeeks" }
            ].filter(Boolean);

            syncCandidates.sort((a, b) => new Date(b.at) - new Date(a.at));
            const newestSync = syncCandidates[0] || null;

            return {
                adminCount: byYear.reduce((sum, row) => sum + row.admins, 0),
                totalStudents: byYear.reduce((sum, row) => sum + row.count, 0),
                byYear: byYear.map((row) => ({
                    year: row._id,
                    count: row.count
                })),
                totalWithSyncedStats: allSyncedUserIds.size,
                lastSync: newestSync
            };
        }, 300);

        return res.json(statsPayload);
    })
);


// ======================================================
// GET /api/admin/admins
// Returns the list of all platform administrators.
// Admin-only (protected by router-level requireAdmin).
// ======================================================
router.get(
    "/admins",
    asyncHandler(async (req, res) => {
        const admins = await User.find({ role: "admin" })
            .select("name email sicId branch year profilePicture createdAt")
            .sort({ createdAt: 1 })
            .lean();

        return res.json({
            count: admins.length,
            admins
        });
    })
);


// ======================================================
// GET /api/admin/students
// Search / filter / paginate. Never loads the full
// collection into memory - filtering happens in MongoDB.
// ======================================================
router.get(
    "/students",
    asyncHandler(async (req, res) => {

        const result = listStudentsQuerySchema.safeParse(req.query);

        if (!result.success) {
            return res.status(400).json({
                message: result.error.issues[0].message
            });
        }

        const { page, limit, search, year } = result.data;

        const filter = { role: { $in: ["student", "admin"] } };

        if (year !== undefined) {
            filter.year = year;
        }

        if (search) {
            // Anchored, case-insensitive prefix match so the
            // query can still use the indexes on these fields
            // instead of a full collection scan.
            const pattern = new RegExp(
                "^" + search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                "i"
            );

            filter.$or = [
                { name: pattern },
                { sicId: pattern },
                { leetcodeUsername: pattern },
                { codeforcesUsername: pattern },
                { hackerrankUsername: pattern },
                { codechefUsername: pattern },
                { geeksforgeeksUsername: pattern },
                { email: pattern }
            ];
        }

        const skip = (page - 1) * limit;

        const [students, total] = await Promise.all([
            User.find(filter)
                .select(
                    "name email sicId year branch whatsappNumber leetcodeUsername codeforcesUsername hackerrankUsername codechefUsername geeksforgeeksUsername profilePicture role createdAt"
                )
                .sort({ createdAt: -1, _id: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            User.countDocuments(filter)
        ]);

        return res.json({
            page,
            limit,
            totalStudents: total,
            totalPages: Math.ceil(total / limit),
            students
        });
    })
);


// ======================================================
// GET /api/admin/students/:id
// Full detail view for one student, including platform stats.
// ======================================================
router.get(
    "/students/:id",
    requireValidObjectId,
    asyncHandler(async (req, res) => {

        const user = await User.findById(req.params.id).select("-__v");

        if (!user) {
            return res.status(404).json({
                message: "Student not found."
            });
        }

        let [stats, cfStats, hrStats, ccStats, gfgStats] = await Promise.all([
            LeetCodeStats.findOne({ userId: user._id }).select("-__v"),
            CodeforcesStats.findOne({ userId: user._id }).select("-__v"),
            HackerRankStats.findOne({ userId: user._id }).select("-__v"),
            CodeChefStats.findOne({ userId: user._id }).select("-__v"),
            GeeksforGeeksStats.findOne({ userId: user._id }).select("-__v")
        ]);

        let needsRefresh = false;
        const adminSyncCtx = {
            force: true,
            userId: user._id,
            actorType: "admin",
            actorId: req.user.userId,
            actorName: req.user.name || "Admin",
            syncType: "manual"
        };

        if (user.leetcodeUsername && (!stats || (!stats.lastUpdated && stats.lastSyncStatus !== "failed"))) {
            if (!stats) {
                stats = await LeetCodeStats.create({ userId: user._id, leetcodeUsername: user.leetcodeUsername });
            }
            await syncStudentStats(stats, adminSyncCtx).catch(() => {});
            needsRefresh = true;
        }

        if (user.codeforcesUsername && (!cfStats || (!cfStats.lastUpdated && cfStats.lastSyncStatus !== "failed"))) {
            if (!cfStats) {
                cfStats = await CodeforcesStats.create({ userId: user._id, codeforcesUsername: user.codeforcesUsername });
            }
            await syncStudentCodeforcesStats(cfStats, adminSyncCtx).catch(() => {});
            needsRefresh = true;
        }

        if (user.hackerrankUsername && (!hrStats || (!hrStats.lastUpdated && hrStats.lastSyncStatus !== "failed"))) {
            if (!hrStats) {
                hrStats = await HackerRankStats.create({ userId: user._id, hackerrankUsername: user.hackerrankUsername });
            }
            await syncStudentHackerRankStats(hrStats, adminSyncCtx).catch(() => {});
            needsRefresh = true;
        }

        if (user.codechefUsername && (!ccStats || (!ccStats.lastUpdated && ccStats.lastSyncStatus !== "failed"))) {
            if (!ccStats) {
                ccStats = await CodeChefStats.create({ userId: user._id, codechefUsername: user.codechefUsername });
            }
            await syncStudentCodeChefStats(ccStats, adminSyncCtx).catch(() => {});
            needsRefresh = true;
        }

        if (user.geeksforgeeksUsername && (!gfgStats || (!gfgStats.lastUpdated && gfgStats.lastSyncStatus !== "failed"))) {
            if (!gfgStats) {
                gfgStats = await GeeksforGeeksStats.create({ userId: user._id, geeksforgeeksUsername: user.geeksforgeeksUsername });
            }
            await syncStudentGeeksforGeeksStats(gfgStats, adminSyncCtx).catch(() => {});
            needsRefresh = true;
        }

        if (needsRefresh) {
            await clearAdminStats();
            [stats, cfStats, hrStats, ccStats, gfgStats] = await Promise.all([
                LeetCodeStats.findOne({ userId: user._id }).select("-__v"),
                CodeforcesStats.findOne({ userId: user._id }).select("-__v"),
                HackerRankStats.findOne({ userId: user._id }).select("-__v"),
                CodeChefStats.findOne({ userId: user._id }).select("-__v"),
                GeeksforGeeksStats.findOne({ userId: user._id }).select("-__v")
            ]);
        }

        return res.json({ user, stats, cfStats, hrStats, ccStats, gfgStats });
    })
);


// ======================================================
// PATCH /api/admin/students/:id
// Admin-only profile edit - can update any field,
// including platform usernames (locked for students).
// ======================================================
router.patch(
    "/students/:id",
    requireValidObjectId,
    asyncHandler(async (req, res) => {

        const result = adminUpdateStudentSchema.safeParse(req.body);

        if (!result.success) {
            return res.status(400).json({
                message: result.error.issues[0].message
            });
        }

        const {
            name,
            year,
            branch,
            whatsappNumber,
            leetcodeUsername,
            codeforcesUsername,
            hackerrankUsername,
            codechefUsername,
            geeksforgeeksUsername
        } = result.data;

        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({
                message: "Student not found."
            });
        }

        const changes = {};

        // 1. Prepare and validate all platform handles before any side-effects
        let cleanLc;
        let updateLc = false;
        if (leetcodeUsername !== undefined && leetcodeUsername !== user.leetcodeUsername) {
            cleanLc = extractCleanHandle(leetcodeUsername) || null;
            if (cleanLc) {
                const existing = await User.findOne({
                    leetcodeUsername: new RegExp("^" + escapeRegex(cleanLc) + "$", "i"),
                    _id: { $ne: user._id }
                });
                if (existing) {
                    return res.status(409).json({ message: "LeetCode username is already registered." });
                }
            }
            updateLc = true;
        }

        let cleanCf;
        let updateCf = false;
        if (codeforcesUsername !== undefined && codeforcesUsername !== user.codeforcesUsername) {
            cleanCf = extractCleanHandle(codeforcesUsername) || null;
            if (cleanCf) {
                const existing = await User.findOne({
                    codeforcesUsername: new RegExp("^" + escapeRegex(cleanCf) + "$", "i"),
                    _id: { $ne: user._id }
                });
                if (existing) {
                    return res.status(409).json({ message: "Codeforces username is already registered." });
                }
            }
            updateCf = true;
        }

        let cleanHr;
        let updateHr = false;
        if (hackerrankUsername !== undefined && hackerrankUsername !== user.hackerrankUsername) {
            cleanHr = extractCleanHandle(hackerrankUsername) || null;
            if (cleanHr) {
                if (!/^[a-zA-Z0-9_-]+$/.test(cleanHr)) {
                    return res.status(400).json({ message: `HackerRank username "${cleanHr}" has an invalid handle format.` });
                }
                const existing = await User.findOne({
                    hackerrankUsername: new RegExp("^" + escapeRegex(cleanHr) + "$", "i"),
                    _id: { $ne: user._id }
                });
                if (existing) {
                    return res.status(409).json({ message: "HackerRank username is already registered." });
                }
                const isValid = await validateHackerRankUser(cleanHr);
                if (!isValid) {
                    return res.status(400).json({
                        message: `HackerRank user "${cleanHr}" was not found on HackerRank. Please check the handle.`
                    });
                }
            }
            updateHr = true;
        }

        let cleanCc;
        let updateCc = false;
        if (codechefUsername !== undefined && codechefUsername !== user.codechefUsername) {
            cleanCc = extractCleanHandle(codechefUsername) || null;
            if (cleanCc) {
                const existing = await User.findOne({
                    codechefUsername: new RegExp("^" + escapeRegex(cleanCc) + "$", "i"),
                    _id: { $ne: user._id }
                });
                if (existing) {
                    return res.status(409).json({ message: "CodeChef username is already registered." });
                }
            }
            updateCc = true;
        }

        let cleanGfg;
        let updateGfg = false;
        if (geeksforgeeksUsername !== undefined && geeksforgeeksUsername !== user.geeksforgeeksUsername) {
            cleanGfg = extractCleanHandle(geeksforgeeksUsername) || null;
            if (cleanGfg) {
                const existing = await User.findOne({
                    geeksforgeeksUsername: new RegExp("^" + escapeRegex(cleanGfg) + "$", "i"),
                    _id: { $ne: user._id }
                });
                if (existing) {
                    return res.status(409).json({ message: "GeeksforGeeks username is already registered." });
                }
            }
            updateGfg = true;
        }

        // 2. Stage changes onto user document
        if (updateLc) {
            changes.leetcodeUsername = { from: user.leetcodeUsername, to: cleanLc };
            user.leetcodeUsername = cleanLc || undefined;
        }
        if (updateCf) {
            changes.codeforcesUsername = { from: user.codeforcesUsername, to: cleanCf };
            user.codeforcesUsername = cleanCf || undefined;
        }
        if (updateHr) {
            changes.hackerrankUsername = { from: user.hackerrankUsername, to: cleanHr };
            user.hackerrankUsername = cleanHr || undefined;
        }
        if (updateCc) {
            changes.codechefUsername = { from: user.codechefUsername, to: cleanCc };
            user.codechefUsername = cleanCc || undefined;
        }
        if (updateGfg) {
            changes.geeksforgeeksUsername = { from: user.geeksforgeeksUsername, to: cleanGfg };
            user.geeksforgeeksUsername = cleanGfg || undefined;
        }

        if (name !== undefined && name !== user.name) {
            changes.name = { from: user.name, to: name };
            user.name = name;
        }
        if (year !== undefined && year !== user.year) {
            changes.year = { from: user.year, to: year };
            user.year = year;
            user.yearUpdatedAt = new Date();
        }
        if (branch !== undefined && branch !== user.branch) {
            changes.branch = { from: user.branch, to: branch };
            user.branch = branch;
        }
        if (whatsappNumber !== undefined && whatsappNumber !== user.whatsappNumber) {
            changes.whatsappNumber = { from: user.whatsappNumber, to: whatsappNumber };
            user.whatsappNumber = whatsappNumber;
        }

        // 3. Save user document first
        await user.save();

        // 4. Perform platform stats updates or deletions after successful user save
        if (updateLc) {
            if (cleanLc) {
                const newStats = await LeetCodeStats.findOneAndUpdate(
                    { userId: user._id },
                    {
                        leetcodeUsername: cleanLc,
                        totalSolved: 0,
                        easySolved: 0,
                        mediumSolved: 0,
                        hardSolved: 0,
                        leetcodePoints: 0,
                        contestRating: 0,
                        leetcodeRank: null,
                        lastUpdated: null,
                        lastSyncStatus: "pending",
                        lastSyncError: null
                    },
                    { upsert: true, returnDocument: "after" }
                );
                syncStudentStats(newStats, {
                    force: true,
                    userId: user._id,
                    actorType: "admin",
                    actorId: req.user.userId,
                    actorName: req.user.name || "Admin",
                    syncType: "manual"
                }).catch(() => {});
            } else {
                await LeetCodeStats.deleteOne({ userId: user._id });
                clearResolvedSyncFailure(user._id, "leetcode").catch(() => {});
            }
        }

        if (updateCf) {
            if (cleanCf) {
                const cfDoc = await CodeforcesStats.findOneAndUpdate(
                    { userId: user._id },
                    {
                        codeforcesUsername: cleanCf,
                        rating: 0,
                        maxRating: 0,
                        rank: "",
                        maxRank: "",
                        easySolved: 0,
                        mediumSolved: 0,
                        hardSolved: 0,
                        totalSolved: 0,
                        codeforcesPoints: 0,
                        lastUpdated: null,
                        lastSyncStatus: "pending",
                        lastSyncError: null
                    },
                    { upsert: true, returnDocument: "after" }
                );
                syncStudentCodeforcesStats(cfDoc, {
                    force: true,
                    userId: user._id,
                    actorType: "admin",
                    actorId: req.user.userId,
                    actorName: req.user.name || "Admin",
                    syncType: "manual"
                }).catch(() => {});
            } else {
                await CodeforcesStats.deleteOne({ userId: user._id });
                clearResolvedSyncFailure(user._id, "codeforces").catch(() => {});
            }
        }

        if (updateHr) {
            if (cleanHr) {
                const hrDoc = await HackerRankStats.findOneAndUpdate(
                    { userId: user._id },
                    {
                        hackerrankUsername: cleanHr,
                        badgesCount: 0,
                        certificatesCount: 0,
                        starsCount: 0,
                        easySolved: 0,
                        mediumSolved: 0,
                        hardSolved: 0,
                        totalSolved: 0,
                        hackerrankPoints: 0,
                        lastUpdated: null,
                        lastSyncStatus: "pending",
                        lastSyncError: null
                    },
                    { upsert: true, returnDocument: "after" }
                );
                syncStudentHackerRankStats(hrDoc, {
                    force: true,
                    userId: user._id,
                    actorType: "admin",
                    actorId: req.user.userId,
                    actorName: req.user.name || "Admin",
                    syncType: "manual"
                }).catch(() => {});
            } else {
                await HackerRankStats.deleteOne({ userId: user._id });
                clearResolvedSyncFailure(user._id, "hackerrank").catch(() => {});
            }
        }

        if (updateCc) {
            if (cleanCc) {
                const ccDoc = await CodeChefStats.findOneAndUpdate(
                    { userId: user._id },
                    {
                        codechefUsername: cleanCc,
                        rating: 0,
                        maxRating: 0,
                        stars: "",
                        globalRank: null,
                        countryRank: null,
                        easySolved: 0,
                        mediumSolved: 0,
                        hardSolved: 0,
                        totalSolved: 0,
                        codechefPoints: 0,
                        lastUpdated: null,
                        lastSyncStatus: "pending",
                        lastSyncError: null
                    },
                    { upsert: true, returnDocument: "after" }
                );
                syncStudentCodeChefStats(ccDoc, {
                    force: true,
                    userId: user._id,
                    actorType: "admin",
                    actorId: req.user.userId,
                    actorName: req.user.name || "Admin",
                    syncType: "manual"
                }).catch(() => {});
            } else {
                await CodeChefStats.deleteOne({ userId: user._id });
                clearResolvedSyncFailure(user._id, "codechef").catch(() => {});
            }
        }

        if (updateGfg) {
            if (cleanGfg) {
                const gfgDoc = await GeeksforGeeksStats.findOneAndUpdate(
                    { userId: user._id },
                    {
                        geeksforgeeksUsername: cleanGfg,
                        totalSolved: 0,
                        basicSolved: 0,
                        easySolved: 0,
                        mediumSolved: 0,
                        hardSolved: 0,
                        geeksforgeeksPoints: 0,
                        codingScore: 0,
                        instituteRank: null,
                        lastUpdated: null,
                        lastSyncStatus: "pending",
                        lastSyncError: null
                    },
                    { upsert: true, returnDocument: "after" }
                );
                syncStudentGeeksforGeeksStats(gfgDoc, {
                    force: true,
                    userId: user._id,
                    actorType: "admin",
                    actorId: req.user.userId,
                    actorName: req.user.name || "Admin",
                    syncType: "manual"
                }).catch(() => {});
            } else {
                await GeeksforGeeksStats.deleteOne({ userId: user._id });
                clearResolvedSyncFailure(user._id, "geeksforgeeks").catch(() => {});
            }
        }


        // Refresh ranks across database if handles or name or year changed
        await refreshAllCampusRanks().catch((e) => console.error("[Admin Edit] Ranking refresh error:", e.message));

        await AuditLog.create({
            actorType: "admin",
            actorId: req.user.userId,
            actorName: req.user.name || "Admin",
            action: "edit_student",
            targetType: "User",
            targetId: user._id,
            details: { name: user.name, sicId: user.sicId, changes }
        });

        return res.json({
            message: "Student updated successfully.",
            user
        });
    })
);


// ======================================================
// PATCH /api/admin/students/:id/platform-stats
// Allows admin to manually correct or set stats for a platform
// (useful when a student solved problems in private university groups or offline)
// ======================================================
router.patch(
    "/students/:id/platform-stats",
    requireValidObjectId,
    asyncHandler(async (req, res) => {
        const { platform, totalSolved, easySolved, mediumSolved, hardSolved, points, rating } = req.body;
        if (!platform) {
            return res.status(400).json({ message: "Platform is required." });
        }

        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ message: "Student not found." });
        }

        let updatedDoc = null;
        const p = String(platform).toLowerCase();

        if (p === "codeforces") {
            const updateFields = { lastSyncStatus: "synced", lastSyncError: null, lastUpdated: new Date() };
            if (typeof totalSolved === "number") updateFields.totalSolved = totalSolved;
            if (typeof easySolved === "number") updateFields.easySolved = easySolved;
            if (typeof mediumSolved === "number") updateFields.mediumSolved = mediumSolved;
            if (typeof hardSolved === "number") updateFields.hardSolved = hardSolved;
            if (typeof rating === "number") updateFields.rating = rating;
            if (typeof points === "number") {
                updateFields.codeforcesPoints = points;
            } else if (typeof totalSolved === "number") {
                const easy = typeof easySolved === "number" ? easySolved : totalSolved;
                const med = typeof mediumSolved === "number" ? mediumSolved : 0;
                const hard = typeof hardSolved === "number" ? hardSolved : 0;
                updateFields.codeforcesPoints = (easy * 1) + (med * 2) + (hard * 3);
            }
            updatedDoc = await CodeforcesStats.findOneAndUpdate(
                { userId: user._id },
                { $set: updateFields },
                { upsert: true, returnDocument: "after" }
            );
            clearResolvedSyncFailure(user._id, "codeforces").catch(() => {});
        } else if (p === "hackerrank") {
            const updateFields = { lastSyncStatus: "synced", lastSyncError: null, lastUpdated: new Date() };
            if (typeof totalSolved === "number") updateFields.totalSolved = totalSolved;
            if (typeof easySolved === "number") updateFields.easySolved = easySolved;
            if (typeof mediumSolved === "number") updateFields.mediumSolved = mediumSolved;
            if (typeof hardSolved === "number") updateFields.hardSolved = hardSolved;
            if (typeof points === "number") updateFields.hackerrankPoints = points;
            updatedDoc = await HackerRankStats.findOneAndUpdate(
                { userId: user._id },
                { $set: updateFields },
                { upsert: true, returnDocument: "after" }
            );
            clearResolvedSyncFailure(user._id, "hackerrank").catch(() => {});
        }

        await refreshAllCampusRanks().catch((e) => console.error("[Admin Platform Stats] Rank refresh error:", e.message));

        return res.json({
            message: `Platform stats for ${platform} updated successfully.`,
            stats: updatedDoc
        });
    })
);


// ======================================================
// DELETE /api/admin/students/:id
// Permanently removes a student account: the user document,
// their cached LeetCode stats, their active sessions, and
// their Cloudinary profile picture. This is the manual,
// explicit, irreversible action - the automatic year-based
// cleanup (services/yearProgressionService.js) does the same
// permanent removal for graduating 4th-years, one year after
// they became 4th-years.
// ======================================================
router.delete(
    "/students/:id",
    requireValidObjectId,
    asyncHandler(async (req, res) => {

        if (req.params.id === String(req.user.userId)) {
            return res.status(400).json({
                message: "You cannot delete your own account from the admin panel."
            });
        }

        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({
                message: "Student not found."
            });
        }

        let adminName = req.user.name;
        if (!adminName || adminName === "Admin") {
            const adminDoc = await User.findById(req.user.userId).select("name email").lean();
            if (adminDoc?.name) adminName = adminDoc.name;
        }
        if (!adminName) adminName = "Admin";

        const snapshotDetails = {
            studentName: user.name || "Unknown",
            name: user.name || "Unknown",
            studentSicId: user.sicId,
            sicId: user.sicId,
            studentPhone: user.whatsappNumber || null,
            phone: user.whatsappNumber || null,
            whatsappNumber: user.whatsappNumber || null,
            studentEmail: user.email,
            email: user.email,
            studentYear: user.year,
            year: user.year,
            studentBranch: user.branch,
            branch: user.branch,
            totalPoints: user.totalPoints || 0,
            campusRank: user.campusRank || null,
            handles: {
                leetcode: user.leetcodeUsername || null,
                codeforces: user.codeforcesUsername || null,
                hackerrank: user.hackerrankUsername || null,
                codechef: user.codechefUsername || null,
                geeksforgeeks: user.geeksforgeeksUsername || null
            },
            deletedAt: new Date(),
            adminName: adminName,
            deletedBy: adminName
        };

        await permanentlyDeleteStudent(user);

        await AuditLog.create({
            actorType: "admin",
            actorId: req.user.userId,
            actorName: adminName,
            action: "delete_student",
            targetType: "User",
            targetId: user._id,
            details: snapshotDetails
        });

        return res.json({
            message: "Student account deleted successfully."
        });
    })
);


// ======================================================
// POST /api/admin/sync/student/:id
// Force-sync a single student across all linked platforms regardless of cache age.
// ======================================================
router.post(
    "/sync/student/:id",
    requireValidObjectId,
    asyncHandler(async (req, res) => {

        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({
                message: "Student not found."
            });
        }

        const syncResults = await syncStudentAllPlatforms(user._id, {
            force: true,
            actorType: "admin",
            actorId: req.user.userId,
            actorName: req.user.name || "Admin",
            syncType: "manual"
        });
        const results = {
            leetcode: syncResults.find((r) => r.platform === "leetcode") || null,
            codeforces: syncResults.find((r) => r.platform === "codeforces") || null,
            hackerrank: syncResults.find((r) => r.platform === "hackerrank") || null,
            codechef: syncResults.find((r) => r.platform === "codechef") || null,
            geeksforgeeks: syncResults.find((r) => r.platform === "geeksforgeeks") || null
        };

        const failures = syncResults
            .filter((r) => r && r.status === "failed")
            .map((f) => ({
                ...f,
                studentName: user.name,
                sicId: user.sicId
            }));

        // Refresh campus and year rankings based on newly updated stats
        await refreshAllCampusRanks().catch((e) => console.error("[Admin Sync Student] Ranking refresh error:", e.message));

        return res.json({
            message: "Sync attempted across linked platforms.",
            result: syncResults[0] || { status: "skipped-no-handles" },
            results,
            failures
        });
    })
);


// ======================================================
// POST /api/admin/sync/all
// Batch sync every student. Defaults to force: true for
// manual admin runs so fresh data is fetched.
// ======================================================
router.post(
    "/sync/all",
    asyncHandler(async (req, res) => {

        const force = req.body?.force !== undefined ? Boolean(req.body.force) : true;

        const { summary, failures } = await syncAllStudents({
            force,
            actorType: "admin",
            actorId: req.user.userId,
            actorName: req.user.name || "Admin",
            syncType: "manual"
        });

        await AuditLog.create({
            actorType: "admin",
            actorId: req.user.userId,
            actorName: req.user.name || req.user.email,
            action: "sync_all",
            details: { force, ...summary, failures }
        });

        return res.json({
            message: "Sync run completed.",
            summary,
            failures
        });
    })
);


// ======================================================
// POST /api/admin/run-year-progression
// Manually triggers the yearly promotion/graduation job on
// demand - the same logic that runs automatically once a day.
// Exists for testing and for demonstrating the feature
// without waiting for the scheduled August 10 run.
// ======================================================
router.post(
    "/run-year-progression",
    asyncHandler(async (req, res) => {

        const { promoted, removed, skipped, reason, academicYear } = await runYearProgression({ force: true });

        await AuditLog.create({
            actorType: "admin",
            actorId: req.user.userId,
            actorName: req.user.name || "Admin",
            action: "manual_year_progression_trigger",
            details: { promoted, removed, skipped, reason, academicYear }
        });

        return res.json({
            message: "Year progression run completed.",
            promoted,
            removed,
            skipped,
            reason,
            academicYear
        });
    })
);


// ======================================================
// GET /api/admin/audit-log
// Recent admin and automated-system actions (edits, deletes,
// bulk syncs, yearly promotions/graduations), newest first.
// Read-only - entries are never edited or removed via the API.
// ======================================================
router.get(
    "/audit-log",
    asyncHandler(async (req, res) => {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 20));
        const filterType = req.query.type; // "deletions" or "all"

        // The TTL monitor runs periodically. Hide expired rows between passes.
        const query = { createdAt: { $gte: new Date(Date.now() - 30 * 86400000) } };
        if (filterType === "deletions") {
            query.action = {
                $in: [
                    "delete_student",
                    "self_delete_account",
                    "year_graduated_deleted",
                    "year_graduated"
                ]
            };
        } else if (filterType === "sync_failures") {
            query.action = "sync_failed";
        }

        const skip = (page - 1) * limit;

        const [rawEntries, total] = await Promise.all([
            AuditLog.find(query)
                .populate("actorId", "name email")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            AuditLog.countDocuments(query)
        ]);

        // Resolve admin users so even older/unpopulated logs display the actual admin's name
        const needsLookup = name => !name || name === "Admin" || (typeof name === "string" && name.includes("@"));
        const actorName = entry => entry.actorId?.name || entry.details?.adminName || entry.details?.deletedBy;
        const adminUsers = rawEntries.some(entry => entry.actorType === "admin" && needsLookup(actorName(entry)))
            ? await User.find({ role: "admin" }).select("_id name email").lean()
            : [];
        const adminMap = new Map();
        adminUsers.forEach((a) => {
            if (a._id) adminMap.set(String(a._id), a.name || a.email);
            if (a.email) adminMap.set(a.email.toLowerCase(), a.name || a.email);
        });

        const entries = rawEntries.map((entry) => {
            if (entry.actorType === "admin") {
                let resolvedAdmin = actorName(entry);
                if (needsLookup(resolvedAdmin)) {
                    const idKey = entry.actorId?._id ? String(entry.actorId._id) : String(entry.actorId || "");
                    const emailKey = (entry.actorId?.email || entry.actorName || "").toLowerCase();
                    resolvedAdmin = adminMap.get(idKey) || adminMap.get(emailKey) || (adminUsers.length > 0 ? adminUsers[0].name : null) || resolvedAdmin;
                }

                if (resolvedAdmin && typeof resolvedAdmin === "string" && resolvedAdmin.includes("@")) {
                    const local = resolvedAdmin.split("@")[0].replace(/[._-]/g, " ");
                    resolvedAdmin = local
                        .split(" ")
                        .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ""))
                        .join(" ");
                }

                entry.adminName = resolvedAdmin || "Admin";
            }
            return entry;
        });

        return res.json({
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            entries
        });
    })
);


module.exports = router;
