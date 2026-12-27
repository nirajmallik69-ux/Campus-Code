const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const express = require("express");
const jwt = require("jsonwebtoken");

test("admin overview caches only statistics and keeps audit reads read-only",
    { skip: !process.env.TEST_MONGO_PORT }, async t => {
    delete process.env.REDIS_URL;
    process.env.JWT_SECRET = require("node:crypto").randomUUID();
    const app = express();
    app.use("/admin", require("../routes/adminRoutes"));
    const { clearLeaderboardCache } = require("../services/cacheService");
    const User = mongoose.model("User");
    const Audit = mongoose.model("AuditLog");
    const port = Number(process.env.TEST_MONGO_PORT);
    assert.ok(Number.isInteger(port) && port > 0 && port < 65536);
    const db = "overview_" + new mongoose.Types.ObjectId();
    await mongoose.connect("mongodb://127.0.0.1:" + port + "/" + db, {
        monitorCommands: true, serverSelectionTimeoutMS: 5000
    });
    const server = app.listen(0, "127.0.0.1");
    t.after(async () => {
        server.close();
        if (mongoose.connection.name === db) await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    });
    await Promise.all(mongoose.modelNames().map(name => mongoose.model(name).init()));
    const rows = ["admin", "student", "student"].map((role, i) => ({
        _id: new mongoose.Types.ObjectId(), name: "Test " + i, role,
        email: i + "@example.test", createdAt: new Date(1700000000000 + i), year: i || null
    }));
    await User.collection.insertMany(rows.slice(0, 2));
    const request = async (path, user = rows[0], status = 200) => {
        const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET);
        const response = await fetch("http://127.0.0.1:" + server.address().port + "/admin/" + path, {
            headers: { Authorization: "Bearer " + token }
        });
        assert.equal(response.status, status);
        return response.json();
    };
    const commands = [];
    mongoose.connection.getClient().on("commandStarted", e => commands.push(e.commandName));
    const summary = await request("stats");
    assert.equal(summary.totalStudents, 2);
    assert.equal(summary.adminCount, 1);
    commands.length = 0;
    assert.deepEqual(await request("stats"), summary);
    assert.deepEqual(commands, ["find"]);
    await request("stats", rows[1], 403);
    await User.collection.insertOne(rows[2]);
    await clearLeaderboardCache();
    assert.equal((await request("stats")).totalStudents, 3);
    const page = await request("students?page=1&limit=10&year=2");
    assert.deepEqual(page.students.map(row => row.email), [rows[2].email]);

    await Audit.collection.insertMany([0, 31].map(days => ({
        actorType: "admin", actorId: rows[0]._id, action: "delete_student",
        createdAt: new Date(Date.now() - days * 86400000)
    })));
    commands.length = 0;
    const logs = await request("audit-log?type=deletions");
    assert.equal(logs.total, 1);
    assert.equal(logs.entries.length, 1);
    assert.ok(!commands.includes("delete"));
    const indexes = await Audit.collection.indexes();
    assert.ok(indexes.some(index => index.expireAfterSeconds === 30 * 86400));
});
