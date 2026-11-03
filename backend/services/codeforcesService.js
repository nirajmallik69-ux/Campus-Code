const axios = require("axios");
const https = require("https");
const { extractCleanHandle } = require("../utils/handleUtils");

const CF_HOSTS = [
    "https://codeforces.com/api",
    "https://mirror.codeforces.com/api"
];

// Force IPv4 to prevent Node.js IPv6 stalling on Cloudflare routes
const httpsAgent = new https.Agent({
    keepAlive: true,
    family: 4,
    timeout: 35000
});

const CF_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "en-US,en;q=0.9",
    "Referer": "https://codeforces.com/"
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const MAX_ATTEMPTS = 3;
const RETRY_BASE_DELAY_MS = 2500;

/**
 * Executes a Codeforces API call with IPv4 agent, browser headers, mirror failover, and retry backoff.
 */
const callCodeforcesApi = async (endpoint, params = {}, timeout = 25000) => {
    let lastError = null;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        // Fall back to mirror host on retry if primary failed with network/timeout error
        const baseUrl = attempt > 1 ? CF_HOSTS[(attempt - 1) % CF_HOSTS.length] : CF_HOSTS[0];

        try {
            const response = await axios.get(`${baseUrl}${endpoint}`, {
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
            const isNotFound = comment.toLowerCase().includes("not found");

            if (isNotFound) {
                // Not found is an authoritative business error - fail immediately without retry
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

            // Other non-OK response (e.g. 400 Bad Request)
            throw new Error(comment || `Codeforces returned status: ${data?.status || response.status}`);

        } catch (error) {
            lastError = error;

            if (error.isNotFound || error.isRateLimit) {
                throw error;
            }

            const isTimeout = error.code === "ECONNABORTED" || error.message?.includes("timeout");
            const isNetwork = error.code === "ECONNRESET" || error.code === "ENOTFOUND" || error.code === "ETIMEDOUT";

            if ((isTimeout || isNetwork) && attempt < MAX_ATTEMPTS) {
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
        const response = await callCodeforcesApi("/user.info", { handles: cleanUsername }, 15000);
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
        infoData = await callCodeforcesApi("/user.info", { handles: cleanUsername }, 25000);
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

    // 2. Fetch submissions to calculate unique solved problems
    let easySolved = 0;
    let mediumSolved = 0;
    let hardSolved = 0;
    const solvedSet = new Set();

    try {
        // Polite 1000 submissions limit for university student portfolios prevents 20s+ timeout
        const statusData = await callCodeforcesApi("/user.status", { handle: cleanUsername, from: 1, count: 1000 }, 30000);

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
    } catch (subErr) {
        console.warn(`[codeforcesService] Failed fetching submissions for ${cleanUsername}:`, subErr.message);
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
