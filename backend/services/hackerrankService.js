const { extractCleanHandle, PLACEHOLDERS, RESERVED_URL_SEGMENTS } = require("../utils/handleUtils");

const HR_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    "Accept": "application/json"
};

/**
 * Validates whether a HackerRank handle exists.
 * Gracefully permits registration if HackerRank rate-limits, blocks cloud IPs, or times out.
 */
const validateHackerRankUser = async (username) => {
    if (!username || typeof username !== "string") return false;
    const cleanUsername = extractCleanHandle(username) || username.replace(/[@\s]/g, "").trim();
    if (!cleanUsername) return false;
    if (PLACEHOLDERS.has(cleanUsername.toLowerCase())) return false;
    if (RESERVED_URL_SEGMENTS.has(cleanUsername.toLowerCase())) return false;
    if (!/^[a-zA-Z0-9_-]+$/.test(cleanUsername)) return false;

    try {
        const u = encodeURIComponent(cleanUsername);
        const profileRes = await fetch(`https://www.hackerrank.com/rest/hackers/${u}`, {
            headers: HR_HEADERS,
            signal: AbortSignal.timeout(5000)
        });

        // 404 indicates user definitely does not exist on HackerRank
        if (profileRes.status === 404) {
            return false;
        }

        // 200 OK -> verify account is not deleted and username matches
        if (profileRes.ok) {
            const profileData = await profileRes.json().catch(() => null);
            if (profileData?.model?.deleted) {
                return false;
            }
            if (profileData?.model?.username && profileData.model.username.toLowerCase() === cleanUsername.toLowerCase()) {
                return true;
            }
        }

        // If HackerRank returned 403, 429, 5xx (WAF/Cloudflare rate limit or cloud IP challenge),
        // or unexpected response format: do NOT block student registration/profile update!
        // The handle format regex has already passed. Background sync will safely handle sync and stats.
        console.warn(`[HackerRank] validateHackerRankUser non-conclusive status ${profileRes.status} for "${cleanUsername}", accepting handle format.`);
        return true;
    } catch (err) {
        // Network timeout / DNS / connection error: do not block registration
        console.warn(`[HackerRank] validateHackerRankUser network error for "${cleanUsername}": ${err.message}, accepting handle format.`);
        return true;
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

    const u = encodeURIComponent(cleanUsername);

    // 0. Verify that the HackerRank profile actually exists and is active
    try {
        const verifyRes = await fetch(`https://www.hackerrank.com/rest/hackers/${u}`, {
            headers: HR_HEADERS,
            signal: AbortSignal.timeout(8000)
        });
        if (verifyRes.status === 404 || verifyRes.status === 400) {
            throw new Error(`HackerRank user "${cleanUsername}" was not found.`);
        }
        if (verifyRes.status === 403 || verifyRes.status === 429) {
            throw new Error(`HackerRank rate limit or Cloudflare challenge reached for "${cleanUsername}". Please try again later.`);
        }
        if (verifyRes.ok) {
            const profileData = await verifyRes.json().catch(() => null);
            if (profileData?.model?.deleted) {
                throw new Error(`HackerRank user "${cleanUsername}" has been deleted or deactivated.`);
            }
            if (
                profileData?.model?.username &&
                profileData.model.username.toLowerCase() !== cleanUsername.toLowerCase()
            ) {
                throw new Error(`HackerRank user "${cleanUsername}" was not found.`);
            }
        }
    } catch (err) {
        if (
            err.message &&
            (err.message.includes("was not found") ||
             err.message.includes("is invalid") ||
             err.message.includes("deleted") ||
             err.message.includes("reserved") ||
             err.message.includes("invalid handle format") ||
             err.message.includes("rate limit"))
        ) {
            throw err;
        }
        throw new Error(`Failed to contact HackerRank for "${cleanUsername}": ${err.message}`);
    }

    let totalSolved = 0;
    let easySolved = 0;
    let mediumSolved = 0;
    let hardSolved = 0;
    let ranking = null;
    let badgesCount = 0;
    let hasSubmissionHistory = false;

    // 1. Query Tashif stats service for problem solved counts & ranking
    try {
        const statsRes = await fetch(`https://hackerrank-stats.tashif.codes/${u}`, {
            signal: AbortSignal.timeout(8000)
        });
        if (statsRes.ok) {
            const d = await statsRes.json().catch(() => null);
            if (d && d.status === "success" && d.totalSolved !== undefined) {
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
        const bRes = await fetch(`https://www.hackerrank.com/rest/hackers/${u}/badges`, {
            headers: HR_HEADERS,
            signal: AbortSignal.timeout(8000)
        });
        if (bRes.ok) {
            const bData = await bRes.json().catch(() => null);
            const models = bData?.models || [];
            badgesCount = models.length;
            let badgeSolved = 0;
            for (const b of models) {
                badgeSolved += (b.solved || 0);
            }
            if (badgeSolved > totalSolved) {
                totalSolved = badgeSolved;
            }
        }
    } catch {}

    // 3. Query submission histories to detect activity
    try {
        const hRes = await fetch(`https://www.hackerrank.com/rest/hackers/${u}/submission_histories`, {
            headers: HR_HEADERS,
            signal: AbortSignal.timeout(8000)
        });
        if (hRes.ok) {
            const hData = await hRes.json().catch(() => null);
            if (hData && typeof hData === "object" && Object.keys(hData).length > 0) {
                hasSubmissionHistory = true;
                if (totalSolved === 0) {
                    totalSolved = Object.keys(hData).length;
                }
            }
        }
    } catch {}

    // 4. Query scores and ranking directly from HackerRank (ignore zero scores or bogus general-programming track rank 1)
    try {
        const sRes = await fetch(`https://www.hackerrank.com/rest/hackers/${u}/scores_elo`, {
            headers: HR_HEADERS,
            signal: AbortSignal.timeout(8000)
        });
        if (sRes.ok) {
            const sData = await sRes.json().catch(() => null);
            if (Array.isArray(sData)) {
                for (const item of sData) {
                    // Only accept real ranks on tracks with positive practice scores; skip track 26 general-programming dummy rank 1
                    if (item.practice?.rank && (item.practice.score || 0) > 0 && item.slug !== "general-programming") {
                        if (!ranking || item.practice.rank < ranking) {
                            ranking = item.practice.rank;
                        }
                    }
                }
            }
        }
    } catch {}

    // 5. Fallback: query recent challenges from HackerRank directly if totalSolved returned 0
    let hasChallenges = false;
    if (totalSolved === 0) {
        try {
            const rcRes = await fetch(`https://www.hackerrank.com/rest/hackers/${u}/recent_challenges?limit=50`, {
                headers: HR_HEADERS,
                signal: AbortSignal.timeout(8000)
            });
            if (rcRes.ok) {
                const rcData = await rcRes.json().catch(() => null);
                const challenges = rcData?.models || [];
                if (challenges.length > 0) {
                    hasChallenges = true;
                    const uniqueChallenges = new Set(challenges.map((c) => c.ch_slug || c.name));
                    totalSolved = uniqueChallenges.size;
                }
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
        badgesCount,
        starsCount: 0,
        ranking,
        hackerrankPoints
    };
};

module.exports = {
    validateHackerRankUser,
    getHackerRankUserData
};
