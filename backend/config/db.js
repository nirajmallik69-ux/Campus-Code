const mongoose = require("mongoose");

const syncUserIndexes = async () => {
    try {
        const db = mongoose.connection.db;
        const collections = await db.listCollections({ name: "users" }).toArray();
        if (collections.length === 0) return;

        const usersCollection = db.collection("users");

        // 1. Remove literal nulls and empty strings for optional unique fields so MongoDB never treats null/"" as a duplicate key
        await usersCollection.updateMany({ sicId: { $in: [null, ""] } }, { $unset: { sicId: "" } });
        await usersCollection.updateMany({ leetcodeUsername: { $in: [null, ""] } }, { $unset: { leetcodeUsername: "" } });
        await usersCollection.updateMany({ codeforcesUsername: { $in: [null, ""] } }, { $unset: { codeforcesUsername: "" } });
        await usersCollection.updateMany({ hackerrankUsername: { $in: [null, ""] } }, { $unset: { hackerrankUsername: "" } });
        await usersCollection.updateMany({ codechefUsername: { $in: [null, ""] } }, { $unset: { codechefUsername: "" } });
        await usersCollection.updateMany({ geeksforgeeksUsername: { $in: [null, ""] } }, { $unset: { geeksforgeeksUsername: "" } });

        // 2. Inspect existing indexes
        const existingIndexes = await usersCollection.indexes();

        for (const idx of existingIndexes) {
            // Drop obsolete sicId index if it does not have partialFilterExpression for strings
            if (idx.name === "sicId_1") {
                const isPartialString = idx.partialFilterExpression &&
                    idx.partialFilterExpression.sicId &&
                    idx.partialFilterExpression.sicId.$type === "string";

                if (!isPartialString) {
                    console.log(`[db] Dropping obsolete ${idx.name} index to replace with partialFilterExpression...`);
                    await usersCollection.dropIndex("sicId_1");
                }
            }

            // Drop obsolete leetcodeUsername index if it does not have partialFilterExpression for strings
            if (idx.name === "leetcodeUsername_1") {
                const isPartialString = idx.partialFilterExpression &&
                    idx.partialFilterExpression.leetcodeUsername &&
                    idx.partialFilterExpression.leetcodeUsername.$type === "string";

                if (!isPartialString) {
                    console.log(`[db] Dropping obsolete ${idx.name} index to replace with partialFilterExpression...`);
                    await usersCollection.dropIndex("leetcodeUsername_1");
                }
            }

            // Drop obsolete codeforcesUsername index if needed
            if (idx.name === "codeforcesUsername_1") {
                const isPartialString = idx.partialFilterExpression &&
                    idx.partialFilterExpression.codeforcesUsername &&
                    idx.partialFilterExpression.codeforcesUsername.$type === "string";

                if (!isPartialString) {
                    console.log(`[db] Dropping obsolete ${idx.name} index to replace with partialFilterExpression...`);
                    await usersCollection.dropIndex("codeforcesUsername_1");
                }
            }

            // Drop obsolete hackerrankUsername index if needed
            if (idx.name === "hackerrankUsername_1") {
                const isPartialString = idx.partialFilterExpression &&
                    idx.partialFilterExpression.hackerrankUsername &&
                    idx.partialFilterExpression.hackerrankUsername.$type === "string";

                if (!isPartialString) {
                    console.log(`[db] Dropping obsolete ${idx.name} index to replace with partialFilterExpression...`);
                    await usersCollection.dropIndex("hackerrankUsername_1");
                }
            }

            // Drop obsolete codechefUsername index if needed
            if (idx.name === "codechefUsername_1") {
                const isPartialString = idx.partialFilterExpression &&
                    idx.partialFilterExpression.codechefUsername &&
                    idx.partialFilterExpression.codechefUsername.$type === "string";

                if (!isPartialString) {
                    console.log(`[db] Dropping obsolete ${idx.name} index to replace with partialFilterExpression...`);
                    await usersCollection.dropIndex("codechefUsername_1");
                }
            }

            // Drop obsolete geeksforgeeksUsername index if needed
            if (idx.name === "geeksforgeeksUsername_1") {
                const isPartialString = idx.partialFilterExpression &&
                    idx.partialFilterExpression.geeksforgeeksUsername &&
                    idx.partialFilterExpression.geeksforgeeksUsername.$type === "string";

                if (!isPartialString) {
                    console.log(`[db] Dropping obsolete ${idx.name} index to replace with partialFilterExpression...`);
                    await usersCollection.dropIndex("geeksforgeeksUsername_1");
                }
            }
        }

        // 3. Ensure partial unique indexes exist
        await usersCollection.createIndex(
            { sicId: 1 },
            {
                unique: true,
                partialFilterExpression: { sicId: { $type: "string" } },
                background: true
            }
        );

        await usersCollection.createIndex(
            { leetcodeUsername: 1 },
            {
                unique: true,
                partialFilterExpression: { leetcodeUsername: { $type: "string" } },
                background: true
            }
        );

        await usersCollection.createIndex(
            { codeforcesUsername: 1 },
            {
                unique: true,
                partialFilterExpression: { codeforcesUsername: { $type: "string" } },
                background: true
            }
        );

        await usersCollection.createIndex(
            { hackerrankUsername: 1 },
            {
                unique: true,
                partialFilterExpression: { hackerrankUsername: { $type: "string" } },
                background: true
            }
        );

        await usersCollection.createIndex(
            { codechefUsername: 1 },
            {
                unique: true,
                partialFilterExpression: { codechefUsername: { $type: "string" } },
                background: true
            }
        );

        await usersCollection.createIndex(
            { geeksforgeeksUsername: 1 },
            {
                unique: true,
                partialFilterExpression: { geeksforgeeksUsername: { $type: "string" } },
                background: true
            }
        );

        console.log("[db] User collection indexes verified and synchronized.");
    } catch (error) {
        console.error("[db] Index verification notice:", error.message);
    }
};

const syncAuditLogIndexes = async () => {
    try {
        const db = mongoose.connection.db;
        const collections = await db.listCollections({ name: "auditlogs" }).toArray();
        if (collections.length === 0) return;

        const auditLogs = db.collection("auditlogs");
        const existingIndexes = await auditLogs.indexes();

        // 30 days in seconds: 30 * 24 * 60 * 60 = 2,592,000s
        const TTL_SECONDS = 30 * 24 * 60 * 60;

        for (const idx of existingIndexes) {
            // Drop existing createdAt index if it lacks TTL or has a different expiration
            if (idx.name === "createdAt_1" && idx.expireAfterSeconds !== TTL_SECONDS) {
                console.log(`[db] Dropping obsolete ${idx.name} index to apply 30-day TTL...`);
                await auditLogs.dropIndex("createdAt_1");
            }
        }

        // Create or ensure 30-day TTL index
        await auditLogs.createIndex(
            { createdAt: 1 },
            {
                expireAfterSeconds: TTL_SECONDS,
                background: true
            }
        );
        console.log("[db] AuditLog 30-day TTL index verified.");
    } catch (error) {
        console.error("[db] AuditLog index verification notice:", error.message);
    }
};

const cleanupAnnouncementsCollection = async () => {
    try {
        const db = mongoose.connection.db;
        const collections = await db.listCollections({ name: "announcements" }).toArray();
        if (collections.length > 0) {
            console.log("[db] Dropping announcements collection from database...");
            await db.collection("announcements").drop();
            console.log("[db] announcements collection dropped successfully.");
        }

        // Also purge any announcement-related audit logs
        const auditLogs = db.collection("auditlogs");
        await auditLogs.deleteMany({
            $or: [
                { targetType: "Announcement" },
                { action: { $regex: /announcement/i } }
            ]
        });
        console.log("[db] announcement audit logs cleaned up.");
    } catch (error) {
        // Safe continuation if collection is already dropped
    }
};

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        await syncUserIndexes();
        await syncAuditLogIndexes();
        await cleanupAnnouncementsCollection();

        // Non-blocking safe backfill for existing registered students
        try {
            const User = require("../models/User");
            await User.updateMany(
                { $or: [{ branch: { $exists: false } }, { branch: null }, { branch: "" }] },
                { $set: { branch: "Computer Science and Engineering" } }
            );

            // Do not fabricate consent timestamps for legacy accounts that have not explicitly accepted terms
        } catch (migrationErr) {
            console.warn("[db] Startup migration notice:", migrationErr.message);
        }
        console.log("MongoDB Connected Successfully");
    } catch (error) {
        console.error("Database Connection Failed", error);
        process.exit(1);
    }
};

module.exports = connectDB;
