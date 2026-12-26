const mongoose = require("mongoose");
const LeetCodeStats = require("../models/LeetCodeStats");
const CodeforcesStats = require("../models/CodeforcesStats");
const HackerRankStats = require("../models/HackerRankStats");
const CodeChefStats = require("../models/CodeChefStats");
const GeeksforGeeksStats = require("../models/GeeksforGeeksStats");
const RefreshToken = require("../models/RefreshToken");
const RankSnapshot = require("../models/RankSnapshot");
const cloudinary = require("../config/cloudinary");

const OTP = require("../models/OTP");
const { refreshAllCampusRanks } = require("./rankService");

// Extracts a Cloudinary public_id from a user document or profile picture URL.
// Checks user.profilePicturePublicId first, and falls back to parsing
// user.profilePicture if it points to Cloudinary.
const getCloudinaryPublicId = (user) => {
    if (user?.profilePicturePublicId && typeof user.profilePicturePublicId === "string" && user.profilePicturePublicId.trim()) {
        return user.profilePicturePublicId.trim();
    }

    const url = user?.profilePicture;
    if (url && typeof url === "string" && url.includes("res.cloudinary.com")) {
        const cleanUrl = url.split(/[?#]/)[0];
        const match = cleanUrl.match(/\/upload\/(?:[a-z]_[a-zA-Z0-9_,-]+\/)*(?:v\d+\/)?(.+?)(?:\.[a-zA-Z0-9]+)?$/);
        if (match && match[1]) {
            return decodeURIComponent(match[1]);
        }
    }

    return null;
};

// Deletes a user's profile picture from Cloudinary if one exists.
// Uses invalidate: true to flush CDN caches.
// Handles errors gracefully so image cleanup failures do not prevent
// database records from being deleted.
const deleteCloudinaryProfilePicture = async (user) => {
    const publicId = getCloudinaryPublicId(user);
    if (!publicId) {
        return null;
    }

    try {
        console.log(`[Cloudinary] Deleting profile picture (${publicId}) for user ${user._id || user.email || "unknown"}...`);
        const result = await cloudinary.uploader.destroy(publicId, { resource_type: "image", invalidate: true });
        console.log(`[Cloudinary] Deletion result for (${publicId}):`, result?.result || result);
        return result;
    } catch (error) {
        console.error(`[Cloudinary] Failed to delete profile picture (${publicId}):`, error.message);
        return null;
    }
};

// Permanently removes a student: their user document, cached
// coding stats across all platforms, active sessions, OTPs, and Cloudinary profile picture.
//
// This is genuinely irreversible - used by:
//   1. Student's self-deletion on Dashboard (routes/studentRoutes.js)
//   2. Admin's explicit "Delete Account" button (routes/adminRoutes.js)
//   3. Automatic year-progression job (services/yearProgressionService.js)
const permanentlyDeleteStudent = async (userOrId) => {
    let user = userOrId;
    if (!user) return;

    const User = require("../models/User");
    if (typeof user === "string" || user instanceof mongoose.Types.ObjectId) {
        user = await User.findById(userOrId);
        if (!user) return;
    }

    // 1. Delete profile picture from Cloudinary if it exists (protects Cloudinary free-tier quota)
    await deleteCloudinaryProfilePicture(user);

    // 2. Permanently clean up all associated records in MongoDB
    const userEmail = (user.email && typeof user.email === "string") ? user.email.toLowerCase().trim() : null;

    const deleteOperations = [
        LeetCodeStats.deleteMany({
            $or: [
                { userId: user._id },
                ...(user.leetcodeUsername ? [{ leetcodeUsername: user.leetcodeUsername }] : [])
            ]
        }),
        CodeforcesStats.deleteMany({
            $or: [
                { userId: user._id },
                ...(user.codeforcesUsername ? [{ codeforcesUsername: user.codeforcesUsername }] : [])
            ]
        }),
        HackerRankStats.deleteMany({
            $or: [
                { userId: user._id },
                ...(user.hackerrankUsername ? [{ hackerrankUsername: user.hackerrankUsername }] : [])
            ]
        }),
        CodeChefStats.deleteMany({
            $or: [
                { userId: user._id },
                ...(user.codechefUsername ? [{ codechefUsername: user.codechefUsername }] : [])
            ]
        }),
        GeeksforGeeksStats.deleteMany({
            $or: [
                { userId: user._id },
                ...(user.geeksforgeeksUsername ? [{ geeksforgeeksUsername: user.geeksforgeeksUsername }] : [])
            ]
        }),
        RefreshToken.deleteMany({ userId: user._id }),
        RankSnapshot.deleteMany({ userId: user._id }),
        User.deleteOne({ _id: user._id })
    ];

    if (userEmail) {
        deleteOperations.push(OTP.deleteMany({ email: userEmail }));
    }

    await Promise.all(deleteOperations);

    // Refresh precomputed campus and year ranks so deleted positions close cleanly with zero gaps
    await refreshAllCampusRanks().catch((e) => console.error("[Delete] Ranking refresh error:", e.message));
};

module.exports = {
    permanentlyDeleteStudent,
    deleteCloudinaryProfilePicture,
    getCloudinaryPublicId
};
