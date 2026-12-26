const User = require("../models/User");
const RankSnapshot = require("../models/RankSnapshot");
const { notifyLeaderboard } = require("./leaderboardUpdates");

const timeZone = "Asia/Kolkata";
const calendar = new Intl.DateTimeFormat("sv-SE", { timeZone });
let completedDay;
let pending;

async function recordDailyRanks(now = new Date()) {
    const day = calendar.format(now);
    if (completedDay === day) return;
    if (pending) {
        await pending;
        if (completedDay === day) return;
    }

    // Copy only precomputed ranking fields. A restart or another server can
    // fill missing rows without replacing the first observation of the day.
    pending = User.aggregate([
        { $match: {
            role: { $in: ["student", "admin"] },
            name: { $ne: null },
            sicId: { $ne: null },
            campusRank: { $gt: 0 }
        } },
        { $project: {
            _id: { $concat: [day, ":", { $toString: "$_id" }] },
            userId: "$_id",
            day: { $literal: day },
            year: 1,
            campusRank: 1,
            yearRank: 1,
            totalPoints: 1
        } },
        { $merge: {
            into: RankSnapshot.collection.name,
            on: "_id",
            whenMatched: "keepExisting",
            whenNotMatched: "insert"
        } }
    ]).exec().then(() => {
        completedDay = day;
        notifyLeaderboard();
    })
        .finally(() => { pending = null; });
    return pending;
}

async function addDailyMovement(rows, year, now = new Date()) {
    if (!rows.length) return rows;
    const day = calendar.format(now);
    const ids = rows.map(row => day + ":" + row.userId);
    const snapshots = await RankSnapshot.find({ _id: { $in: ids } }).lean();
    const byId = new Map(snapshots.map(snapshot => [snapshot._id, snapshot]));
    return rows.map((row, i) => {
        const snapshot = byId.get(ids[i]);
        const previous = year == null ? snapshot?.campusRank
            : snapshot?.year === year ? snapshot.yearRank : null;
        const rankChange = previous > 0 && row.rank > 0 ? previous - row.rank : null;
        return { ...row, rankChange };
    });
}

module.exports = { recordDailyRanks, addDailyMovement, timeZone };
