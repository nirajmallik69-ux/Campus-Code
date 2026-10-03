const mongoose = require("mongoose");

const userActivitySchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        date: {
            type: String, // "YYYY-MM-DD"
            required: true,
            index: true
        },
        pointsGained: {
            type: Number,
            default: 0,
            min: 0
        },
        problemsSolved: {
            type: Number,
            default: 0,
            min: 0
        }
    },
    {
        timestamps: true
    }
);

// Compound unique index ensuring one activity record per student per date
userActivitySchema.index({ userId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("UserActivity", userActivitySchema);
