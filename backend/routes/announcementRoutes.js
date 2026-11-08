const express = require("express");
const router = express.Router();
const Announcement = require("../models/Announcement");
const AuditLog = require("../models/AuditLog");
const authMiddleware = require("../middleware/authMiddleware");
const requireAdmin = require("../middleware/requireAdmin");
const asyncHandler = require("../middleware/asyncHandler");

// ======================================================
// 1. PUBLIC: GET /api/announcements
// Returns active banners and recent announcements for students
// ======================================================
router.get(
    "/",
    asyncHandler(async (req, res) => {
        // Safe in-flight pruning of any announcement past 30 days of its expiry
        Announcement.pruneExpired().catch(() => {});

        const now = new Date();

        // Banners: All active, non-expired pinned announcements sorted newest first
        const banners = await Announcement.find({
            isActive: true,
            isPinnedBanner: true,
            expiresAt: { $gt: now }
        })
            .sort({ createdAt: -1 })
            .lean();

        // Student List: All active announcements within the 30-day window
        const list = await Announcement.find({
            isActive: true,
            $or: [
                { expiresAt: { $gt: now } },
                { hardDeleteAt: { $gt: now } }
            ]
        })
            .sort({ isPinnedBanner: -1, createdAt: -1 })
            .limit(30)
            .lean();

        const announcements = list.map((item) => ({
            ...item,
            isExpired: new Date(item.expiresAt) <= now
        }));

        const cleanBanners = banners.map((b) => ({ ...b, isExpired: false }));

        res.json({
            banner: cleanBanners.length > 0 ? cleanBanners[0] : null,
            banners: cleanBanners,
            announcements
        });
    })
);

// ======================================================
// 2. ADMIN: GET /api/announcements/admin
// Lists all announcements for the admin management table
// ======================================================
router.get(
    "/admin",
    authMiddleware,
    requireAdmin,
    asyncHandler(async (req, res) => {
        const now = new Date();
        const list = await Announcement.find({})
            .sort({ createdAt: -1 })
            .lean();

        const announcements = list.map((item) => ({
            ...item,
            isExpired: new Date(item.expiresAt) <= now
        }));

        res.json({ announcements });
    })
);

// ======================================================
// 3. ADMIN: POST /api/announcements
// Create a new broadcast announcement
// ======================================================
router.post(
    "/",
    authMiddleware,
    requireAdmin,
    asyncHandler(async (req, res) => {
        const { title, message, category, linkUrl, linkText, isPinnedBanner, expiresAt } = req.body;

        if (!title || !title.trim()) {
            return res.status(400).json({ message: "Announcement title is required." });
        }
        if (!message || !message.trim()) {
            return res.status(400).json({ message: "Announcement message is required." });
        }

        if (!expiresAt) {
            return res.status(400).json({ message: "Announcement expiry date and time is required." });
        }

        const parsedExpiry = new Date(expiresAt);
        if (Number.isNaN(parsedExpiry.getTime())) {
            return res.status(400).json({ message: "Invalid expiry date format." });
        }

        if (parsedExpiry.getTime() <= Date.now()) {
            return res.status(400).json({ message: "Announcement expiry date and time must be set in the future." });
        }

        const hardDeleteAt = new Date(parsedExpiry.getTime() + 30 * 24 * 60 * 60 * 1000);

        const announcement = await Announcement.create({
            title: title.trim(),
            message: message.trim(),
            category: ["general", "contest", "important", "celebration"].includes(category)
                ? category
                : "general",
            linkUrl: linkUrl && typeof linkUrl === "string" ? linkUrl.trim() : null,
            linkText: linkText && typeof linkText === "string" ? linkText.trim() : null,
            isPinnedBanner: Boolean(isPinnedBanner),
            isActive: true,
            expiresAt: parsedExpiry,
            hardDeleteAt,
            createdBy: req.user._id,
            createdByName: req.user.name || "Admin"
        });

        // Record in AuditLog
        await AuditLog.create({
            actorType: "admin",
            actorId: req.user._id,
            actorName: req.user.name || "Admin",
            action: "create_announcement",
            targetType: "Announcement",
            targetId: announcement._id,
            details: {
                title: announcement.title,
                category: announcement.category,
                expiresAt: announcement.expiresAt,
                isPinnedBanner: announcement.isPinnedBanner
            }
        }).catch((e) => console.error("[AuditLog] Failed to record announcement creation:", e.message));

        res.status(201).json({
            message: "Announcement posted successfully.",
            announcement
        });
    })
);

// ======================================================
// 4. ADMIN: PUT /api/announcements/:id
// Update an existing announcement
// ======================================================
router.put(
    "/:id",
    authMiddleware,
    requireAdmin,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { title, message, category, linkUrl, linkText, isPinnedBanner, isActive, expiresAt } = req.body;

        const announcement = await Announcement.findById(id);
        if (!announcement) {
            return res.status(404).json({ message: "Announcement not found." });
        }

        if (title !== undefined) announcement.title = String(title).trim();
        if (message !== undefined) announcement.message = String(message).trim();
        if (category && ["general", "contest", "important", "celebration"].includes(category)) {
            announcement.category = category;
        }
        if (linkUrl !== undefined) announcement.linkUrl = linkUrl ? String(linkUrl).trim() : null;
        if (linkText !== undefined) announcement.linkText = linkText ? String(linkText).trim() : null;
        if (isPinnedBanner !== undefined) announcement.isPinnedBanner = Boolean(isPinnedBanner);
        if (isActive !== undefined) announcement.isActive = Boolean(isActive);

        if (expiresAt !== undefined) {
            const parsed = new Date(expiresAt);
            if (Number.isNaN(parsed.getTime())) {
                return res.status(400).json({ message: "Invalid expiry date format." });
            }
            if (parsed.getTime() <= Date.now()) {
                return res.status(400).json({ message: "Announcement expiry date and time must be set in the future." });
            }
            announcement.expiresAt = parsed;
            announcement.hardDeleteAt = new Date(parsed.getTime() + 30 * 24 * 60 * 60 * 1000);
        }

        await announcement.save();

        // Audit log
        await AuditLog.create({
            actorType: "admin",
            actorId: req.user._id,
            actorName: req.user.name || "Admin",
            action: "edit_announcement",
            targetType: "Announcement",
            targetId: announcement._id,
            details: {
                title: announcement.title,
                isActive: announcement.isActive,
                expiresAt: announcement.expiresAt
            }
        }).catch(() => {});

        res.json({
            message: "Announcement updated successfully.",
            announcement
        });
    })
);

// ======================================================
// 5. ADMIN: PATCH /api/announcements/:id/toggle
// Quickly toggle active state
// ======================================================
router.patch(
    "/:id/toggle",
    authMiddleware,
    requireAdmin,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const announcement = await Announcement.findById(id);
        if (!announcement) {
            return res.status(404).json({ message: "Announcement not found." });
        }

        announcement.isActive = !announcement.isActive;
        await announcement.save();

        await AuditLog.create({
            actorType: "admin",
            actorId: req.user._id,
            actorName: req.user.name || "Admin",
            action: announcement.isActive ? "activate_announcement" : "deactivate_announcement",
            targetType: "Announcement",
            targetId: id,
            details: {
                title: announcement.title,
                isActive: announcement.isActive,
                adminName: req.user.name || "Admin"
            }
        }).catch(() => {});

        res.json({
            message: `Announcement ${announcement.isActive ? "activated" : "deactivated"}.`,
            isActive: announcement.isActive
        });
    })
);

// ======================================================
// 6. ADMIN: DELETE /api/announcements/:id
// Hard delete an announcement immediately
// ======================================================
router.delete(
    "/:id",
    authMiddleware,
    requireAdmin,
    asyncHandler(async (req, res) => {
        const { id } = req.params;
        const announcement = await Announcement.findByIdAndDelete(id);
        if (!announcement) {
            return res.status(404).json({ message: "Announcement not found." });
        }

        await AuditLog.create({
            actorType: "admin",
            actorId: req.user._id,
            actorName: req.user.name || "Admin",
            action: "delete_announcement",
            targetType: "Announcement",
            targetId: id,
            details: {
                title: announcement.title,
                adminName: req.user.name || "Admin"
            }
        }).catch(() => {});

        res.json({ message: "Announcement deleted permanently." });
    })
);

module.exports = router;
