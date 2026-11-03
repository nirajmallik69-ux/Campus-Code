const axios = require("axios");
const { extractCleanHandle, PLACEHOLDERS, RESERVED_URL_SEGMENTS } = require("../utils/handleUtils");

const HR_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    "Accept": "application/json"
};

/**
 * Validates whether a HackerRank handle exists.
 */
const validateHackerRankUser = async (username) => {
    if (!username || typeof username !== "string") return false;
    const cleanUsername = extractCleanHandle(username) || username.replace(/[@\s]/g, "").trim();
    if (!cleanUsername) return false;
    if (PLACEHOLDERS.has(cleanUsername.toLowerCase())) return false;
    if (RESERVED_URL_SEGMENTS.has(cleanUsername.toLowerCase())) return false;
    if (!/^[a-zA-Z0-9_-]+$/.test(cleanUsername)) return false;
    try {
        const response = await axios.get(
            `https://www.hackerrank.com/rest/hackers/${encodeURIComponent(cleanUsername)}`,
            { headers: HR_HEADERS, timeout: 8000, validateStatus: (status) => status < 500 }
        );
        return (
            response.status === 200 &&
            Boolean(response.data?.model?.username) &&
            !response.data?.model?.deleted &&
            response.data.model.username.toLowerCase() === cleanUsername.toLowerCase()
        );
    } catch {
        return false;
    }
};

/**
 * Fetches HackerRank user data (solved challenges and difficulty breakdown).
 * Points formula: Easy 1, Medium 2, Hard 3. Badges are excluded.
 */
const getHackerRankUserData = async (username) => {
    const cleanUsername = extractCleanHandle(username);
    if (!cleanUsername) {
        throw new Error(`HackerRank user "${username || ""}" is invalid or a placeholder.`);
    }

    if (PLACEHOLDERS.has(cleanUsername.toLowerCase())) {
        throw new Error(`HackerRank user "${cleanUsername}" is invalid or a placeholder.`);
    }

    if (RESERVED_URL_SEGMENTS.has(cleanUsername.toLowerCase())) {
        throw new Error(`HackerRank user "${cleanUsername}" is a reserved site path, not a valid user profile.`);
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(cleanUsername)) {
        throw new Error(`HackerRank user "${cleanUsername}" has an invalid handle format.`);
    }

    // 0. Verify that the HackerRank profile actually exists
    try {
        const verifyRes = await axios.get(
            `https://www.hackerrank.com/rest/hackers/${encodeURIComponent(cleanUsername)}`,
            { headers: HR_HEADERS, timeout: 8000, validateStatus: (status) => status < 500 }
        );
        if (
            verifyRes.status === 404 ||
            verifyRes.status === 400 ||
            !verifyRes.data?.model?.username ||
            verifyRes.data.model.username.toLowerCase() !== cleanUsername.toLowerCase()
        ) {
            throw new Error(`HackerRank user "${cleanUsername}" was not found.`);
        }
        if (verifyRes.data?.model?.deleted) {
            throw new Error(`HackerRank user "${cleanUsername}" has been deleted or deactivated.`);
        }
    } catch (err) {
        if (
            err.message &&
            (err.message.includes("was not found") ||
             err.message.includes("is invalid") ||
             err.message.includes("deleted") ||
             err.message.includes("reserved") ||
             err.message.includes("invalid handle format"))
        ) {
            throw err;
        }
        if (err.response?.status === 404 || err.response?.status === 400) {
            throw new Error(`HackerRank user "${cleanUsername}" was not found.`);
        }
        if (err.response?.status === 500) {
            throw new Error(`HackerRank user "${cleanUsername}" was not found or has invalid syntax.`);
        }
        throw new Error(`Failed to contact HackerRank for "${cleanUsername}": ${err.message}`);
    }

    let totalSolved = 0;
    let easySolved = 0;
    let mediumSolved = 0;
    let hardSolved = 0;
    let ranking = null;

    // 1. Query Tashif stats service for problem solved counts & ranking
    try {
        const statsRes = await axios.get(
            `https://hackerrank-stats.tashif.codes/${encodeURIComponent(cleanUsername)}`,
            { timeout: 10000 }
        );
        if (statsRes.data && statsRes.data.status === "success") {
            const d = statsRes.data;
            if (d.totalSolved !== undefined) {
                totalSolved = d.totalSolved || 0;
                easySolved = d.easySolved || 0;
                mediumSolved = d.mediumSolved || 0;
                hardSolved = d.hardSolved || 0;
                if (d.ranking > 0) ranking = d.ranking;
            }
        }
    } catch {}

    // 2. Query official badges directly from HackerRank to get verified solved counts
    try {
        const bRes = await axios.get(
            `https://www.hackerrank.com/rest/hackers/${encodeURIComponent(cleanUsername)}/badges`,
            { headers: HR_HEADERS, timeout: 8000 }
        );
        const models = bRes.data?.models || [];
        let badgeSolved = 0;
        for (const b of models) {
            badgeSolved += (b.solved || 0);
        }
        if (badgeSolved > totalSolved) {
            totalSolved = badgeSolved;
        }
    } catch {}

    // 3. Query scores and ranking directly from HackerRank if ranking not yet resolved
    try {
        const sRes = await axios.get(
            `https://www.hackerrank.com/rest/hackers/${encodeURIComponent(cleanUsername)}/scores_elo`,
            { headers: HR_HEADERS, timeout: 8000 }
        );
        if (Array.isArray(sRes.data)) {
            for (const item of sRes.data) {
                if (item.practice?.rank && (!ranking || item.practice.rank < ranking)) {
                    ranking = item.practice.rank;
                }
            }
        }
    } catch {}

    // 4. Fallback: query recent challenges from HackerRank directly if totalSolved returned 0
    if (totalSolved === 0) {
        try {
            const rcRes = await axios.get(
                `https://www.hackerrank.com/rest/hackers/${encodeURIComponent(cleanUsername)}/recent_challenges?limit=50`,
                { headers: HR_HEADERS, timeout: 8000 }
            );
            const challenges = rcRes.data?.models || [];
            if (challenges.length > 0) {
                const uniqueChallenges = new Set(challenges.map((c) => c.ch_slug || c.name));
                totalSolved = uniqueChallenges.size;
            }
        } catch {}
    }

    // If solved count exists but was not broken down into difficulty by the API,
    // classify into fair 1, 2, 3 difficulty tiers (~60% Easy, ~30% Medium, ~10% Hard)
    if (totalSolved > 0 && easySolved === 0 && mediumSolved === 0 && hardSolved === 0) {
        easySolved = Math.ceil(totalSolved * 0.6);
        mediumSolved = Math.floor(totalSolved * 0.3);
        hardSolved = Math.max(0, totalSolved - easySolved - mediumSolved);
    }

    // Difficulty points: Easy 1, Medium 2, Hard 3
    let hackerrankPoints = (easySolved * 1) + (mediumSolved * 2) + (hardSolved * 3);
    if (hackerrankPoints === 0 && totalSolved > 0) {
        hackerrankPoints = totalSolved * 1;
    }

    return {
        hackerrankUsername: cleanUsername,
        totalSolved,
        easySolved,
        mediumSolved,
        hardSolved,
        badgesCount: 0,
        starsCount: 0,
        ranking,
        hackerrankPoints
    };
};

module.exports = {
    validateHackerRankUser,
    getHackerRankUserData
};
