const LeetCodeStats = require("../models/LeetCodeStats");
const CodeforcesStats = require("../models/CodeforcesStats");
const HackerRankStats = require("../models/HackerRankStats");
const CodeChefStats = require("../models/CodeChefStats");
const GeeksforGeeksStats = require("../models/GeeksforGeeksStats");
const User = require("../models/User");
const { getLeetCodeUserData } = require("./leetcodeService");
const { getCodeforcesUserData } = require("./codeforcesService");
const { getHackerRankUserData } = require("./hackerrankService");
const { getCodeChefUserData } = require("./codechefService");
const { getGeeksforGeeksUserData } = require("./geeksforgeeksService");

// 2 hours freshness duration
const CACHE_DURATION = (Number(process.env.SYNC_CACHE_MINUTES) || 120) * 60 * 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/*
    Sync one student's LeetCode stats.
*/
const syncStudentStats = async (statsDoc, { force = false } = {}) => {
    try {
        if (!statsDoc) return { status: "skipped-no-handle" };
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

        return {
            userId: statsDoc.userId,
            username,
            platform: "leetcode",
            status: "synced",
            points: statsDoc.leetcodePoints
        };
    } catch (error) {
        const username = statsDoc?.leetcodeUsername || "unknown";
        console.error(`[Sync Failed] LeetCode for "${username}" (userId: ${statsDoc?.userId}):`, error.message);
        if (statsDoc) {
            statsDoc.lastUpdated = new Date();
            await statsDoc.save().catch(() => {});
        }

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
const syncStudentCodeforcesStats = async (statsDoc, { force = false } = {}) => {
    try {
        if (!statsDoc) return { status: "skipped-no-handle" };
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

        return {
            userId: statsDoc.userId,
            username,
            platform: "codeforces",
            status: "synced",
            points: statsDoc.codeforcesPoints
        };
    } catch (error) {
        const username = statsDoc?.codeforcesUsername || "unknown";
        console.error(`[Sync Failed] Codeforces for "${username}" (userId: ${statsDoc?.userId}):`, error.message);
        if (statsDoc) {
            statsDoc.lastUpdated = new Date();
            await statsDoc.save().catch(() => {});
        }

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
const syncStudentHackerRankStats = async (statsDoc, { force = false } = {}) => {
    try {
        if (!statsDoc) return { status: "skipped-no-handle" };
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

        return {
            userId: statsDoc.userId,
            username,
            platform: "hackerrank",
            status: "synced",
            points: statsDoc.hackerrankPoints
        };
    } catch (error) {
        const username = statsDoc?.hackerrankUsername || "unknown";
        console.error(`[Sync Failed] HackerRank for "${username}" (userId: ${statsDoc?.userId}):`, error.message);
        if (statsDoc) {
            statsDoc.lastUpdated = new Date();
            await statsDoc.save().catch(() => {});
        }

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
const syncStudentCodeChefStats = async (statsDoc, { force = false } = {}) => {
    try {
        if (!statsDoc) return { status: "skipped-no-handle" };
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

        return {
            userId: statsDoc.userId,
            username,
            platform: "codechef",
            status: "synced",
            points: statsDoc.codechefPoints
        };
    } catch (error) {
        const username = statsDoc?.codechefUsername || "unknown";
        console.error(`[Sync Failed] CodeChef for "${username}" (userId: ${statsDoc?.userId}):`, error.message);
        if (statsDoc) {
            statsDoc.lastUpdated = new Date();
            await statsDoc.save().catch(() => {});
        }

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
const syncStudentGeeksforGeeksStats = async (statsDoc, { force = false } = {}) => {
    try {
        if (!statsDoc) return { status: "skipped-no-handle" };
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

        const data = await getGeeksforGeeksUserData(username);

        statsDoc.totalSolved = data.totalSolved;
        statsDoc.basicSolved = 0;
        statsDoc.easySolved = data.easySolved;
        statsDoc.mediumSolved = data.mediumSolved;
        statsDoc.hardSolved = data.hardSolved;
        statsDoc.geeksforgeeksPoints = data.geeksforgeeksPoints;
        statsDoc.codingScore = data.codingScore;
        statsDoc.instituteRank = data.instituteRank;
        statsDoc.lastUpdated = new Date();

        await statsDoc.save();

        return {
            userId: statsDoc.userId,
            username,
            platform: "geeksforgeeks",
            status: "synced",
            points: statsDoc.geeksforgeeksPoints
        };
    } catch (error) {
        const username = statsDoc?.geeksforgeeksUsername || "unknown";
        console.error(`[Sync Failed] GeeksforGeeks for "${username}" (userId: ${statsDoc?.userId}):`, error.message);
        if (statsDoc) {
            statsDoc.lastUpdated = new Date();
            await statsDoc.save().catch(() => {});
        }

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
const syncStudentAllPlatforms = async (userId, { force = false } = {}) => {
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
                }
                return await syncStudentStats(lc, { force });
            } catch (err) {
                console.error(`[Sync] LeetCode setup error for ${user.leetcodeUsername}:`, err.message);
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
                }
                return await syncStudentCodeforcesStats(cf, { force });
            } catch (err) {
                console.error(`[Sync] Codeforces setup error for ${user.codeforcesUsername}:`, err.message);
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
                }
                return await syncStudentHackerRankStats(hr, { force });
            } catch (err) {
                console.error(`[Sync] HackerRank setup error for ${user.hackerrankUsername}:`, err.message);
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
                }
                return await syncStudentCodeChefStats(cc, { force });
            } catch (err) {
                console.error(`[Sync] CodeChef setup error for ${user.codechefUsername}:`, err.message);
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
                }
                return await syncStudentGeeksforGeeksStats(gfg, { force });
            } catch (err) {
                console.error(`[Sync] GeeksforGeeks setup error for ${user.geeksforgeeksUsername}:`, err.message);
                return { userId, username: user.geeksforgeeksUsername, platform: "geeksforgeeks", status: "failed", error: err.message };
            }
        });
    }

    return await Promise.all(tasks.map((fn) => fn()));
};

const runInGroups = async (docs, syncFn, { force, concurrency, delayMs }) => {
    const results = [];

    for (let i = 0; i < docs.length; i += concurrency) {
        const group = docs.slice(i, i + concurrency);

        // Every doc is individually safe-guarded so one failure NEVER stops other docs in the group
        const groupResults = await Promise.all(
            group.map((doc) =>
                Promise.resolve()
                    .then(() => syncFn(doc, { force }))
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
    Sync every student across all platforms.
    All student account records and platforms are isolated.
*/
const syncAllStudents = async ({ force = false } = {}) => {
    const students = await User.find({
        role: { $in: ["student", "admin"] }
    });

    for (const student of students) {
        try {
            if (student.leetcodeUsername) {
                await LeetCodeStats.updateOne(
                    { userId: student._id },
                    { $setOnInsert: { userId: student._id }, $set: { leetcodeUsername: student.leetcodeUsername } },
                    { upsert: true }
                ).catch((e) => console.error(`[Sync Init] LeetCode setup error for ${student._id}:`, e.message));
            }
            if (student.codeforcesUsername) {
                await CodeforcesStats.updateOne(
                    { userId: student._id },
                    { $setOnInsert: { userId: student._id }, $set: { codeforcesUsername: student.codeforcesUsername } },
                    { upsert: true }
                ).catch((e) => console.error(`[Sync Init] Codeforces setup error for ${student._id}:`, e.message));
            }
            if (student.hackerrankUsername) {
                await HackerRankStats.updateOne(
                    { userId: student._id },
                    { $setOnInsert: { userId: student._id }, $set: { hackerrankUsername: student.hackerrankUsername } },
                    { upsert: true }
                ).catch((e) => console.error(`[Sync Init] HackerRank setup error for ${student._id}:`, e.message));
            }
            if (student.codechefUsername) {
                await CodeChefStats.updateOne(
                    { userId: student._id },
                    { $setOnInsert: { userId: student._id }, $set: { codechefUsername: student.codechefUsername } },
                    { upsert: true }
                ).catch((e) => console.error(`[Sync Init] CodeChef setup error for ${student._id}:`, e.message));
            }
            if (student.geeksforgeeksUsername) {
                await GeeksforGeeksStats.updateOne(
                    { userId: student._id },
                    { $setOnInsert: { userId: student._id }, $set: { geeksforgeeksUsername: student.geeksforgeeksUsername } },
                    { upsert: true }
                ).catch((e) => console.error(`[Sync Init] GFG setup error for ${student._id}:`, e.message));
            }
        } catch (studentErr) {
            console.error(`[Sync Init] Error initializing stats for student ${student._id}:`, studentErr.message);
        }
    }

    const lcDocs = await LeetCodeStats.find({});
    const cfDocs = await CodeforcesStats.find({});
    const hrDocs = await HackerRankStats.find({});
    const ccDocs = await CodeChefStats.find({});
    const gfgDocs = await GeeksforGeeksStats.find({});

    const [lcResults, cfResults, hrResults, ccResults, gfgResults] = await Promise.all([
        runInGroups(lcDocs, syncStudentStats, { force, concurrency: 2, delayMs: 800 }).catch((e) => {
            console.error("[Sync All] LeetCode batch failed:", e.message);
            return [];
        }),
        runInGroups(cfDocs, syncStudentCodeforcesStats, { force, concurrency: 2, delayMs: 800 }).catch((e) => {
            console.error("[Sync All] Codeforces batch failed:", e.message);
            return [];
        }),
        runInGroups(hrDocs, syncStudentHackerRankStats, { force, concurrency: 2, delayMs: 800 }).catch((e) => {
            console.error("[Sync All] HackerRank batch failed:", e.message);
            return [];
        }),
        runInGroups(ccDocs, syncStudentCodeChefStats, { force, concurrency: 2, delayMs: 800 }).catch((e) => {
            console.error("[Sync All] CodeChef batch failed:", e.message);
            return [];
        }),
        runInGroups(gfgDocs, syncStudentGeeksforGeeksStats, { force, concurrency: 2, delayMs: 800 }).catch((e) => {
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

    return {
        summary: summarize(allResults),
        failures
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

    const [lcResults, cfResults, hrResults, ccResults, gfgResults] = await Promise.all([
        runInGroups(lcDocs, syncStudentStats, { force: true, concurrency, delayMs }).catch((e) => {
            console.error("[Sync Auto] LeetCode batch failed:", e.message);
            return [];
        }),
        runInGroups(cfDocs, syncStudentCodeforcesStats, { force: true, concurrency, delayMs }).catch((e) => {
            console.error("[Sync Auto] Codeforces batch failed:", e.message);
            return [];
        }),
        runInGroups(hrDocs, syncStudentHackerRankStats, { force: true, concurrency, delayMs }).catch((e) => {
            console.error("[Sync Auto] HackerRank batch failed:", e.message);
            return [];
        }),
        runInGroups(ccDocs, syncStudentCodeChefStats, { force: true, concurrency, delayMs }).catch((e) => {
            console.error("[Sync Auto] CodeChef batch failed:", e.message);
            return [];
        }),
        runInGroups(gfgDocs, syncStudentGeeksforGeeksStats, { force: true, concurrency, delayMs }).catch((e) => {
            console.error("[Sync Auto] GeeksforGeeks batch failed:", e.message);
            return [];
        })
    ]);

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
    CACHE_DURATION
};
