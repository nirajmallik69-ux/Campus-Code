const express = require("express");
const router = express.Router();
const authenticateToken = require("../middleware/authMiddleware");
const asyncHandler = require("../middleware/asyncHandler");
const AiUsage = require("../models/AiUsage");
const User = require("../models/User");
const { askGeminiMentor, checkGuardrails } = require("../services/geminiService");

const DAILY_LIMIT = parseInt(process.env.AI_DAILY_LIMIT, 10) || 10;

/**
 * Returns today's date formatted as YYYY-MM-DD in Indian Standard Time (IST).
 */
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

/**
 * Calculates next midnight timestamp in Indian Standard Time (IST).
 */
function getNextMidnightIST() {
    const now = new Date();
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

/**
 * GET /api/ai/credits
 * Returns student's remaining daily AI credits.
 */
router.get(
    "/credits",
    authenticateToken,
    asyncHandler(async (req, res) => {
        const today = getTodayISTString();
        const usage = await AiUsage.findOne({ userId: req.user.userId, date: today }).lean();
        const count = usage?.count || 0;

        return res.json({
            creditsUsed: count,
            remainingCredits: Math.max(0, DAILY_LIMIT - count),
            dailyLimit: DAILY_LIMIT,
            resetsAt: getNextMidnightIST()
        });
    })
);

/**
 * POST /api/ai/chat
 * Sends student's question to Gemini AI Mentor.
 */
router.post(
    "/chat",
    authenticateToken,
    asyncHandler(async (req, res) => {
        const { message, history } = req.body;

        if (!message || typeof message !== "string" || !message.trim()) {
            return res.status(400).json({ message: "Please provide a question for the AI Mentor." });
        }

        if (message.trim().length > 1500) {
            return res.status(400).json({ message: "Question exceeds 1500 characters limit. Please shorten it." });
        }

        const today = getTodayISTString();

        // 1. Check existing usage for today
        const existingUsage = await AiUsage.findOne({ userId: req.user.userId, date: today }).lean();
        const currentCount = existingUsage?.count || 0;

        if (currentCount >= DAILY_LIMIT) {
            return res.status(429).json({
                message: `You have used all ${DAILY_LIMIT} of your daily AI Mentor credits. They recharge tonight at midnight IST!`,
                remainingCredits: 0,
                dailyLimit: DAILY_LIMIT,
                resetsAt: getNextMidnightIST()
            });
        }

        // 2. Early Guardrail Check (Jailbreaks, Off-Topic, Abusive queries)
        const guard = checkGuardrails(message);
        if (!guard.allowed) {
            return res.json({
                reply: guard.reply,
                remainingCredits: Math.max(0, DAILY_LIMIT - currentCount),
                dailyLimit: DAILY_LIMIT,
                guardrailTriggered: true
            });
        }

        // 3. Fetch student profile details for live contextualization
        const user = await User.findById(req.user.userId)
            .select("name email role isAdmin year branch campusRank yearRank totalPoints")
            .lean();

        // 3. Query Gemini AI with multi-key pool and caching
        const result = await askGeminiMentor({
            message: message.trim(),
            history: Array.isArray(history) ? history : [],
            student: user || {}
        });

        // 4. Increment student's daily usage counter atomically
        const updatedUsage = await AiUsage.findOneAndUpdate(
            { userId: req.user.userId, date: today },
            { $inc: { count: 1 }, $set: { lastUsedAt: new Date() } },
            { upsert: true, returnDocument: "after" }
        );

        const newCount = updatedUsage?.count || (currentCount + 1);

        return res.json({
            reply: result.reply,
            cached: Boolean(result.cached),
            creditsUsed: newCount,
            remainingCredits: Math.max(0, DAILY_LIMIT - newCount),
            dailyLimit: DAILY_LIMIT,
            resetsAt: getNextMidnightIST()
        });
    })
);

module.exports = router;
