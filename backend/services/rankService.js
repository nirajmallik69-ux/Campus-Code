const User = require("../models/User");
const LeetCodeStats = require("../models/LeetCodeStats");
const CodeforcesStats = require("../models/CodeforcesStats");
const HackerRankStats = require("../models/HackerRankStats");
const CodeChefStats = require("../models/CodeChefStats");
const GeeksforGeeksStats = require("../models/GeeksforGeeksStats");

/*
    Counts how many students rank strictly ahead of the given
    student, using the composite Campus Score:
        Total Points = LeetCode Points + Codeforces Points + HackerRank Points + CodeChef Points + GeeksforGeeks Points

    Tiebreak rule:
        1. higher total points
        2. same points -> name A-Z (case-insensitive)
        3. same points + same name -> sicId A-Z

    Pass `year` to scope the count to a single year (year rank).
    Returns the 1-based rank.
*/
const getRankAhead = async (user, { year = null } = {}) => {
    const targetUserId = String(user._id || user.userId);

    const pipeline = [
        {
            $match: {
                role: { $in: ["student", "admin"] },
                name: { $exists: true, $ne: null },
                sicId: { $exists: true, $ne: null },
                ...(year !== null ? { year } : {})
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
                }
            }
        }
    ];

    const allRankings = await User.aggregate(pipeline).collation({ locale: "en", strength: 2 });

    allRankings.sort((a, b) => {
        if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
        const nameCmp = (a.name || "").localeCompare(b.name || "", "en", { sensitivity: "base" });
        if (nameCmp !== 0) return nameCmp;
        return (a.sicId || "").localeCompare(b.sicId || "", "en", { sensitivity: "base" });
    });

    const index = allRankings.findIndex((u) => String(u._id) === targetUserId);
    return index !== -1 ? index + 1 : 1;
};

const getCampusRank = (stats, user) => getRankAhead(user || stats);

const getYearRank = (stats, user) =>
    getRankAhead(user || stats, { year: (user || stats).year });

module.exports = { getCampusRank, getYearRank, getRankAhead };
