const express = require("express");
const router = express.Router();
const authenticateToken = require("../middleware/authMiddleware");
const asyncHandler = require("../middleware/asyncHandler");
const AiUsage = require("../models/AiUsage");
const User = require("../models/User");
const { askGeminiMentor, localReply } = require("../services/geminiService");
const { campusAnswer, viewerFields, coachReport } = require("../services/campusMentor");

const DAILY_LIMIT = parseInt(process.env.AI_DAILY_LIMIT, 10) || 10;

// Returns today's date formatted as YYYY-MM-DD in Indian Standard Time (IST).
function getTodayISTString() {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    });
    return formatter.format(now); // e.g. "2026-11-15"
}

// Calculates next midnight timestamp in Indian Standard Time (IST).
function getNextMidnightIST() {
    // Get current date string in IST
    const todayStr = getTodayISTString();
    // Parse into Date object pointing to next midnight IST
    const [year, month, day] = todayStr.split("-").map(Number);
    const nextDay = new Date(Date.UTC(year, month - 1, day + 1, 0, 0, 0));
    // Offset IST is UTC + 5:30 -> next midnight IST in UTC is next day 00:00 minus 5h30m
    nextDay.setUTCHours(nextDay.getUTCHours() - 5);
    nextDay.setUTCMinutes(nextDay.getUTCMinutes() - 30);
    return nextDay.toISOString();
}

async function accountStatus(userId, date) {
    const [user, usage] = await Promise.all([
        User.findById(userId).select(viewerFields).lean(),
        AiUsage.findOne({ userId, date }).lean()
    ]);
    if (!user) return null;
    const isAdmin = user.role === "admin";
    const count = isAdmin ? 0 : usage?.count || 0;
    return { user, credits: creditInfo(isAdmin, count) };
}

function creditInfo(isAdmin, count) {
    return {
        isAdmin,
        creditsUsed: count,
        dailyLimit: isAdmin ? 9999 : DAILY_LIMIT,
        remainingCredits: isAdmin ? 9999 : Math.max(0, DAILY_LIMIT - count),
        resetsAt: getNextMidnightIST()
    };
}

router.get("/credits", authenticateToken, asyncHandler(async (req, res) => {
    const account = await accountStatus(req.user.userId, getTodayISTString());
    if (!account) return res.status(401).json({ message: "Please sign in again." });
    res.json(account.credits);
}));

router.get("/coach", authenticateToken, asyncHandler(async (req, res) => {
    const user = await User.findById(req.user.userId).select(viewerFields).lean();
    if (!user) return res.status(401).json({ message: "Please sign in again." });
    if (!user.sicId) return res.status(409).json({ message: "Complete your profile to use Coach." });
    res.set("Cache-Control", "private, no-store").json(await coachReport(user));
}));

const pending = new Set();

function dailyLimit(res, credits) {
    return res.status(429).json({
        ...credits, code: "DAILY_LIMIT",
        message: "AI credits reset at midnight IST. Ranks, comparisons and progress are still free."
    });
}

router.post("/chat", authenticateToken, asyncHandler(async (req, res) => {
    const userId = req.user.userId;
    const { message, history } = req.body || {};
    if (typeof message !== "string" || !message.trim() || message.trim().length > 1500) {
        return res.status(400).json({ message: "Please enter a question of up to 1500 characters." });
    }
    if (pending.has(userId)) {
        return res.status(409).json({ message: "A reply is already in progress. Please wait a moment." });
    }

    pending.add(userId);
    const controller = new AbortController();
    const cancel = () => controller.abort();
    res.once("close", cancel);
    const onDelta = req.body.stream === true ? text => {
        if (res.destroyed) return;
        if (!res.headersSent) {
            res.set({
                "Content-Type": "application/x-ndjson; charset=utf-8",
                "Cache-Control": "no-store, no-transform",
                "X-Accel-Buffering": "no"
            });
        }
        res.write(JSON.stringify({ text }) + "\n");
    } : undefined;
    const complete = data => {
        if (!res.headersSent) return res.json(data);
        const { reply, ...summary } = data;
        return res.end(JSON.stringify({ done: true, ...summary }) + "\n");
    };
    try {
        const date = getTodayISTString();
        const account = await accountStatus(userId, date);
        if (!account) return res.status(401).json({ message: "Please sign in again." });
        const { user, credits } = account;

        const question = message.trim();
        const local = localReply(question);
        if (local) return res.json({ ...credits, reply: local, local: true });
        if (res.destroyed) return;
        const previous = Array.isArray(history) ? history.at(-1) : null;
        const campus = await campusAnswer(question, user, previous?.role === "model" ? previous.target : null);
        if (campus?.local) return res.json({ ...credits, ...campus });
        if (!credits.remainingCredits) return dailyLimit(res, credits);
        const context = campus?.context;
        // Do not forward campus lookups or other students' details to the provider.
        const aiHistory = Array.isArray(history) ? history.slice(-8) : [];
        const lastLocal = aiHistory.findLastIndex(turn => turn?.local || turn?.target);

        if (res.destroyed) return;
        let result;
        try {
            result = await askGeminiMentor({
                userId, message: question, history: aiHistory.slice(lastLocal + 1), context,
                signal: controller.signal, onDelta, regenerate: req.body.regenerate === true
            });
        } catch {
            if (res.destroyed) return;
            if (res.headersSent) {
                return res.end(JSON.stringify({ error: "Reply interrupted. No credit was used." }) + "\n");
            }
            return res.status(503).json({
                message: "Campus Bot is busy. No credit was used. Please try again in a moment."
            });
        }
        if (res.destroyed) return;
        if (credits.isAdmin || result.cached) return complete({ ...credits, ...result });

        // Enforce the cap on the database write too, including across server instances.
        let usage;
        try {
            usage = await AiUsage.findOneAndUpdate(
                { userId, date, count: { $lt: DAILY_LIMIT } },
                { $inc: { count: 1 }, $set: { lastUsedAt: new Date() } },
                { upsert: true, returnDocument: "after" }
            );
        } catch (err) {
            if (err.code !== 11000) throw err;
            if (res.headersSent) return res.end(JSON.stringify({ error: "Daily limit reached.", code: "DAILY_LIMIT", ...creditInfo(false, DAILY_LIMIT) }) + "\n");
            return dailyLimit(res, creditInfo(false, DAILY_LIMIT));
        }
        return complete({ ...creditInfo(false, usage.count), ...result });
    } finally {
        res.off("close", cancel);
        pending.delete(userId);
    }
}));

module.exports = router;
