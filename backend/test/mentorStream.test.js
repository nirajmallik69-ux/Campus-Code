const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const express = require("express");
const User = require("../models/User");
const AiUsage = require("../models/AiUsage");

test("stream delivers early UTF-8 chunks, bills once, skips cached retries and rejects truncated output", { timeout: 12000 }, async t => {
    process.env.GEMINI_API_KEY = "fixture";
    process.env.AI_DAILY_LIMIT = "10";
    const http = global.fetch;
    let calls = 0;
    let charges = 0;
    let stream;
    const encoder = new TextEncoder();
    const event = (text, finishReason) => "data: " + JSON.stringify({ candidates: [{
        content: { parts: [{ thought: true, text: "hidden" }, { text }] }, finishReason
    }] }) + "\r\n\r\n";
    t.mock.method(global, "fetch", async (url, options) => {
        assert.match(url, /:streamGenerateContent\?alt=sse$/);
        calls++;
        const body = new ReadableStream({
            start(controller) {
                stream = controller;
                for (const byte of encoder.encode(event("Hello 🌱"))) controller.enqueue(Uint8Array.of(byte));
                options.signal.addEventListener("abort", () => controller.error(new Error("Aborted")), { once: true });
            }
        });
        return new Response(body, { headers: { "Content-Type": "text/event-stream; charset=utf-8" } });
    });
    t.mock.method(require("jsonwebtoken"), "verify", () => ({ userId: "viewer" }));
    t.mock.method(User, "findById", () => ({ select: () => ({ lean: async () => ({ role: "student" }) }) }));
    t.mock.method(AiUsage, "findOne", () => ({ lean: async () => ({ count: charges }) }));
    t.mock.method(AiUsage, "findOneAndUpdate", async () => ({ count: ++charges }));
    const app = express();
    app.use(express.json(), require("../routes/aiRoutes"));
    const server = app.listen(0, "127.0.0.1");
    t.after(() => { server.close(); server.closeAllConnections(); });
    await once(server, "listening");
    const ask = (regenerate = false) => http("http://127.0.0.1:" + server.address().port + "/chat", {
        method: "POST", headers: { Authorization: "Bearer test", "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Teach me BFS", stream: true, regenerate })
    });
    const response = await ask();
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    assert.deepEqual(JSON.parse((await reader.read()).value), { text: "Hello 🌱" });
    assert.equal(charges, 0);
    stream.enqueue(encoder.encode(event("!", "STOP")));
    stream.close();
    let rest = "";
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        rest += value;
    }
    const [part, result] = rest.trim().split("\n").map(JSON.parse);
    assert.equal(part.text, "!");
    assert.equal(result.done, true);
    assert.equal(result.remainingCredits, 9);
    assert.equal((await (await ask()).json()).reply, "Hello 🌱!");
    assert.equal(calls, 1);
    const incomplete = await ask(true);
    stream.close();
    assert.match(await incomplete.text(), /No credit was used/);
    assert.equal(charges, 1);
    const retry = await ask(true);
    stream.enqueue(encoder.encode(event(" again", "STOP")));
    stream.close();
    assert.match(await retry.text(), /"remainingCredits":8/);
    assert.equal(calls, 3);
    assert.equal(charges, 2);
});
