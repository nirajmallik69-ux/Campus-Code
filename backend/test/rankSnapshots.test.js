const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const User = require('../models/User');
const Snapshot = require('../models/RankSnapshot');
const servicePath = require.resolve('../services/rankSnapshotService');
const { recordDailyRanks } = require(servicePath);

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
