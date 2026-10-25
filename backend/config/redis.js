const Redis = require("ioredis");

let redisClient = null;

const getRedisClient = () => {
    if (redisClient) {
        return redisClient;
    }

    const redisUrl = process.env.REDIS_URL;
    if (!redisUrl) {
        return null;
    }

    try {
        redisClient = new Redis(redisUrl, {
            maxRetriesPerRequest: 1,
            connectTimeout: 5000,
            retryStrategy(times) {
                if (times > 5) {
                    console.warn("[Redis] Max connection retry attempts reached. Backing off.");
                    return null;
                }
                return Math.min(times * 1000, 3000);
            },
            lazyConnect: false,
        });

        redisClient.on("connect", () => {
            console.log("[Redis] Connected to Redis successfully.");
        });

        redisClient.on("error", (err) => {
            console.warn("[Redis] Connection warning:", err.message);
        });

        return redisClient;
    } catch (err) {
        console.error("[Redis] Initialization error:", err.message);
        return null;
    }
};

module.exports = { getRedisClient };
