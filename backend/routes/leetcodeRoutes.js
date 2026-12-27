const express = require("express");
const { clearAdminStats } = require("../services/cacheService");

const router = express.Router();

const authenticateToken = require("../middleware/authMiddleware");

const LeetCodeStats = require("../models/LeetCodeStats");

const { getLeetCodeUserData } = require("../services/leetcodeService");

const { CACHE_DURATION } = require("../services/syncService");

const asyncHandler = require("../middleware/asyncHandler");

router.get(
    "/stats",
    authenticateToken,
    asyncHandler(async (req, res) => {

        const userId = req.user.userId;

        const stats = await LeetCodeStats.findOne({
            userId
        });

        if (!stats) {
            return res.status(404).json({
                message: "LeetCode stats not found."
            });
        }

        // -----------------------------------------
        // CHECK CACHE
        // -----------------------------------------

        const now = Date.now();

        const cacheIsValid =
            stats.lastUpdated &&
            (now - stats.lastUpdated.getTime()) < CACHE_DURATION;

        if (cacheIsValid) {

            return res.json({
                message: "LeetCode stats fetched from cache.",
                stats
            });
        }

        // -----------------------------------------
        // FETCH FRESH DATA FROM LEETCODE
        // -----------------------------------------

        let data;

        try {

            data = await getLeetCodeUserData(
                stats.leetcodeUsername
            );

        } catch (error) {

            console.error(
                "Failed to fetch LeetCode data:",
                error.message
            );

            return res.status(503).json({
                message:
                    "LeetCode service is temporarily unavailable. Please try again later."
            });
        }

        // -----------------------------------------
        // UPDATE DATABASE
        // -----------------------------------------

        stats.totalSolved = data.totalSolved;
        stats.easySolved = data.easySolved;
        stats.mediumSolved = data.mediumSolved;
        stats.hardSolved = data.hardSolved;

        // -----------------------------------------
        // CALCULATE CAMPUS CODE LEETCODE SCORE
        // -----------------------------------------

        stats.leetcodePoints =
            (stats.easySolved * 1) +
            (stats.mediumSolved * 2) +
            (stats.hardSolved * 3);

        // -----------------------------------------
        // LEETCODE GLOBAL RANK
        // -----------------------------------------

        stats.leetcodeRank = data.ranking;

        // -----------------------------------------
        // UPDATE TIMESTAMP
        // -----------------------------------------

        stats.lastUpdated = new Date();

        await stats.save();
        await clearAdminStats();

        // -----------------------------------------
        // RESPONSE
        // -----------------------------------------

        return res.json({
            message: "LeetCode stats updated successfully.",
            stats
        });
    })
);

module.exports = router;
