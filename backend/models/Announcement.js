const mongoose = require("mongoose");

/*
    Announcement model for broadcast alerts, contest notifications,
    and campus news.

    Retention & Expiry Policy:
    1. Active & Banner Visibility: Governed by `expiresAt` (set by admin).
       Once Date.now() >= expiresAt, the announcement immediately stops appearing
       in the top banner and is marked as expired.
    2. Free Tier Protection: Hard-deleted permanently from MongoDB 30 days after
       its `expiresAt` date using a native MongoDB TTL index on `hardDeleteAt`.
*/
const announcementSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, "Title is required."],
            trim: true,
            maxlength: [150, "Title must be 150 characters or fewer."]
        },

        message: {
            type: String,
            required: [true, "Message is required."],
            trim: true,
            maxlength: [1500, "Message must be 1500 characters or fewer."]
        },

        category: {
            type: String,
            enum: ["general", "contest", "important", "celebration"],
            default: "general"
        },

        linkUrl: {
            type: String,
            trim: true,
            default: null
        },

        linkText: {
            type: String,
            trim: true,
            default: null
        },

        // If true, shows as the prominent dismissible banner at the top of the site
        isPinnedBanner: {
            type: Boolean,
            default: false
        },

        isActive: {
            type: Boolean,
            default: true,
            index: true
        },

        // Set by admin: after this timestamp, banner disappears and notice is marked expired
        expiresAt: {
            type: Date,
            required: true,
            default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // Default 7 days
            index: true
        },

        // Native MongoDB TTL index: MongoDB automatically purges documents when Date.now() >= hardDeleteAt
        hardDeleteAt: {
            type: Date,
            index: { expires: 0 }
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        createdByName: {
            type: String,
            default: "Admin"
        },

        createdAt: {
            type: Date,
            default: Date.now,
            index: true
        }
    }
);

// Pre-save hook to ensure hardDeleteAt is strictly 30 days past expiresAt
announcementSchema.pre("save", function (next) {
    if (!this.expiresAt) {
        this.expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    }
    this.hardDeleteAt = new Date(this.expiresAt.getTime() + 30 * 24 * 60 * 60 * 1000);
    if (typeof next === "function") next();
});

// Explicit background prune helper
announcementSchema.statics.pruneExpired = async function () {
    try {
        const now = new Date();
        await this.deleteMany({ hardDeleteAt: { $lte: now } });
    } catch (err) {
        console.error("[Announcement] Failed to prune expired announcements:", err.message);
    }
};

module.exports = mongoose.model("Announcement", announcementSchema);
