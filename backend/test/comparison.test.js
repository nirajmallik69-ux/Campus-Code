const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const User = require("../models/User");

test("comparison requires a completed profile and single profiles stay public", async t => {
    const app = express();
    let viewer = {};
    const jwt = require("jsonwebtoken");
    t.mock.method(jwt, "verify", () => ({ userId: "test-viewer" }));
    t.mock.method(User, "findById", () => ({ select: () => ({ lean: async () => viewer }) }));
    t.mock.method(User, "findOne", () => ({ select: async () => null }));
    app.use("/students", require("../routes/studentRoutes"));
    const server = app.listen(0, "127.0.0.1");
    t.after(() => server.close());
    await require("node:events").once(server, "listening");
    const url = "http://127.0.0.1:" + server.address().port + "/students/";
    const read = () => fetch(url + "compare/DEMO", { headers: { Authorization: "Bearer test" } });
    assert.equal((await fetch(url + "compare/DEMO")).status, 401);
    assert.equal((await read()).status, 403);
    viewer = null;
    assert.equal((await read()).status, 401);
    viewer = { sicId: "DEMO01" };
    // Only a registered viewer reaches the target lookup for this missing profile.
    assert.equal((await read()).status, 404);
    assert.equal((await fetch(url + "DEMO")).status, 404);
});
