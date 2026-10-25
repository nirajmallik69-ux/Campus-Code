const User = require("../models/User");
const { clearLeaderboardCache } = require("./cacheService");

let isRankingRecalculating = false;
let pendingRecalculation = false;

/*
    Recalculates and precomputes `campusRank`, `yearRank`, and `totalPoints`
    for all active students in a single fast, batched pass.
    Guarantees:
      1. Contiguous ranks 1..N with zero clashes and zero gaps.
      2. Exact same tie-break rules: totalPoints DESC, totalHard DESC, totalMed DESC, name ASC (case-insensitive), sicId ASC (case-insensitive).
      3. Safe against concurrent hits (coalesces parallel requests with a lock/debounce flag).
      4. Single bulkWrite update to MongoDB (~20-30ms).
*/
const refreshAllCampusRanks = async () => {
    if (isRankingRecalculating) {
        pendingRecalculation = true;
        return;
    }

    isRankingRecalculating = true;

    try {
        do {
            pendingRecalculation = false;

            const pipeline = [
                {
                    $match: {
                        role: { $in: ["student", "admin"] },
                        name: { $exists: true, $ne: null },
                        sicId: { $exists: true, $ne: null }
                    }
                },
                {
                    $lookup: {
                        from: "leetcodestats",
                        localField: "_id",
                        foreignField: "userId",
                        as: "lc"
                    }
                },
                {
                    $lookup: {
                        from: "codeforcesstats",
                        localField: "_id",
                        foreignField: "userId",
                        as: "cf"
                    }
                },
                {
                    $lookup: {
                        from: "hackerrankstats",
                        localField: "_id",
                        foreignField: "userId",
                        as: "hr"
                    }
                },
                {
                    $lookup: {
                        from: "codechefstats",
                        localField: "_id",
                        foreignField: "userId",
                        as: "cc"
                    }
                },
                {
                    $lookup: {
                        from: "geeksforgeeksstats",
                        localField: "_id",
                        foreignField: "userId",
                        as: "gfg"
                    }
                },
                {
                    $project: {
                        _id: 1,
                        name: 1,
                        sicId: 1,
                        year: 1,
                        totalPoints: {
                            $add: [
                                { $ifNull: [{ $arrayElemAt: ["$lc.leetcodePoints", 0] }, 0] },
                                { $ifNull: [{ $arrayElemAt: ["$cf.codeforcesPoints", 0] }, 0] },
                                { $ifNull: [{ $arrayElemAt: ["$hr.hackerrankPoints", 0] }, 0] },
                                { $ifNull: [{ $arrayElemAt: ["$cc.codechefPoints", 0] }, 0] },
                                { $ifNull: [{ $arrayElemAt: ["$gfg.geeksforgeeksPoints", 0] }, 0] }
                            ]
                        },
                        totalHard: {
                            $add: [
                                { $ifNull: [{ $arrayElemAt: ["$lc.hardSolved", 0] }, 0] },
                                { $ifNull: [{ $arrayElemAt: ["$cf.hardSolved", 0] }, 0] },
                                { $ifNull: [{ $arrayElemAt: ["$hr.hardSolved", 0] }, 0] },
                                { $ifNull: [{ $arrayElemAt: ["$cc.hardSolved", 0] }, 0] },
                                { $ifNull: [{ $arrayElemAt: ["$gfg.hardSolved", 0] }, 0] }
                            ]
                        },
                        totalMed: {
                            $add: [
                                { $ifNull: [{ $arrayElemAt: ["$lc.mediumSolved", 0] }, 0] },
                                { $ifNull: [{ $arrayElemAt: ["$cf.mediumSolved", 0] }, 0] },
                                { $ifNull: [{ $arrayElemAt: ["$hr.mediumSolved", 0] }, 0] },
                                { $ifNull: [{ $arrayElemAt: ["$cc.mediumSolved", 0] }, 0] },
                                { $ifNull: [{ $arrayElemAt: ["$gfg.mediumSolved", 0] }, 0] }
                            ]
                        }
                    }
                }
            ];

            const allStudents = await User.aggregate(pipeline).collation({ locale: "en", strength: 2 });

            if (!allStudents || allStudents.length === 0) break;

            // Sort by tiebreak rules: Total Points (Desc) -> Hard Solved (Desc) -> Medium Solved (Desc) -> Name A-Z -> SIC ID A-Z
            allStudents.sort((a, b) => {
                if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
                if ((b.totalHard || 0) !== (a.totalHard || 0)) return (b.totalHard || 0) - (a.totalHard || 0);
                if ((b.totalMed || 0) !== (a.totalMed || 0)) return (b.totalMed || 0) - (a.totalMed || 0);
                const nameCmp = (a.name || "").localeCompare(b.name || "", "en", { sensitivity: "base" });
                if (nameCmp !== 0) return nameCmp;
                return (a.sicId || "").localeCompare(b.sicId || "", "en", { sensitivity: "base" });
            });

            // Track year ranks per year (1, 2, 3, 4, 5)
            const yearCounters = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
            const bulkOps = [];

            allStudents.forEach((student, index) => {
                const campusRank = index + 1;
                const y = Number(student.year);
                let yearRank = null;
                if (y >= 1 && y <= 5) {
                    yearCounters[y] = (yearCounters[y] || 0) + 1;
                    yearRank = yearCounters[y];
                }

                bulkOps.push({
                    updateOne: {
                        filter: { _id: student._id },
                        update: {
                            $set: {
                                campusRank,
                                yearRank,
                                totalPoints: student.totalPoints
                            }
                        }
                    }
                });
            });

            if (bulkOps.length > 0) {
                await User.bulkWrite(bulkOps, { ordered: false });
            }

            // Immediately purge stale leaderboard Redis cache on every rank recalculation
            await clearLeaderboardCache();
        } while (pendingRecalculation);
    } catch (err) {
        console.error("[Rank Service] Error refreshing campus ranks:", err.message);
    } finally {
        isRankingRecalculating = false;
    }
};

/*
    Fast O(1) rank lookups. Reads precomputed rank directly from user object,
    falling back to User.findById or triggering a background refresh if missing.
*/
const getCampusRank = async (stats, user) => {
    const target = user || stats;
    if (!target) return 1;

    if (target.campusRank != null) {
        return target.campusRank;
    }

    const targetId = target._id || target.userId;
    if (!targetId) return 1;

    const freshUser = await User.findById(targetId, "campusRank").lean();
    if (freshUser && freshUser.campusRank != null) {
        return freshUser.campusRank;
    }

    await refreshAllCampusRanks();
    const updated = await User.findById(targetId, "campusRank").lean();
    return updated?.campusRank || 1;
};

const getYearRank = async (stats, user) => {
    const target = user || stats;
    if (!target) return 1;

    if (target.yearRank != null) {
        return target.yearRank;
    }

    const targetId = target._id || target.userId;
    if (!targetId) return 1;

    const freshUser = await User.findById(targetId, "yearRank").lean();
    if (freshUser && freshUser.yearRank != null) {
        return freshUser.yearRank;
    }

    await refreshAllCampusRanks();
    const updated = await User.findById(targetId, "yearRank").lean();
    return updated?.yearRank || 1;
};

const getRankAhead = (user, opts) => getCampusRank(null, user);

module.exports = {
    getCampusRank,
    getYearRank,
    getRankAhead,
    refreshAllCampusRanks
};
