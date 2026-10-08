const User = require("../models/User");
const AuditLog = require("../models/AuditLog");
const SystemSetting = require("../models/SystemSetting");
const { permanentlyDeleteStudent } = require("./accountService");
const { refreshAllCampusRanks } = require("./rankService");

// Cutoffs requested for academic year progression:
// 1. Account created within the past 2 months (60 days) -> DO NOT CHANGE YEAR
// 2. Year updated/changed within the past 2-3 months (90 days) -> DO NOT CHANGE YEAR
const RECENT_REGISTRATION_DAYS = Number(process.env.YEAR_PROGRESSION_REGISTRATION_DAYS) || 60;
const RECENT_YEAR_UPDATE_DAYS = Number(process.env.YEAR_PROGRESSION_UPDATE_DAYS) || 90;

const getISTDate = () => {
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    return new Date(Date.now() + istOffsetMs);
};

/*
    Checks if today is on or after August 10th of the current academic year,
    and has not already run for this academic year.
*/
const isAugustProgressionDue = async () => {
    const istNow = getISTDate();
    const currentYear = istNow.getUTCFullYear();
    const currentMonth = istNow.getUTCMonth(); // 7 = August (0-indexed)
    const currentDay = istNow.getUTCDate();

    // Must be August (month 7) on or after August 10th
    if (currentMonth !== 7 || currentDay < 10) {
        return false;
    }

    const setting = await SystemSetting.findOne({ key: "lastAcademicYearProgressed" });
    if (setting && Number(setting.value) >= currentYear) {
        return false;
    }

    return true;
};

/*
    Runs academic year student progression:
    - Automatically triggered on August 10 every year (start of the odd semester).
    - Can also be explicitly triggered by an admin ({ force: true }).
    - Exclusions:
      * Students created within the past 2 months (60 days) are skipped.
      * Students whose year was changed/updated within the past 2-3 months (90 days) are skipped.
    - All other students:
      * Year 1-3 students advance to Year + 1.
      * Year 4 students graduate and are permanently deleted.
*/
const runYearProgression = async ({ force = false } = {}) => {
    const istNow = getISTDate();
    const currentYear = istNow.getUTCFullYear();

    if (!force) {
        const isDue = await isAugustProgressionDue();
        if (!isDue) {
            return {
                promoted: 0,
                removed: 0,
                skipped: true,
                reason: "Academic session progression only triggers on August 10 once per year."
            };
        }
    }

    const now = new Date();
    const createdCutoff = new Date(now.getTime() - RECENT_REGISTRATION_DAYS * 24 * 60 * 60 * 1000);
    const yearUpdatedCutoff = new Date(now.getTime() - RECENT_YEAR_UPDATE_DAYS * 24 * 60 * 60 * 1000);

    // Eligible student filter:
    // 1. Account created at least 2 months ago (createdAt <= createdCutoff)
    // 2. Year not updated in the last 2-3 months (yearUpdatedAt == null or yearUpdatedAt <= yearUpdatedCutoff)
    const eligibleFilter = {
        role: "student",
        createdAt: { $lte: createdCutoff },
        $or: [
            { yearUpdatedAt: null },
            { yearUpdatedAt: { $lte: yearUpdatedCutoff } }
        ]
    };

    // ---- Promote Year 1-3 students ----
    const promotable = await User.find({
        ...eligibleFilter,
        year: { $gte: 1, $lt: 4 }
    });

    let promoted = 0;

    for (const user of promotable) {
        const fromYear = user.year;
        user.year += 1;
        user.yearUpdatedAt = new Date();

        try {
            await user.save();
            promoted += 1;

            await AuditLog.create({
                actorType: "system",
                actorName: "System",
                action: "year_promoted",
                targetType: "User",
                targetId: user._id,
                details: {
                    name: user.name,
                    sicId: user.sicId,
                    fromYear,
                    toYear: user.year
                }
            });
        } catch (error) {
            console.error(`[year-progression] Failed to promote ${user.sicId || user._id}:`, error.message);
        }
    }

    // ---- Graduate (permanently delete) Year 4 students ----
    const graduates = await User.find({
        ...eligibleFilter,
        year: 4
    });

    let removed = 0;

    for (const user of graduates) {
        try {
            const details = {
                name: user.name,
                sicId: user.sicId,
                email: user.email,
                graduatedYear: 4
            };

            await permanentlyDeleteStudent(user);
            removed += 1;

            await AuditLog.create({
                actorType: "system",
                actorName: "System",
                action: "year_graduated",
                targetType: "User",
                targetId: user._id,
                details
            });
        } catch (error) {
            console.error(`[year-progression] Failed to graduate ${user.sicId || user._id}:`, error.message);
        }
    }

    // Record academic year completed in SystemSetting so it does not repeat
    await SystemSetting.updateOne(
        { key: "lastAcademicYearProgressed" },
        { $set: { value: currentYear, updatedAt: new Date() } },
        { upsert: true }
    );

    // Update campus and year rankings after student year promotions
    await refreshAllCampusRanks().catch((e) => console.error("[Year Progression] Ranking refresh error:", e.message));

    return {
        promoted,
        removed,
        academicYear: currentYear,
        skipped: false
    };
};

module.exports = {
    runYearProgression,
    isAugustProgressionDue,
    RECENT_REGISTRATION_DAYS,
    RECENT_YEAR_UPDATE_DAYS
};
