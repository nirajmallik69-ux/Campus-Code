const LeetCodeStats = require("../models/LeetCodeStats");
const CodeforcesStats = require("../models/CodeforcesStats");
const HackerRankStats = require("../models/HackerRankStats");
const CodeChefStats = require("../models/CodeChefStats");
const GeeksforGeeksStats = require("../models/GeeksforGeeksStats");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog");
const { getLeetCodeUserData } = require("./leetcodeService");
const { getCodeforcesUserData } = require("./codeforcesService");
const { getHackerRankUserData } = require("./hackerrankService");
const { getCodeChefUserData } = require("./codechefService");
const { getGeeksforGeeksUserData } = require("./geeksforgeeksService");
const { refreshAllCampusRanks } = require("./rankService");
const { extractCleanHandle } = require("../utils/handleUtils");

// 2 hours freshness duration
const CACHE_DURATION = (Number(process.env.SYNC_CACHE_MINUTES) || 120) * 60 * 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Records or updates a sync failure in AuditLog so admins can immediately spot and fix
 * broken handles. Deduplicates multiple failures for the same student + platform.
 */
const recordSyncFailure = async (statsDoc, platform, username, errorMsg, context = {}) => {
    try {
        const userId = statsDoc?.userId || context.userId || context.user?._id;
        if (!userId) return;

        const user = await User.findById(userId).select("name sicId email whatsappNumber").lean();
        const studentName = user?.name || "Student";
        const sicId = user?.sicId || "N/A";
        const email = user?.email || "";
        const whatsappNumber = user?.whatsappNumber || "";

        const platformLabels = {
            leetcode: "LeetCode",
            codeforces: "Codeforces",
            hackerrank: "HackerRank",
            codechef: "CodeChef",
            geeksforgeeks: "GeeksforGeeks"
        };
        const platformLabel = platformLabels[platform] || platform;

        const actorType = context.actorType || (context.actor?.actorType) || "system";
        const actorId = context.actorId || (context.actor?.actorId) || null;
        const actorName = context.actorName || (context.actor?.actorName) || (actorType === "system" ? "Auto Sync" : "Admin");
        const syncType = context.syncType || (actorType === "system" ? "auto" : "manual");

        // Find existing sync_failed entry for this student + platform to keep exactly 1 active record
        const existingLog = await AuditLog.findOne({
            action: "sync_failed",
            targetId: userId,
            "details.platform": platform
        });

        if (existingLog) {
            const lastAttempt = existingLog.details?.lastAttemptAt
                ? new Date(existingLog.details.lastAttemptAt).getTime()
                : (existingLog.createdAt ? new Date(existingLog.createdAt).getTime() : 0);
            const isQuickDuplicate = (Date.now() - lastAttempt) < 60 * 1000;
            const currentCount = Number(existingLog.details?.attemptsCount) || 1;
            const attemptsCount = isQuickDuplicate ? currentCount : currentCount + 1;

            existingLog.actorType = actorType;
            if (actorId) existingLog.actorId = actorId;
            if (actorName) existingLog.actorName = actorName;
            existingLog.details = {
                ...existingLog.details,
                studentName,
                sicId,
                email,
                whatsappNumber,
                platform,
                platformLabel,
                username,
                error: errorMsg || "Sync failed",
                syncType,
                attemptsCount,
                lastAttemptAt: new Date()
            };
            existingLog.createdAt = new Date();
            await existingLog.save();
        } else {
            await AuditLog.create({
                actorType,
                actorId,
                actorName,
                action: "sync_failed",
                targetType: "User",
                targetId: userId,
                details: {
                    studentName,
                    sicId,
                    email,
                    whatsappNumber,
                    platform,
                    platformLabel,
                    username,
                    error: errorMsg || "Sync failed",
                    syncType,
                    attemptsCount: 1,
                    lastAttemptAt: new Date()
                }
            });
        }
    } catch (err) {
        console.error(`[AuditLog] Failed to record sync failure for ${platform} (${username}):`, err.message);
    }
};

/**
 * Removes any active sync_failed log entry for this student + platform once a successful sync completes.
 */
const clearResolvedSyncFailure = async (userId, platform) => {
    try {
        if (!userId) return;
        await AuditLog.deleteMany({
            action: "sync_failed",
            targetId: userId,
            "details.platform": platform
        });
    } catch (err) {
        console.error(`[AuditLog] Failed to clear resolved sync failure:`, err.message);
    }
};

/*
    Sync one student's LeetCode stats.
*/
const syncStudentStats = async (statsDoc, context = {}) => {
    const force = Boolean(context.force);
    try {
        if (!statsDoc) return { status: "skipped-no-handle" };
        const rawUsername = statsDoc.leetcodeUsername;
        const username = extractCleanHandle(rawUsername);
        if (!username) {
            if (rawUsername && String(rawUsername).trim().length > 0) {
                const errMessage = `LeetCode username "${rawUsername}" is invalid or a placeholder.`;
                statsDoc.lastSyncStatus = "failed";
                statsDoc.lastSyncError = errMessage;
                await statsDoc.save().catch(() => {});
                recordSyncFailure(statsDoc, "leetcode", rawUsername, errMessage, context).catch(() => {});
                return {
                    userId: statsDoc.userId,
                    username: rawUsername,
                    platform: "leetcode",
                    status: "failed",
                    error: errMessage
                };
            }
            statsDoc.lastSyncStatus = "pending";
            await statsDoc.save().catch(() => {});
            clearResolvedSyncFailure(statsDoc.userId, "leetcode").catch(() => {});
            return { status: "skipped-no-handle" };
        }

        if (username !== rawUsername) {
            statsDoc.leetcodeUsername = username;
            await statsDoc.save().catch(() => {});
            User.updateOne({ _id: statsDoc.userId }, { $set: { leetcodeUsername: username } }).catch(() => {});
        }

        if (!force && statsDoc.lastUpdated && statsDoc.lastSyncStatus === "synced") {
            const age = Date.now() - new Date(statsDoc.lastUpdated).getTime();
            if (age < CACHE_DURATION) {
                return {
                    userId: statsDoc.userId,
                    username,
                    platform: "leetcode",
                    status: "skipped-cached"
                };
            }
        }

        const data = await getLeetCodeUserData(username);

        statsDoc.totalSolved = data.totalSolved;
        statsDoc.easySolved = data.easySolved;
        statsDoc.mediumSolved = data.mediumSolved;
        statsDoc.hardSolved = data.hardSolved;

        statsDoc.leetcodePoints =
            (statsDoc.easySolved * 1) +
            (statsDoc.mediumSolved * 2) +
            (statsDoc.hardSolved * 3);

        statsDoc.leetcodeRank = data.ranking;
        statsDoc.lastSyncStatus = "synced";
        statsDoc.lastSyncError = null;
        statsDoc.lastUpdated = new Date();

        await statsDoc.save();

        // Clear previous failure log for LeetCode if it existed
        clearResolvedSyncFailure(statsDoc.userId, "leetcode").catch(() => {});

        return {
            userId: statsDoc.userId,
            username,
            platform: "leetcode",
            status: "synced",
            points: statsDoc.leetcodePoints
        };
    } catch (error) {
        const username = extractCleanHandle(statsDoc?.leetcodeUsername) || statsDoc?.leetcodeUsername || "unknown";
        console.error(`[Sync Failed] LeetCode for "${username}" (userId: ${statsDoc?.userId}):`, error.message);
        if (statsDoc) {
            statsDoc.lastSyncStatus = "failed";
            statsDoc.lastSyncError = error.message;
            await statsDoc.save().catch(() => {});
        }

        // Record failure in AuditLog so admins can see and fix it
        recordSyncFailure(statsDoc, "leetcode", username, error.message, context).catch(() => {});

        return {
            userId: statsDoc?.userId,
            username,
            platform: "leetcode",
            status: "failed",
            error: error.message
        };
    }
};

/*
    Sync one student's Codeforces stats.
*/
const syncStudentCodeforcesStats = async (statsDoc, context = {}) => {
    const force = Boolean(context.force);
    try {
        if (!statsDoc) return { status: "skipped-no-handle" };
        const rawUsername = statsDoc.codeforcesUsername;
        const username = extractCleanHandle(rawUsername);
        if (!username) {
            if (rawUsername && String(rawUsername).trim().length > 0) {
                const errMessage = `Codeforces username "${rawUsername}" is invalid or a placeholder.`;
                statsDoc.lastSyncStatus = "failed";
                statsDoc.lastSyncError = errMessage;
                await statsDoc.save().catch(() => {});
                recordSyncFailure(statsDoc, "codeforces", rawUsername, errMessage, context).catch(() => {});
                return {
                    userId: statsDoc.userId,
                    username: rawUsername,
                    platform: "codeforces",
                    status: "failed",
                    error: errMessage
                };
            }
            statsDoc.lastSyncStatus = "pending";
            await statsDoc.save().catch(() => {});
            clearResolvedSyncFailure(statsDoc.userId, "codeforces").catch(() => {});
            return { status: "skipped-no-handle" };
        }

        if (username !== rawUsername) {
            statsDoc.codeforcesUsername = username;
            await statsDoc.save().catch(() => {});
            User.updateOne({ _id: statsDoc.userId }, { $set: { codeforcesUsername: username } }).catch(() => {});
        }

        if (!force && statsDoc.lastUpdated && statsDoc.lastSyncStatus === "synced") {
            const age = Date.now() - new Date(statsDoc.lastUpdated).getTime();
            if (age < CACHE_DURATION) {
                return {
                    userId: statsDoc.userId,
                    username,
                    platform: "codeforces",
                    status: "skipped-cached"
                };
            }
        }

        const data = await getCodeforcesUserData(username);

        // Always update verified profile information
        statsDoc.rating = data.rating;
        statsDoc.maxRating = data.maxRating;
        statsDoc.rank = data.rank;
        statsDoc.maxRank = data.maxRank;

        // Smart problem count retention:
        // 1. If /user.status succeeded with solved problems, update them.
        // 2. If /user.status returned 0 (e.g. user solved problems in private university groups/mashups),
        //    PRESERVE any existing statsDoc.totalSolved > 0 so group submissions are not wiped out.
        // 3. If /user.status timed out on Codeforces' side (statusAvailable === false), PRESERVE existing stats!
        if (data.statusAvailable !== false) {
            if (data.totalSolved > 0) {
                statsDoc.totalSolved = data.totalSolved;
                statsDoc.easySolved = data.easySolved;
                statsDoc.mediumSolved = data.mediumSolved;
                statsDoc.hardSolved = data.hardSolved;
                statsDoc.codeforcesPoints = data.codeforcesPoints;
            } else if (!statsDoc.totalSolved || statsDoc.totalSolved === 0) {
                statsDoc.totalSolved = 0;
                statsDoc.easySolved = 0;
                statsDoc.mediumSolved = 0;
                statsDoc.hardSolved = 0;
                statsDoc.codeforcesPoints = 0;
            }
        } else {
            console.warn(`[Sync Codeforces] Preserved existing solved stats (${statsDoc.totalSolved || 0}) for "${username}" because Codeforces /user.status timed out.`);
        }

        statsDoc.lastSyncStatus = "synced";
        statsDoc.lastSyncError = null;
        statsDoc.lastUpdated = new Date();

        await statsDoc.save();

        // Clear previous failure log for Codeforces if it existed
        clearResolvedSyncFailure(statsDoc.userId, "codeforces").catch(() => {});

        return {
            userId: statsDoc.userId,
            username,
            platform: "codeforces",
            status: "synced",
            points: statsDoc.codeforcesPoints
        };
    } catch (error) {
        const username = extractCleanHandle(statsDoc?.codeforcesUsername) || statsDoc?.codeforcesUsername || "unknown";
        console.error(`[Sync Failed] Codeforces for "${username}" (userId: ${statsDoc?.userId}):`, error.message);
        if (statsDoc) {
            statsDoc.lastSyncStatus = "failed";
            statsDoc.lastSyncError = error.message;
            await statsDoc.save().catch(() => {});
        }

        // Record failure in AuditLog
        recordSyncFailure(statsDoc, "codeforces", username, error.message, context).catch(() => {});

        return {
            userId: statsDoc?.userId,
            username,
            platform: "codeforces",
            status: "failed",
            error: error.message
        };
    }
};

/*
    Sync one student's HackerRank stats.
*/
const syncStudentHackerRankStats = async (statsDoc, context = {}) => {
    const force = Boolean(context.force);
    try {
        if (!statsDoc) return { status: "skipped-no-handle" };
        const rawUsername = statsDoc.hackerrankUsername;
        const username = extractCleanHandle(rawUsername);
        if (!username) {
            if (rawUsername && String(rawUsername).trim().length > 0) {
                const errMessage = `HackerRank username "${rawUsername}" is invalid or a placeholder.`;
                statsDoc.lastSyncStatus = "failed";
                statsDoc.lastSyncError = errMessage;
                statsDoc.totalSolved = 0;
                statsDoc.easySolved = 0;
                statsDoc.mediumSolved = 0;
                statsDoc.hardSolved = 0;
                statsDoc.hackerrankPoints = 0;
                await statsDoc.save().catch(() => {});

                // Clean up placeholder from User so it stops showing up as a linked handle on leaderboard & profiles
                if (statsDoc.userId) {
                    await User.updateOne({ _id: statsDoc.userId }, { $unset: { hackerrankUsername: "" } }).catch(() => {});
                }

                recordSyncFailure(statsDoc, "hackerrank", rawUsername, errMessage, context).catch(() => {});
                return {
                    userId: statsDoc.userId,
                    username: rawUsername,
                    platform: "hackerrank",
                    status: "failed",
                    error: errMessage
                };
            }
            statsDoc.lastSyncStatus = "pending";
            await statsDoc.save().catch(() => {});
            clearResolvedSyncFailure(statsDoc.userId, "hackerrank").catch(() => {});
            return { status: "skipped-no-handle" };
        }

        if (username !== rawUsername) {
            statsDoc.hackerrankUsername = username;
            await statsDoc.save().catch(() => {});
            User.updateOne({ _id: statsDoc.userId }, { $set: { hackerrankUsername: username } }).catch(() => {});
        }

        if (!force && statsDoc.lastUpdated && statsDoc.lastSyncStatus === "synced") {
            const age = Date.now() - new Date(statsDoc.lastUpdated).getTime();
            if (age < CACHE_DURATION) {
                return {
                    userId: statsDoc.userId,
                    username,
                    platform: "hackerrank",
                    status: "skipped-cached"
                };
            }
        }

        const data = await getHackerRankUserData(username);

        statsDoc.totalSolved = data.totalSolved;
        statsDoc.easySolved = data.easySolved;
        statsDoc.mediumSolved = data.mediumSolved;
        statsDoc.hardSolved = data.hardSolved;
        statsDoc.hackerrankPoints = data.hackerrankPoints;
        statsDoc.badgesCount = data.badgesCount;
        statsDoc.ranking = data.ranking;
        statsDoc.lastSyncStatus = "synced";
        statsDoc.lastSyncError = null;
        statsDoc.lastUpdated = new Date();

        await statsDoc.save();

        // Clear previous failure log for HackerRank if it existed
        clearResolvedSyncFailure(statsDoc.userId, "hackerrank").catch(() => {});

        return {
            userId: statsDoc.userId,
            username,
            platform: "hackerrank",
            status: "synced",
            points: statsDoc.hackerrankPoints
        };
    } catch (error) {
        const username = extractCleanHandle(statsDoc?.hackerrankUsername) || statsDoc?.hackerrankUsername || "unknown";
        console.error(`[Sync Failed] HackerRank for "${username}" (userId: ${statsDoc?.userId}):`, error.message);
        if (statsDoc) {
            statsDoc.lastSyncStatus = "failed";
            statsDoc.lastSyncError = error.message;
            // On hard failure (user not found, invalid format, or no activity), reset stats so dummy or stale stats do not inflate campus ranks
            statsDoc.totalSolved = 0;
            statsDoc.easySolved = 0;
            statsDoc.mediumSolved = 0;
            statsDoc.hardSolved = 0;
            statsDoc.hackerrankPoints = 0;
            statsDoc.ranking = null;
            statsDoc.badgesCount = 0;
            await statsDoc.save().catch(() => {});
        }

        // Record failure in AuditLog
        recordSyncFailure(statsDoc, "hackerrank", username, error.message, context).catch(() => {});

        return {
            userId: statsDoc?.userId,
            username,
            platform: "hackerrank",
            status: "failed",
            error: error.message
        };
    }
};

/*
    Sync one student's CodeChef stats.
*/
const syncStudentCodeChefStats = async (statsDoc, context = {}) => {
    const force = Boolean(context.force);
    try {
        if (!statsDoc) return { status: "skipped-no-handle" };
        const rawUsername = statsDoc.codechefUsername;
        const username = extractCleanHandle(rawUsername);
        if (!username) {
            if (rawUsername && String(rawUsername).trim().length > 0) {
                const errMessage = `CodeChef username "${rawUsername}" is invalid or a placeholder.`;
                statsDoc.lastSyncStatus = "failed";
                statsDoc.lastSyncError = errMessage;
                await statsDoc.save().catch(() => {});
                recordSyncFailure(statsDoc, "codechef", rawUsername, errMessage, context).catch(() => {});
                return {
                    userId: statsDoc.userId,
                    username: rawUsername,
                    platform: "codechef",
                    status: "failed",
                    error: errMessage
                };
            }
            statsDoc.lastSyncStatus = "pending";
            await statsDoc.save().catch(() => {});
            clearResolvedSyncFailure(statsDoc.userId, "codechef").catch(() => {});
            return { status: "skipped-no-handle" };
        }

        if (username !== rawUsername) {
            statsDoc.codechefUsername = username;
            await statsDoc.save().catch(() => {});
            User.updateOne({ _id: statsDoc.userId }, { $set: { codechefUsername: username } }).catch(() => {});
        }

        if (!force && statsDoc.lastUpdated && statsDoc.lastSyncStatus === "synced") {
            const age = Date.now() - new Date(statsDoc.lastUpdated).getTime();
            if (age < CACHE_DURATION) {
                return {
                    userId: statsDoc.userId,
                    username,
                    platform: "codechef",
                    status: "skipped-cached"
                };
            }
        }

        const data = await getCodeChefUserData(username);

        statsDoc.totalSolved = data.totalSolved;
        statsDoc.easySolved = data.easySolved;
        statsDoc.mediumSolved = data.mediumSolved;
        statsDoc.hardSolved = data.hardSolved;
        statsDoc.codechefPoints = data.codechefPoints;
        statsDoc.rating = data.rating;
        statsDoc.maxRating = data.maxRating;
        statsDoc.stars = data.stars;
        statsDoc.globalRank = data.globalRank;
        statsDoc.countryRank = data.countryRank;
        statsDoc.lastSyncStatus = "synced";
        statsDoc.lastSyncError = null;
        statsDoc.lastUpdated = new Date();

        await statsDoc.save();

        // Clear previous failure log for CodeChef if it existed
        clearResolvedSyncFailure(statsDoc.userId, "codechef").catch(() => {});

        return {
            userId: statsDoc.userId,
            username,
            platform: "codechef",
            status: "synced",
            points: statsDoc.codechefPoints
        };
    } catch (error) {
        const username = extractCleanHandle(statsDoc?.codechefUsername) || statsDoc?.codechefUsername || "unknown";
        console.error(`[Sync Failed] CodeChef for "${username}" (userId: ${statsDoc?.userId}):`, error.message);
        if (statsDoc) {
            statsDoc.lastSyncStatus = "failed";
            statsDoc.lastSyncError = error.message;
            await statsDoc.save().catch(() => {});
        }

        // Record failure in AuditLog
        recordSyncFailure(statsDoc, "codechef", username, error.message, context).catch(() => {});

        return {
            userId: statsDoc?.userId,
            username,
            platform: "codechef",
            status: "failed",
            error: error.message
        };
    }
};

/*
    Sync one student's GeeksforGeeks stats.
*/
const syncStudentGeeksforGeeksStats = async (statsDoc, context = {}) => {
    const force = Boolean(context.force);
    try {
        if (!statsDoc) return { status: "skipped-no-handle" };
        const rawUsername = statsDoc.geeksforgeeksUsername;
        const username = extractCleanHandle(rawUsername);
        if (!username) {
            if (rawUsername && String(rawUsername).trim().length > 0) {
                const errMessage = `GeeksforGeeks username "${rawUsername}" is invalid or a placeholder.`;
                statsDoc.lastSyncStatus = "failed";
                statsDoc.lastSyncError = errMessage;
                await statsDoc.save().catch(() => {});
                recordSyncFailure(statsDoc, "geeksforgeeks", rawUsername, errMessage, context).catch(() => {});
                return {
                    userId: statsDoc.userId,
                    username: rawUsername,
                    platform: "geeksforgeeks",
                    status: "failed",
                    error: errMessage
                };
            }
            statsDoc.lastSyncStatus = "pending";
            await statsDoc.save().catch(() => {});
            clearResolvedSyncFailure(statsDoc.userId, "geeksforgeeks").catch(() => {});
            return { status: "skipped-no-handle" };
        }

        if (username !== rawUsername) {
            statsDoc.geeksforgeeksUsername = username;
            await statsDoc.save().catch(() => {});
            User.updateOne({ _id: statsDoc.userId }, { $set: { geeksforgeeksUsername: username } }).catch(() => {});
        }

        if (!force && statsDoc.lastUpdated && statsDoc.lastSyncStatus === "synced") {
            const age = Date.now() - new Date(statsDoc.lastUpdated).getTime();
            if (age < CACHE_DURATION) {
                return {
                    userId: statsDoc.userId,
                    username,
                    platform: "geeksforgeeks",
                    status: "skipped-cached"
                };
            }
        }

        const data = await getGeeksforGeeksUserData(username);

        statsDoc.totalSolved = data.totalSolved;
        statsDoc.basicSolved = 0;
        statsDoc.easySolved = data.easySolved;
        statsDoc.mediumSolved = data.mediumSolved;
        statsDoc.hardSolved = data.hardSolved;
        statsDoc.geeksforgeeksPoints = data.geeksforgeeksPoints;
        statsDoc.codingScore = data.codingScore;
        statsDoc.instituteRank = data.instituteRank;
        statsDoc.lastSyncStatus = "synced";
        statsDoc.lastSyncError = null;
        statsDoc.lastUpdated = new Date();

        await statsDoc.save();

        // Clear previous failure log for GeeksforGeeks if it existed
        clearResolvedSyncFailure(statsDoc.userId, "geeksforgeeks").catch(() => {});

        return {
            userId: statsDoc.userId,
            username,
            platform: "geeksforgeeks",
            status: "synced",
            points: statsDoc.geeksforgeeksPoints
        };
    } catch (error) {
        const username = extractCleanHandle(statsDoc?.geeksforgeeksUsername) || statsDoc?.geeksforgeeksUsername || "unknown";
        console.error(`[Sync Failed] GeeksforGeeks for "${username}" (userId: ${statsDoc?.userId}):`, error.message);
        if (statsDoc) {
            statsDoc.lastSyncStatus = "failed";
            statsDoc.lastSyncError = error.message;
            await statsDoc.save().catch(() => {});
        }

        // Record failure in AuditLog
        recordSyncFailure(statsDoc, "geeksforgeeks", username, error.message, context).catch(() => {});

        return {
            userId: statsDoc?.userId,
            username,
            platform: "geeksforgeeks",
            status: "failed",
            error: error.message
        };
    }
};

/*
    Sync all connected platforms for a student with complete isolation.
    Failure of any single platform will NOT stop or affect other platforms.
*/
const syncStudentAllPlatforms = async (userId, options = {}) => {
    const user = await User.findById(userId);
    if (!user) return [];

    const tasks = [];

    // LeetCode
    if (user.leetcodeUsername) {
        tasks.push(async () => {
            try {
                let lc = await LeetCodeStats.findOne({ userId });
                if (!lc) {
                    lc = await LeetCodeStats.create({ userId, leetcodeUsername: user.leetcodeUsername });
                } else if (lc.leetcodeUsername !== user.leetcodeUsername) {
                    lc.leetcodeUsername = user.leetcodeUsername;
                    await lc.save().catch(() => {});
                }
                return await syncStudentStats(lc, { ...options, userId });
            } catch (err) {
                console.error(`[Sync] LeetCode setup error for ${user.leetcodeUsername}:`, err.message);
                recordSyncFailure({ userId }, "leetcode", user.leetcodeUsername, err.message, options).catch(() => {});
                return { userId, username: user.leetcodeUsername, platform: "leetcode", status: "failed", error: err.message };
            }
        });
    }

    // Codeforces
    if (user.codeforcesUsername) {
        tasks.push(async () => {
            try {
                let cf = await CodeforcesStats.findOne({ userId });
                if (!cf) {
                    cf = await CodeforcesStats.create({ userId, codeforcesUsername: user.codeforcesUsername });
                } else if (cf.codeforcesUsername !== user.codeforcesUsername) {
                    cf.codeforcesUsername = user.codeforcesUsername;
                    await cf.save().catch(() => {});
                }
                return await syncStudentCodeforcesStats(cf, { ...options, userId });
            } catch (err) {
                console.error(`[Sync] Codeforces setup error for ${user.codeforcesUsername}:`, err.message);
                recordSyncFailure({ userId }, "codeforces", user.codeforcesUsername, err.message, options).catch(() => {});
                return { userId, username: user.codeforcesUsername, platform: "codeforces", status: "failed", error: err.message };
            }
        });
    }

    // HackerRank
    if (user.hackerrankUsername) {
        tasks.push(async () => {
            try {
                let hr = await HackerRankStats.findOne({ userId });
                if (!hr) {
                    hr = await HackerRankStats.create({ userId, hackerrankUsername: user.hackerrankUsername });
                } else if (hr.hackerrankUsername !== user.hackerrankUsername) {
                    hr.hackerrankUsername = user.hackerrankUsername;
                    await hr.save().catch(() => {});
                }
                return await syncStudentHackerRankStats(hr, { ...options, userId });
            } catch (err) {
                console.error(`[Sync] HackerRank setup error for ${user.hackerrankUsername}:`, err.message);
                recordSyncFailure({ userId }, "hackerrank", user.hackerrankUsername, err.message, options).catch(() => {});
                return { userId, username: user.hackerrankUsername, platform: "hackerrank", status: "failed", error: err.message };
            }
        });
    }

    // CodeChef
    if (user.codechefUsername) {
        tasks.push(async () => {
            try {
                let cc = await CodeChefStats.findOne({ userId });
                if (!cc) {
                    cc = await CodeChefStats.create({ userId, codechefUsername: user.codechefUsername });
                } else if (cc.codechefUsername !== user.codechefUsername) {
                    cc.codechefUsername = user.codechefUsername;
                    await cc.save().catch(() => {});
                }
                return await syncStudentCodeChefStats(cc, { ...options, userId });
            } catch (err) {
                console.error(`[Sync] CodeChef setup error for ${user.codechefUsername}:`, err.message);
                recordSyncFailure({ userId }, "codechef", user.codechefUsername, err.message, options).catch(() => {});
                return { userId, username: user.codechefUsername, platform: "codechef", status: "failed", error: err.message };
            }
        });
    }

    // GeeksforGeeks
    if (user.geeksforgeeksUsername) {
        tasks.push(async () => {
            try {
                let gfg = await GeeksforGeeksStats.findOne({ userId });
                if (!gfg) {
                    gfg = await GeeksforGeeksStats.create({ userId, geeksforgeeksUsername: user.geeksforgeeksUsername });
                } else if (gfg.geeksforgeeksUsername !== user.geeksforgeeksUsername) {
                    gfg.geeksforgeeksUsername = user.geeksforgeeksUsername;
                    await gfg.save().catch(() => {});
                }
                return await syncStudentGeeksforGeeksStats(gfg, { ...options, userId });
            } catch (err) {
                console.error(`[Sync] GeeksforGeeks setup error for ${user.geeksforgeeksUsername}:`, err.message);
                recordSyncFailure({ userId }, "geeksforgeeks", user.geeksforgeeksUsername, err.message, options).catch(() => {});
                return { userId, username: user.geeksforgeeksUsername, platform: "geeksforgeeks", status: "failed", error: err.message };
            }
        });
    }

    return await Promise.all(tasks.map((fn) => fn()));
};

const runInGroups = async (docs, syncFn, { force, concurrency, delayMs, ...context }) => {
    const results = [];

    for (let i = 0; i < docs.length; i += concurrency) {
        const group = docs.slice(i, i + concurrency);

        // Every doc is individually safe-guarded so one failure NEVER stops other docs in the group
        const groupResults = await Promise.all(
            group.map((doc) =>
                Promise.resolve()
                    .then(() => syncFn(doc, { force, ...context }))
                    .catch((err) => {
                        console.error(`[Sync Group] Uncaught error syncing doc:`, err?.message || err);
                        return {
                            userId: doc?.userId,
                            username:
                                doc?.leetcodeUsername ||
                                doc?.codeforcesUsername ||
                                doc?.hackerrankUsername ||
                                doc?.codechefUsername ||
                                doc?.geeksforgeeksUsername ||
                                "unknown",
                            status: "failed",
                            error: err?.message || "Sync operation failed"
                        };
                    })
            )
        );
        results.push(...groupResults);

        const isLastGroup = i + concurrency >= docs.length;
        if (!isLastGroup) {
            await sleep(delayMs);
        }
    }

    return results;
};

const summarize = (results) => ({
    total: results.length,
    synced: results.filter((r) => r.status === "synced").length,
    skippedCached: results.filter((r) => r.status === "skipped-cached").length,
    failed: results.filter((r) => r.status === "failed").length
});

/*
    Ensures every student with a platform handle has an initialized
    stats document in MongoDB across all 5 platforms. Uses efficient
    bulkWrite so it takes only a few milliseconds.
*/
const ensureStatsDocsExist = async () => {
    try {
        const users = await User.find(
            { role: { $in: ["student", "admin"] } },
            "_id leetcodeUsername codeforcesUsername hackerrankUsername codechefUsername geeksforgeeksUsername"
        ).lean();

        if (!users || users.length === 0) return;

        const lcOps = [];
        const cfOps = [];
        const hrOps = [];
        const ccOps = [];
        const gfgOps = [];

        for (const u of users) {
            if (u.leetcodeUsername) {
                lcOps.push({
                    updateOne: {
                        filter: { userId: u._id },
                        update: { $setOnInsert: { userId: u._id }, $set: { leetcodeUsername: u.leetcodeUsername } },
                        upsert: true
                    }
                });
            }
            if (u.codeforcesUsername) {
                cfOps.push({
                    updateOne: {
                        filter: { userId: u._id },
                        update: { $setOnInsert: { userId: u._id }, $set: { codeforcesUsername: u.codeforcesUsername } },
                        upsert: true
                    }
                });
            }
            if (u.hackerrankUsername) {
                hrOps.push({
                    updateOne: {
                        filter: { userId: u._id },
                        update: { $setOnInsert: { userId: u._id }, $set: { hackerrankUsername: u.hackerrankUsername } },
                        upsert: true
                    }
                });
            }
            if (u.codechefUsername) {
                ccOps.push({
                    updateOne: {
                        filter: { userId: u._id },
                        update: { $setOnInsert: { userId: u._id }, $set: { codechefUsername: u.codechefUsername } },
                        upsert: true
                    }
                });
            }
            if (u.geeksforgeeksUsername) {
                gfgOps.push({
                    updateOne: {
                        filter: { userId: u._id },
                        update: { $setOnInsert: { userId: u._id }, $set: { geeksforgeeksUsername: u.geeksforgeeksUsername } },
                        upsert: true
                    }
                });
            }
        }

        await Promise.all([
            lcOps.length > 0 ? LeetCodeStats.bulkWrite(lcOps, { ordered: false }).catch((e) => console.error("[Sync Init] LC bulkWrite error:", e.message)) : null,
            cfOps.length > 0 ? CodeforcesStats.bulkWrite(cfOps, { ordered: false }).catch((e) => console.error("[Sync Init] CF bulkWrite error:", e.message)) : null,
            hrOps.length > 0 ? HackerRankStats.bulkWrite(hrOps, { ordered: false }).catch((e) => console.error("[Sync Init] HR bulkWrite error:", e.message)) : null,
            ccOps.length > 0 ? CodeChefStats.bulkWrite(ccOps, { ordered: false }).catch((e) => console.error("[Sync Init] CC bulkWrite error:", e.message)) : null,
            gfgOps.length > 0 ? GeeksforGeeksStats.bulkWrite(gfgOps, { ordered: false }).catch((e) => console.error("[Sync Init] GFG bulkWrite error:", e.message)) : null
        ]);
    } catch (err) {
        console.error("[Sync Init] Error ensuring stats documents:", err.message);
    }
};

/*
    Sync every student across all platforms.
    All student account records and platforms are isolated.
*/
const syncAllStudents = async ({ force = false, ...context } = {}) => {
    await ensureStatsDocsExist();

    const students = await User.find({
        role: { $in: ["student", "admin"] }
    }, "_id name sicId").lean();

    const lcDocs = await LeetCodeStats.find({});
    const cfDocs = await CodeforcesStats.find({});
    const hrDocs = await HackerRankStats.find({});
    const ccDocs = await CodeChefStats.find({});
    const gfgDocs = await GeeksforGeeksStats.find({});

    const [lcResults, cfResults, hrResults, ccResults, gfgResults] = await Promise.all([
        runInGroups(lcDocs, syncStudentStats, { force, concurrency: 2, delayMs: 800, ...context }).catch((e) => {
            console.error("[Sync All] LeetCode batch failed:", e.message);
            return [];
        }),
        // Codeforces strictly enforces at most 1 request per 2 seconds. Use concurrency: 1 with 2000ms delay.
        runInGroups(cfDocs, syncStudentCodeforcesStats, { force, concurrency: 1, delayMs: 2000, ...context }).catch((e) => {
            console.error("[Sync All] Codeforces batch failed:", e.message);
            return [];
        }),
        runInGroups(hrDocs, syncStudentHackerRankStats, { force, concurrency: 2, delayMs: 800, ...context }).catch((e) => {
            console.error("[Sync All] HackerRank batch failed:", e.message);
            return [];
        }),
        runInGroups(ccDocs, syncStudentCodeChefStats, { force, concurrency: 2, delayMs: 800, ...context }).catch((e) => {
            console.error("[Sync All] CodeChef batch failed:", e.message);
            return [];
        }),
        runInGroups(gfgDocs, syncStudentGeeksforGeeksStats, { force, concurrency: 2, delayMs: 800, ...context }).catch((e) => {
            console.error("[Sync All] GeeksforGeeks batch failed:", e.message);
            return [];
        })
    ]);

    const allResults = [...lcResults, ...cfResults, ...hrResults, ...ccResults, ...gfgResults];

    const userMap = new Map(students.map((s) => [s._id.toString(), { name: s.name, sicId: s.sicId }]));
    const failures = allResults
        .filter((r) => r.status === "failed")
        .map((f) => {
            const u = userMap.get(f.userId?.toString());
            return {
                ...f,
                studentName: u?.name || "Unknown",
                sicId: u?.sicId || "N/A"
            };
        });

    if (failures.length > 0) {
        console.warn(`[Sync All] Completed with ${failures.length} failure(s):`);
        failures.forEach((f) => {
            console.warn(`  - [${f.platform.toUpperCase()}] ${f.studentName} (${f.sicId}) handle "${f.username}": ${f.error}`);
        });
    }

    // Refresh precomputed campus and year rankings based on newly synced scores
    await refreshAllCampusRanks().catch((e) => console.error("[Sync All] Ranking refresh error:", e.message));

    return {
        summary: summarize(allResults),
        failures
    };
};

/*
    Syncs a bounded chunk of stale students across all platforms.
*/
const syncStaleStudentsChunk = async (context = { actorType: "system", actorName: "Auto Sync", syncType: "auto" }) => {
    // 1. Ensure any newly registered or modified student has platform stats docs initialized
    await ensureStatsDocsExist();

    const chunkSize = Number(process.env.SYNC_CHUNK_SIZE) || 200;
    const concurrency = Number(process.env.SYNC_CONCURRENCY) || 2;
    const delayMs = Number(process.env.SYNC_BATCH_DELAY_MS) || 1000;

    // Buffer of 15 minutes so runs scheduled every 2 hours don't skip
    // even if previous runs took a couple of minutes to finish.
    const CLOCK_BUFFER_MS = 15 * 60 * 1000;
    const cutoff = new Date(Date.now() - (CACHE_DURATION - CLOCK_BUFFER_MS));

    const buildStaleQuery = (handleField) => ({
        [handleField]: { $exists: true, $nin: [null, ""] },
        $or: [
            { lastUpdated: null, lastSyncStatus: { $ne: "failed" } },
            { lastUpdated: { $exists: false }, lastSyncStatus: { $ne: "failed" } },
            { lastUpdated: { $lt: cutoff } }
        ]
    });

    const [lcDocs, cfDocs, hrDocs, ccDocs, gfgDocs] = await Promise.all([
        LeetCodeStats.find(buildStaleQuery("leetcodeUsername")).sort({ lastUpdated: 1 }).limit(chunkSize),
        CodeforcesStats.find(buildStaleQuery("codeforcesUsername")).sort({ lastUpdated: 1 }).limit(chunkSize),
        HackerRankStats.find(buildStaleQuery("hackerrankUsername")).sort({ lastUpdated: 1 }).limit(chunkSize),
        CodeChefStats.find(buildStaleQuery("codechefUsername")).sort({ lastUpdated: 1 }).limit(chunkSize),
        GeeksforGeeksStats.find(buildStaleQuery("geeksforgeeksUsername")).sort({ lastUpdated: 1 }).limit(chunkSize)
    ]);

    const [lcResults, cfResults, hrResults, ccResults, gfgResults] = await Promise.all([
        runInGroups(lcDocs, syncStudentStats, { force: true, concurrency, delayMs, ...context }).catch((e) => {
            console.error("[Sync Auto] LeetCode batch failed:", e.message);
            return [];
        }),
        // Codeforces strictly enforces at most 1 request per 2 seconds. Use concurrency: 1 with 2000ms delay.
        runInGroups(cfDocs, syncStudentCodeforcesStats, { force: true, concurrency: 1, delayMs: Math.max(delayMs, 2000), ...context }).catch((e) => {
            console.error("[Sync Auto] Codeforces batch failed:", e.message);
            return [];
        }),
        runInGroups(hrDocs, syncStudentHackerRankStats, { force: true, concurrency, delayMs, ...context }).catch((e) => {
            console.error("[Sync Auto] HackerRank batch failed:", e.message);
            return [];
        }),
        runInGroups(ccDocs, syncStudentCodeChefStats, { force: true, concurrency, delayMs, ...context }).catch((e) => {
            console.error("[Sync Auto] CodeChef batch failed:", e.message);
            return [];
        }),
        runInGroups(gfgDocs, syncStudentGeeksforGeeksStats, { force: true, concurrency, delayMs, ...context }).catch((e) => {
            console.error("[Sync Auto] GeeksforGeeks batch failed:", e.message);
            return [];
        })
    ]);

    const allResults = [...lcResults, ...cfResults, ...hrResults, ...ccResults, ...gfgResults];

    // Refresh precomputed campus and year rankings after auto-sync chunk
    await refreshAllCampusRanks().catch((e) => console.error("[Sync Auto] Ranking refresh error:", e.message));

    return {
        summary: summarize(allResults),
        failures: allResults.filter((r) => r.status === "failed")
    };
};

module.exports = {
    syncStudentStats,
    syncStudentCodeforcesStats,
    syncStudentHackerRankStats,
    syncStudentCodeChefStats,
    syncStudentGeeksforGeeksStats,
    syncStudentAllPlatforms,
    syncAllStudents,
    syncStaleStudentsChunk,
    recordSyncFailure,
    clearResolvedSyncFailure,
    CACHE_DURATION
};
