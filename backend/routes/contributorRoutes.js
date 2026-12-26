const express = require("express");
const asyncHandler = require("../middleware/asyncHandler");
const HiddenContributor = require("../models/HiddenContributor");
const AuditLog = require("../models/AuditLog");

const owner = "nirajmallik69-ux";
const authorId = 253758925;
const repo = "https://api.github.com/repos/" + owner + "/Campus-Code";
let cached;
let expires = 0;
let pending;

async function fetchRoster() {
    const roster = new Map();
    const signal = AbortSignal.timeout(10000);
    for (let page = 1; ; page++) {
        const response = await fetch(repo + "/contributors?per_page=100&page=" + page, { signal });
        if (!response.ok) throw new Error("GitHub unavailable");
        const rows = response.status === 204 ? [] : await response.json();
        for (const { id, login, type, avatar_url, html_url } of rows) {
            if (type === "User") {
                roster.set(id, { id, login, avatar_url, html_url, isAuthor: id === authorId });
            }
        }
        if (rows.length < 100) return roster;
    }
}

// Cache only the GitHub roster. Every request applies the latest visibility settings.
async function getRoster() {
    if (Date.now() >= expires) {
        pending ??= fetchRoster().then(roster => {
            cached = roster;
            expires = Date.now() + 30 * 60 * 1000;
        }).catch(() => {
            expires = Date.now() + 60000;
        }).finally(() => { pending = null; });
        await pending;
    }
    return cached;
}

function list(includeHidden) {
    return asyncHandler(async (req, res) => {
        res.set("Cache-Control", "no-store");
        const roster = await getRoster();
        if (!roster) return res.status(503).json({ message: "GitHub is unavailable. Try again shortly." });
        const hidden = new Set(await HiddenContributor.distinct("_id"));
        const rows = [...roster.values()].sort((a, b) => Number(b.isAuthor) - Number(a.isAuthor));
        res.json(includeHidden
            ? rows.map(user => ({ ...user, hidden: hidden.has(user.id) }))
            : rows.filter(user => !hidden.has(user.id)));
    });
}

const admin = express.Router();
admin.get("/", list(true));
admin.patch("/:id", asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const hidden = req.body?.hidden;
    if (!Number.isSafeInteger(id) || id < 1 || typeof hidden !== "boolean") {
        return res.status(400).json({ message: "Invalid contributor or visibility setting." });
    }
    const roster = await getRoster();
    if (!roster) return res.status(503).json({ message: "GitHub is unavailable. Try again shortly." });
    const user = roster.get(id);
    if (!user) return res.status(404).json({ message: "Contributor not found." });

    const result = hidden
        ? await HiddenContributor.updateOne({ _id: id }, {
            $setOnInsert: { login: user.login, hiddenBy: req.user.userId }
        }, { upsert: true })
        : await HiddenContributor.deleteOne({ _id: id });

    if (result.upsertedCount || result.deletedCount) {
        await AuditLog.create({
            actorType: "admin", actorId: req.user.userId, actorName: req.user.name,
            action: hidden ? "hide_contributor" : "restore_contributor",
            targetType: "contributor", details: { githubId: id, githubLogin: user.login }
        });
    }
    res.json({ id, hidden });
}));

module.exports = { publicList: list(false), admin };
