const { getRedisClient } = require("../config/redis");

/**
 * Safely fetch a cached JSON value from Redis.
 * Returns null if Redis is not configured, down, or on key miss.
 */
const getCache = async (key) => {
    try {
        const client = getRedisClient();
        if (!client || client.status === "end" || client.status === "close") return null;

        const data = await client.get(key);
        if (!data) return null;

        return JSON.parse(data);
    } catch (err) {
        // Fail-safe: fall back to MongoDB seamlessly
        return null;
    }
};

/**
 * Safely set a cached JSON value with a TTL in seconds (default 60s).
 */
const setCache = async (key, value, ttlSeconds = 60) => {
    try {
        const client = getRedisClient();
        if (!client || client.status === "end" || client.status === "close") return;

        await client.set(key, JSON.stringify(value), "EX", ttlSeconds);
    } catch (err) {
        // Non-blocking fail-safe
    }
};

/**
 * Delete a specific key.
 */
const deleteCache = async (key) => {
    try {
        const client = getRedisClient();
        if (!client || client.status === "end" || client.status === "close") return;

        await client.del(key);
    } catch (err) {
        // Non-blocking fail-safe
    }
};

/**
 * Invalidate all leaderboard cache entries across campus and year views.
 * Called immediately whenever user ranks or stats are updated.
 */
const clearLeaderboardCache = async () => {
    try {
        const client = getRedisClient();
        if (!client || client.status === "end" || client.status === "close") return;

        const keys = await client.keys("leaderboard:*");
        if (keys && keys.length > 0) {
            await client.del(...keys);
            console.log(`[Cache] Invalidated ${keys.length} leaderboard cache entries.`);
        }
    } catch (err) {
        console.warn("[Cache] Failed to invalidate leaderboard cache:", err.message);
    }
};

module.exports = {
    getCache,
    setCache,
    deleteCache,
    clearLeaderboardCache
};
