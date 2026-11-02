const axios = require("axios");
const { extractCleanHandle } = require("../utils/handleUtils");

const CF_API_BASE = "https://codeforces.com/api";

/**
 * Validates whether a Codeforces handle exists.
 */
const validateCodeforcesUser = async (username) => {
    if (!username || typeof username !== "string") return false;
    const cleanUsername = username.replace(/[@\s]/g, "").trim();
    if (!cleanUsername) return false;
    try {
        const response = await axios.get(`${CF_API_BASE}/user.info`, {
            params: { handles: cleanUsername },
            timeout: 10000
        });
        return response.data && response.data.status === "OK" && response.data.result.length > 0;
    } catch (error) {
        return false;
    }
};

/**
 * Fetches Codeforces user details and computes solved problem counts by difficulty.
 * Points rule: 2 points per unique solved problem.
 */
const getCodeforcesUserData = async (username) => {
    const cleanUsername = extractCleanHandle(username) || String(username || "").replace(/[@\s]/g, "").trim();
    if (!cleanUsername) {
        throw new Error("Codeforces username is required.");
    }

    // 1. Fetch user profile / rating info
    let infoRes;
    try {
        infoRes = await axios.get(`${CF_API_BASE}/user.info`, {
            params: { handles: cleanUsername },
            timeout: 10000,
            validateStatus: (status) => status < 500
        });
    } catch (cfErr) {
        throw new Error(`Failed to contact Codeforces: ${cfErr.message}`);
    }

    if (!infoRes.data || infoRes.data.status !== "OK" || !infoRes.data.result?.[0]) {
        const comment = infoRes.data?.comment || "";
        if (comment.includes("not found") || infoRes.status === 400) {
            throw new Error(`Codeforces user "${cleanUsername}" was not found.`);
        }
        throw new Error(`Codeforces user "${cleanUsername}" not found.`);
    }

    const userInfo = infoRes.data.result[0];

    // 2. Fetch submissions to calculate unique solved problems
    let easySolved = 0;
    let mediumSolved = 0;
    let hardSolved = 0;
    const solvedSet = new Set();

    try {
        const statusRes = await axios.get(`${CF_API_BASE}/user.status`, {
            params: { handle: cleanUsername, from: 1, count: 10000 },
            timeout: 15000
        });

        if (statusRes.data && statusRes.data.status === "OK" && Array.isArray(statusRes.data.result)) {
            for (const sub of statusRes.data.result) {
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
    // 1 point for Easy, 2 for Medium, 3 for Hard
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
