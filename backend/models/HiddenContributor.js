const mongoose = require("mongoose");

// GitHub account IDs survive username changes.
const schema = new mongoose.Schema({
    _id: Number,
    login: { type: String, required: true },
    hiddenBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    hiddenAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("HiddenContributor", schema);
