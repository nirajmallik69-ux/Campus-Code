const LeetCodeStats = require("../models/LeetCodeStats");
const CodeforcesStats = require("../models/CodeforcesStats");
const HackerRankStats = require("../models/HackerRankStats");
const CodeChefStats = require("../models/CodeChefStats");
const GeeksforGeeksStats = require("../models/GeeksforGeeksStats");
const User = require("../models/User");
const UserActivity = require("../models/UserActivity");
const { getLeetCodeUserData } = require("./leetcodeService");
const { getCodeforcesUserData } = require("./codeforcesService");
const { getHackerRankUserData } = require("./hackerrankService");
const { getCodeChefUserData } = require("./codechefService");
const { getGeeksforGeeksUserData } = require("./geeksforgeeksService");

// 2 hours freshness duration
const CACHE_DURATION = (Number(process.env.SYNC_CACHE_MINUTES) || 120) * 60 * 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const getTodayDateString = () => {
    // Current date in IST (UTC+5:30)
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const istDate = new Date(Date.now() + istOffsetMs);
    return istDate.toISOString().split("T")[0]; // "YYYY-MM-DD"
};

const recordUserActivity = async (userId, pointsDelta, solvedDelta = 0) => {
    if (!userId || (pointsDelta <= 0 && solvedDelta <= 0)) return;

    const date = getTodayDateString();

    try {
        await UserActivity.updateOne(
            { userId, date },
            {
                $inc: {
                    pointsGained: Math.max(0, pointsDelta),
                    problemsSolved: Math.max(0, solvedDelta)
                }
            },
            { upsert: true }
        );
    } catch (err) {
        console.error(`[UserActivity] Failed to record activity for user ${userId}:`, err.message);
    }
};

const sanitizeUserActivity = async (userId, totalPoints = 0, totalSolved = 0) => {
    if (!userId || (totalPoints <= 0 && totalSolved <= 0)) return;

    try {
        // Purge any erroneous records where the student's lifetime total was logged as a single day's delta
        await UserActivity.deleteMany({
            userId,
            $or: [
                { pointsGained: { $gte: totalPoints }, problemsSolved: { $gte: totalSolved } }
            ]
        });
    } catch (err) {
        console.error(`[UserActivity] Failed to sanitize activity for user ${userId}:`, err.message);
    }
};

/*
    Sync one student's LeetCode stats.
*/
const syncStudentStats = async (statsDoc, { force = false } = {}) => {
    const username = statsDoc.leetcodeUsername;
    if (!username) return { status: "skipped-no-handle" };

    if (!force && statsDoc.lastUpdated) {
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

    try {
        const hadPreviousSync = Boolean(statsDoc.lastUpdated);
        const prevPoints = statsDoc.leetcodePoints || 0;
        const prevSolved = statsDoc.totalSolved || 0;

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
        statsDoc.lastUpdated = new Date();

        await statsDoc.save();

        const pointsDelta = (statsDoc.leetcodePoints || 0) - prevPoints;
        const solvedDelta = (statsDoc.totalSolved || 0) - prevSolved;
        if (hadPreviousSync && (pointsDelta > 0 || solvedDelta > 0)) {
            await recordUserActivity(statsDoc.userId, pointsDelta, solvedDelta);
        }

        return {
            userId: statsDoc.userId,
            username,
            platform: "leetcode",
            status: "synced",
            points: statsDoc.leetcodePoints
        };
    } catch (error) {
        statsDoc.lastUpdated = new Date();
        await statsDoc.save().catch(() => {});

        return {
            userId: statsDoc.userId,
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
const syncStudentCodeforcesStats = async (statsDoc, { force = false } = {}) => {
    const username = statsDoc.codeforcesUsername;
    if (!username) return { status: "skipped-no-handle" };

    if (!force && statsDoc.lastUpdated) {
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

    try {
        const hadPreviousSync = Boolean(statsDoc.lastUpdated);
        const prevPoints = statsDoc.codeforcesPoints || 0;
        const prevSolved = statsDoc.totalSolved || 0;

        const data = await getCodeforcesUserData(username);

        statsDoc.totalSolved = data.totalSolved;
        statsDoc.easySolved = data.easySolved;
        statsDoc.mediumSolved = data.mediumSolved;
        statsDoc.hardSolved = data.hardSolved;
        statsDoc.codeforcesPoints = data.codeforcesPoints;
        statsDoc.rating = data.rating;
        statsDoc.maxRating = data.maxRating;
        statsDoc.rank = data.rank;
        statsDoc.maxRank = data.maxRank;
        statsDoc.lastUpdated = new Date();

        await statsDoc.save();

        const pointsDelta = (statsDoc.codeforcesPoints || 0) - prevPoints;
        const solvedDelta = (statsDoc.totalSolved || 0) - prevSolved;
        if (hadPreviousSync && (pointsDelta > 0 || solvedDelta > 0)) {
            await recordUserActivity(statsDoc.userId, pointsDelta, solvedDelta);
        }

        return {
            userId: statsDoc.userId,
            username,
            platform: "codeforces",
            status: "synced",
            points: statsDoc.codeforcesPoints
        };
    } catch (error) {
        statsDoc.lastUpdated = new Date();
        await statsDoc.save().catch(() => {});

        return {
            userId: statsDoc.userId,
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
const syncStudentHackerRankStats = async (statsDoc, { force = false } = {}) => {
    const username = statsDoc.hackerrankUsername;
    if (!username) return { status: "skipped-no-handle" };

    if (!force && statsDoc.lastUpdated) {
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

    try {
        const hadPreviousSync = Boolean(statsDoc.lastUpdated);
        const prevPoints = statsDoc.hackerrankPoints || 0;
        const prevSolved = statsDoc.totalSolved || 0;

        const data = await getHackerRankUserData(username);

        statsDoc.totalSolved = data.totalSolved;
        statsDoc.easySolved = data.easySolved;
        statsDoc.mediumSolved = data.mediumSolved;
        statsDoc.hardSolved = data.hardSolved;
        statsDoc.hackerrankPoints = data.hackerrankPoints;
        statsDoc.badgesCount = data.badgesCount;
        statsDoc.ranking = data.ranking;
        statsDoc.lastUpdated = new Date();

        await statsDoc.save();

        const pointsDelta = (statsDoc.hackerrankPoints || 0) - prevPoints;
        const solvedDelta = (statsDoc.totalSolved || 0) - prevSolved;
        if (hadPreviousSync && (pointsDelta > 0 || solvedDelta > 0)) {
            await recordUserActivity(statsDoc.userId, pointsDelta, solvedDelta);
        }

        return {
            userId: statsDoc.userId,
            username,
            platform: "hackerrank",
            status: "synced",
            points: statsDoc.hackerrankPoints
        };
    } catch (error) {
        statsDoc.lastUpdated = new Date();
        await statsDoc.save().catch(() => {});

        return {
            userId: statsDoc.userId,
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
const syncStudentCodeChefStats = async (statsDoc, { force = false } = {}) => {
    const username = statsDoc.codechefUsername;
    if (!username) return { status: "skipped-no-handle" };

    if (!force && statsDoc.lastUpdated) {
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

    try {
        const hadPreviousSync = Boolean(statsDoc.lastUpdated);
        const prevPoints = statsDoc.codechefPoints || 0;
        const prevSolved = statsDoc.totalSolved || 0;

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
        statsDoc.lastUpdated = new Date();

        await statsDoc.save();

        const pointsDelta = (statsDoc.codechefPoints || 0) - prevPoints;
        const solvedDelta = (statsDoc.totalSolved || 0) - prevSolved;
        if (hadPreviousSync && (pointsDelta > 0 || solvedDelta > 0)) {
            await recordUserActivity(statsDoc.userId, pointsDelta, solvedDelta);
        }

        return {
            userId: statsDoc.userId,
            username,
            platform: "codechef",
            status: "synced",
            points: statsDoc.codechefPoints
        };
    } catch (error) {
        statsDoc.lastUpdated = new Date();
        await statsDoc.save().catch(() => {});

        return {
            userId: statsDoc.userId,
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
const syncStudentGeeksforGeeksStats = async (statsDoc, { force = false } = {}) => {
    const username = statsDoc.geeksforgeeksUsername;
    if (!username) return { status: "skipped-no-handle" };

    if (!force && statsDoc.lastUpdated) {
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

    try {
        const hadPreviousSync = Boolean(statsDoc.lastUpdated);
        const prevPoints = statsDoc.geeksforgeeksPoints || 0;
        const prevSolved = statsDoc.totalSolved || 0;

        const data = await getGeeksforGeeksUserData(username);

        statsDoc.totalSolved = data.totalSolved;
        statsDoc.basicSolved = data.basicSolved;
        statsDoc.easySolved = data.easySolved;
        statsDoc.mediumSolved = data.mediumSolved;
        statsDoc.hardSolved = data.hardSolved;
        statsDoc.geeksforgeeksPoints = data.geeksforgeeksPoints;
        statsDoc.codingScore = data.codingScore;
        statsDoc.instituteRank = data.instituteRank;
        statsDoc.currentStreak = data.currentStreak;
        statsDoc.maxStreak = data.maxStreak;
        statsDoc.lastUpdated = new Date();

        await statsDoc.save();

        const pointsDelta = (statsDoc.geeksforgeeksPoints || 0) - prevPoints;
        const solvedDelta = (statsDoc.totalSolved || 0) - prevSolved;
        if (hadPreviousSync && (pointsDelta > 0 || solvedDelta > 0)) {
            await recordUserActivity(statsDoc.userId, pointsDelta, solvedDelta);
        }

        return {
            userId: statsDoc.userId,
            username,
            platform: "geeksforgeeks",
            status: "synced",
            points: statsDoc.geeksforgeeksPoints
        };
    } catch (error) {
        statsDoc.lastUpdated = new Date();
        await statsDoc.save().catch(() => {});

        return {
            userId: statsDoc.userId,
            username,
            platform: "geeksforgeeks",
            status: "failed",
            error: error.message
        };
    }
};

/*
    Sync all connected platforms for a student.
*/
const syncStudentAllPlatforms = async (userId, { force = false } = {}) => {
    const user = await User.findById(userId);
    if (!user) return [];

    const results = [];

    // LeetCode
    if (user.leetcodeUsername) {
        let lc = await LeetCodeStats.findOne({ userId });
        if (!lc) {
            lc = await LeetCodeStats.create({ userId, leetcodeUsername: user.leetcodeUsername });
        }
        results.push(await syncStudentStats(lc, { force }));
    }

    // Codeforces
    if (user.codeforcesUsername) {
        let cf = await CodeforcesStats.findOne({ userId });
        if (!cf) {
            cf = await CodeforcesStats.create({ userId, codeforcesUsername: user.codeforcesUsername });
        }
        results.push(await syncStudentCodeforcesStats(cf, { force }));
    }

    // HackerRank
    if (user.hackerrankUsername) {
        let hr = await HackerRankStats.findOne({ userId });
        if (!hr) {
            hr = await HackerRankStats.create({ userId, hackerrankUsername: user.hackerrankUsername });
        }
        results.push(await syncStudentHackerRankStats(hr, { force }));
    }

    // CodeChef
    if (user.codechefUsername) {
        let cc = await CodeChefStats.findOne({ userId });
        if (!cc) {
            cc = await CodeChefStats.create({ userId, codechefUsername: user.codechefUsername });
        }
        results.push(await syncStudentCodeChefStats(cc, { force }));
    }

    // GeeksforGeeks
    if (user.geeksforgeeksUsername) {
        let gfg = await GeeksforGeeksStats.findOne({ userId });
        if (!gfg) {
            gfg = await GeeksforGeeksStats.create({ userId, geeksforgeeksUsername: user.geeksforgeeksUsername });
        }
        results.push(await syncStudentGeeksforGeeksStats(gfg, { force }));
    }

    return results;
};

const runInGroups = async (docs, syncFn, { force, concurrency, delayMs }) => {
    const results = [];

    for (let i = 0; i < docs.length; i += concurrency) {
        const group = docs.slice(i, i + concurrency);

        const groupResults = await Promise.all(
            group.map((doc) => syncFn(doc, { force }))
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
    Sync every student across all platforms.
*/
const syncAllStudents = async ({ force = false } = {}) => {
    const students = await User.find({
        role: { $in: ["student", "admin"] }
    });

    for (const student of students) {
        if (student.leetcodeUsername) {
            await LeetCodeStats.updateOne(
                { userId: student._id },
                { $setOnInsert: { userId: student._id }, $set: { leetcodeUsername: student.leetcodeUsername } },
                { upsert: true }
            );
        }
        if (student.codeforcesUsername) {
            await CodeforcesStats.updateOne(
                { userId: student._id },
                { $setOnInsert: { userId: student._id }, $set: { codeforcesUsername: student.codeforcesUsername } },
                { upsert: true }
            );
        }
        if (student.hackerrankUsername) {
            await HackerRankStats.updateOne(
                { userId: student._id },
                { $setOnInsert: { userId: student._id }, $set: { hackerrankUsername: student.hackerrankUsername } },
                { upsert: true }
            );
        }
        if (student.codechefUsername) {
            await CodeChefStats.updateOne(
                { userId: student._id },
                { $setOnInsert: { userId: student._id }, $set: { codechefUsername: student.codechefUsername } },
                { upsert: true }
            );
        }
        if (student.geeksforgeeksUsername) {
            await GeeksforGeeksStats.updateOne(
                { userId: student._id },
                { $setOnInsert: { userId: student._id }, $set: { geeksforgeeksUsername: student.geeksforgeeksUsername } },
                { upsert: true }
            );
        }
    }

    const lcDocs = await LeetCodeStats.find({});
    const cfDocs = await CodeforcesStats.find({});
    const hrDocs = await HackerRankStats.find({});
    const ccDocs = await CodeChefStats.find({});
    const gfgDocs = await GeeksforGeeksStats.find({});

    const lcResults = await runInGroups(lcDocs, syncStudentStats, { force, concurrency: 2, delayMs: 800 });
    const cfResults = await runInGroups(cfDocs, syncStudentCodeforcesStats, { force, concurrency: 2, delayMs: 800 });
    const hrResults = await runInGroups(hrDocs, syncStudentHackerRankStats, { force, concurrency: 2, delayMs: 800 });
    const ccResults = await runInGroups(ccDocs, syncStudentCodeChefStats, { force, concurrency: 2, delayMs: 800 });
    const gfgResults = await runInGroups(gfgDocs, syncStudentGeeksforGeeksStats, { force, concurrency: 2, delayMs: 800 });

    const allResults = [...lcResults, ...cfResults, ...hrResults, ...ccResults, ...gfgResults];

    return {
        summary: summarize(allResults),
        failures: allResults.filter((r) => r.status === "failed")
    };
};

/*
    Syncs a bounded chunk of stale students across all platforms.
*/
const syncStaleStudentsChunk = async () => {
    const chunkSize = Number(process.env.SYNC_CHUNK_SIZE) || 50;
    const concurrency = Number(process.env.SYNC_CONCURRENCY) || 2;
    const delayMs = Number(process.env.SYNC_BATCH_DELAY_MS) || 1000;

    // Buffer of 5 minutes so runs scheduled every 2 hours don't skip
    // just because the previous run took 45-60 seconds to finish.
    const CLOCK_BUFFER_MS = 5 * 60 * 1000;
    const cutoff = new Date(Date.now() - (CACHE_DURATION - CLOCK_BUFFER_MS));
    const staleQuery = {
        $or: [
            { lastUpdated: null },
            { lastUpdated: { $lt: cutoff } }
        ]
    };

    const [lcDocs, cfDocs, hrDocs, ccDocs, gfgDocs] = await Promise.all([
        LeetCodeStats.find(staleQuery).sort({ lastUpdated: 1 }).limit(chunkSize),
        CodeforcesStats.find(staleQuery).sort({ lastUpdated: 1 }).limit(chunkSize),
        HackerRankStats.find(staleQuery).sort({ lastUpdated: 1 }).limit(chunkSize),
        CodeChefStats.find(staleQuery).sort({ lastUpdated: 1 }).limit(chunkSize),
        GeeksforGeeksStats.find(staleQuery).sort({ lastUpdated: 1 }).limit(chunkSize)
    ]);

    const lcResults = await runInGroups(lcDocs, syncStudentStats, { force: true, concurrency, delayMs });
    const cfResults = await runInGroups(cfDocs, syncStudentCodeforcesStats, { force: true, concurrency, delayMs });
    const hrResults = await runInGroups(hrDocs, syncStudentHackerRankStats, { force: true, concurrency, delayMs });
    const ccResults = await runInGroups(ccDocs, syncStudentCodeChefStats, { force: true, concurrency, delayMs });
    const gfgResults = await runInGroups(gfgDocs, syncStudentGeeksforGeeksStats, { force: true, concurrency, delayMs });

    const allResults = [...lcResults, ...cfResults, ...hrResults, ...ccResults, ...gfgResults];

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
    recordUserActivity,
    sanitizeUserActivity,
    getTodayDateString,
    CACHE_DURATION
};
