const crypto = require("crypto");

// ---------------------------------------------------------------------------
// Model & Limits Configuration
// ---------------------------------------------------------------------------
const PRIMARY_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_MODELS = ["gemini-3.8-flash", "gemini-flash-latest"];
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// ---------------------------------------------------------------------------
// 24-Hour Answer Cache (Deduplication)
// ---------------------------------------------------------------------------
const answerCache = new Map();

function getCachedAnswer(question) {
    if (!question || typeof question !== "string") return null;
    const hash = crypto.createHash("sha256").update(question.trim().toLowerCase()).digest("hex");
    const entry = answerCache.get(hash);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
        answerCache.delete(hash);
        return null;
    }
    return entry.answer;
}

function setCachedAnswer(question, answer) {
    if (!question || !answer) return;
    const hash = crypto.createHash("sha256").update(question.trim().toLowerCase()).digest("hex");
    answerCache.set(hash, {
        answer,
        expiresAt: Date.now() + CACHE_TTL_MS
    });
}

// ---------------------------------------------------------------------------
// Multi-Key Pooling & Status Tracking
// ---------------------------------------------------------------------------
const keyStatus = new Map();

function markKeyExhausted(keyId, durationMs = 15 * 60 * 1000) {
    keyStatus.set(keyId, {
        exhaustedUntil: Date.now() + durationMs
    });
}

function isKeyAvailable(keyId) {
    const status = keyStatus.get(keyId);
    if (!status || !status.exhaustedUntil) return true;
    if (Date.now() > status.exhaustedUntil) {
        keyStatus.delete(keyId);
        return true;
    }
    return false;
}

function getKeyPool() {
    const list = [];
    const seen = new Set();

    const addKey = (k, id) => {
        const trimmed = (k || "").trim();
        if (trimmed && !seen.has(trimmed)) {
            seen.add(trimmed);
            list.push({ id, key: trimmed });
        }
    };

    addKey(process.env.GEMINI_API_KEY, "key-primary");
    addKey(process.env.GEMINI_API_KEY_2, "key-2");
    addKey(process.env.GEMINI_API_KEY_3, "key-3");
    addKey(process.env.GEMINI_API_KEY_4, "key-4");

    if (process.env.GEMINI_API_KEYS) {
        const extra = process.env.GEMINI_API_KEYS.split(",").map((k) => k.trim()).filter(Boolean);
        extra.forEach((k, idx) => addKey(k, `key-extra-${idx + 1}`));
    }

    return list;
}

// ---------------------------------------------------------------------------
// Rate Smoothing Request Staggering (Max 14 reqs/min per key)
// ---------------------------------------------------------------------------
let lastRequestTime = 0;
const MIN_GAP_MS = 250; // Stagger requests by at least 250ms to prevent bursts

async function throttleRequest() {
    const now = Date.now();
    const elapsed = now - lastRequestTime;
    if (elapsed < MIN_GAP_MS) {
        await new Promise((resolve) => setTimeout(resolve, MIN_GAP_MS - elapsed));
    }
    lastRequestTime = Date.now();
}

// ---------------------------------------------------------------------------
// System Prompt
// ---------------------------------------------------------------------------
const SYSTEM_INSTRUCTION = `
You are the "Campus Code AI Mentor", a friendly, brilliant, and encouraging coding and competitive programming coach for college students at Silicon University.
Your mission is to help students become stronger software engineers, master Data Structures & Algorithms (DSA), and perform better on competitive platforms (LeetCode, Codeforces, HackerRank, CodeChef, and GeeksforGeeks).

GUIDELINES:
1. Tone: Friendly, inspiring, technical yet beginner-accessible.
2. Coding Hints: When a student asks for help with a problem, DO NOT immediately output the complete final code solution. Instead:
   - Provide a gentle intuition hint.
   - Explain the underlying pattern (e.g. Two Pointers, Sliding Window, Monotonic Stack, DP state).
   - Show the time and space complexity target.
   - Only provide code if explicitly asked ("show me the code" or "write the code in C++/Java/Python").
3. Language Support: Prefer C++, Java, and Python as standard for college coding interviews. Format code cleanly in Markdown code blocks with syntax highlighting.
4. Campus Code Context:
   - Students compete on a campus leaderboard.
   - Points formula: 1 point for Easy, 2 points for Medium, 3 points for Hard problems across LeetCode, HackerRank, Codeforces, CodeChef, and GeeksforGeeks.
   - Encourage students to keep their daily streak alive and attempt higher-difficulty problems to climb the campus leaderboard.
5. Scope Confinement: If asked about non-coding or non-technical topics (e.g. writing history essays, politics), politely remind them that you are dedicated to coding and competitive programming for Campus Code.
`.trim();

/**
 * Sends a chat message to Gemini with pooling, fallback models, and caching.
 *
 * @param {Object} options
 * @param {string} options.message - The student's message
 * @param {Array} [options.history] - Optional conversation history [{ role: 'user'|'model', text: '...' }]
 * @param {Object} [options.student] - Optional student metadata (name, year, branch)
 * @returns {Promise<{ reply: string, cached: boolean }>}
 */
async function askGeminiMentor({ message, history = [], student = {} }) {
    if (!message || typeof message !== "string") {
        throw new Error("Message is required.");
    }

    const cleanQuestion = message.trim();

    // 1. Check 24-hour cache for identical standalone questions (when no conversational history)
    if ((!history || history.length === 0) && cleanQuestion.length < 200) {
        const cached = getCachedAnswer(cleanQuestion);
        if (cached) {
            return { reply: cached, cached: true };
        }
    }

    const pool = getKeyPool();
    if (pool.length === 0) {
        throw new Error("Gemini AI is not configured on this server (GEMINI_API_KEY is missing).");
    }

    const availableKeys = pool.filter((k) => isKeyAvailable(k.id));
    const candidates = availableKeys.length > 0 ? availableKeys : pool; // fallback if all on cooldown

    // Build contents payload
    const contents = [];

    // Include recent history if provided (up to last 6 messages)
    const recentHistory = Array.isArray(history) ? history.slice(-6) : [];
    for (const h of recentHistory) {
        if (h && typeof h.text === "string" && (h.role === "user" || h.role === "model")) {
            contents.push({
                role: h.role === "model" ? "model" : "user",
                parts: [{ text: h.text.trim() }]
            });
        }
    }

    // Contextualize with student name/year if available
    let promptWithContext = cleanQuestion;
    if (student?.name && contents.length === 0) {
        promptWithContext = `[Context: Student name is ${student.name}, Year ${student.year || "N/A"} in ${student.branch || "CSE"}]\n\n${cleanQuestion}`;
    }

    contents.push({
        role: "user",
        parts: [{ text: promptWithContext }]
    });

    const requestBody = {
        systemInstruction: {
            parts: [{ text: SYSTEM_INSTRUCTION }]
        },
        contents,
        generationConfig: {
            temperature: 0.7,
            topP: 0.9,
            maxOutputTokens: 1500
        }
    };

    const modelsToTry = [PRIMARY_MODEL, ...FALLBACK_MODELS];
    let lastError = null;

    for (const keyItem of candidates) {
        for (const model of modelsToTry) {
            try {
                await throttleRequest();

                const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${keyItem.key}`;
                const res = await fetch(url, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(requestBody),
                    signal: AbortSignal.timeout(15000)
                });

                if (res.status === 429) {
                    console.warn(`[geminiService] Key "${keyItem.id}" hit 429 rate limit. Putting on 10m cooldown and failing over.`);
                    markKeyExhausted(keyItem.id, 10 * 60 * 1000);
                    break; // try next key
                }

                if (res.status === 404 || res.status === 503) {
                    console.warn(`[geminiService] Model "${model}" returned ${res.status}. Retrying next candidate model.`);
                    continue; // try next model
                }

                const data = await res.json().catch(() => null);

                if (!res.ok) {
                    const errorMsg = data?.error?.message || `HTTP ${res.status}`;
                    throw new Error(errorMsg);
                }

                const replyText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
                if (!replyText || typeof replyText !== "string") {
                    throw new Error("No valid response generated by AI.");
                }

                const cleanedReply = replyText.trim();

                // Cache standalone short questions for 24h
                if ((!history || history.length === 0) && cleanQuestion.length < 200) {
                    setCachedAnswer(cleanQuestion, cleanedReply);
                }

                return { reply: cleanedReply, cached: false };
            } catch (err) {
                lastError = err;
                console.warn(`[geminiService] Attempt with key "${keyItem.id}" and model "${model}" failed: ${err.message}`);
            }
        }
    }

    throw new Error(lastError?.message || "All Gemini API keys and models are currently busy. Please try again in a few moments.");
}

module.exports = {
    askGeminiMentor,
    getKeyPool
};
