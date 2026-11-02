const mongoose = require("mongoose");

const hackerRankStatsSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
            index: true
        },

        hackerrankUsername: {
            type: String,
            required: true,
            index: true,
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

        badgesCount: {
            type: Number,
            default: 0
        },

        ranking: {
            type: Number,
            default: null
        },

        hackerrankPoints: {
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

const HackerRankStats = mongoose.model("HackerRankStats", hackerRankStatsSchema);

module.exports = HackerRankStats;
