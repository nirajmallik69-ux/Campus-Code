const express = require("express");

const router = express.Router();

const authenticateToken = require("../middleware/authMiddleware");

const LeetCodeStats = require("../models/LeetCodeStats");

const asyncHandler = require("../middleware/asyncHandler");

const User = require("../models/User");

const { getCampusRank, getYearRank } = require("../services/rankService");


// ==========================================
// LEADERBOARD FUNCTION
// ==========================================

const buildBasePipeline = (year = null, search = "") => {
    const matchFilter = {
        "user.role": { $in: ["student", "admin"] },
        "user.name": { $exists: true, $ne: null },
        "user.sicId": { $exists: true, $ne: null }
    };

    if (year !== null) {
        matchFilter["user.year"] = year;
    }

    if (search && search.trim()) {
        const pattern = new RegExp(
            search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
            "i"
        );
        matchFilter.$or = [
            { "user.name": pattern },
            { "user.sicId": pattern },
            { leetcodeUsername: pattern }
        ];
    }

    return [
        {
            $lookup: {
                from: "users",
                localField: "userId",
                foreignField: "_id",
                as: "user"
            }
        },
        {
            $unwind: "$user"
        },
        {
            $match: matchFilter
        }
    ];
};

const getLeaderboard = async (year = null, page = 1, limit = 10, search = "") => {
    const skip = (page - 1) * limit;

    const pipeline = [
        ...buildBasePipeline(year, search),
        {
            $sort: {
                leetcodePoints: -1,
                "user.name": 1,
                "user.sicId": 1
            }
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
                userId: 1,
                name: "$user.name",
                sicId: "$user.sicId",
                year: "$user.year",
                profilePicture: "$user.profilePicture",
                leetcodeUsername: 1,
                totalSolved: 1,
                easySolved: 1,
                mediumSolved: 1,
                hardSolved: 1,
                leetcodePoints: 1,
                leetcodeRank: 1
            }
        }
    ];

    const leaderboard = await LeetCodeStats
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

const getLeaderboardCount = async (year = null, search = "") => {
    const pipeline = [
        ...buildBasePipeline(year, search),
        {
            $count: "total"
        }
    ];

    const result = await LeetCodeStats.aggregate(pipeline);
    return result.length > 0 ? result[0].total : 0;
};


// ==========================================
// OVERALL CAMPUS LEADERBOARD
// ==========================================

// Public: anyone can view the campus leaderboard, logged in or not.
router.get(
    "/campus",
    asyncHandler(async (req, res) => {

        let page = Math.max(1, Number(req.query.page) || 1);
        let limit = Math.max(1, Math.min(100, Number(req.query.limit) || 10));
        let search = req.query.search ? String(req.query.search).trim() : "";

        const totalStudents = await getLeaderboardCount(null, search);

        const totalPages = Math.ceil(
            totalStudents / limit
        );

        const leaderboard = await getLeaderboard(
            null,
            page,
            limit,
            search
        );

        return res.json({
            message: "Campus leaderboard fetched successfully.",
            page,
            limit,
            search,
            totalStudents,
            totalPages,
            leaderboard
        });
    })
);

//Me

router.get(
    "/me",
    authenticateToken,
    asyncHandler(async (req, res) => {

        // 1. Get logged-in user's ID
        const userId = req.user.userId;

        // 2. Get user information
        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        // 3. Get LeetCode stats
        const stats = await LeetCodeStats.findOne({
            userId
        });

        if (!stats) {
            return res.status(404).json({
                message: "LeetCode stats not found."
            });
        }

        // 4. Campus + year rank (shared rankService)
        const [campusRank, yearRank] = await Promise.all([
            getCampusRank(stats, user),
            getYearRank(stats, user)
        ]);


        // 6. Send response
        return res.json({
            campusRank,
            yearRank,
            points: stats.leetcodePoints,
            totalSolved: stats.totalSolved,
            year: user.year
        });
    })
);


// ==========================================
// YEAR-WISE LEADERBOARD
// ==========================================

// Public: anyone can view a year's leaderboard, logged in or not.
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

        const totalStudents = await getLeaderboardCount(year, search);

        const totalPages = Math.ceil(
            totalStudents / limit
        );

        const leaderboard = await getLeaderboard(
            year,
            page,
            limit,
            search
        );

        return res.json({
            message: `Year ${year} leaderboard fetched successfully.`,
            year,
            page,
            limit,
            search,
            totalStudents,
            totalPages,
            leaderboard
        });
    })
);


module.exports = router;