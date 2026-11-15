const mongoose = require("mongoose");

const aiUsageSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        date: {
            type: String, // Format: YYYY-MM-DD in Asia/Kolkata
            required: true,
            index: true
        },
        count: {
            type: Number,
            default: 0,
            min: 0
        },
        lastUsedAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        timestamps: true
    }
);

// Compound unique index to guarantee one usage counter per student per calendar day
aiUsageSchema.index({ userId: 1, date: 1 }, { unique: true });

// TTL index to automatically purge records older than 14 days to keep DB tiny
aiUsageSchema.index({ createdAt: 1 }, { expireAfterSeconds: 14 * 24 * 60 * 60 });

const AiUsage = mongoose.model("AiUsage", aiUsageSchema);

module.exports = AiUsage;
