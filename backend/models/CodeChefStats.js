const mongoose = require("mongoose");

const codechefStatsSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
            index: true
        },

        codechefUsername: {
            type: String,
            required: true,
            trim: true
        },

        totalSolved: {
            type: Number,
            default: 0,
            min: 0
        },

        easySolved: {
            type: Number,
            default: 0,
            min: 0
        },

        mediumSolved: {
            type: Number,
            default: 0,
            min: 0
        },

        hardSolved: {
            type: Number,
            default: 0,
            min: 0
        },

        codechefPoints: {
            type: Number,
            default: 0,
            min: 0,
            index: true
        },

        rating: {
            type: Number,
            default: 0,
            min: 0
        },

        maxRating: {
            type: Number,
            default: 0,
            min: 0
        },

        stars: {
            type: String,
            default: "1★"
        },

        globalRank: {
            type: Number,
            default: null
        },

        countryRank: {
            type: Number,
            default: null
        },

        lastUpdated: {
            type: Date,
            default: null,
            index: true
        },

        lastSyncStatus: {
            type: String,
            enum: ["synced", "failed", "pending"],
            default: "pending",
            index: true
        },

        lastSyncError: {
            type: String,
            default: null
        }
    }
);

codechefStatsSchema.index({ codechefPoints: -1, lastUpdated: -1 });

const CodeChefStats = mongoose.model("CodeChefStats", codechefStatsSchema);

module.exports = CodeChefStats;
