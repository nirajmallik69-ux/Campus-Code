const mongoose = require("mongoose");

/*
    Records every admin action that changes data (edit student,
    delete student, sync-all), plus automated system actions (the
    yearly year-progression job). Read-only from the API's
    perspective - nothing ever updates or deletes an existing entry.

    This exists for accountability at scale: once more than one
    admin has access, "who changed this student's year, and when"
    needs an answer that doesn't rely on someone remembering.
*/
const auditLogSchema = new mongoose.Schema(
    {
        actorType: {
            type: String,
            enum: ["admin", "system", "student"],
            required: true
        },

        // Populated for actorType "admin" - null for automated
        // system actions like the year-progression job.
        actorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        actorName: {
            type: String,
            default: "System"
        },

        action: {
            type: String,
            required: true
        },

        targetType: {
            type: String,
            default: null
        },

        targetId: {
            type: mongoose.Schema.Types.ObjectId,
            default: null
        },

        // Free-form details specific to the action (e.g. which
        // fields changed, sync summary counts, etc.)
        details: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        },

        createdAt: {
            type: Date,
            default: Date.now,
            index: true
        }
    }
);

// Hard limit: keeps general activity logs at max 50 entries, while preserving
// active "sync_failed" logs so broken handles remain visible until explicitly resolved.
auditLogSchema.statics.pruneOldLogs = async function (maxKeep = 50) {
    try {
        // Prune general activity logs (everything except active sync failures)
        const generalLogsToKeep = await this.find({ action: { $ne: "sync_failed" } })
            .sort({ createdAt: -1 })
            .limit(maxKeep)
            .select("_id");

        if (generalLogsToKeep.length >= maxKeep) {
            const keepIds = generalLogsToKeep.map((doc) => doc._id);
            await this.deleteMany({
                action: { $ne: "sync_failed" },
                _id: { $nin: keepIds }
            });
        }

        // Bounded ceiling for sync failures to prevent storage leakage
        const syncFailuresToKeep = await this.find({ action: "sync_failed" })
            .sort({ createdAt: -1 })
            .limit(200)
            .select("_id");

        if (syncFailuresToKeep.length >= 200) {
            const keepFailIds = syncFailuresToKeep.map((doc) => doc._id);
            await this.deleteMany({
                action: "sync_failed",
                _id: { $nin: keepFailIds }
            });
        }
    } catch (err) {
        console.error("[AuditLog] Failed to prune audit logs:", err.message);
    }
};

// Automatically prune on every new log creation
auditLogSchema.post("save", function () {
    this.constructor.pruneOldLogs(50).catch(() => {});
});

module.exports = mongoose.model("AuditLog", auditLogSchema);
