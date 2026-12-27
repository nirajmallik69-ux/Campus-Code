const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const User = require("../models/User");
const Snapshot = require("../models/RankSnapshot");
const Codeforces = require("../models/CodeforcesStats");
const LeetCode = require("../models/LeetCodeStats");
const { campusAnswer, coachReport } = require("../services/campusMentor");

test("free campus answers use live rankings, scoped ratings and IST snapshots",
    { skip: !process.env.TEST_MONGO_PORT }, async t => {
    const port = Number(process.env.TEST_MONGO_PORT);
    assert.ok(Number.isInteger(port) && port > 0 && port < 65536);
    const db = "mentor_" + new mongoose.Types.ObjectId();
    await mongoose.connect("mongodb://127.0.0.1:" + port + "/" + db, { serverSelectionTimeoutMS: 5000 });
    t.after(async () => {
        if (mongoose.connection.name === db) await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    });
    const now = new Date("2026-12-25T19:00:00Z");
    const rows = Array.from({ length: 11 }, (_, i) => ({
        _id: new mongoose.Types.ObjectId(), email: i + "@example.test", name: "Coder " + i,
        sicId: "25BCS" + i, role: "student", campusRank: i + 1, totalPoints: 100 - Math.min(i, 9),
        year: i ? 2 : 1, yearRank: i || 1, branch: i % 2 ? "MCA" : "VLSI",
        codeforcesUsername: "cf" + i, leetcodeUsername: "lc" + i
    }));
    const viewer = rows.at(-1);
    await User.collection.insertMany(rows);
    await Codeforces.collection.insertMany(rows.map((r, i) => ({
        userId: r._id, rating: 1800 - i, codeforcesUsername: r.codeforcesUsername,
        codeforcesPoints: 10, totalSolved: 10, lastUpdated: now
    })));
    await LeetCode.collection.insertOne({ userId: viewer._id, leetcodeUsername: "lc10",
        totalSolved: 45, leetcodePoints: 81, lastUpdated: now });
    const ask = (q, previous) => campusAnswer(q, viewer, previous, now);
    assert.match((await ask("What's my branch rank?")).reply, /#6/);
    assert.match((await ask("How many points do I need to reach the top 10?")).reply, /\*\*1 more\*\*/);
    assert.equal((await ask("Who's immediately above me?")).target, rows[9].sicId);
    assert.match((await ask("How many points for 3 medium problems on LeetCode?")).reply, /6 points/);
    assert.match((await ask("What is my rank on the leaderboard?")).reply, /#11/);
    const leader = await ask("Who is ranked first in my year?");
    assert.equal(leader.target, rows[1].sicId);
    assert.ok(leader.actions.includes("compare"));
    assert.match((await ask("How far behind am I?", leader.target)).reply, /8 points behind/);
    assert.match((await ask("Who's the highest-rated Codeforces user in my year?")).reply, /1799/);
    assert.match((await ask("Compare me with Coder 3")).reply, /Coder 3/);
    assert.match((await ask("Compare me with Coder")).reply, /Several/);
    assert.match((await ask("My sync status")).reply, /IST/);
    assert.match((await ask("Which platform should I focus on?")).reply, /LeetCode.*Codeforces/);
    assert.equal((await ask("Create a seven-day DSA practice plan")).context.platforms.length, 2);
    assert.equal(await ask("Implement a top 10 leaderboard in Python"), null);
    assert.match((await ask("My progress this week")).reply, /don't have a snapshot/);
    const early = await coachReport(viewer, now);
    assert.equal(early.week.gain, null);
    assert.equal(early.week.active, null);
    assert.equal(early.monthlyStart, null);
    await Snapshot.collection.insertMany(Array.from({ length: 8 }, (_, i) => ({
        _id: "snap" + i, day: "2026-12-" + (19 + i), userId: viewer._id,
        campusRank: 18 - i, totalPoints: 80 + i, year: 2, yearRank: 17 - i
    })));
    assert.match((await ask("How has my rank changed since yesterday?")).reply, /up 1/);
    assert.match((await ask("How many points did I gain this week?")).reply, /\+11/);
    assert.match((await ask("Am I improving consistently?")).reply, /7 of the last 7/);
    await LeetCode.updateOne({ userId: viewer._id }, {
        lastSyncStatus: "failed", lastSyncError: "429 private log details"
    });
    await Snapshot.collection.insertOne({ _id: "month", userId: viewer._id, day: "2026-12-01", totalPoints: 24 });
    const report = await coachReport(viewer, now);
    assert.equal(report.difficulty, "Medium");
    assert.equal(report.monthlyStart, 24);
    assert.deepEqual(report.week, { gain: 11, campus: 7, year: 7, active: 7, target: 13 });
    assert.ok(report.nextSync > now && report.nextSync - now <= 7200000);
    assert.equal(report.nextSync.getHours() % 2, 0);
    assert.match(report.stats[0].advice, /limited requests/);
    assert.doesNotMatch(JSON.stringify(report), /private log|email|username|sicId/i);
    const changedYear = await coachReport({ ...viewer, year: 3 }, now);
    assert.equal(changedYear.week.year, null);
    assert.match((await ask("My points did not change")).reply, /CodeChef/);
    assert.match((await ask("Why didn't my points increase?")).reply, /CodeChef/);

    const app = require("express")();
    const jwt = require("jsonwebtoken");
    const incomplete = new mongoose.Types.ObjectId();
    await User.collection.insertOne({ _id: incomplete, role: "student", email: "pending@example.test" });
    t.mock.method(jwt, "verify", token => ({ userId: token === "pending" ? incomplete : viewer._id }));
    app.use("/ai", require("../routes/aiRoutes"));
    const server = app.listen(0, "127.0.0.1");
    t.after(() => server.close());
    await require("node:events").once(server, "listening");
    const url = "http://127.0.0.1:" + server.address().port + "/ai/coach";
    assert.equal((await fetch(url)).status, 401);
    assert.equal((await fetch(url, { headers: { Authorization: "Bearer pending" } })).status, 409);
    const response = await fetch(url + "?userId=" + rows[0]._id, { headers: { Authorization: "Bearer viewer" } });
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control"), /no-store/);
    const body = await response.json();
    assert.equal(body.points, viewer.totalPoints);
    assert.doesNotMatch(JSON.stringify(body), /private log|email|username|sicId/i);
});
