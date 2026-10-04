const axios = require("axios");

const GFG_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept": "application/json, text/plain, */*",
    "Origin": "https://www.geeksforgeeks.org",
    "Referer": "https://www.geeksforgeeks.org/"
};

/**
 * Validates whether a GeeksforGeeks username exists.
 */
const validateGeeksforGeeksUser = async (username) => {
    if (!username || typeof username !== "string") return false;
    const cleanUsername = username.trim();
    if (!cleanUsername) return false;

    try {
        const url = `https://authapi.geeksforgeeks.org/api-get/user-profile-info/?handle=${encodeURIComponent(cleanUsername)}&article_count=false&redirect=true`;
        const response = await axios.get(url, {
            headers: GFG_HEADERS,
            timeout: 8000,
            validateStatus: (status) => status < 500
        });

        if (response.status === 200 && response.data?.message === "data retrieved successfully") {
            return true;
        }

        if (response.data?.message && /user not found/i.test(response.data.message)) {
            return false;
        }

        // Fallback check against community profile endpoint
        const commUrl = `https://communityapi.geeksforgeeks.org/user/profile/${encodeURIComponent(cleanUsername)}/`;
        const commRes = await axios.get(commUrl, {
            headers: GFG_HEADERS,
            timeout: 8000,
            validateStatus: (status) => status < 500
        });

        return commRes.status === 200 && Boolean(commRes.data?.handle);
    } catch (error) {
        return false;
    }
};

/**
 * Fetches user profile data and solved problem statistics from GeeksforGeeks.
 * Scoring tier:
 *   - School / Basic: 0 pts (per user requirement)
 *   - Easy: 1 pt
 *   - Medium: 2 pts
 *   - Hard: 3 pts
 */
const getGeeksforGeeksUserData = async (username) => {
    const cleanUsername = username.trim();

    let basicSolved = 0;
    let easySolved = 0;
    let mediumSolved = 0;
    let hardSolved = 0;
    let totalSolved = 0;
    let codingScore = 0;
    let instituteRank = null;
    let currentStreak = 0;
    let maxStreak = 0;

    // 1. Fetch user auth profile info
    try {
        const authUrl = `https://authapi.geeksforgeeks.org/api-get/user-profile-info/?handle=${encodeURIComponent(cleanUsername)}&article_count=false&redirect=true`;
        const authRes = await axios.get(authUrl, {
            headers: GFG_HEADERS,
            timeout: 9000
        });

        if (authRes.data && authRes.data.data) {
            const d = authRes.data.data;
            codingScore = Number(d.score) || 0;
            if (d.institute_rank && String(d.institute_rank).trim() !== "") {
                instituteRank = String(d.institute_rank).trim();
            }
            currentStreak = Number(d.pod_solved_current_streak) || 0;
            maxStreak = Number(d.pod_solved_longest_streak) || 0;
            if (Number(d.total_problems_solved) > 0) {
                totalSolved = Number(d.total_problems_solved);
            }
        }
    } catch (authErr) {
        console.warn(`[gfgService] Failed fetching auth profile for ${cleanUsername}:`, authErr.message);
    }

    // 2. Fetch difficulty-wise solved problems
    try {
        const subUrl = `https://practiceapi.geeksforgeeks.org/api/v1/user/problems/submissions/`;
        const subRes = await axios.post(
            subUrl,
            { handle: cleanUsername, requestType: "", year: "", month: "" },
            { headers: GFG_HEADERS, timeout: 9000 }
        );

        if (subRes.data && subRes.data.status === "success" && subRes.data.result) {
            const res = subRes.data.result;

            // Basic / School
            const schoolCount = res.School ? Object.keys(res.School).length : 0;
            const basicCount = res.Basic ? Object.keys(res.Basic).length : 0;
            basicSolved = schoolCount + basicCount;

            // Easy
            easySolved = res.Easy ? Object.keys(res.Easy).length : 0;

            // Medium
            mediumSolved = res.Medium ? Object.keys(res.Medium).length : 0;

            // Hard
            hardSolved = res.Hard ? Object.keys(res.Hard).length : 0;

            const sumSolved = basicSolved + easySolved + mediumSolved + hardSolved;
            if (sumSolved > 0) {
                totalSolved = sumSolved;
            } else if (subRes.data.count > 0) {
                totalSolved = Number(subRes.data.count);
            }
        }
    } catch (subErr) {
        console.warn(`[gfgService] Failed fetching submissions breakdown for ${cleanUsername}:`, subErr.message);
    }

    // Campus Code points formula:
    // Basic = 0 pt, Easy = 1 pt, Medium = 2 pts, Hard = 3 pts
    const geeksforgeeksPoints = (easySolved * 1) + (mediumSolved * 2) + (hardSolved * 3);

    return {
        geeksforgeeksUsername: cleanUsername,
        totalSolved,
        basicSolved,
        easySolved,
        mediumSolved,
        hardSolved,
        geeksforgeeksPoints,
        codingScore,
        instituteRank,
        currentStreak,
        maxStreak
    };
};

module.exports = {
    validateGeeksforGeeksUser,
    getGeeksforGeeksUserData
};
