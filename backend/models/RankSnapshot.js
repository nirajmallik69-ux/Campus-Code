const mongoose = require("mongoose");

const schema = new mongoose.Schema({
    _id: String,
    userId: { type: mongoose.Schema.Types.ObjectId, required: true },
    day: { type: String, required: true },
    year: Number,
    campusRank: Number,
    yearRank: Number,
    totalPoints: Number
}, { versionKey: false });

schema.index({ userId: 1, day: 1 });
module.exports = mongoose.model("RankSnapshot", schema);
