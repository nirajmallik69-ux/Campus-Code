const mongoose = require("mongoose");

const syncUserIndexes = async () => {
    try {
        const db = mongoose.connection.db;
        const collections = await db.listCollections({ name: "users" }).toArray();
        if (collections.length === 0) return;

        const usersCollection = db.collection("users");

        // 1. Remove literal nulls for optional unique fields so MongoDB never treats null as a duplicate key
        await usersCollection.updateMany({ sicId: null }, { $unset: { sicId: "" } });
        await usersCollection.updateMany({ leetcodeUsername: null }, { $unset: { leetcodeUsername: "" } });
        await usersCollection.updateMany({ codeforcesUsername: null }, { $unset: { codeforcesUsername: "" } });
        await usersCollection.updateMany({ hackerrankUsername: null }, { $unset: { hackerrankUsername: "" } });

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

        console.log("[db] User collection indexes verified and synchronized.");
    } catch (error) {
        console.error("[db] Index verification notice:", error.message);
    }
};

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        await syncUserIndexes();

        // Ensure all existing students have default branch set to "Computer Science and Engineering"
        const User = require("../models/User");
        await User.updateMany(
            { $or: [{ branch: { $exists: false } }, { branch: null }, { branch: "" }] },
            { $set: { branch: "Computer Science and Engineering" } }
        ).catch(() => {});

        // Backfill termsAcceptedAt for all existing registered students
        await User.updateMany(
            { 
                sicId: { $exists: true, $ne: null },
                $or: [{ termsAcceptedAt: { $exists: false } }, { termsAcceptedAt: null }] 
            },
            [{ $set: { termsAcceptedAt: { $ifNull: ["$createdAt", new Date()] } } }]
        ).catch(async () => {
            const users = await User.find({
                sicId: { $exists: true, $ne: null },
                $or: [{ termsAcceptedAt: { $exists: false } }, { termsAcceptedAt: null }]
            });
            for (const u of users) {
                u.termsAcceptedAt = u.createdAt || new Date();
                await u.save().catch(() => {});
            }
        });
    } catch (error) {
        console.error("MongoDB connection failed:", error.message);
        process.exit(1);
    }
};

module.exports = connectDB;