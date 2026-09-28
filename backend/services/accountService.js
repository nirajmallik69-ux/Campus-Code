const mongoose = require("mongoose");
const LeetCodeStats = require("../models/LeetCodeStats");
const CodeforcesStats = require("../models/CodeforcesStats");
const HackerRankStats = require("../models/HackerRankStats");
const CodeChefStats = require("../models/CodeChefStats");
const RefreshToken = require("../models/RefreshToken");
const cloudinary = require("../config/cloudinary");

/**
 * Extracts a Cloudinary public_id from a user document or profile picture URL.
 * Checks user.profilePicturePublicId first, and falls back to parsing
 * user.profilePicture if it points to Cloudinary.
 */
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

/**
 * Deletes a user's profile picture from Cloudinary if one exists.
 * Uses invalidate: true to flush CDN caches.
 * Handles errors gracefully so image cleanup failures do not prevent
 * database records from being deleted.
 */
const deleteCloudinaryProfilePicture = async (user) => {
    const publicId = getCloudinaryPublicId(user);
    if (!publicId) {
        return null;
    }

    try {
        console.log(`[Cloudinary] Deleting profile picture (${publicId}) for user ${user._id || user.email || "unknown"}...`);
        const result = await cloudinary.uploader.destroy(publicId, { invalidate: true });
        console.log(`[Cloudinary] Deletion result for (${publicId}):`, result?.result || result);
        return result;
    } catch (error) {
        console.error(`[Cloudinary] Failed to delete profile picture (${publicId}):`, error.message);
        return null;
    }
};

/*
    Permanently removes a student: their user document, cached
    coding stats across all platforms, active sessions, and Cloudinary profile picture.

    This is genuinely irreversible - used by the admin's explicit
    "Delete Account" button (routes/adminRoutes.js) and by the
    automatic year-progression job that removes 4th-years one year
    after they became 4th-years (services/yearProgressionService.js).

    Both callers write an AuditLog entry (see models/AuditLog.js)
    with the student's name/SIC ID/email before deleting, so there's
    at least a record of who was removed and when even though the
    account itself is gone for good - deliberately chosen over
    keeping deleted accounts around "just in case," since running on
    free-tier storage means every kept document has a real,
    ongoing cost.
*/
const permanentlyDeleteStudent = async (userOrId) => {
    let user = userOrId;
    if (!user) return;

    if (typeof user === "string" || user instanceof mongoose.Types.ObjectId) {
        const User = require("../models/User");
        user = await User.findById(userOrId);
        if (!user) return;
    }

    // 1. Delete profile picture from Cloudinary if it exists (protects Cloudinary free-tier quota)
    await deleteCloudinaryProfilePicture(user);

    // 2. Permanently clean up all associated records in MongoDB
    await Promise.all([
        LeetCodeStats.deleteOne({ userId: user._id }),
        CodeforcesStats.deleteOne({ userId: user._id }),
        HackerRankStats.deleteOne({ userId: user._id }),
        CodeChefStats.deleteOne({ userId: user._id }),
        RefreshToken.deleteMany({ userId: user._id }),
        user.deleteOne()
    ]);
};

module.exports = {
    permanentlyDeleteStudent,
    deleteCloudinaryProfilePicture,
    getCloudinaryPublicId
};
