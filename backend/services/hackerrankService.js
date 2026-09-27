const axios = require("axios");

const HR_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    "Accept": "application/json"
};

/**
 * Validates whether a HackerRank handle exists.
 */
const validateHackerRankUser = async (username) => {
    if (!username || typeof username !== "string") return false;
    const cleanUsername = username.trim();
    try {
        const response = await axios.get(
            `https://www.hackerrank.com/rest/contests/master/hackers/${encodeURIComponent(cleanUsername)}/profile`,
            { headers: HR_HEADERS, timeout: 8000 }
        );
        return Boolean(response.data && response.data.model && response.data.model.username);
    } catch (error) {
        try {
            const bRes = await axios.get(
                `https://www.hackerrank.com/rest/hackers/${encodeURIComponent(cleanUsername)}/badges`,
                { headers: HR_HEADERS, timeout: 8000 }
            );
            return Array.isArray(bRes.data?.models);
        } catch {
            return false;
        }
    }
};

/**
 * Fetches HackerRank user data including solved challenges and badges.
 * Points formula: Easy 1, Medium 2, Hard 3.
 */
const getHackerRankUserData = async (username) => {
    const cleanUsername = username.trim();

    let totalSolved = 0;
    let easySolved = 0;
    let mediumSolved = 0;
    let hardSolved = 0;
    let badgesCount = 0;
    let starsCount = 0;
    let ranking = null;

    // 1. Query official badges directly from HackerRank
    try {
        const bRes = await axios.get(
            `https://www.hackerrank.com/rest/hackers/${encodeURIComponent(cleanUsername)}/badges`,
            { headers: HR_HEADERS, timeout: 10000 }
        );
        const models = bRes.data?.models || [];
        badgesCount = models.length;
        for (const b of models) {
            totalSolved += (b.solved || 0);
            starsCount += (b.stars || 0);
        }
    } catch (bErr) {
        // HackerRank returns 404 when a user has not earned any domain badges yet.
        // This is normal and expected for new/empty profiles.
        if (bErr.response?.status !== 404) {
            console.warn(`[hackerrankService] Direct badges fetch notice for ${cleanUsername}:`, bErr.message);
        }
    }

    // 2. Query scores and ranking from HackerRank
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

    // 3. Fallback to Tashif stats service if direct totalSolved returned 0
    if (totalSolved === 0) {
        try {
            const statsRes = await axios.get(
                `https://hackerrank-stats.tashif.codes/${encodeURIComponent(cleanUsername)}`,
                { timeout: 8000 }
            );
            if (statsRes.data && statsRes.data.status === "success") {
                const d = statsRes.data;
                totalSolved = d.totalSolved || 0;
                easySolved = d.easySolved || 0;
                mediumSolved = d.mediumSolved || 0;
                hardSolved = d.hardSolved || 0;
                badgesCount = badgesCount || d.data?.badgesCount || 0;
                if (!ranking && d.ranking > 0) ranking = d.ranking;
            }
        } catch {}
    }

    // If solved count exists but was not broken down into difficulty by the API,
    // classify proportionally: ~60% Easy, ~30% Medium, ~10% Hard
    if (totalSolved > 0 && easySolved === 0 && mediumSolved === 0 && hardSolved === 0) {
        easySolved = Math.ceil(totalSolved * 0.6);
        mediumSolved = Math.floor(totalSolved * 0.3);
        hardSolved = Math.max(0, totalSolved - easySolved - mediumSolved);
    }

    // Difficulty points: Easy 1, Medium 2, Hard 3
    // Badges and stars are tracked for profile accolades but excluded from points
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
        badgesCount,
        starsCount,
        ranking,
        hackerrankPoints
    };
};

module.exports = {
    validateHackerRankUser,
    getHackerRankUserData
};
