const CodeChefStats = require("../models/CodeChefStats");
const HackerRankStats = require("../models/HackerRankStats");
const { refreshAllCampusRanks } = require("./rankService");
const { calculateDifficultyAndPoints } = require("./codechefService");

/**
 * Startup migration:
 * Re-evaluates all existing CodeChefStats and HackerRankStats documents in MongoDB
 * under the fair scoring model:
 *   - CodeChef: Quantized tiers (< 700: 1 pt / 5 solved; 700–1599: 1 pt / 2 solved; ≥ 1600: 2 pts / question)
 *   - HackerRank: Proportional difficulty breakdown (~60% Easy, ~30% Medium, ~10% Hard: 1, 2, 3 pts)
 *
 * Then triggers refreshAllCampusRanks() to recalculate totalPoints, campusRank, and yearRank.
 */
const runPointsMigration = async () => {
    try {
        console.log("[Migration] Verifying scoring alignment for CodeChef and HackerRank...");

        // 1. Migrate CodeChef Records
        const ccDocs = await CodeChefStats.find({});
        const ccBulkOps = [];

        for (const doc of ccDocs) {
            const { easySolved, mediumSolved, hardSolved, codechefPoints } =
                calculateDifficultyAndPoints(doc.totalSolved, doc.rating, doc.stars);

            if (
                doc.codechefPoints !== codechefPoints ||
                doc.easySolved !== easySolved ||
                doc.mediumSolved !== mediumSolved ||
                doc.hardSolved !== hardSolved
            ) {
                ccBulkOps.push({
                    updateOne: {
                        filter: { _id: doc._id },
                        update: {
                            $set: {
                                easySolved,
                                mediumSolved,
                                hardSolved,
                                codechefPoints
                            }
                        }
                    }
                });
            }
        }

        if (ccBulkOps.length > 0) {
            await CodeChefStats.bulkWrite(ccBulkOps, { ordered: false });
            console.log(`[Migration] Updated ${ccBulkOps.length} CodeChef records to fair scoring.`);
        }

        // 2. Migrate HackerRank Records (restore fair proportional 60/30/10 difficulty and points)
        const hrDocs = await HackerRankStats.find({});
        const hrBulkOps = [];

        for (const doc of hrDocs) {
            const total = doc.totalSolved || 0;
            let easy = doc.easySolved || 0;
            let med = doc.mediumSolved || 0;
            let hard = doc.hardSolved || 0;

            // If a record was collapsed into 100% Easy (0 Medium, 0 Hard) or uninitialized,
            // restore fair proportional difficulty breakdown (~60% Easy, ~30% Med, ~10% Hard)
            if (total > 0 && (med === 0 && hard === 0)) {
                easy = Math.ceil(total * 0.6);
                med = Math.floor(total * 0.3);
                hard = Math.max(0, total - easy - med);
            }

            const expectedPoints = (easy * 1) + (med * 2) + (hard * 3);
            if (
                doc.hackerrankPoints !== expectedPoints ||
                doc.easySolved !== easy ||
                doc.mediumSolved !== med ||
                doc.hardSolved !== hard
            ) {
                hrBulkOps.push({
                    updateOne: {
                        filter: { _id: doc._id },
                        update: {
                            $set: {
                                easySolved: easy,
                                mediumSolved: med,
                                hardSolved: hard,
                                hackerrankPoints: expectedPoints
                            }
                        }
                    }
                });
            }
        }

        if (hrBulkOps.length > 0) {
            await HackerRankStats.bulkWrite(hrBulkOps, { ordered: false });
            console.log(`[Migration] Updated ${hrBulkOps.length} HackerRank records.`);
        }

        // 3. Re-evaluate whole campus ranks if any scores changed
        if (ccBulkOps.length > 0 || hrBulkOps.length > 0) {
            console.log("[Migration] Re-evaluating campus and year rankings with new points...");
            await refreshAllCampusRanks();
            console.log("[Migration] Campus rankings and Redis cache successfully refreshed!");
        } else {
            console.log("[Migration] All student scores are already aligned with fair scoring rules.");
        }
    } catch (err) {
        console.error("[Migration] Error running points migration:", err.message);
    }
};

module.exports = { runPointsMigration };
