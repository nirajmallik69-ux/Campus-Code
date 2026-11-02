const mongoose = require("mongoose");

const codeforcesStatsSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
            index: true
        },

        codeforcesUsername: {
            type: String,
            required: true,
            index: true,
            trim: true
        },

        rating: {
            type: Number,
            default: 0
        },

        maxRating: {
            type: Number,
            default: 0
        },

        rank: {
            type: String,
            default: "unrated"
        },

        maxRank: {
            type: String,
            default: "unrated"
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

        codeforcesPoints: {
            type: Number,
            default: 0,
            min: 0,
            index: true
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

const CodeforcesStats = mongoose.model("CodeforcesStats", codeforcesStatsSchema);

module.exports = CodeforcesStats;
