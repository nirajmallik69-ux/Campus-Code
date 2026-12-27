const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { once } = require("node:events");
const User = require("../models/User");
const AiUsage = require("../models/AiUsage");
const { recentHistory } = require("../services/geminiService");

test("context keeps four recent pairs within budget and drops malformed roles", () => {
    const turns = Array.from({ length: 12 }, (_, i) => ({ role: i % 2 ? "model" : "user", text: String(i) }));
    assert.deepEqual(recentHistory(turns), turns.slice(-8));
    assert.deepEqual(recentHistory([...turns, { role: "system", text: "x" }]), []);
    const large = recentHistory(turns.map(t => ({ ...t, text: "x".repeat(5000) })));
    assert.ok(large.length >= 2);
    assert.ok(large.reduce((sum, t) => sum + t.text.length, 0) <= 4800);
});

test("MongoDB enforces the final credit when another instance finishes first",
    { skip: !process.env.TEST_MONGO_PORT }, async t => {
    const mongoose = require("mongoose");
    const port = Number(process.env.TEST_MONGO_PORT);
    assert.ok(Number.isInteger(port) && port > 0 && port < 65536);
    const database = "campus_bot_test_" + new mongoose.Types.ObjectId();
    await mongoose.connect("mongodb://127.0.0.1:" + port + "/" + database, { serverSelectionTimeoutMS: 5000 });
    t.after(async () => {
        if (mongoose.connection.name === database) await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    });
    await AiUsage.init();
    process.env.GEMINI_API_KEY = "mock";
    process.env.AI_DAILY_LIMIT = "10";
    const userId = new mongoose.Types.ObjectId();
    await User.collection.insertOne({ _id: userId, role: "student", name: "Demo" });
    const http = global.fetch;
    let calls = 0;
    t.mock.method(global, "fetch", async () => {
        calls++;
        if (calls === 2) await AiUsage.updateOne({ userId }, { $set: { count: 10 } });
        return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "Example" }] } }] });
    });
    t.mock.method(require("jsonwebtoken"), "verify", () => ({ userId: String(userId) }));
    const app = express();
    app.use(express.json(), require("../routes/aiRoutes"));
    const server = app.listen(0, "127.0.0.1");
    t.after(() => server.close());
    await once(server, "listening");
    const ask = message => http("http://127.0.0.1:" + server.address().port + "/chat", {
        method: "POST", headers: { Authorization: "Bearer mock", "Content-Type": "application/json" },
        body: JSON.stringify({ message })
    });
    assert.equal((await (await ask("Explain recursion")).json()).remainingCredits, 9);
    assert.equal((await AiUsage.findOne({ userId })).count, 1);
    assert.equal((await ask("Explain sorting")).status, 429);
    assert.equal((await ask("Explain sorting")).status, 429);
    assert.equal((await AiUsage.findOne({ userId })).count, 10);
    assert.equal(calls, 2);
});

test("chat isolates accounts, bounds provider calls and only charges completed generations", async t => {
    process.env.GEMINI_API_KEY = "mock";
    process.env.GEMINI_API_KEY_2 = "backup";
    process.env.AI_DAILY_LIMIT = "10";
    const counts = new Map([["full", 10]]);
    const requests = [];
    const http = global.fetch;
    let respond = () => Response.json({ candidates: [{ finishReason: "STOP", content: {
        parts: [{ thought: true, text: "private" }, { text: "Answer " + requests.length }]
    } }] });
    t.mock.method(global, "fetch", async (_, options) => {
        requests.push(JSON.parse(options.body));
        return respond(options);
    });
    t.mock.method(require("jsonwebtoken"), "verify", token => ({ userId: token }));
    t.mock.method(User, "findById", id => ({ select: () => ({ lean: async () => ({
        role: id === "admin" ? "admin" : "student", name: "Niraj", campusRank: 7
    }) }) }));
    t.mock.method(AiUsage, "findOne", ({ userId }) => ({ lean: async () => ({ count: counts.get(userId) || 0 }) }));
    t.mock.method(AiUsage, "findOneAndUpdate", async filter => {
        assert.equal(filter.count.$lt, 10);
        const count = (counts.get(filter.userId) || 0) + 1;
        counts.set(filter.userId, count);
        return { count };
    });
    const app = express();
    app.use(express.json(), require("../routes/aiRoutes"));
    const server = app.listen(0, "127.0.0.1");
    t.after(() => server.close());
    await once(server, "listening");
    const url = "http://127.0.0.1:" + server.address().port;
    async function ask(id, message, history = [], signal) {
        const res = await http(url + "/chat", {
            method: "POST", headers: { Authorization: "Bearer " + id, "Content-Type": "application/json" },
            signal, body: JSON.stringify({ message, history })
        });
        return { status: res.status, ...await res.json() };
    }
    assert.equal((await ask("full", "help")).code, "DAILY_LIMIT");
    assert.equal((await ask("a", "hello")).remainingCredits, 10);
    assert.equal((await ask("a", "x".repeat(1501))).status, 400);
    assert.equal(requests.length, 0);
    assert.equal((await ask("a", "Explain BFS")).reply, "Answer 1");
    assert.equal(requests[0].contents[0].parts[0].text, "Explain BFS");
    assert.equal((await ask("a", "Explain BFS")).cached, true);
    assert.equal(counts.get("a"), 1);
    assert.equal((await ask("b", "Explain BFS")).reply, "Answer 2");
    assert.equal((await ask("a", "Explain bfs")).cached, false);
    assert.equal((await ask("admin", "My rank?")).isAdmin, true);
    assert.equal(counts.has("admin"), false);
    assert.match((await ask("full", "My rank?")).reply, /#7/);
    assert.equal((await ask("admin", "My rank?")).local, true);
    const plan = await ask("b", "Create a 7-day DSA study plan", [
        { role: "user", text: "Compare me with Classmate" },
        { role: "model", text: "Classmate is first", local: true, target: "SIC01" }
    ]);
    assert.equal(plan.remainingCredits, 8);
    assert.equal(requests.at(-1).contents.length, 1);
    assert.match(requests.at(-1).contents[0].parts[0].text, /"campusRank":7/);
    assert.doesNotMatch(JSON.stringify(requests.at(-1)), /Classmate|SIC01/);
    function deferred() {
        let resolve;
        const promise = new Promise(done => { resolve = done; });
        return { promise, resolve };
    }
    const start = deferred();
    const finish = deferred();
    respond = () => { start.resolve(); return finish.promise; };
    const pending = ask("a", "Explain DFS");
    await start.promise;
    assert.equal((await ask("a", "Explain DFS")).status, 409);
    finish.resolve(Response.json({ candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [{ text: "partial" }] } }] }));
    assert.equal((await pending).status, 503);
    const controller = new AbortController();
    const cancelled = deferred();
    respond = ({ signal }) => new Promise((_, reject) => {
        signal.addEventListener("abort", () => {
            cancelled.resolve();
            reject(signal.reason);
        }, { once: true });
        controller.abort();
    });
    await assert.rejects(ask("a", "Stop this", [], controller.signal), { name: "AbortError" });
    await cancelled.promise;
    respond = () => new Response(null, { status: 429 });
    assert.equal((await ask("a", "Explain DFS")).status, 503);
    const attempts = requests.length;
    assert.equal(attempts, 7);
    assert.equal((await ask("a", "Explain DFS")).status, 503);
    assert.equal((await ask("a", "Explain BFS")).cached, true);
    assert.equal(requests.length, attempts);
    assert.equal(counts.get("a"), 2);
});
