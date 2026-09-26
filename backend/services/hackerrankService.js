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
            { headers: HR_HEADERS, timeout: 10000 }
        );
        return Boolean(response.data && response.data.model && response.data.model.username);
    } catch (error) {
        // Fallback test via Tashif API
        try {
            const fallback = await axios.get(
                `https://hackerrank-stats.tashif.codes/${encodeURIComponent(cleanUsername)}`,
                { timeout: 8000 }
            );
            return Boolean(fallback.data && fallback.data.status === "success");
        } catch {
            return false;
        }
    }
};

/**
 * Fetches HackerRank user data including solved challenges and badges.
 */
const getHackerRankUserData = async (username) => {
    const cleanUsername = username.trim();

    let totalSolved = 0;
    let easySolved = 0;
    let mediumSolved = 0;
    let hardSolved = 0;
    let badgesCount = 0;
    let ranking = null;

    try {
        const statsRes = await axios.get(
            `https://hackerrank-stats.tashif.codes/${encodeURIComponent(cleanUsername)}`,
            { timeout: 10000 }
        );

        if (statsRes.data && statsRes.data.status === "success") {
            const d = statsRes.data;
            totalSolved = d.totalSolved || 0;
            easySolved = d.easySolved || 0;
            mediumSolved = d.mediumSolved || 0;
            hardSolved = d.hardSolved || 0;
            badgesCount = d.data?.badgesCount || 0;
            ranking = typeof d.ranking === "number" && d.ranking > 0 ? d.ranking : null;
        }
    } catch (err) {
        console.warn(`[hackerrankService] Tashif API unavailable for ${cleanUsername}, checking HackerRank directly:`, err.message);
    }

    // If totalSolved > 0 but difficulty breakdown wasn't split by external API,
    // attribute solved problems to Easy so points are awarded
    if (totalSolved > 0 && easySolved === 0 && mediumSolved === 0 && hardSolved === 0) {
        easySolved = totalSolved;
    }

    // Calculate points: Easy 1, Medium 2, Hard 3
    let hackerrankPoints = (easySolved * 1) + (mediumSolved * 2) + (hardSolved * 3);
    if (hackerrankPoints === 0 && totalSolved > 0) {
        hackerrankPoints = totalSolved * 2;
    }

    return {
        hackerrankUsername: cleanUsername,
        totalSolved,
        easySolved,
        mediumSolved,
        hardSolved,
        badgesCount,
        ranking,
        hackerrankPoints
    };
};

module.exports = {
    validateHackerRankUser,
    getHackerRankUserData
};
