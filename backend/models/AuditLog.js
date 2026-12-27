const mongoose = require("mongoose");

// Records every admin action that changes data (edit student,
// delete student, sync-all), plus automated system actions (the
// yearly year-progression job). Read-only from the API's
// perspective - nothing ever updates or deletes an existing entry.
//
// Retention Policy:
// Preserves any 'n' number of records within a 30-day window.
// Records older than 30 days are automatically deleted via MongoDB
// TTL index.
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
            // Native MongoDB TTL index: documents expire and auto-delete 30 days after creation
            expires: 30 * 24 * 60 * 60 // 30 days in seconds (2,592,000s)
        }
    }
);

module.exports = mongoose.model("AuditLog", auditLogSchema);
