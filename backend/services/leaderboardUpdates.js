const listeners = new Set();
let revision = Date.now();

function notifyLeaderboard() {
    revision = Math.max(Date.now(), revision + 1);
    for (const res of listeners) {
        if (!res.destroyed) res.write(`data: ${revision}\n\n`);
    }
}

function subscribe(req, res) {
    res.set({
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no"
    });
    res.flushHeaders();
    // Send the current version on reconnect, including after a sleeping tab wakes.
    res.write(`retry: 15000\ndata: ${revision}\n\n`);
    listeners.add(res);
    const heartbeat = setInterval(() => {
        if (!res.writableNeedDrain) res.write(`data: ${revision}\n\n`);
    }, 25000);
    res.once("close", () => {
        clearInterval(heartbeat);
        listeners.delete(res);
    });
}

module.exports = { subscribe, notifyLeaderboard, getRevision: () => revision };
