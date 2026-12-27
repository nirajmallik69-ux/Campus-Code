const { getRedisClient } = require("../config/redis");

// In-memory registry of in-flight asynchronous database queries.
// Prevents cache stampede / thundering herd by coalescing concurrent misses.
const inflightQueries = new Map();

// Incremented on cache invalidation to prevent in-flight queries from writing stale data
let cacheGeneration = 0;
const ADMIN_STATS_KEY = "admin:overview:stats";

// Keep just one small summary per process on installations without Redis.
let localStats = null;
const clearAdminStats = async () => {
    cacheGeneration++;
    inflightQueries.delete(ADMIN_STATS_KEY);
    localStats = null;
    await deleteCache(ADMIN_STATS_KEY);
};

// Safely fetch a cached JSON value from Redis.
// Returns null if Redis is not configured, down, or on key miss.
const getCache = async (key) => {
    if (key === ADMIN_STATS_KEY && !process.env.REDIS_URL) {
        return localStats?.until > Date.now() ? localStats.value : null;
    }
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

// Safely set a cached JSON value with a TTL in seconds (default 60s).
const setCache = async (key, value, ttlSeconds = 60) => {
    if (key === ADMIN_STATS_KEY && !process.env.REDIS_URL) {
        localStats = { value, until: Date.now() + ttlSeconds * 1000 };
        return;
    }
    try {
        const client = getRedisClient();
        if (!client || client.status === "end" || client.status === "close") return;

        await client.set(key, JSON.stringify(value), "EX", ttlSeconds);
    } catch (err) {
        // Non-blocking fail-safe
    }
};

// Delete a specific key.
const deleteCache = async (key) => {
    try {
        const client = getRedisClient();
        if (!client || client.status === "end" || client.status === "close") return;

        await client.del(key);
    } catch (err) {
        // Non-blocking fail-safe
    }
};

// Fetch or compute with request coalescing (Singleflight).
// 1. Checks Redis cache. If hit -> returns immediately.
// 2. If an identical query is ALREADY running right now, attaches to that exact promise.
// 3. Otherwise, executes fetchFn(), saves to Redis with TTL, and answers all waiting requests.
//
// Guarantees MongoDB never sees more than 1 simultaneous query per leaderboard key.
const fetchWithCoalescing = async (cacheKey, fetchFn, ttlSeconds = 60) => {
    // 1. Try cache first
    const cached = await getCache(cacheKey);
    if (cached) {
        return cached;
    }

    // 2. Coalesce: if an identical query is already in-flight, await it
    if (inflightQueries.has(cacheKey)) {
        return await inflightQueries.get(cacheKey);
    }

    // 3. Initiate single in-flight query with generation tracking
    const generation = cacheGeneration;
    const promise = (async () => {
        try {
            const data = await fetchFn();
            // Only populate Redis if cache was NOT invalidated while query was executing
            if (data != null && generation === cacheGeneration) {
                await setCache(cacheKey, data, ttlSeconds);
            }
            return data;
        } finally {
            // Safely delete only if the in-flight reference is still this exact promise
            if (inflightQueries.get(cacheKey) === promise) {
                inflightQueries.delete(cacheKey);
            }
        }
    })();

    inflightQueries.set(cacheKey, promise);
    return await promise;
};

// Invalidate all leaderboard cache entries across campus and year views.
// Called immediately whenever user ranks or stats are updated.
const clearLeaderboardCache = async () => {
    inflightQueries.clear();
    await clearAdminStats();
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
    ADMIN_STATS_KEY,
    clearAdminStats,
    getCache,
    setCache,
    deleteCache,
    fetchWithCoalescing,
    clearLeaderboardCache
};
