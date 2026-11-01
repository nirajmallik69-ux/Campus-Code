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
    const cleanUsername = username.replace(/[@\s]/g, "").trim();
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
 *   - Easy: 1 pt
 *   - Medium: 2 pts
 *   - Hard: 3 pts
 *   (School / Basic questions are completely excluded)
 */
const getGeeksforGeeksUserData = async (username) => {
    const cleanUsername = String(username || "").replace(/[@\s]/g, "").trim();

    let easySolved = 0;
    let mediumSolved = 0;
    let hardSolved = 0;
    let totalSolved = 0;
    let codingScore = 0;
    let instituteRank = null;

    // 1. Fetch user auth profile info
    let authRes = null;
    try {
        const authUrl = `https://authapi.geeksforgeeks.org/api-get/user-profile-info/?handle=${encodeURIComponent(cleanUsername)}&article_count=false&redirect=true`;
        authRes = await axios.get(authUrl, {
            headers: GFG_HEADERS,
            timeout: 9000,
            validateStatus: (status) => status < 500
        });

        if (authRes.status === 400 || (authRes.data?.message && /user not found/i.test(authRes.data.message))) {
            throw new Error(`GeeksforGeeks user "${cleanUsername}" was not found.`);
        }

        if (authRes.data && authRes.data.data) {
            const d = authRes.data.data;
            codingScore = Number(d.score) || 0;
            if (d.institute_rank && String(d.institute_rank).trim() !== "") {
                instituteRank = String(d.institute_rank).trim();
            }
        }
    } catch (authErr) {
        if (authErr.message && authErr.message.includes("was not found")) {
            throw authErr;
        }
        console.warn(`[gfgService] Failed fetching auth profile for ${cleanUsername}:`, authErr.message);
    }

    // 2. Fetch difficulty-wise solved problems (Easy, Medium, Hard only)
    try {
        const subUrl = `https://practiceapi.geeksforgeeks.org/api/v1/user/problems/submissions/`;
        const subRes = await axios.post(
            subUrl,
            { handle: cleanUsername, requestType: "", year: "", month: "" },
            { headers: GFG_HEADERS, timeout: 9000 }
        );

        if (subRes.data && subRes.data.status === "success" && subRes.data.result) {
            const res = subRes.data.result;

            // Easy
            easySolved = res.Easy ? Object.keys(res.Easy).length : 0;

            // Medium
            mediumSolved = res.Medium ? Object.keys(res.Medium).length : 0;

            // Hard
            hardSolved = res.Hard ? Object.keys(res.Hard).length : 0;

            // Total solved counts only Easy, Medium, and Hard
            totalSolved = easySolved + mediumSolved + hardSolved;
        }
    } catch (subErr) {
        console.warn(`[gfgService] Failed fetching submissions breakdown for ${cleanUsername}:`, subErr.message);
    }

    // Campus Code points formula:
    // Easy = 1 pt, Medium = 2 pts, Hard = 3 pts (Basic/School excluded)
    const geeksforgeeksPoints = (easySolved * 1) + (mediumSolved * 2) + (hardSolved * 3);

    return {
        geeksforgeeksUsername: cleanUsername,
        totalSolved,
        easySolved,
        mediumSolved,
        hardSolved,
        geeksforgeeksPoints,
        codingScore,
        instituteRank
    };
};

module.exports = {
    validateGeeksforGeeksUser,
    getGeeksforGeeksUserData
};
