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
        await usersCollection.updateMany({ codechefUsername: null }, { $unset: { codechefUsername: "" } });
        await usersCollection.updateMany({ geeksforgeeksUsername: null }, { $unset: { geeksforgeeksUsername: "" } });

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

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        await syncUserIndexes();

        // Non-blocking safe backfill for existing registered students
        try {
            const User = require("../models/User");
            await User.updateMany(
                { $or: [{ branch: { $exists: false } }, { branch: null }, { branch: "" }] },
                { $set: { branch: "Computer Science and Engineering" } }
            );

            const studentsWithoutTerms = await User.find({
                sicId: { $exists: true, $ne: null },
                $or: [{ termsAcceptedAt: { $exists: false } }, { termsAcceptedAt: null }]
            }).select("_id createdAt");

            if (studentsWithoutTerms.length > 0) {
                const bulkOps = studentsWithoutTerms.map((s) => ({
                    updateOne: {
                        filter: { _id: s._id },
                        update: { $set: { termsAcceptedAt: s.createdAt || new Date() } }
                    }
                }));
                await User.bulkWrite(bulkOps);
            }
        } catch (migrationErr) {
            console.warn("[db] Startup migration notice:", migrationErr.message);
        }
    } catch (error) {
        console.error("MongoDB connection failed:", error.message);
        process.exit(1);
    }
};

module.exports = connectDB;