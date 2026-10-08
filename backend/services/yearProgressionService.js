const User = require("../models/User");
const AuditLog = require("../models/AuditLog");
const SystemSetting = require("../models/SystemSetting");
const { permanentlyDeleteStudent } = require("./accountService");
const { refreshAllCampusRanks } = require("./rankService");

const getISTDate = (date = new Date()) => {
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    return new Date(date.getTime() + istOffsetMs);
};

/**
 * Parses a Silicon University SIC ID to extract admission batch year,
 * program type, entry year, and maximum years for degree completion.
 *
 * SIC Structure:
 * - 2-digit prefix: Admission year (e.g., "25" -> 2025)
 * - Middle letters: Program / Branch / Stream code
 *    * "MIM": Integrated MCA (5-year course, entry Year 1, completes after Year 5)
 *    * "MMA": MCA (2-year Master's, entry Year 1, completes after Year 2)
 *    * Ends with "L": B.Tech Lateral Entry (3 years at college, enters Year 2, completes after Year 4)
 *    * Regular: B.Tech (4-year course, entry Year 1, completes after Year 4)
 * - Trailing digits: Student roll number
 */
const parseSicDetails = (sicId, branch) => {
    if (!sicId || typeof sicId !== "string") return null;

    const clean = sicId.trim().toUpperCase();
    const match = clean.match(/^(\d{2})([A-Z]+?)(\d+)$/);
    if (!match) return null;

    const admissionYear = 2000 + parseInt(match[1], 10);
    const letters = match[2];

    const isImca = letters.includes("MIM") || branch === "IMCA";
    const isMca = !isImca && (letters.includes("MMA") || branch === "MCA");
    const isLateralEntry = !isImca && !isMca && letters.endsWith("L");

    let entryYear = 1;
    let maxYear = 4;
    let program = "B.Tech";

    if (isImca) {
        entryYear = 1;
        maxYear = 5;
        program = "IMCA";
    } else if (isMca) {
        entryYear = 1;
        maxYear = 2;
        program = "MCA";
    } else if (isLateralEntry) {
        entryYear = 2;
        maxYear = 4;
        program = "B.Tech (Lateral Entry)";
    }

    return {
        admissionYear,
        program,
        entryYear,
        maxYear,
        isLateralEntry,
        isMca,
        isImca
    };
};

/**
 * Calculates current academic standing (Year 1..5) or graduation status
 * dynamically based on SIC ID and reference date (IST).
 */
const calculateAcademicYearFromSic = (sicId, branch, referenceDate = new Date()) => {
    const details = parseSicDetails(sicId, branch);
    if (!details) return null;

    const { admissionYear, entryYear, maxYear, program, isLateralEntry, isMca, isImca } = details;

    const istDate = getISTDate(referenceDate);
    const calYear = istDate.getUTCFullYear();
    const month = istDate.getUTCMonth(); // 0-indexed: 7 = August
    const day = istDate.getUTCDate();

    // The academic session starts on August 10 each year:
    // On or after August 10 -> active session start year is calYear
    // Before August 10 -> active session start year is calYear - 1
    const isSessionStarted = month > 7 || (month === 7 && day >= 10);
    const activeSessionStartYear = isSessionStarted ? calYear : calYear - 1;

    // Academic progress in years
    const sessionDiff = activeSessionStartYear - admissionYear;
    const calculatedYear = entryYear + Math.max(0, sessionDiff);
    const isGraduated = calculatedYear > maxYear;

    return {
        admissionYear,
        program,
        entryYear,
        maxYear,
        isLateralEntry,
        isMca,
        isImca,
        activeSessionStartYear,
        calculatedYear,
        isGraduated
    };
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
    - Determines progression via student SIC ID:
      * Regular B.Tech: Years 1 -> 4, removed after Year 4.
      * Lateral Entry B.Tech: Enters Year 2 -> 4, removed after Year 4.
      * MCA: Years 1 -> 2, removed after Year 2.
      * IMCA: Years 1 -> 5, removed after Year 5.
    - Any student exceeding their program's maxYear is graduated (permanently deleted).
    - Other students advance to their calculated year.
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

    const students = await User.find({ role: "student" });
    let promoted = 0;
    let removed = 0;

    for (const user of students) {
        const sicResult = calculateAcademicYearFromSic(user.sicId, user.branch);

        if (sicResult) {
            if (sicResult.isGraduated) {
                try {
                    await permanentlyDeleteStudent(user);
                    removed += 1;
                    await AuditLog.create({
                        actorType: "system",
                        actorName: "System",
                        action: "year_graduated",
                        targetType: "User",
                        targetId: user._id,
                        details: {
                            name: user.name,
                            sicId: user.sicId,
                            email: user.email,
                            program: sicResult.program,
                            graduatedYear: sicResult.maxYear
                        }
                    });
                } catch (err) {
                    console.error(`[year-progression] Failed to graduate ${user.sicId || user._id}:`, err.message);
                }
            } else if (sicResult.calculatedYear > user.year) {
                const fromYear = user.year;
                user.year = sicResult.calculatedYear;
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
                            program: sicResult.program,
                            fromYear,
                            toYear: user.year
                        }
                    });
                } catch (err) {
                    console.error(`[year-progression] Failed to promote ${user.sicId || user._id}:`, err.message);
                }
            }
        } else {
            // Fallback for non-standard SIC ID
            const maxYear = user.branch === "MCA" ? 2 : (user.branch === "IMCA" ? 5 : 4);
            if (user.year >= maxYear) {
                try {
                    await permanentlyDeleteStudent(user);
                    removed += 1;
                    await AuditLog.create({
                        actorType: "system",
                        actorName: "System",
                        action: "year_graduated",
                        targetType: "User",
                        targetId: user._id,
                        details: {
                            name: user.name,
                            sicId: user.sicId,
                            email: user.email,
                            graduatedYear: user.year
                        }
                    });
                } catch (err) {
                    console.error(`[year-progression] Failed to graduate ${user.sicId || user._id}:`, err.message);
                }
            } else {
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
                } catch (err) {
                    console.error(`[year-progression] Failed to promote ${user.sicId || user._id}:`, err.message);
                }
            }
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
    parseSicDetails,
    calculateAcademicYearFromSic,
    runYearProgression,
    isAugustProgressionDue
};
