const CodeChefStats = require("../models/CodeChefStats");
const HackerRankStats = require("../models/HackerRankStats");
const { refreshAllCampusRanks } = require("./rankService");
const { calculateDifficultyAndPoints } = require("./codechefService");

/**
 * Startup migration:
 * Re-evaluates all existing CodeChefStats and HackerRankStats documents in MongoDB
 * under the fair scoring model:
 *   - CodeChef: Quantized tiers (< 700: 1 pt / 5 solved; 700–1399: 1 pt / 2 solved; 1400–1599: 2 pts / solved; 1600+: 3 pts / solved)
 *   - HackerRank: Verified problem badges / difficulties: Easy (1 pt), Medium (2 pts), Hard (3 pts)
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

        // 2. Migrate HackerRank Records (normalize unverified fallbacks)
        const hrDocs = await HackerRankStats.find({});
        const hrBulkOps = [];

        for (const doc of hrDocs) {
            let easy = doc.easySolved || 0;
            let med = doc.mediumSolved || 0;
            let hard = doc.hardSolved || 0;
            const total = doc.totalSolved || 0;

            // If a record had artificial 60/30/10 proportional fallback, align to verified
            if (total > 0 && easy === 0 && med === 0 && hard === 0) {
                easy = total;
            }

            const expectedPoints = (easy * 1) + (med * 2) + (hard * 3);
            if (doc.hackerrankPoints !== expectedPoints) {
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
