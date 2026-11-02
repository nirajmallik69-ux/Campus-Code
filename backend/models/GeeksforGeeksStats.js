const mongoose = require("mongoose");

const geeksforgeeksStatsSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
            index: true
        },

        geeksforgeeksUsername: {
            type: String,
            required: true,
            trim: true
        },

        totalSolved: {
            type: Number,
            default: 0,
            min: 0
        },

        basicSolved: {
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

        // Campus Code scoring: Easy = 1 pt, Medium = 2 pts, Hard = 3 pts (No points for Basic/School)
        geeksforgeeksPoints: {
            type: Number,
            default: 0,
            min: 0,
            index: true
        },

        // Native GeeksforGeeks coding score from profile
        codingScore: {
            type: Number,
            default: 0,
            min: 0
        },

        instituteRank: {
            type: String,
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

geeksforgeeksStatsSchema.index({ geeksforgeeksPoints: -1, lastUpdated: -1 });

const GeeksforGeeksStats = mongoose.model("GeeksforGeeksStats", geeksforgeeksStatsSchema);

module.exports = GeeksforGeeksStats;
