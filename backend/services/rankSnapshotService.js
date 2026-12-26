const User = require("../models/User");
const RankSnapshot = require("../models/RankSnapshot");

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
    ]).exec().then(() => { completedDay = day; })
        .finally(() => { pending = null; });
    return pending;
}

module.exports = { recordDailyRanks, timeZone };
