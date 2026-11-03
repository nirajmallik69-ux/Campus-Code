const dns = require("dns");
// Force Node.js to resolve IPv4 first to prevent Cloudflare IPv6 stalls
if (typeof dns.setDefaultResultOrder === "function") {
    dns.setDefaultResultOrder("ipv4first");
}

const https = require("https");
const axios = require("axios");
const { extractCleanHandle } = require("../utils/handleUtils");

const CF_API_BASE = "https://codeforces.com/api";

const CF_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "en-US,en;q=0.9",
    "Referer": "https://codeforces.com/"
};

// Keep-alive agent preserves TLS session tickets, preventing connection renegotiation hangs
const httpsAgent = new https.Agent({
    keepAlive: true,
    maxSockets: 10,
    maxFreeSockets: 5,
    timeout: 65000
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const MAX_ATTEMPTS = 2;
const RETRY_BASE_DELAY_MS = 2000;

/**
 * Executes a Codeforces API call using Axios with keepAlive, IPv4 preference, and retry backoff.
 */
const callCodeforcesApi = async (endpoint, params = {}, timeout = 30000) => {
    let lastError = null;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
            const response = await axios.get(`${CF_API_BASE}${endpoint}`, {
                params,
                timeout,
                httpsAgent,
                headers: CF_HEADERS,
                validateStatus: (status) => status < 500
            });

            const data = response.data;
            if (data && data.status === "OK") {
                return data;
            }

            const comment = String(data?.comment || "");
            const isRateLimit = response.status === 429 || comment.toLowerCase().includes("limit exceeded");
            const isNotFound = response.status === 400 && comment.toLowerCase().includes("not found");

            if (isNotFound) {
                const err = new Error(comment || "User not found");
                err.isNotFound = true;
                throw err;
            }

            if (isRateLimit) {
                if (attempt < MAX_ATTEMPTS) {
                    const delay = RETRY_BASE_DELAY_MS * attempt;
                    console.warn(`[codeforcesService] Rate limited (attempt ${attempt}/${MAX_ATTEMPTS}). Retrying in ${delay}ms...`);
                    await sleep(delay);
                    continue;
                }
                const err = new Error("Codeforces API rate limit reached. Please try again later.");
                err.isRateLimit = true;
                throw err;
            }

            throw new Error(comment || `Codeforces returned status: ${data?.status || response.status}`);

        } catch (error) {
            lastError = error;

            if (error.isNotFound || error.isRateLimit) {
                throw error;
            }

            if (attempt < MAX_ATTEMPTS) {
                const delay = RETRY_BASE_DELAY_MS * attempt;
                console.warn(`[codeforcesService] Network error (${error.message}). Retrying attempt ${attempt + 1}/${MAX_ATTEMPTS} in ${delay}ms...`);
                await sleep(delay);
                continue;
            }

            if (attempt >= MAX_ATTEMPTS) {
                throw error;
            }
        }
    }

    throw lastError || new Error("Failed to contact Codeforces API after retries.");
};

/**
 * Validates whether a Codeforces handle exists.
 */
const validateCodeforcesUser = async (username) => {
    if (!username || typeof username !== "string") return false;
    const cleanUsername = extractCleanHandle(username) || username.replace(/[@\s]/g, "").trim();
    if (!cleanUsername) return false;
    try {
        const response = await callCodeforcesApi("/user.info", { handles: cleanUsername }, 20000);
        return Boolean(response && response.status === "OK" && Array.isArray(response.result) && response.result.length > 0);
    } catch (error) {
        return false;
    }
};

/**
 * Fetches Codeforces user details and computes solved problem counts by difficulty.
 * Points rule: 1 point for Easy, 2 for Medium, 3 for Hard.
 */
const getCodeforcesUserData = async (username) => {
    const cleanUsername = extractCleanHandle(username) || String(username || "").replace(/[@\s]/g, "").trim();
    if (!cleanUsername) {
        throw new Error("Codeforces username is required.");
    }

    // 1. Fetch user profile / rating info
    let infoData;
    try {
        infoData = await callCodeforcesApi("/user.info", { handles: cleanUsername }, 20000);
    } catch (cfErr) {
        if (cfErr.isNotFound) {
            throw new Error(`Codeforces user "${cleanUsername}" was not found.`);
        }
        if (cfErr.isRateLimit) {
            throw new Error("Codeforces API rate limit reached. Please try again later.");
        }
        throw new Error(`Failed to contact Codeforces: ${cfErr.message}`);
    }

    if (!infoData || infoData.status !== "OK" || !infoData.result?.[0]) {
        throw new Error(`Codeforces user "${cleanUsername}" was not found.`);
    }

    const userInfo = infoData.result[0];

    // Respect Codeforces 1-request-per-2-seconds rule before calling user.status
    await sleep(1500);

    // 2. Fetch submissions to calculate unique solved problems
    let easySolved = 0;
    let mediumSolved = 0;
    let hardSolved = 0;
    const solvedSet = new Set();

    let statusData;
    try {
        // Fetch up to 500 submissions with 50s timeout so heavy Codeforces DB queries complete reliably
        statusData = await callCodeforcesApi("/user.status", { handle: cleanUsername, from: 1, count: 500 }, 50000);
    } catch (subErr) {
        throw new Error(`Failed to fetch Codeforces submissions for "${cleanUsername}": ${subErr.message}`);
    }

    if (statusData && statusData.status === "OK" && Array.isArray(statusData.result)) {
        for (const sub of statusData.result) {
            if (sub.verdict !== "OK" || !sub.problem) continue;

            // Problem identifier
            const pId = sub.problem.contestId
                ? `${sub.problem.contestId}-${sub.problem.index}`
                : sub.problem.name;

            if (solvedSet.has(pId)) continue;
            solvedSet.add(pId);

            const rating = sub.problem.rating;
            if (typeof rating === "number") {
                if (rating <= 1200) {
                    easySolved++;
                } else if (rating < 1700) {
                    mediumSolved++;
                } else {
                    hardSolved++;
                }
            } else {
                // Fallback based on problem index (Div 2 A/B are easy, C medium, D+ hard)
                const idx = (sub.problem.index || "A").toUpperCase();
                if (idx.startsWith("A") || idx.startsWith("B")) {
                    easySolved++;
                } else if (idx.startsWith("C")) {
                    mediumSolved++;
                } else {
                    hardSolved++;
                }
            }
        }
    }

    const totalSolved = solvedSet.size;
    let codeforcesPoints = (easySolved * 1) + (mediumSolved * 2) + (hardSolved * 3);
    if (codeforcesPoints === 0 && totalSolved > 0) {
        codeforcesPoints = totalSolved * 1;
    }

    return {
        codeforcesUsername: userInfo.handle || cleanUsername,
        rating: userInfo.rating || 0,
        maxRating: userInfo.maxRating || 0,
        rank: userInfo.rank || "unrated",
        maxRank: userInfo.maxRank || "unrated",
        totalSolved,
        easySolved,
        mediumSolved,
        hardSolved,
        codeforcesPoints
    };
};

module.exports = {
    validateCodeforcesUser,
    getCodeforcesUserData
};
