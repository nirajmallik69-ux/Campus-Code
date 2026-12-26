const express = require("express");
const multer = require("multer");

const router = express.Router();

const User = require("../models/User");
const LeetCodeStats = require("../models/LeetCodeStats");
const CodeforcesStats = require("../models/CodeforcesStats");
const HackerRankStats = require("../models/HackerRankStats");
const CodeChefStats = require("../models/CodeChefStats");
const GeeksforGeeksStats = require("../models/GeeksforGeeksStats");

const asyncHandler = require("../middleware/asyncHandler");
const cloudinary = require("../config/cloudinary");
const upload = require("../middleware/upload");
const authenticateToken = require("../middleware/authMiddleware");
const { getCampusRank, getYearRank, refreshAllCampusRanks } = require("../services/rankService");
const {
    syncStudentStats,
    syncStudentCodeforcesStats,
    syncStudentHackerRankStats,
    syncStudentCodeChefStats,
    syncStudentGeeksforGeeksStats,
    syncStudentAllPlatforms
} = require("../services/syncService");
const { getCloudinaryPublicId, permanentlyDeleteStudent } = require("../services/accountService");
const AuditLog = require("../models/AuditLog");


// ======================================================
// UPDATE PROFILE PICTURE
// PATCH /api/students/:sicId/profile-picture
// ======================================================

router.patch(
    "/:sicId/profile-picture",

    authenticateToken,

    (req, res, next) => {

        upload.single("profilePicture")(req, res, (err) => {

            if (err instanceof multer.MulterError) {

                if (err.code === "LIMIT_FILE_SIZE") {
                    return res.status(400).json({
                        message:
                            "Profile picture must be 500 KB or smaller."
                    });
                }

                return res.status(400).json({
                    message: "File upload failed."
                });
            }

            if (err) {
                return res.status(400).json({
                    message: err.message
                });
            }

            next();
        });
    },

    asyncHandler(async (req, res) => {

        const { sicId } = req.params;


        // Check if an image was uploaded
        if (!req.file) {
            return res.status(400).json({
                message: "Profile picture is required."
            });
        }


        // Find the student
        const user = await User.findOne({
            sicId: sicId.toUpperCase()
        });


        if (!user) {
            return res.status(404).json({
                message: "Student not found."
            });
        }


        // Make sure the logged-in student
        // is updating their own profile picture
        if (
            user._id.toString() !==
            req.user.userId.toString()
        ) {
            return res.status(403).json({
                message:
                    "You can only update your own profile picture."
            });
        }


        // Remember the old Cloudinary image
        const oldPublicId = getCloudinaryPublicId(user);


        // Upload new image to Cloudinary
        const result = await new Promise(
            (resolve, reject) => {

                const uploadStream =
                    cloudinary.uploader.upload_stream(
                        {
                            folder:
                                "campus-code/profile-pictures",

                            transformation: [
                                {
                                    width: 400,
                                    height: 400,
                                    crop: "fill",
                                    gravity: "face"
                                }
                            ]
                        },

                        (error, result) => {

                            if (error) {
                                reject(error);
                            } else {
                                resolve(result);
                            }

                        }
                    );

                uploadStream.end(req.file.buffer);
            }
        );


        // Save new Cloudinary data in MongoDB
        user.profilePicture =
            result.secure_url;

        user.profilePicturePublicId =
            result.public_id;

        await user.save();


        // Delete old image from Cloudinary to preserve free-tier storage
        if (
            oldPublicId &&
            oldPublicId !== result.public_id
        ) {
            try {
                await cloudinary.uploader.destroy(
                    oldPublicId,
                    { invalidate: true }
                );
                console.log(`[Cloudinary] Old profile picture destroyed: ${oldPublicId}`);
            } catch (err) {
                console.error(`[Cloudinary] Failed to delete previous image (${oldPublicId}):`, err.message);
            }
        }


        return res.json({
            message:
                "Profile picture updated successfully.",

            profilePicture:
                user.profilePicture
        });
    })
);


// ======================================================
// GET LOGGED-IN STUDENT DASHBOARD DATA
// GET /api/students/me
// ======================================================

router.get(
    "/me",

    authenticateToken,

    asyncHandler(async (req, res) => {

        // Find logged-in student
        const user = await User.findById(
            req.user.userId
        ).select("-__v");


        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        // Find stats for all platforms
        let [lcStats, cfStats, hrStats, ccStats, gfgStats] = await Promise.all([
            LeetCodeStats.findOne({ userId: user._id }).select("-__v"),
            CodeforcesStats.findOne({ userId: user._id }).select("-__v"),
            HackerRankStats.findOne({ userId: user._id }).select("-__v"),
            CodeChefStats.findOne({ userId: user._id }).select("-__v"),
            GeeksforGeeksStats.findOne({ userId: user._id }).select("-__v")
        ]);

        const syncContext = { force: true, userId: user._id, actorType: "system", actorName: "Auto Sync", syncType: "auto" };

        // If handles are set but stats doc does not exist yet or never synced, create and sync (skip if already marked failed)
        if (user.leetcodeUsername && !lcStats) {
            lcStats = await LeetCodeStats.create({ userId: user._id, leetcodeUsername: user.leetcodeUsername });
            await syncStudentStats(lcStats, syncContext).catch(() => {});
        } else if (lcStats && !lcStats.lastUpdated && lcStats.lastSyncStatus !== "failed") {
            await syncStudentStats(lcStats, syncContext).catch(() => {});
        }

        if (user.codeforcesUsername && !cfStats) {
            cfStats = await CodeforcesStats.create({ userId: user._id, codeforcesUsername: user.codeforcesUsername });
            await syncStudentCodeforcesStats(cfStats, syncContext).catch(() => {});
        } else if (cfStats && !cfStats.lastUpdated && cfStats.lastSyncStatus !== "failed") {
            await syncStudentCodeforcesStats(cfStats, syncContext).catch(() => {});
        }

        if (user.hackerrankUsername && !hrStats) {
            hrStats = await HackerRankStats.create({ userId: user._id, hackerrankUsername: user.hackerrankUsername });
            await syncStudentHackerRankStats(hrStats, syncContext).catch(() => {});
        } else if (hrStats && !hrStats.lastUpdated && hrStats.lastSyncStatus !== "failed") {
            await syncStudentHackerRankStats(hrStats, syncContext).catch(() => {});
        }

        if (user.codechefUsername && !ccStats) {
            ccStats = await CodeChefStats.create({ userId: user._id, codechefUsername: user.codechefUsername });
            await syncStudentCodeChefStats(ccStats, syncContext).catch(() => {});
        } else if (ccStats && !ccStats.lastUpdated && ccStats.lastSyncStatus !== "failed") {
            await syncStudentCodeChefStats(ccStats, syncContext).catch(() => {});
        }

        if (user.geeksforgeeksUsername && !gfgStats) {
            gfgStats = await GeeksforGeeksStats.create({ userId: user._id, geeksforgeeksUsername: user.geeksforgeeksUsername });
            await syncStudentGeeksforGeeksStats(gfgStats, syncContext).catch(() => {});
        } else if (gfgStats && !gfgStats.lastUpdated && gfgStats.lastSyncStatus !== "failed") {
            await syncStudentGeeksforGeeksStats(gfgStats, syncContext).catch(() => {});
        }

        const lcPoints = lcStats?.leetcodePoints || 0;
        const cfPoints = cfStats?.codeforcesPoints || 0;
        const hrPoints = hrStats?.hackerrankPoints || 0;
        const ccPoints = ccStats?.codechefPoints || 0;
        const gfgPoints = gfgStats?.geeksforgeeksPoints || 0;
        const totalPoints = lcPoints + cfPoints + hrPoints + ccPoints + gfgPoints;
        const totalSolved = (lcStats?.totalSolved || 0) + (cfStats?.totalSolved || 0) + (hrStats?.totalSolved || 0) + (ccStats?.totalSolved || 0) + (gfgStats?.totalSolved || 0);

        // Fetch any active sync failures logged for this student
        const activeFailures = await AuditLog.find({
            action: "sync_failed",
            targetId: user._id
        }).select("details").lean();

        const syncFailures = activeFailures.map((log) => ({
            platform: log.details?.platform,
            platformLabel: log.details?.platformLabel || log.details?.platform,
            username: log.details?.username,
            error: log.details?.error || "Sync failed",
            lastAttemptAt: log.details?.lastAttemptAt || log.createdAt
        }));

        // Dashboard ranks using composite points
        const [campusRank, yearRank] = await Promise.all([
            getCampusRank(null, user),
            getYearRank(null, user)
        ]);

        return res.json({
            user: {
                name: user.name,
                email: user.email,
                sicId: user.sicId,
                year: user.year,
                branch: user.branch || "Computer Science and Engineering",
                whatsappNumber: user.whatsappNumber,
                leetcodeUsername: user.leetcodeUsername,
                codeforcesUsername: user.codeforcesUsername,
                hackerrankUsername: user.hackerrankUsername,
                codechefUsername: user.codechefUsername,
                geeksforgeeksUsername: user.geeksforgeeksUsername,
                profilePicture: user.profilePicture,
                role: user.role
            },
            totalPoints,
            totalSolved,
            points: totalPoints,
            syncFailures,
            ranking: {
                campusRank,
                yearRank
            },
            leetcode: lcStats ? {
                totalSolved: lcStats.totalSolved,
                easySolved: lcStats.easySolved,
                mediumSolved: lcStats.mediumSolved,
                hardSolved: lcStats.hardSolved,
                points: lcStats.leetcodePoints,
                leetcodeRank: lcStats.leetcodeRank,
                lastUpdated: lcStats.lastUpdated
            } : null,
            codeforces: cfStats ? {
                totalSolved: cfStats.totalSolved,
                easySolved: cfStats.easySolved,
                mediumSolved: cfStats.mediumSolved,
                hardSolved: cfStats.hardSolved,
                points: cfStats.codeforcesPoints,
                rating: cfStats.rating,
                maxRating: cfStats.maxRating,
                rank: cfStats.rank,
                maxRank: cfStats.maxRank,
                lastUpdated: cfStats.lastUpdated
            } : null,
            hackerrank: hrStats ? {
                totalSolved: hrStats.totalSolved,
                easySolved: hrStats.easySolved,
                mediumSolved: hrStats.mediumSolved,
                hardSolved: hrStats.hardSolved,
                points: hrStats.hackerrankPoints,
                badgesCount: hrStats.badgesCount,
                starsCount: hrStats.starsCount,
                certificatesCount: hrStats.certificatesCount,
                lastUpdated: hrStats.lastUpdated
            } : null,
            codechef: ccStats ? {
                totalSolved: ccStats.totalSolved,
                easySolved: ccStats.easySolved,
                mediumSolved: ccStats.mediumSolved,
                hardSolved: ccStats.hardSolved,
                points: ccStats.codechefPoints,
                rating: ccStats.rating,
                maxRating: ccStats.maxRating,
                stars: ccStats.stars,
                globalRank: ccStats.globalRank,
                countryRank: ccStats.countryRank,
                lastUpdated: ccStats.lastUpdated
            } : null,
            geeksforgeeks: gfgStats ? {
                totalSolved: gfgStats.totalSolved,
                basicSolved: gfgStats.basicSolved,
                easySolved: gfgStats.easySolved,
                mediumSolved: gfgStats.mediumSolved,
                hardSolved: gfgStats.hardSolved,
                points: gfgStats.geeksforgeeksPoints,
                codingScore: gfgStats.codingScore,
                instituteRank: gfgStats.instituteRank,
                lastUpdated: gfgStats.lastUpdated
            } : null
        });
    })
);


// ======================================================
// GET CAMPUS CODE ADMINS (FOR LOGGED-IN USERS ONLY)
// GET /api/students/admins
// ======================================================
router.get(
    "/admins",
    authenticateToken,
    asyncHandler(async (req, res) => {
        const admins = await User.find({ role: "admin" })
            .select("name email whatsappNumber phone sicId branch year profilePicture")
            .sort({ createdAt: 1 })
            .lean();

        return res.json({
            count: admins.length,
            admins: admins.map((a) => ({
                id: a._id,
                name: a.name || "Campus Code Admin",
                email: a.email,
                whatsappNumber: a.whatsappNumber || a.phone || null,
                phone: a.whatsappNumber || a.phone || null,
                sicId: a.sicId || null,
                branch: a.branch || null,
                year: a.year || null,
                profilePicture: a.profilePicture || null
            }))
        });
    })
);


// ======================================================
// GET PUBLIC STUDENT PROFILE
// GET /api/students/:sicId
// ======================================================

const sendStudentProfile = asyncHandler(async (req, res) => {
        const { sicId } = req.params;

        // Find student
        const user = await User.findOne({
            sicId: sicId.toUpperCase()
        }).select("-__v");

        if (!user) {
            return res.status(404).json({
                message: "Student not found."
            });
        }

        // Find stats for all platforms
        let [lcStats, cfStats, hrStats, ccStats, gfgStats] = await Promise.all([
            LeetCodeStats.findOne({ userId: user._id }).select("-__v"),
            CodeforcesStats.findOne({ userId: user._id }).select("-__v"),
            HackerRankStats.findOne({ userId: user._id }).select("-__v"),
            CodeChefStats.findOne({ userId: user._id }).select("-__v"),
            GeeksforGeeksStats.findOne({ userId: user._id }).select("-__v")
        ]);

        // If handles are set but stats doc does not exist yet or never synced, create and sync (skip if already marked failed)
        if (user.leetcodeUsername && !lcStats) {
            lcStats = await LeetCodeStats.create({ userId: user._id, leetcodeUsername: user.leetcodeUsername });
            await syncStudentStats(lcStats, { force: true }).catch(() => {});
        } else if (lcStats && !lcStats.lastUpdated && lcStats.lastSyncStatus !== "failed") {
            await syncStudentStats(lcStats, { force: true }).catch(() => {});
        }

        if (user.codeforcesUsername && !cfStats) {
            cfStats = await CodeforcesStats.create({ userId: user._id, codeforcesUsername: user.codeforcesUsername });
            await syncStudentCodeforcesStats(cfStats, { force: true }).catch(() => {});
        } else if (cfStats && !cfStats.lastUpdated && cfStats.lastSyncStatus !== "failed") {
            await syncStudentCodeforcesStats(cfStats, { force: true }).catch(() => {});
        }

        if (user.hackerrankUsername && !hrStats) {
            hrStats = await HackerRankStats.create({ userId: user._id, hackerrankUsername: user.hackerrankUsername });
            await syncStudentHackerRankStats(hrStats, { force: true }).catch(() => {});
        } else if (hrStats && !hrStats.lastUpdated && hrStats.lastSyncStatus !== "failed") {
            await syncStudentHackerRankStats(hrStats, { force: true }).catch(() => {});
        }

        if (user.codechefUsername && !ccStats) {
            ccStats = await CodeChefStats.create({ userId: user._id, codechefUsername: user.codechefUsername });
            await syncStudentCodeChefStats(ccStats, { force: true }).catch(() => {});
        } else if (ccStats && !ccStats.lastUpdated && ccStats.lastSyncStatus !== "failed") {
            await syncStudentCodeChefStats(ccStats, { force: true }).catch(() => {});
        }

        if (user.geeksforgeeksUsername && !gfgStats) {
            gfgStats = await GeeksforGeeksStats.create({ userId: user._id, geeksforgeeksUsername: user.geeksforgeeksUsername });
            await syncStudentGeeksforGeeksStats(gfgStats, { force: true }).catch(() => {});
        } else if (gfgStats && !gfgStats.lastUpdated && gfgStats.lastSyncStatus !== "failed") {
            await syncStudentGeeksforGeeksStats(gfgStats, { force: true }).catch(() => {});
        }

        const lcPoints = lcStats?.leetcodePoints || 0;
        const cfPoints = cfStats?.codeforcesPoints || 0;
        const hrPoints = hrStats?.hackerrankPoints || 0;
        const ccPoints = ccStats?.codechefPoints || 0;
        const gfgPoints = gfgStats?.geeksforgeeksPoints || 0;
        const totalPoints = lcPoints + cfPoints + hrPoints + ccPoints + gfgPoints;
        const totalSolved = (lcStats?.totalSolved || 0) + (cfStats?.totalSolved || 0) + (hrStats?.totalSolved || 0) + (ccStats?.totalSolved || 0) + (gfgStats?.totalSolved || 0);

        const [campusRank, yearRank] = await Promise.all([
            getCampusRank(null, user),
            getYearRank(null, user)
        ]);

        return res.json({
            name: user.name,
            sicId: user.sicId,
            year: user.year,
            branch: user.branch || "Computer Science and Engineering",
            profilePicture: user.profilePicture,
            leetcodeUsername: user.leetcodeUsername,
            codeforcesUsername: user.codeforcesUsername,
            hackerrankUsername: user.hackerrankUsername,
            codechefUsername: user.codechefUsername,
            geeksforgeeksUsername: user.geeksforgeeksUsername,
            totalPoints,
            totalSolved,
            points: totalPoints, // Backwards-compatible
            ranking: {
                campusRank,
                yearRank,
                leetcodeRank: lcStats?.leetcodeRank || null
            },
            leetcode: lcStats ? {
                totalSolved: lcStats.totalSolved,
                easySolved: lcStats.easySolved,
                mediumSolved: lcStats.mediumSolved,
                hardSolved: lcStats.hardSolved,
                points: lcStats.leetcodePoints,
                leetcodeRank: lcStats.leetcodeRank,
                lastUpdated: lcStats.lastUpdated
            } : null,
            codeforces: cfStats ? {
                totalSolved: cfStats.totalSolved,
                easySolved: cfStats.easySolved,
                mediumSolved: cfStats.mediumSolved,
                hardSolved: cfStats.hardSolved,
                points: cfStats.codeforcesPoints,
                rating: cfStats.rating,
                maxRating: cfStats.maxRating,
                rank: cfStats.rank,
                maxRank: cfStats.maxRank,
                lastUpdated: cfStats.lastUpdated
            } : null,
            hackerrank: hrStats ? {
                totalSolved: hrStats.totalSolved,
                easySolved: hrStats.easySolved,
                mediumSolved: hrStats.mediumSolved,
                hardSolved: hrStats.hardSolved,
                points: hrStats.hackerrankPoints,
                badgesCount: hrStats.badgesCount,
                ranking: hrStats.ranking,
                lastUpdated: hrStats.lastUpdated
            } : null,
            codechef: ccStats ? {
                totalSolved: ccStats.totalSolved,
                easySolved: ccStats.easySolved,
                mediumSolved: ccStats.mediumSolved,
                hardSolved: ccStats.hardSolved,
                points: ccStats.codechefPoints,
                rating: ccStats.rating,
                maxRating: ccStats.maxRating,
                stars: ccStats.stars,
                globalRank: ccStats.globalRank,
                countryRank: ccStats.countryRank,
                lastUpdated: ccStats.lastUpdated
            } : null,
            geeksforgeeks: gfgStats ? {
                totalSolved: gfgStats.totalSolved,
                basicSolved: gfgStats.basicSolved,
                easySolved: gfgStats.easySolved,
                mediumSolved: gfgStats.mediumSolved,
                hardSolved: gfgStats.hardSolved,
                points: gfgStats.geeksforgeeksPoints,
                codingScore: gfgStats.codingScore,
                instituteRank: gfgStats.instituteRank,
                lastUpdated: gfgStats.lastUpdated
            } : null
        });
    });

router.get("/:sicId", sendStudentProfile);

router.get(
    "/compare/:sicId",
    authenticateToken,
    asyncHandler(async (req, res, next) => {
        const viewer = await User.findById(req.user.userId).select("sicId").lean();
        if (!viewer) return res.status(401).json({ message: "Please sign in again." });
        if (!viewer.sicId) {
            return res.status(403).json({ message: "Complete your profile before comparing students." });
        }
        res.set("Cache-Control", "private, no-store");
        next();
    }),
    sendStudentProfile
);

// ======================================================
// POST /api/students/me/sync
// Allows the logged-in student to sync their stats on demand
// ======================================================
router.post(
    "/me/sync",
    authenticateToken,
    asyncHandler(async (req, res) => {
        const user = await User.findById(req.user.userId);
        if (!user) {
            return res.status(404).json({ message: "Student not found." });
        }

        if (user.role !== "admin") {
            return res.status(403).json({
                message: "Manual sync is disabled for students. Stats sync automatically every 2 hours."
            });
        }

        if (!user.leetcodeUsername && !user.codeforcesUsername && !user.hackerrankUsername && !user.codechefUsername && !user.geeksforgeeksUsername) {
            return res.status(400).json({ message: "Please link at least one coding handle first." });
        }

        // Sync all connected platforms
        const syncResults = await syncStudentAllPlatforms(user._id, {
            force: true,
            actorType: user.role === "admin" ? "admin" : "student",
            actorId: user._id,
            actorName: user.name || "Student",
            syncType: "manual"
        });
        await refreshAllCampusRanks().catch((e) => console.error("[Self Sync] Ranking refresh error:", e.message));
        const failures = syncResults.filter((r) => r && r.status === "failed");

        // Retrieve fresh stats
        const [lcStats, cfStats, hrStats, ccStats, gfgStats] = await Promise.all([
            LeetCodeStats.findOne({ userId: user._id }),
            CodeforcesStats.findOne({ userId: user._id }),
            HackerRankStats.findOne({ userId: user._id }),
            CodeChefStats.findOne({ userId: user._id }),
            GeeksforGeeksStats.findOne({ userId: user._id })
        ]);

        const lcPoints = lcStats?.leetcodePoints || 0;
        const cfPoints = cfStats?.codeforcesPoints || 0;
        const hrPoints = hrStats?.hackerrankPoints || 0;
        const ccPoints = ccStats?.codechefPoints || 0;
        const gfgPoints = gfgStats?.geeksforgeeksPoints || 0;
        const totalPoints = lcPoints + cfPoints + hrPoints + ccPoints + gfgPoints;
        const totalSolved = (lcStats?.totalSolved || 0) + (cfStats?.totalSolved || 0) + (hrStats?.totalSolved || 0) + (ccStats?.totalSolved || 0) + (gfgStats?.totalSolved || 0);

        const [campusRank, yearRank] = await Promise.all([
            getCampusRank(null, user),
            getYearRank(null, user)
        ]);

        return res.json({
            message: failures.length > 0 ? "Synced with some errors." : "Synced successfully!",
            failures,
            user: {
                name: user.name,
                email: user.email,
                sicId: user.sicId,
                year: user.year,
                branch: user.branch || "Computer Science and Engineering",
                whatsappNumber: user.whatsappNumber,
                profilePicture: user.profilePicture,
                role: user.role,
                leetcodeUsername: user.leetcodeUsername,
                codeforcesUsername: user.codeforcesUsername,
                hackerrankUsername: user.hackerrankUsername,
                codechefUsername: user.codechefUsername,
                geeksforgeeksUsername: user.geeksforgeeksUsername
            },
            totalPoints,
            totalSolved,
            points: totalPoints,
            leetcode: lcStats ? {
                totalSolved: lcStats.totalSolved,
                easySolved: lcStats.easySolved,
                mediumSolved: lcStats.mediumSolved,
                hardSolved: lcStats.hardSolved,
                points: lcStats.leetcodePoints,
                leetcodeRank: lcStats.leetcodeRank,
                lastUpdated: lcStats.lastUpdated
            } : null,
            codeforces: cfStats ? {
                totalSolved: cfStats.totalSolved,
                easySolved: cfStats.easySolved,
                mediumSolved: cfStats.mediumSolved,
                hardSolved: cfStats.hardSolved,
                points: cfStats.codeforcesPoints,
                rating: cfStats.rating,
                maxRating: cfStats.maxRating,
                rank: cfStats.rank,
                maxRank: cfStats.maxRank,
                lastUpdated: cfStats.lastUpdated
            } : null,
            hackerrank: hrStats ? {
                totalSolved: hrStats.totalSolved,
                easySolved: hrStats.easySolved,
                mediumSolved: hrStats.mediumSolved,
                hardSolved: hrStats.hardSolved,
                points: hrStats.hackerrankPoints,
                badgesCount: hrStats.badgesCount,
                ranking: hrStats.ranking,
                lastUpdated: hrStats.lastUpdated
            } : null,
            codechef: ccStats ? {
                totalSolved: ccStats.totalSolved,
                easySolved: ccStats.easySolved,
                mediumSolved: ccStats.mediumSolved,
                hardSolved: ccStats.hardSolved,
                points: ccStats.codechefPoints,
                rating: ccStats.rating,
                maxRating: ccStats.maxRating,
                stars: ccStats.stars,
                globalRank: ccStats.globalRank,
                countryRank: ccStats.countryRank,
                lastUpdated: ccStats.lastUpdated
            } : null,
            geeksforgeeks: gfgStats ? {
                totalSolved: gfgStats.totalSolved,
                basicSolved: gfgStats.basicSolved,
                easySolved: gfgStats.easySolved,
                mediumSolved: gfgStats.mediumSolved,
                hardSolved: gfgStats.hardSolved,
                points: gfgStats.geeksforgeeksPoints,
                codingScore: gfgStats.codingScore,
                instituteRank: gfgStats.instituteRank,
                lastUpdated: gfgStats.lastUpdated
            } : null,
            ranking: {
                campusRank,
                yearRank
            }
        });
    })
);

// ======================================================
// DELETE LOGGED-IN STUDENT ACCOUNT
// DELETE /api/students/me
// Permanently removes the student's account, profile
// picture from Cloudinary, all platform stats, tokens, and OTPs.
// ======================================================
router.delete(
    "/me",
    authenticateToken,
    asyncHandler(async (req, res) => {
        const user = await User.findById(req.user.userId);
        if (!user) {
            return res.status(404).json({ message: "Student not found." });
        }

        if (user.role === "admin") {
            const adminCount = await User.countDocuments({ role: "admin" });
            if (adminCount <= 1) {
                return res.status(400).json({
                    message: "Cannot delete the sole administrator account. Promote another admin first."
                });
            }
        }

        const userDetails = {
            name: user.name || "Unknown",
            phone: user.whatsappNumber || null,
            whatsappNumber: user.whatsappNumber || null,
            email: user.email,
            sicId: user.sicId,
            year: user.year,
            branch: user.branch,
            totalPoints: user.totalPoints || 0,
            campusRank: user.campusRank || null,
            handles: {
                leetcode: user.leetcodeUsername || null,
                codeforces: user.codeforcesUsername || null,
                hackerrank: user.hackerrankUsername || null,
                codechef: user.codechefUsername || null,
                geeksforgeeks: user.geeksforgeeksUsername || null
            },
            deletedAt: new Date(),
            deletedBy: "Student (Self-deletion)"
        };

        await permanentlyDeleteStudent(user);

        // Record audit log for tracking
        try {
            await AuditLog.create({
                actorType: "student",
                actorId: user._id,
                actorName: user.name || user.email,
                action: "self_delete_account",
                targetType: "User",
                targetId: user._id,
                details: userDetails
            });
        } catch (auditErr) {
            console.error("Failed to create audit log for account deletion:", auditErr.message);
        }

        return res.json({
            message: "Account and all associated data permanently deleted successfully."
        });
    })
);

module.exports = router;