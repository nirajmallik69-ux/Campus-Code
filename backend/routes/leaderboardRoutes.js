const express = require("express");
const router = express.Router();
const authenticateToken = require("../middleware/authMiddleware");
const asyncHandler = require("../middleware/asyncHandler");
const User = require("../models/User");
const LeetCodeStats = require("../models/LeetCodeStats");
const CodeforcesStats = require("../models/CodeforcesStats");
const HackerRankStats = require("../models/HackerRankStats");
const CodeChefStats = require("../models/CodeChefStats");
const { getCampusRank, getYearRank } = require("../services/rankService");

// ==========================================
// BASE PIPELINE BUILDER
// ==========================================

const buildBasePipeline = (year = null, search = "", platform = "all") => {
    const matchFilter = {
        role: { $in: ["student", "admin"] },
        name: { $exists: true, $ne: null },
        sicId: { $exists: true, $ne: null }
    };

    if (year !== null) {
        matchFilter.year = year;
    }

    if (platform === "leetcode") {
        matchFilter.leetcodeUsername = { $exists: true, $ne: null };
    } else if (platform === "codeforces") {
        matchFilter.codeforcesUsername = { $exists: true, $ne: null };
    } else if (platform === "hackerrank") {
        matchFilter.hackerrankUsername = { $exists: true, $ne: null };
    } else if (platform === "codechef") {
        matchFilter.codechefUsername = { $exists: true, $ne: null };
    }

    if (search && search.trim()) {
        const pattern = new RegExp(
            search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
            "i"
        );
        matchFilter.$or = [
            { name: pattern },
            { sicId: pattern },
            { leetcodeUsername: pattern },
            { codeforcesUsername: pattern },
            { hackerrankUsername: pattern },
            { codechefUsername: pattern }
        ];
    }

    return [
        { $match: matchFilter },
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
            $addFields: {
                lcDoc: { $arrayElemAt: ["$lc", 0] },
                cfDoc: { $arrayElemAt: ["$cf", 0] },
                hrDoc: { $arrayElemAt: ["$hr", 0] },
                ccDoc: { $arrayElemAt: ["$cc", 0] }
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
                leetcodePoints: { $ifNull: ["$lcDoc.leetcodePoints", 0] },
                codeforcesPoints: { $ifNull: ["$cfDoc.codeforcesPoints", 0] },
                hackerrankPoints: { $ifNull: ["$hrDoc.hackerrankPoints", 0] },
                codechefPoints: { $ifNull: ["$ccDoc.codechefPoints", 0] },
                leetcodeSolved: { $ifNull: ["$lcDoc.totalSolved", 0] },
                codeforcesSolved: { $ifNull: ["$cfDoc.totalSolved", 0] },
                hackerrankSolved: { $ifNull: ["$hrDoc.totalSolved", 0] },
                codechefSolved: { $ifNull: ["$ccDoc.totalSolved", 0] }
            }
        },
        {
            $addFields: {
                totalPoints: {
                    $add: ["$leetcodePoints", "$codeforcesPoints", "$hackerrankPoints", "$codechefPoints"]
                },
                totalSolved: {
                    $add: ["$leetcodeSolved", "$codeforcesSolved", "$hackerrankSolved", "$codechefSolved"]
                },
                totalEasy: {
                    $add: ["$lcEasy", "$cfEasy", "$hrEasy", "$ccEasy"]
                },
                totalMed: {
                    $add: ["$lcMed", "$cfMed", "$hrMed", "$ccMed"]
                },
                totalHard: {
                    $add: ["$lcHard", "$cfHard", "$hrHard", "$ccHard"]
                }
            }
        }
    ];
};

const getSortStage = (platform = "all") => {
    if (platform === "leetcode") {
        return { leetcodePoints: -1, name: 1, sicId: 1 };
    }
    if (platform === "codeforces") {
        return { codeforcesPoints: -1, name: 1, sicId: 1 };
    }
    if (platform === "hackerrank") {
        return { hackerrankPoints: -1, name: 1, sicId: 1 };
    }
    if (platform === "codechef") {
        return { codechefPoints: -1, name: 1, sicId: 1 };
    }
    return { totalPoints: -1, name: 1, sicId: 1 };
};

const getLeaderboard = async (year = null, page = 1, limit = 10, search = "", platform = "all") => {
    const skip = (page - 1) * limit;

    const pipeline = [
        ...buildBasePipeline(year, search, platform),
        {
            $sort: getSortStage(platform)
        },
        {
            $skip: skip
        },
        {
            $limit: limit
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
                leetcodeUsername: 1,
                codeforcesUsername: 1,
                hackerrankUsername: 1,
                codechefUsername: 1,
                totalSolved: platform === "codeforces"
                    ? "$codeforcesSolved"
                    : platform === "hackerrank"
                    ? "$hackerrankSolved"
                    : platform === "leetcode"
                    ? "$leetcodeSolved"
                    : platform === "codechef"
                    ? "$codechefSolved"
                    : "$totalSolved",
                totalPoints: platform === "codeforces"
                    ? "$codeforcesPoints"
                    : platform === "hackerrank"
                    ? "$hackerrankPoints"
                    : platform === "leetcode"
                    ? "$leetcodePoints"
                    : platform === "codechef"
                    ? "$codechefPoints"
                    : "$totalPoints",
                points: platform === "codeforces"
                    ? "$codeforcesPoints"
                    : platform === "hackerrank"
                    ? "$hackerrankPoints"
                    : platform === "leetcode"
                    ? "$leetcodePoints"
                    : platform === "codechef"
                    ? "$codechefPoints"
                    : "$totalPoints",
                leetcodePoints: 1,
                codeforcesPoints: 1,
                hackerrankPoints: 1,
                codechefPoints: 1,
                easySolved: platform === "codeforces"
                    ? "$cfEasy"
                    : platform === "hackerrank"
                    ? "$hrEasy"
                    : platform === "leetcode"
                    ? "$lcEasy"
                    : platform === "codechef"
                    ? "$ccEasy"
                    : "$totalEasy",
                mediumSolved: platform === "codeforces"
                    ? "$cfMed"
                    : platform === "hackerrank"
                    ? "$hrMed"
                    : platform === "leetcode"
                    ? "$lcMed"
                    : platform === "codechef"
                    ? "$ccMed"
                    : "$totalMed",
                hardSolved: platform === "codeforces"
                    ? "$cfHard"
                    : platform === "hackerrank"
                    ? "$hrHard"
                    : platform === "leetcode"
                    ? "$lcHard"
                    : platform === "codechef"
                    ? "$ccHard"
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
                leetcodeRank: "$lcDoc.leetcodeRank"
            }
        }
    ];

    const leaderboard = await User
        .aggregate(pipeline)
        .collation({
            locale: "en",
            strength: 2
        });

    if (search && search.trim()) {
        return Promise.all(
            leaderboard.map(async (student) => {
                const rank = year !== null
                    ? await getYearRank(student, student)
                    : await getCampusRank(student, student);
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

const getLeaderboardCount = async (year = null, search = "", platform = "all") => {
    const pipeline = [
        ...buildBasePipeline(year, search, platform),
        {
            $count: "total"
        }
    ];

    const result = await User.aggregate(pipeline);
    return result.length > 0 ? result[0].total : 0;
};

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

        const totalStudents = await getLeaderboardCount(null, search, platform);
        const totalPages = Math.ceil(totalStudents / limit);
        const leaderboard = await getLeaderboard(null, page, limit, search, platform);

        return res.json({
            message: "Campus leaderboard fetched successfully.",
            page,
            limit,
            search,
            platform,
            totalStudents,
            totalPages,
            leaderboard
        });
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

        const [lc, cf, hr, cc] = await Promise.all([
            LeetCodeStats.findOne({ userId }),
            CodeforcesStats.findOne({ userId }),
            HackerRankStats.findOne({ userId }),
            CodeChefStats.findOne({ userId })
        ]);

        const lcPoints = lc?.leetcodePoints || 0;
        const cfPoints = cf?.codeforcesPoints || 0;
        const hrPoints = hr?.hackerrankPoints || 0;
        const ccPoints = cc?.codechefPoints || 0;
        const totalPoints = lcPoints + cfPoints + hrPoints + ccPoints;
        const totalSolved = (lc?.totalSolved || 0) + (cf?.totalSolved || 0) + (hr?.totalSolved || 0) + (cc?.totalSolved || 0);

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

        if (![1, 2, 3, 4].includes(year)) {
            return res.status(400).json({
                message: "Year must be between 1 and 4."
            });
        }

        let page = Math.max(1, Number(req.query.page) || 1);
        let limit = Math.max(1, Math.min(100, Number(req.query.limit) || 10));
        let search = req.query.search ? String(req.query.search).trim() : "";
        let platform = req.query.platform ? String(req.query.platform).toLowerCase() : "all";

        const totalStudents = await getLeaderboardCount(year, search, platform);
        const totalPages = Math.ceil(totalStudents / limit);
        const leaderboard = await getLeaderboard(year, page, limit, search, platform);

        return res.json({
            message: `Year ${year} leaderboard fetched successfully.`,
            year,
            page,
            limit,
            search,
            platform,
            totalStudents,
            totalPages,
            leaderboard
        });
    })
);

module.exports = router;