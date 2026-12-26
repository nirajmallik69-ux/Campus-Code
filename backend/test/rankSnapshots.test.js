const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const User = require('../models/User');
const Snapshot = require('../models/RankSnapshot');
const servicePath = require.resolve('../services/rankSnapshotService');
const { recordDailyRanks, addDailyMovement } = require(servicePath);

test("open leaderboards receive new revisions and reconnect to the latest one", { timeout: 5000 }, async t => {
    const { subscribe, getRevision, notifyLeaderboard } = require("../services/leaderboardUpdates");
    const app = require("express")();
    app.get("/events", subscribe);
    const server = app.listen(0, "127.0.0.1");
    t.after(() => {
        server.closeAllConnections();
        server.close();
    });
    await require("node:events").once(server, "listening");
    async function connect() {
        const response = await fetch("http://127.0.0.1:" + server.address().port + "/events");
        assert.match(response.headers.get("content-type"), /text\/event-stream/);
        return response.body.pipeThrough(new TextDecoderStream()).getReader();
    }
    async function readVersion(reader) {
        let message = "";
        while (!message.includes("\n\n")) {
            const { value, done } = await reader.read();
            assert.equal(done, false);
            message += value;
        }
        return Number(message.match(/data: (\d+)/)[1]);
    }
    const reader = await connect();
    const initial = await readVersion(reader);
    notifyLeaderboard();
    const next = await readVersion(reader);
    assert.ok(next > initial);
    await reader.cancel();
    notifyLeaderboard();
    const reconnected = await connect();
    assert.equal(await readVersion(reconnected), getRevision());
    await reconnected.cancel();
});

test("daily movement compares matching ranks and skips missing baselines", async t => {
    const now = new Date("2026-12-25T18:30:00Z");
    const rows = [{ userId: "a", rank: 2 }, { userId: "b", rank: 6 }, { userId: "c", rank: 1 }];
    t.mock.method(Snapshot, "find", filter => {
        assert.deepEqual(filter._id.$in, ["2026-12-26:a", "2026-12-26:b", "2026-12-26:c"]);
        return { lean: async () => [
            { _id: "2026-12-26:a", campusRank: 5, year: 2, yearRank: 2 },
            { _id: "2026-12-26:b", campusRank: 4, year: 3, yearRank: 3 }
        ] };
    });
    const changes = async year => (await addDailyMovement(rows, year, now)).map(row => row.rankChange);
    assert.deepEqual(await changes(null), [3, -2, null]);
    assert.deepEqual(await changes(2), [0, null, null]);
    assert.deepEqual(await changes(3), [null, -3, null]);
});

test('daily ranks preserve the first reading per IST day and follow account deletion',
    {skip: !process.env.TEST_MONGO_PORT}, async t => {
    const port = Number(process.env.TEST_MONGO_PORT);
    assert.ok(Number.isInteger(port) && port > 0 && port < 65536);
    const database = 'campus_test_'+new mongoose.Types.ObjectId();
    await mongoose.connect('mongodb://127.0.0.1:'+port+'/'+database, {serverSelectionTimeoutMS: 5000});
    t.after(async () => {
        if (mongoose.connection.name === database) await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    });
    await Snapshot.init();
    const user = { _id: new mongoose.Types.ObjectId(), name: 'Demo', sicId: 'TEST1', role: 'student',
        email: 'demo@example.test', year: 2, campusRank: 3, yearRank: 1, totalPoints: 75 };
    await User.collection.insertMany([user, {...user, _id: new mongoose.Types.ObjectId(),
        email: 'unranked@example.test', sicId: 'TEST2', campusRank: null}]);
    const before = new Date('2026-12-25T18:29:59Z');
    const after = new Date('2026-12-25T18:30:00Z');
    await Promise.all([recordDailyRanks(before), recordDailyRanks(before)]);
    assert.equal(await Snapshot.countDocuments(), 1);
    assert.equal((await Snapshot.findOne()).day, '2026-12-25');
    await User.collection.updateOne({_id: user._id}, {$set:{totalPoints: 80}});
    delete require.cache[servicePath];
    await require(servicePath).recordDailyRanks(before);
    await recordDailyRanks(after);
    const history = await Snapshot.find().sort({day: 1}).lean();
    assert.deepEqual(history.map(row => row.totalPoints), [75, 80]);
    assert.equal(history[1].day, '2026-12-26');
    assert.equal(history[1].yearRank, 1);
    assert.equal(history[1].campusRank, 3);
    assert.deepEqual(Object.keys(history[1]).sort(), ['_id', 'campusRank', 'day', 'totalPoints', 'userId', 'year', 'yearRank']);
    assert.deepEqual(await User.collection.findOne({_id: user._id}), {...user, totalPoints: 80});
    await require('../services/accountService').permanentlyDeleteStudent(user);
    assert.equal(await Snapshot.countDocuments(), 0);
});
