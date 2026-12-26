const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const { randomUUID } = require("node:crypto");
const User = require("../models/User");
const Hidden = require("../models/HiddenContributor");
const Audit = require("../models/AuditLog");
const routes = require("../routes/contributorRoutes");

test("Contributor visibility is admin-only, persistent across syncs and reversible", async t => {
    const previous = process.env.JWT_SECRET;
    process.env.JWT_SECRET = randomUUID();
    t.after(() => {
        if (previous === undefined) delete process.env.JWT_SECRET;
        else process.env.JWT_SECRET = previous;
    });
    const hidden = new Set();
    const events = [];
    const people = [
        { id: 2, login: "sample", type: "User" },
        { id: 253758925, login: "nirajmallik69-ux", type: "User" },
        { id: 3, login: "robot", type: "Bot" }
    ];
    const request = global.fetch;
    t.mock.method(global, "fetch", async () => Response.json(people));
    t.mock.method(User, "findById", role => ({ select: async () => ({ role, name: "Test" }) }));
    t.mock.method(Hidden, "distinct", async () => [...hidden]);
    t.mock.method(Hidden, "updateOne", async ({ _id }) => {
        const created = !hidden.has(_id);
        hidden.add(_id);
        return { upsertedCount: Number(created) };
    });
    t.mock.method(Hidden, "deleteOne", async ({ _id }) => ({ deletedCount: Number(hidden.delete(_id)) }));
    t.mock.method(Audit, "create", async event => events.push(event.action));

    const app = express();
    app.use(express.json());
    app.get("/contributors", routes.publicList);
    app.use("/admin", require("../routes/adminRoutes"));
    const server = app.listen(0, "127.0.0.1");
    t.after(() => server.close());
    await require("node:events").once(server, "listening");
    const base = "http://127.0.0.1:" + server.address().port;
    const call = (path, role, body) => {
        const headers = { "Content-Type": "application/json" };
        if (role) headers.Authorization = "Bearer " + jwt.sign({ userId: role }, process.env.JWT_SECRET);
        return request(base + path, { headers, method: body ? "PATCH" : "GET", body: JSON.stringify(body) });
    };
    const path = "/admin/contributors/2";
    const visible = async () => (await call("/contributors")).json();
    const initial = await visible();
    assert.deepEqual(initial.map(u => u.id), [253758925, 2]);
    assert.deepEqual(initial.map(u => u.isAuthor), [true, false]);
    assert.equal((await call(path, null, { hidden: true })).status, 401);
    assert.equal((await call(path, "student", { hidden: true })).status, 403);
    assert.equal((await call("/admin/contributors", "student")).status, 403);
    assert.equal((await call(path, "admin", { hidden: "false" })).status, 400);
    assert.equal((await call(path, "admin", { hidden: true })).status, 200);
    assert.deepEqual((await visible()).map(u => u.id), [253758925]);
    const now = Date.now();
    t.mock.method(Date, "now", () => now + 3600000);
    people[0].login = "renamed";
    people[1].login = "renamed-author";
    assert.deepEqual((await visible()).map(u => u.isAuthor), [true]);
    const list = await (await call("/admin/contributors", "admin")).json();
    assert.equal(list[0].isAuthor, true);
    assert.equal(list[1].hidden, true);
    assert.equal(list[1].login, "renamed");
    assert.equal((await call(path, "admin", { hidden: false })).status, 200);
    assert.equal((await visible())[1].login, "renamed");
    assert.deepEqual(events, ["hide_contributor", "restore_contributor"]);
});
