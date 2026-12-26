const express = require("express");
const router = express.Router();
const authenticateToken = require("../middleware/authMiddleware");
const asyncHandler = require("../middleware/asyncHandler");
const User = require("../models/User");
const LeetCodeStats = require("../models/LeetCodeStats");
const CodeforcesStats = require("../models/CodeforcesStats");
const HackerRankStats = require("../models/HackerRankStats");
const CodeChefStats = require("../models/CodeChefStats");
const GeeksforGeeksStats = require("../models/GeeksforGeeksStats");
const { getCampusRank, getYearRank } = require("../services/rankService");
const { fetchWithCoalescing } = require("../services/cacheService");
const { addDailyMovement } = require("../services/rankSnapshotService");
const { subscribe, getRevision } = require("../services/leaderboardUpdates");

router.get("/events", subscribe);

// ==========================================
// BASE PIPELINE BUILDER
// ==========================================

const buildMatchFilter = (year = null, search = "", platform = "all", branch = "") => {
    const matchFilter = {
        role: { $in: ["student", "admin"] },
        name: { $exists: true, $ne: null },
        sicId: { $exists: true, $ne: null }
    };

    if (year !== null) {
        matchFilter.year = year;
    }

    if (branch && branch !== "all") {
        matchFilter.branch = branch;
    }

    if (platform === "leetcode") {
        matchFilter.leetcodeUsername = { $exists: true, $ne: null };
    } else if (platform === "codeforces") {
        matchFilter.codeforcesUsername = { $exists: true, $ne: null };
    } else if (platform === "hackerrank") {
        matchFilter.hackerrankUsername = { $exists: true, $ne: null };
    } else if (platform === "codechef") {
        matchFilter.codechefUsername = { $exists: true, $ne: null };
    } else if (platform === "geeksforgeeks" || platform === "gfg") {
        matchFilter.geeksforgeeksUsername = { $exists: true, $ne: null };
    }

    if (search && search.trim()) {
        const pattern = new RegExp(
            "^" + search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
            "i"
        );
        matchFilter.$or = [
            { name: pattern },
            { sicId: pattern },
            { leetcodeUsername: pattern },
            { codeforcesUsername: pattern },
            { hackerrankUsername: pattern },
            { codechefUsername: pattern },
            { geeksforgeeksUsername: pattern }
        ];
    }

    return matchFilter;
};

const STATS_COLLECTIONS = [
    { from: "leetcodestats", as: "lc" },
    { from: "codeforcesstats", as: "cf" },
    { from: "hackerrankstats", as: "hr" },
    { from: "codechefstats", as: "cc" },
    { from: "geeksforgeeksstats", as: "gfg" }
];

const buildStatsFieldStages = (platform = "all") => [
    {
        $addFields: {
            lcDoc: { $arrayElemAt: ["$lc", 0] },
            cfDoc: { $arrayElemAt: ["$cf", 0] },
            hrDoc: { $arrayElemAt: ["$hr", 0] },
            ccDoc: { $arrayElemAt: ["$cc", 0] },
            gfgDoc: { $arrayElemAt: ["$gfg", 0] }
        }
    },
    {
        $addFields: {
            lcEasy: { $ifNull: ["$lcDoc.easySolved", 0] },
            lcMed: { $ifNull: ["$lcDoc.mediumSolved", 0] },
            lcHard: { $ifNull: ["$lcDoc.hardSolved", 0] },
            cfEasy: { $ifNull: ["$cfDoc.easySolved", 0] },
            cfMed: { $ifNull: ["$cfDoc.mediumSolved", 0] },
            cfHard: { $ifNull: ["$cfDoc.hardSolved", 0] },
            hrEasy: { $ifNull: ["$hrDoc.easySolved", 0] },
            hrMed: { $ifNull: ["$hrDoc.mediumSolved", 0] },
            hrHard: { $ifNull: ["$hrDoc.hardSolved", 0] },
            ccEasy: { $ifNull: ["$ccDoc.easySolved", 0] },
            ccMed: { $ifNull: ["$ccDoc.mediumSolved", 0] },
            ccHard: { $ifNull: ["$ccDoc.hardSolved", 0] },
            gfgEasy: { $ifNull: ["$gfgDoc.easySolved", 0] },
            gfgMed: { $ifNull: ["$gfgDoc.mediumSolved", 0] },
            gfgHard: { $ifNull: ["$gfgDoc.hardSolved", 0] },
            leetcodePoints: { $ifNull: ["$lcDoc.leetcodePoints", 0] },
            codeforcesPoints: { $ifNull: ["$cfDoc.codeforcesPoints", 0] },
            hackerrankPoints: { $ifNull: ["$hrDoc.hackerrankPoints", 0] },
            codechefPoints: { $ifNull: ["$ccDoc.codechefPoints", 0] },
            geeksforgeeksPoints: { $ifNull: ["$gfgDoc.geeksforgeeksPoints", 0] },
            leetcodeSolved: { $ifNull: ["$lcDoc.totalSolved", 0] },
            codeforcesSolved: { $ifNull: ["$cfDoc.totalSolved", 0] },
            hackerrankSolved: { $ifNull: ["$hrDoc.totalSolved", 0] },
            codechefSolved: { $ifNull: ["$ccDoc.totalSolved", 0] },
            geeksforgeeksSolved: { $ifNull: ["$gfgDoc.totalSolved", 0] }
        }
    },
    {
        $addFields: {
            totalPoints: {
                $add: ["$leetcodePoints", "$codeforcesPoints", "$hackerrankPoints", "$codechefPoints", "$geeksforgeeksPoints"]
            },
            totalSolved: {
                $add: ["$leetcodeSolved", "$codeforcesSolved", "$hackerrankSolved", "$codechefSolved", "$geeksforgeeksSolved"]
            },
            totalEasy: {
                $add: ["$lcEasy", "$cfEasy", "$hrEasy", "$ccEasy", "$gfgEasy"]
            },
            totalMed: {
                $add: ["$lcMed", "$cfMed", "$hrMed", "$ccMed", "$gfgMed"]
            },
            totalHard: {
                $add: ["$lcHard", "$cfHard", "$hrHard", "$ccHard", "$gfgHard"]
            }
        }
    },
    {
        $project: {
            _id: 0,
            userId: "$_id",
            name: 1,
            sicId: 1,
            year: 1,
            branch: { $ifNull: ["$branch", "Computer Science and Engineering"] },
            profilePicture: 1,
            campusRank: 1,
            yearRank: 1,
            leetcodeUsername: 1,
            codeforcesUsername: 1,
            hackerrankUsername: 1,
            codechefUsername: 1,
            geeksforgeeksUsername: 1,
            totalSolved: platform === "codeforces"
                ? "$codeforcesSolved"
                : platform === "hackerrank"
                ? "$hackerrankSolved"
                : platform === "leetcode"
                ? "$leetcodeSolved"
                : platform === "codechef"
                ? "$codechefSolved"
                : (platform === "geeksforgeeks" || platform === "gfg")
                ? "$geeksforgeeksSolved"
                : "$totalSolved",
            totalPoints: platform === "codeforces"
                ? "$codeforcesPoints"
                : platform === "hackerrank"
                ? "$hackerrankPoints"
                : platform === "leetcode"
                ? "$leetcodePoints"
                : platform === "codechef"
                ? "$codechefPoints"
                : (platform === "geeksforgeeks" || platform === "gfg")
                ? "$geeksforgeeksPoints"
                : "$totalPoints",
            points: platform === "codeforces"
                ? "$codeforcesPoints"
                : platform === "hackerrank"
                ? "$hackerrankPoints"
                : platform === "leetcode"
                ? "$leetcodePoints"
                : platform === "codechef"
                ? "$codechefPoints"
                : (platform === "geeksforgeeks" || platform === "gfg")
                ? "$geeksforgeeksPoints"
                : "$totalPoints",
            leetcodePoints: 1,
            codeforcesPoints: 1,
            hackerrankPoints: 1,
            codechefPoints: 1,
            geeksforgeeksPoints: 1,
            easySolved: platform === "codeforces"
                ? "$cfEasy"
                : platform === "hackerrank"
                ? "$hrEasy"
                : platform === "leetcode"
                ? "$lcEasy"
                : platform === "codechef"
                ? "$ccEasy"
                : (platform === "geeksforgeeks" || platform === "gfg")
                ? "$gfgEasy"
                : "$totalEasy",
            mediumSolved: platform === "codeforces"
                ? "$cfMed"
                : platform === "hackerrank"
                ? "$hrMed"
                : platform === "leetcode"
                ? "$lcMed"
                : platform === "codechef"
                ? "$ccMed"
                : (platform === "geeksforgeeks" || platform === "gfg")
                ? "$gfgMed"
                : "$totalMed",
            hardSolved: platform === "codeforces"
                ? "$cfHard"
                : platform === "hackerrank"
                ? "$hrHard"
                : platform === "leetcode"
                ? "$lcHard"
                : platform === "codechef"
                ? "$ccHard"
                : (platform === "geeksforgeeks" || platform === "gfg")
                ? "$gfgHard"
                : "$totalHard",
            leetcode: {
                totalSolved: "$leetcodeSolved",
                easySolved: "$lcEasy",
                mediumSolved: "$lcMed",
                hardSolved: "$lcHard",
                points: "$leetcodePoints",
                rank: "$lcDoc.leetcodeRank"
            },
            codeforces: {
                totalSolved: "$codeforcesSolved",
                easySolved: "$cfEasy",
                mediumSolved: "$cfMed",
                hardSolved: "$cfHard",
                points: "$codeforcesPoints",
                rating: { $ifNull: ["$cfDoc.rating", 0] },
                rank: "$cfDoc.rank"
            },
            hackerrank: {
                totalSolved: "$hackerrankSolved",
                easySolved: "$hrEasy",
                mediumSolved: "$hrMed",
                hardSolved: "$hrHard",
                points: "$hackerrankPoints",
                badgesCount: { $ifNull: ["$hrDoc.badgesCount", 0] }
            },
            codechef: {
                totalSolved: "$codechefSolved",
                easySolved: "$ccEasy",
                mediumSolved: "$ccMed",
                hardSolved: "$ccHard",
                points: "$codechefPoints",
                rating: { $ifNull: ["$ccDoc.rating", 0] },
                stars: { $ifNull: ["$ccDoc.stars", ""] },
                globalRank: { $ifNull: ["$ccDoc.globalRank", null] }
            },
            geeksforgeeks: {
                totalSolved: "$geeksforgeeksSolved",
                basicSolved: { $ifNull: ["$gfgDoc.basicSolved", 0] },
                easySolved: "$gfgEasy",
                mediumSolved: "$gfgMed",
                hardSolved: "$gfgHard",
                points: "$geeksforgeeksPoints",
                codingScore: { $ifNull: ["$gfgDoc.codingScore", 0] },
                instituteRank: { $ifNull: ["$gfgDoc.instituteRank", null] }
            },
            leetcodeRank: "$lcDoc.leetcodeRank"
        }
    }
];

const getLeaderboard = async (year = null, page = 1, limit = 10, search = "", platform = "all", branch = "") => {
    const skip = (page - 1) * limit;
    const matchFilter = buildMatchFilter(year, search, platform, branch);

    let pipeline = [];

    if (platform === "all") {
        // Fast-path: Precomputed campusRank & yearRank are already indexed on User.
        // Paginate FIRST on User index before looking up platform stats.
        // Reduces MongoDB lookup work from 15,000 document scans down to exactly (limit * 5) = 50 scans!
        const rankField = year !== null ? "yearRank" : "campusRank";
        const sortStage = {
            rankMissing: 1,
            [rankField]: 1,
            nameSort: 1,
            sicIdSort: 1
        };

        pipeline = [
            { $match: matchFilter },
            {
                $addFields: {
                    rankMissing: {
                        $cond: [{ $eq: [{ $type: `$${rankField}` }, "number"] }, 0, 1]
                    },
                    nameSort: { $toLower: { $ifNull: ["$name", ""] } },
                    sicIdSort: { $toLower: { $ifNull: ["$sicId", ""] } }
                }
            },
            { $sort: sortStage },
            { $skip: skip },
            { $limit: limit },
            ...STATS_COLLECTIONS.map((c) => ({
                $lookup: {
                    from: c.from,
                    localField: "_id",
                    foreignField: "userId",
                    as: c.as
                }
            })),
            ...buildStatsFieldStages(platform)
        ];
    } else {
        // Platform-specific: Join ONLY the target platform for sorting, paginate, then join the rest for the 10 students.
        const platformMap = {
            leetcode: {
                active: { from: "leetcodestats", as: "lc" },
                pointField: "leetcodePoints",
                hardField: "lcHard",
                medField: "lcMed",
                addFields: {
                    lcDoc: { $arrayElemAt: ["$lc", 0] },
                    leetcodePoints: { $ifNull: [{ $arrayElemAt: ["$lc.leetcodePoints", 0] }, 0] },
                    lcHard: { $ifNull: [{ $arrayElemAt: ["$lc.hardSolved", 0] }, 0] },
                    lcMed: { $ifNull: [{ $arrayElemAt: ["$lc.mediumSolved", 0] }, 0] }
                }
            },
            codeforces: {
                active: { from: "codeforcesstats", as: "cf" },
                pointField: "codeforcesPoints",
                hardField: "cfHard",
                medField: "cfMed",
                addFields: {
                    cfDoc: { $arrayElemAt: ["$cf", 0] },
                    codeforcesPoints: { $ifNull: [{ $arrayElemAt: ["$cf.codeforcesPoints", 0] }, 0] },
                    cfHard: { $ifNull: [{ $arrayElemAt: ["$cf.hardSolved", 0] }, 0] },
                    cfMed: { $ifNull: [{ $arrayElemAt: ["$cf.mediumSolved", 0] }, 0] }
                }
            },
            hackerrank: {
                active: { from: "hackerrankstats", as: "hr" },
                pointField: "hackerrankPoints",
                hardField: "hrHard",
                medField: "hrMed",
                addFields: {
                    hrDoc: { $arrayElemAt: ["$hr", 0] },
                    hackerrankPoints: { $ifNull: [{ $arrayElemAt: ["$hr.hackerrankPoints", 0] }, 0] },
                    hrHard: { $ifNull: [{ $arrayElemAt: ["$hr.hardSolved", 0] }, 0] },
                    hrMed: { $ifNull: [{ $arrayElemAt: ["$hr.mediumSolved", 0] }, 0] }
                }
            },
            codechef: {
                active: { from: "codechefstats", as: "cc" },
                pointField: "codechefPoints",
                hardField: "ccHard",
                medField: "ccMed",
                addFields: {
                    ccDoc: { $arrayElemAt: ["$cc", 0] },
                    codechefPoints: { $ifNull: [{ $arrayElemAt: ["$cc.codechefPoints", 0] }, 0] },
                    ccHard: { $ifNull: [{ $arrayElemAt: ["$cc.hardSolved", 0] }, 0] },
                    ccMed: { $ifNull: [{ $arrayElemAt: ["$cc.mediumSolved", 0] }, 0] }
                }
            },
            geeksforgeeks: {
                active: { from: "geeksforgeeksstats", as: "gfg" },
                pointField: "geeksforgeeksPoints",
                hardField: "gfgHard",
                medField: "gfgMed",
                addFields: {
                    gfgDoc: { $arrayElemAt: ["$gfg", 0] },
                    geeksforgeeksPoints: { $ifNull: [{ $arrayElemAt: ["$gfg.geeksforgeeksPoints", 0] }, 0] },
                    gfgHard: { $ifNull: [{ $arrayElemAt: ["$gfg.hardSolved", 0] }, 0] },
                    gfgMed: { $ifNull: [{ $arrayElemAt: ["$gfg.mediumSolved", 0] }, 0] }
                }
            },
            gfg: {
                active: { from: "geeksforgeeksstats", as: "gfg" },
                pointField: "geeksforgeeksPoints",
                hardField: "gfgHard",
                medField: "gfgMed",
                addFields: {
                    gfgDoc: { $arrayElemAt: ["$gfg", 0] },
                    geeksforgeeksPoints: { $ifNull: [{ $arrayElemAt: ["$gfg.geeksforgeeksPoints", 0] }, 0] },
                    gfgHard: { $ifNull: [{ $arrayElemAt: ["$gfg.hardSolved", 0] }, 0] },
                    gfgMed: { $ifNull: [{ $arrayElemAt: ["$gfg.mediumSolved", 0] }, 0] }
                }
            }
        };

        const cfg = platformMap[platform] || platformMap.leetcode;
        const otherLookups = STATS_COLLECTIONS.filter((c) => c.as !== cfg.active.as);

        pipeline = [
            { $match: matchFilter },
            {
                $lookup: {
                    from: cfg.active.from,
                    localField: "_id",
                    foreignField: "userId",
                    as: cfg.active.as
                }
            },
            {
                $addFields: {
                    ...cfg.addFields,
                    nameSort: { $toLower: { $ifNull: ["$name", ""] } },
                    sicIdSort: { $toLower: { $ifNull: ["$sicId", ""] } }
                }
            },
            {
                $sort: {
                    [cfg.pointField]: -1,
                    [cfg.hardField]: -1,
                    [cfg.medField]: -1,
                    nameSort: 1,
                    sicIdSort: 1
                }
            },
            { $skip: skip },
            { $limit: limit },
            ...otherLookups.map((c) => ({
                $lookup: {
                    from: c.from,
                    localField: "_id",
                    foreignField: "userId",
                    as: c.as
                }
            })),
            ...buildStatsFieldStages(platform)
        ];
    }

    const leaderboard = await User.aggregate(pipeline);

    if (search && search.trim()) {
        if (platform !== "all") {
            const platformMap = {
                leetcode: { active: { from: "leetcodestats", as: "lc" }, pointField: "leetcodePoints", hardField: "lcHard", medField: "lcMed", addFields: { leetcodePoints: { $ifNull: [{ $arrayElemAt: ["$lc.leetcodePoints", 0] }, 0] }, lcHard: { $ifNull: [{ $arrayElemAt: ["$lc.hardSolved", 0] }, 0] }, lcMed: { $ifNull: [{ $arrayElemAt: ["$lc.mediumSolved", 0] }, 0] } } },
                codeforces: { active: { from: "codeforcesstats", as: "cf" }, pointField: "codeforcesPoints", hardField: "cfHard", medField: "cfMed", addFields: { codeforcesPoints: { $ifNull: [{ $arrayElemAt: ["$cf.codeforcesPoints", 0] }, 0] }, cfHard: { $ifNull: [{ $arrayElemAt: ["$cf.hardSolved", 0] }, 0] }, cfMed: { $ifNull: [{ $arrayElemAt: ["$cf.mediumSolved", 0] }, 0] } } },
                hackerrank: { active: { from: "hackerrankstats", as: "hr" }, pointField: "hackerrankPoints", hardField: "hrHard", medField: "hrMed", addFields: { hackerrankPoints: { $ifNull: [{ $arrayElemAt: ["$hr.hackerrankPoints", 0] }, 0] }, hrHard: { $ifNull: [{ $arrayElemAt: ["$hr.hardSolved", 0] }, 0] }, hrMed: { $ifNull: [{ $arrayElemAt: ["$hr.mediumSolved", 0] }, 0] } } },
                codechef: { active: { from: "codechefstats", as: "cc" }, pointField: "codechefPoints", hardField: "ccHard", medField: "ccMed", addFields: { codechefPoints: { $ifNull: [{ $arrayElemAt: ["$cc.codechefPoints", 0] }, 0] }, ccHard: { $ifNull: [{ $arrayElemAt: ["$cc.hardSolved", 0] }, 0] }, ccMed: { $ifNull: [{ $arrayElemAt: ["$cc.mediumSolved", 0] }, 0] } } },
                geeksforgeeks: { active: { from: "geeksforgeeksstats", as: "gfg" }, pointField: "geeksforgeeksPoints", hardField: "gfgHard", medField: "gfgMed", addFields: { geeksforgeeksPoints: { $ifNull: [{ $arrayElemAt: ["$gfg.geeksforgeeksPoints", 0] }, 0] }, gfgHard: { $ifNull: [{ $arrayElemAt: ["$gfg.hardSolved", 0] }, 0] }, gfgMed: { $ifNull: [{ $arrayElemAt: ["$gfg.mediumSolved", 0] }, 0] } } },
                gfg: { active: { from: "geeksforgeeksstats", as: "gfg" }, pointField: "geeksforgeeksPoints", hardField: "gfgHard", medField: "gfgMed", addFields: { geeksforgeeksPoints: { $ifNull: [{ $arrayElemAt: ["$gfg.geeksforgeeksPoints", 0] }, 0] }, gfgHard: { $ifNull: [{ $arrayElemAt: ["$gfg.hardSolved", 0] }, 0] }, gfgMed: { $ifNull: [{ $arrayElemAt: ["$gfg.mediumSolved", 0] }, 0] } } }
            };
            const cfg = platformMap[platform] || platformMap.leetcode;
            const baseMatch = buildMatchFilter(year, "", platform, branch);

            return Promise.all(
                leaderboard.map(async (student) => {
                    const studentPoints = student[cfg.pointField] || 0;
                    const studentHard = student[cfg.hardField] || 0;
                    const studentMed = student[cfg.medField] || 0;
                    const studentName = (student.name || "").toLowerCase();
                    const studentSic = (student.sicId || "").toLowerCase();

                    const aheadRes = await User.aggregate([
                        { $match: baseMatch },
                        { $lookup: { from: cfg.active.from, localField: "_id", foreignField: "userId", as: cfg.active.as } },
                        {
                            $addFields: {
                                ...cfg.addFields,
                                nameSort: { $toLower: { $ifNull: ["$name", ""] } },
                                sicIdSort: { $toLower: { $ifNull: ["$sicId", ""] } }
                            }
                        },
                        {
                            $match: {
                                $or: [
                                    { [cfg.pointField]: { $gt: studentPoints } },
                                    { [cfg.pointField]: studentPoints, [cfg.hardField]: { $gt: studentHard } },
                                    { [cfg.pointField]: studentPoints, [cfg.hardField]: studentHard, [cfg.medField]: { $gt: studentMed } },
                                    { [cfg.pointField]: studentPoints, [cfg.hardField]: studentHard, [cfg.medField]: studentMed, nameSort: { $lt: studentName } },
                                    { [cfg.pointField]: studentPoints, [cfg.hardField]: studentHard, [cfg.medField]: studentMed, nameSort: studentName, sicIdSort: { $lt: studentSic } }
                                ]
                            }
                        },
                        { $count: "count" }
                    ]);

                    return {
                        rank: (aheadRes[0]?.count || 0) + 1,
                        ...student
                    };
                })
            );
        }

        return Promise.all(
            leaderboard.map(async (student) => {
                const rank = year !== null
                    ? (student.yearRank || await getYearRank(student, student))
                    : (student.campusRank || await getCampusRank(student, student));
                return {
                    rank,
                    ...student
                };
            })
        );
    }

    return leaderboard.map((student, index) => ({
        rank: skip + index + 1,
        ...student
    }));
};

const getLeaderboardCount = async (year = null, search = "", platform = "all", branch = "") => {
    return await User.countDocuments(buildMatchFilter(year, search, platform, branch));
};

const VALID_PLATFORMS = new Set([
    "all",
    "leetcode",
    "codeforces",
    "hackerrank",
    "codechef",
    "geeksforgeeks",
    "gfg"
]);

// ==========================================
// OVERALL CAMPUS LEADERBOARD
// ==========================================

router.get(
    "/campus",
    asyncHandler(async (req, res) => {
        let page = Math.max(1, Number(req.query.page) || 1);
        let limit = Math.max(1, Math.min(100, Number(req.query.limit) || 10));
        let search = req.query.search ? String(req.query.search).trim() : "";
        let platform = req.query.platform ? String(req.query.platform).toLowerCase() : "all";
        let branch = req.query.branch ? String(req.query.branch).trim() : "";

        if (!VALID_PLATFORMS.has(platform)) {
            return res.status(400).json({ message: "Invalid platform specified." });
        }

        const revision = getRevision();
        const cacheKey = `leaderboard:campus:${revision}:${platform}:${branch}:${page}:${limit}:${search}`;
        const responsePayload = await fetchWithCoalescing(cacheKey, async () => {
            const totalStudents = await getLeaderboardCount(null, search, platform, branch);
            const totalPages = Math.ceil(totalStudents / limit);
            const rows = await getLeaderboard(null, page, limit, search, platform, branch);
            const leaderboard = platform === "all" && (!branch || branch === "all")
                ? await addDailyMovement(rows, null) : rows;

            return {
                message: "Campus leaderboard fetched successfully.",
                revision,
                page,
                limit,
                search,
                platform,
                branch,
                totalStudents,
                totalPages,
                leaderboard
            };
        }, 60);

        return res.json(responsePayload);
    })
);

// ==========================================
// LOGGED IN STUDENT RANK SUMMARY
// ==========================================

router.get(
    "/me",
    authenticateToken,
    asyncHandler(async (req, res) => {
        const userId = req.user.userId;
        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        const [campusRank, yearRank] = await Promise.all([
            getCampusRank(null, user),
            getYearRank(null, user)
        ]);

        const [lc, cf, hr, cc, gfg] = await Promise.all([
            LeetCodeStats.findOne({ userId }),
            CodeforcesStats.findOne({ userId }),
            HackerRankStats.findOne({ userId }),
            CodeChefStats.findOne({ userId }),
            GeeksforGeeksStats.findOne({ userId })
        ]);

        const lcPoints = lc?.leetcodePoints || 0;
        const cfPoints = cf?.codeforcesPoints || 0;
        const hrPoints = hr?.hackerrankPoints || 0;
        const ccPoints = cc?.codechefPoints || 0;
        const gfgPoints = gfg?.geeksforgeeksPoints || 0;
        const totalPoints = lcPoints + cfPoints + hrPoints + ccPoints + gfgPoints;
        const totalSolved = (lc?.totalSolved || 0) + (cf?.totalSolved || 0) + (hr?.totalSolved || 0) + (cc?.totalSolved || 0) + (gfg?.totalSolved || 0);

        return res.json({
            campusRank,
            yearRank,
            points: totalPoints,
            totalPoints,
            totalSolved,
            leetcodePoints: lcPoints,
            codeforcesPoints: cfPoints,
            hackerrankPoints: hrPoints,
            codechefPoints: ccPoints,
            geeksforgeeksPoints: gfgPoints,
            year: user.year
        });
    })
);

// ==========================================
// YEAR-WISE LEADERBOARD
// ==========================================

router.get(
    "/campus/year/:year",
    asyncHandler(async (req, res) => {
        const year = Number(req.params.year);

        if (![1, 2, 3, 4, 5].includes(year)) {
            return res.status(400).json({
                message: "Year must be between 1 and 5."
            });
        }

        let page = Math.max(1, Number(req.query.page) || 1);
        let limit = Math.max(1, Math.min(100, Number(req.query.limit) || 10));
        let search = req.query.search ? String(req.query.search).trim() : "";
        let platform = req.query.platform ? String(req.query.platform).toLowerCase() : "all";
        let branch = req.query.branch ? String(req.query.branch).trim() : "";

        if (!VALID_PLATFORMS.has(platform)) {
            return res.status(400).json({ message: "Invalid platform specified." });
        }

        const revision = getRevision();
        const cacheKey = `leaderboard:year:${revision}:${year}:${platform}:${branch}:${page}:${limit}:${search}`;
        const responsePayload = await fetchWithCoalescing(cacheKey, async () => {
            const totalStudents = await getLeaderboardCount(year, search, platform, branch);
            const totalPages = Math.ceil(totalStudents / limit);
            const rows = await getLeaderboard(year, page, limit, search, platform, branch);
            const leaderboard = platform === "all" && (!branch || branch === "all")
                ? await addDailyMovement(rows, year) : rows;

            return {
                message: `Year ${year} leaderboard fetched successfully.`,
                revision,
                year,
                page,
                limit,
                search,
                platform,
                branch,
                totalStudents,
                totalPages,
                leaderboard
            };
        }, 60);

        return res.json(responsePayload);
    })
);

module.exports = router;
