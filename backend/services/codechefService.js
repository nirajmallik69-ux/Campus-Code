const axios = require("axios");
const { extractCleanHandle } = require("../utils/handleUtils");

const CC_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9"
};

/**
 * Validates whether a CodeChef username exists.
 */
const validateCodeChefUser = async (username) => {
    if (!username || typeof username !== "string") return false;
    const cleanUsername = username.replace(/[@\s]/g, "").trim();
    if (!cleanUsername) return false;

    try {
        const response = await axios.get(
            `https://www.codechef.com/users/${encodeURIComponent(cleanUsername)}`,
            {
                headers: CC_HEADERS,
                timeout: 10000,
                validateStatus: (status) => status < 500,
                maxRedirects: 3
            }
        );

        if (response.status === 404) return false;
        if (typeof response.data === "string") {
            const isProfilePage =
                response.data.includes("user-details-container") ||
                response.data.includes("rating-data-section") ||
                /CodeChef User Profile/i.test(response.data);
            return isProfilePage;
        }
        return false;
    } catch (error) {
        // Fallback check against community CP Rating API
        try {
            const apiRes = await axios.get(
                `https://cp-rating-api.vercel.app/codechef/${encodeURIComponent(cleanUsername)}`,
                { timeout: 8000 }
            );
            return Boolean(apiRes.data && apiRes.data.username);
        } catch {
            return false;
        }
    }
};

/**
 * Calculates difficulty breakdown and points based on CodeChef user statistics.
 * Scoring tier matches LeetCode, Codeforces, and HackerRank (integer-quantized):
 *   - Rating < 700 (Unrated Practice): 1 pt for every 10 problems (Math.floor(solved / 10))
 *   - Rating 700 - 1599: 1 pt for every 4 problems (Math.floor(solved / 4))
 *   - Rating ≥ 1600: 1 pt for each question (2 pts for every 2 questions, solved * 1)
 */
const calculateDifficultyAndPoints = (totalSolved, rating, stars) => {
    const numSolved = Number(totalSolved) || 0;
    const numRating = Number(rating) || 0;

    if (numSolved <= 0) {
        return { easySolved: 0, mediumSolved: 0, hardSolved: 0, codechefPoints: 0 };
    }

    let easySolved = 0;
    let mediumSolved = 0;
    let hardSolved = 0;
    let codechefPoints = 0;

    if (numRating >= 1600) {
        // ≥ 1600: 1 point for each question (2 pts for every 2 questions)
        mediumSolved = numSolved;
        codechefPoints = mediumSolved * 1;
    } else if (numRating >= 700) {
        // 700 - 1599: 1 point for every 4 problems (quantized integer)
        easySolved = Math.floor(numSolved / 4);
        codechefPoints = easySolved * 1;
    } else {
        // < 700 practice: 1 point for every 10 problems (quantized integer)
        easySolved = Math.floor(numSolved / 10);
        codechefPoints = easySolved * 1;
    }

    return { easySolved, mediumSolved, hardSolved, codechefPoints };
};

/**
 * Fetches CodeChef user stats (rating, stars, ranks, and solved challenges).
 */
const getCodeChefUserData = async (username) => {
    const cleanUsername = extractCleanHandle(username) || String(username || "").replace(/[@\s]/g, "").trim();
    if (!cleanUsername) {
        throw new Error("CodeChef username is required.");
    }

    let html = null;
    let fallbackData = null;

    try {
        const response = await axios.get(
            `https://www.codechef.com/users/${encodeURIComponent(cleanUsername)}`,
            { headers: CC_HEADERS, timeout: 12000, validateStatus: (status) => status < 500 }
        );
        if (response.status === 404) {
            throw new Error(`CodeChef user "${cleanUsername}" was not found.`);
        }
        html = response.data;
    } catch (scrapeErr) {
        if (scrapeErr.message && scrapeErr.message.includes("was not found")) {
            throw scrapeErr;
        }
        if (scrapeErr.response?.status === 404) {
            throw new Error(`CodeChef user "${cleanUsername}" was not found.`);
        }
        // Fallback to community API if direct scraping was rate limited or timed out
        try {
            const apiRes = await axios.get(
                `https://cp-rating-api.vercel.app/codechef/${encodeURIComponent(cleanUsername)}`,
                { timeout: 8000 }
            );
            fallbackData = apiRes.data;
            if (!fallbackData || (!fallbackData.rating && !fallbackData.globalRank && (!fallbackData.contests || fallbackData.contests.length === 0))) {
                throw new Error(`CodeChef user "${cleanUsername}" was not found.`);
            }
        } catch (apiErr) {
            if (apiErr.message && apiErr.message.includes("was not found")) {
                throw apiErr;
            }
            throw scrapeErr;
        }
    }

    let rating = 0;
    let maxRating = 0;
    let stars = "1★";
    let globalRank = null;
    let countryRank = null;
    let totalSolved = 0;

    if (html && typeof html === "string") {
        const hasProfile =
            html.includes("user-details-container") ||
            html.includes("rating-data-section") ||
            /CodeChef User Profile/i.test(html);

        if (!hasProfile || html.includes("Could not find user") || html.includes("User not found")) {
            throw new Error(`CodeChef user "${cleanUsername}" was not found.`);
        }

        // Current Rating
        const ratingMatch = html.match(/<div class="rating-number">\s*([0-9]+)\s*<\/div>/i);
        if (ratingMatch) rating = parseInt(ratingMatch[1], 10);

        // Highest Rating
        const highestMatch = html.match(/\(Highest Rating\s*([0-9]+)\)/i);
        maxRating = highestMatch ? parseInt(highestMatch[1], 10) : rating;

        // Stars
        const starDiv = html.match(/<div class="rating-star">([\s\S]*?)<\/div>/i);
        if (starDiv) {
            const starCount = (starDiv[1].match(/&#9733;|★/g) || []).length;
            if (starCount > 0) stars = `${starCount}★`;
            const textMatch = starDiv[1].match(/([1-7]★)/);
            if (textMatch) stars = textMatch[1];
        }

        // Global Rank
        const globalRankMatch = html.match(/<a href="\/ratings\/all"><strong>([0-9,]+)<\/strong><\/a>/i) ||
                                html.match(/Global Rank[\s\S]*?<strong>([0-9,]+)<\/strong>/i);
        if (globalRankMatch) globalRank = parseInt(globalRankMatch[1].replace(/,/g, ""), 10);

        // Country Rank
        const countryRankMatch = html.match(/<a href="\/ratings\/all\?filterBy=Country[^"]*"><strong>([0-9,]+)<\/strong><\/a>/i) ||
                                 html.match(/Country Rank[\s\S]*?<strong>([0-9,]+)<\/strong>/i);
        if (countryRankMatch) countryRank = parseInt(countryRankMatch[1].replace(/,/g, ""), 10);

        // Total Problems Solved
        const solvedMatch = html.match(/Total Problems Solved:\s*([0-9,]+)/i) ||
                            html.match(/<h3>\s*Total Problems Solved:\s*([0-9,]+)\s*<\/h3>/i) ||
                            html.match(/Problems Solved[\s\S]*?<h3>\s*([0-9,]+)\s*<\/h3>/i);
        if (solvedMatch) totalSolved = parseInt(solvedMatch[1].replace(/,/g, ""), 10);
    } else if (fallbackData) {
        rating = parseInt(fallbackData.rating, 10) || 0;
        maxRating = rating;
        if (fallbackData.stars) stars = `${fallbackData.stars}★`;
        if (fallbackData.globalRank) globalRank = parseInt(fallbackData.globalRank, 10) || null;
        if (fallbackData.countryRank) countryRank = parseInt(fallbackData.countryRank, 10) || null;
        if (fallbackData.problemsSolved != null) {
            totalSolved = parseInt(fallbackData.problemsSolved, 10) || 0;
        } else if (fallbackData.participation != null) {
            totalSolved = parseInt(fallbackData.participation, 10) || 0;
        }
    }

    const { easySolved, mediumSolved, hardSolved, codechefPoints } =
        calculateDifficultyAndPoints(totalSolved, rating, stars);

    return {
        codechefUsername: cleanUsername,
        rating,
        maxRating,
        stars,
        globalRank,
        countryRank,
        totalSolved,
        easySolved,
        mediumSolved,
        hardSolved,
        codechefPoints
    };
};

module.exports = {
    validateCodeChefUser,
    getCodeChefUserData,
    calculateDifficultyAndPoints
};
