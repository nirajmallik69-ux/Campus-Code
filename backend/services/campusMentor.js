const User = require("../models/User");
const Snapshot = require("../models/RankSnapshot");
const { timeZone } = require("./rankSnapshotService");

const platforms = [
    ["LeetCode", require("../models/LeetCodeStats"), /\b(leetcode|lc)\b/],
    ["Codeforces", require("../models/CodeforcesStats"), /\b(codeforces|cf)\b/],
    ["HackerRank", require("../models/HackerRankStats"), /\bhackerrank\b/],
    ["CodeChef", require("../models/CodeChefStats"), /\bcodechef\b/],
    ["GeeksforGeeks", require("../models/GeeksforGeeksStats"), /\b(geeksforgeeks|gfg)\b/]
].map(([name, model, pattern]) => ({
    name, model, pattern, points: name.toLowerCase() + "Points", handle: name.toLowerCase() + "Username"
}));

const fields = "name sicId campusRank yearRank totalPoints year branch";
const viewerFields = fields + " role " + platforms.map(p => p.handle).join(" ");
const ranked = { campusRank: { $gt: 0 }, name: { $ne: null }, sicId: { $ne: null }, role: { $in: ["student", "admin"] } };
const board = ["leaderboard"];
const calendar = new Intl.DateTimeFormat("sv-SE", { timeZone });
const clock = new Intl.DateTimeFormat("en-IN", { timeZone, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const branchNames = {
    cse: "Computer Science and Engineering", ece: "Electronics and Communication Engineering",
    eee: "Electrical and Electronics Engineering", imca: "IMCA", mca: "MCA", vlsi: "VLSI"
};

function answer(reply, actions = board, target) {
    return { reply, actions, target, local: true };
}

function studentAnswer(viewer, student, detail = "", showGap = true) {
    if (!student) return answer("I couldn't find a ranked student there. Try a name or SIC ID.");
    const self = student.sicId === viewer.sicId;
    const score = student.totalPoints;
    const gap = score - viewer.totalPoints;
    const difference = gap === 0 ? "You're tied on points. Hard and Medium solves break ties first."
        : "You're " + Math.abs(gap) + " points " + (gap > 0 ? "behind. Gain " + (gap + 1) + " points to pass this score." : "ahead.");
    const text = [
        "**" + student.name + "** is #" + student.campusRank + " on campus with " + score + " points.",
        detail, !self && viewer.campusRank && showGap ? difference : ""
    ].filter(Boolean).join("\n");
    return answer(text, self ? ["profile", "leaderboard"] : ["profile", "compare", "leaderboard"], student.sicId);
}

function syncAdvice(status, error, updated) {
    if (status === "failed") {
        if (/404|not found|invalid (user|handle)|does not exist/i.test(error)) return "Check your public handle. Ask an admin to correct it if necessary.";
        if (/429|rate limit|too many requests/i.test(error)) return "The platform limited requests. Wait for the next automatic sync.";
        if (/private|forbidden|403/i.test(error)) return "Check that your profile is visible when signed out. The platform may also be blocking requests.";
        return "The latest attempt failed. Check the public profile and report repeated failures to an admin.";
    }
    if (!updated) return "Waiting for a first successful sync.";
    return null;
}

// The scheduler runs at the top of every even hour in the server's local time.
function nextSync(now) {
    const next = new Date(now);
    next.setHours(next.getHours() + 2 - next.getHours() % 2, 0, 0, 0);
    return next;
}

async function coachReport(user, now = new Date()) {
    const day = calendar.format(now);
    const start = calendar.format(new Date(now.getTime() - 7 * 86400000));
    const month = day.slice(0, 8) + "01";
    const [rows, stats] = await Promise.all([
        Snapshot.find({ userId: user._id, $or: [{ day: { $gte: start, $lte: day } }, { day: month }] })
            .select("day totalPoints campusRank yearRank year -_id").sort({ day: 1 }).limit(9).lean(),
        linkedStats(user)
    ]);
    const week = rows.filter(row => row.day >= start);
    const baseline = week.find(row => row.day === start);
    const comparable = week.length === 8 && week.every(row => Number.isFinite(row.totalPoints));
    const points = user.totalPoints;
    const gain = Number.isFinite(baseline?.totalPoints) ? points - baseline.totalPoints : null;
    const solved = stats.reduce((sum, row) => sum + (row.solved || 0), 0);
    return {
        day, start, nextSync: nextSync(now), stats, points,
        campusRank: user.campusRank, yearRank: user.yearRank,
        monthlyStart: rows.find(row => row.day === month)?.totalPoints ?? null,
        week: {
            gain,
            campus: user.campusRank && baseline?.campusRank ? baseline.campusRank - user.campusRank : null,
            year: user.yearRank && baseline?.yearRank && user.year === baseline.year ? baseline.yearRank - user.yearRank : null,
            active: comparable ? week.filter((row, i) => i && row.totalPoints > week[i - 1].totalPoints).length : null,
            target: Math.max(3, Math.min(60, Math.ceil((gain || 0) * 1.1)))
        },
        difficulty: solved < 40 ? "Easy" : solved < 300 ? "Medium" : "Hard"
    };
}

async function linkedStats(user, filter = platforms) {
    return Promise.all(filter.filter(p => user[p.handle]).map(async p => {
        const doc = await p.model.findOne({ userId: user._id })
            .select(p.points + " totalSolved lastUpdated lastSyncStatus lastSyncError").lean();
        return {
            name: p.name, points: doc?.[p.points], solved: doc?.totalSolved,
            updated: doc?.lastUpdated, status: doc?.lastSyncStatus,
            advice: syncAdvice(doc?.lastSyncStatus, doc?.lastSyncError, doc?.lastUpdated)
        };
    }));
}

async function performance(user, filter) {
    const stats = await linkedStats(user, filter);
    const available = stats.filter(row => row.updated && Number.isFinite(row.points)).sort((a, b) => b.points - a.points);
    if (!available.length) return answer("No synced results yet for this selection. Check your linked accounts and the next automatic sync.", ["dashboard", "sync"]);
    const best = available[0];
    const last = available.at(-1);
    const lines = available.map(p => "- " + p.name + " — " + p.points + " points, " + p.solved + " solved" + (p.status === "failed" ? " (last known)" : ""));
    const distinct = best.points !== last.points;
    if (distinct) lines.unshift("**" + best.name + "** contributes the most points. " + last.name + " contributes the fewest. Scoring differs by platform.");
    else if (available.length > 1) lines.unshift("Your synced platforms are tied on points.");
    if (stats.length > available.length) lines.push("Some linked accounts have no synced results yet.");
    const next = last.solved < 20 ? "an easy array problem" : "a medium two-pointer or sliding-window problem";
    lines.push("Try " + next + " on " + last.name + " next. Write down the time complexity and test boundary cases.");
    return answer(lines.join("\n"), ["dashboard", "sync"]);
}

async function progress(user, text, now) {
    const today = calendar.format(now);
    const weekly = /week|7 days|seven days|consistent|trend/.test(text);
    const days = weekly ? 7 : /today/.test(text) ? 0 : 1;
    const start = calendar.format(new Date(now.getTime() - days * 86400000));
    const rows = await Snapshot.find({ userId: user._id, day: { $gte: start, $lte: today } })
        .sort({ day: 1 }).select("day campusRank yearRank year totalPoints").lean();
    const first = rows[0];
    if (!first || first.day !== start) {
        return answer("I don't have a snapshot for " + start + " (IST), so I can't measure that change yet.", ["dashboard"]);
    }
    const year = /\byear\b/.test(text);
    const key = year ? "yearRank" : "campusRank";
    const lines = ["Since the first snapshot on " + start + " (IST)"];
    if (user[key] && first[key] && (!year || user.year === first.year)) {
        const delta = first[key] - user[key];
        lines.push((year ? "Year" : "Campus") + " rank: #" + first[key] + " → #" + user[key] +
            (delta ? " (" + (delta > 0 ? "up " : "down ") + Math.abs(delta) + ")" : " (unchanged)"));
    } else lines.push("No comparable rank for this period.");
    if (Number.isFinite(first.totalPoints)) {
        const gain = user.totalPoints - first.totalPoints;
        lines.push("Points: " + first.totalPoints + " → " + user.totalPoints + " (" + (gain > 0 ? "+" : "") + gain + ")");
    }
    if (weekly) {
        const complete = rows.length === 8 && rows.every(r => Number.isFinite(r.totalPoints));
        const gains = rows.filter((r, i) => i && r.totalPoints > rows[i - 1].totalPoints).length;
        lines.push(complete ? "Points increased on " + gains + " of the last 7 daily intervals." : "Some daily snapshots are missing, so I can't judge consistency.");
    }
    return answer(lines.join("\n"), ["dashboard", "leaderboard"]);
}

function scopeFor(text, user) {
    const scope = {};
    const year = text.match(/\byear\s*([1-5])\b|\b([1-5])(?:st|nd|rd|th)?\s*(?:year|yr)\b/);
    const ordinal = ["first", "second", "third", "fourth", "fifth"].findIndex(w => text.includes(w + " year"));
    if (year) scope.year = Number(year[1] || year[2]);
    else if (ordinal >= 0) scope.year = ordinal + 1;
    else if (/\b(my year|my batch|year rank|year leader|batch rank)\b/.test(text)) scope.year = user.year;
    const branch = text.match(/\b(cse|ece|eee|imca|mca|vlsi)\b/);
    if (branch) scope.branch = branchNames[branch[1]];
    else if (/\b(my branch|branch rank|branch leader)\b/.test(text)) scope.branch = user.branch;
    return scope;
}

async function leaders(user, scope, platform, text, limit) {
    const label = [scope.branch, scope.year && "Year " + scope.year].filter(Boolean).join(", ") || "Campus";
    let rows;
    let metric = "points";
    if (platform) {
        const rating = /rat(ed|ing)/.test(text) && ["Codeforces", "CodeChef"].includes(platform.name);
        const key = rating ? "rating" : /solved|solver/.test(text) ? "totalSolved" : platform.points;
        metric = platform.name + " " + (rating ? "rating" : key === "totalSolved" ? "solves" : "points");
        rows = await User.aggregate([
            { $match: { ...ranked, ...scope, [platform.handle]: { $nin: [null, ""] } } },
            { $project: { name: 1, sicId: 1, campusRank: 1, totalPoints: 1 } },
            { $lookup: { from: platform.model.collection.name, localField: "_id", foreignField: "userId", as: "stats" } },
            { $unwind: "$stats" },
            { $match: { "stats.lastUpdated": { $ne: null }, ["stats." + key]: { $gt: 0 } } },
            { $addFields: { value: "$stats." + key } },
            { $sort: { value: -1, campusRank: 1 } }, { $limit: limit },
            { $project: { stats: 0 } }
        ]);
    } else {
        rows = await User.find({ ...ranked, ...scope }).sort({ campusRank: 1 }).limit(limit).select(fields).lean();
    }
    if (!rows.length) return answer("No matching ranked students with results yet.");
    if (limit === 1) return studentAnswer(user, rows[0], label + " leader" + (platform ? " by " + metric + " (" + rows[0].value + ")" : "") + ".");
    return answer("**" + label + " · " + metric + "**\n" + rows.map((s, i) =>
        (i + 1) + ". " + s.name + " — " + (s.value ?? s.totalPoints)).join("\n"));
}

async function position(user, scope) {
    if (!user.campusRank) return null;
    if ((scope.year && scope.year !== user.year) || (scope.branch && scope.branch !== user.branch)) return null;
    if (scope.branch) return 1 + await User.countDocuments({ ...ranked, ...scope, campusRank: { $gt: 0, $lt: user.campusRank } });
    return scope.year ? user.yearRank : user.campusRank;
}

async function targetRank(user, scope, n) {
    const current = await position(user, scope);
    if (!current) return answer("I don't have a rank for you in that group yet.");
    if (current <= n) return answer("You're already in the top " + n + " at #" + current + ".");
    const target = await User.findOne({ ...ranked, ...scope }).sort({ campusRank: 1 }).skip(n - 1).select(fields).lean();
    if (!target) return answer("That rank isn't available yet.");
    const gap = target.totalPoints - user.totalPoints;
    return studentAnswer(user, target, "At #" + n + " in this group, the cutoff is " + target.totalPoints +
        " points. You need **" + (gap + 1) + " more** to pass it outright at current scores. A tie depends on tie-breakers.", false);
}

async function findStudent(user, name) {
    const query = name.trim().replace(/[?!.]+$/, "").replace(/^@/, "");
    if (!query || query.length > 70) return answer("Please give me a student name or SIC ID.");
    const safe = query.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&");
    const exact = new RegExp("^" + safe + "$", "i");
    const byId = await User.findOne({ ...ranked, sicId: exact }).select(fields).lean();
    if (byId) return studentAnswer(user, byId);
    const matches = await User.find({ ...ranked, $or: [
        { name: new RegExp("^" + safe + "(?:$|\\s)", "i") }, ...platforms.map(p => ({ [p.handle]: exact }))
    ] }).select(fields).limit(2).lean();
    if (matches.length > 1) return answer("Several students match. Please enter their SIC ID.");
    return studentAnswer(user, matches[0]);
}

async function campusAnswer(message, user, previousTarget, now = new Date()) {
    const text = message.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
    if (/\b(study plan|practice plan|roadmap|training plan|plan for|schedule for|(?:day|week|dsa|coding) plan)\b/.test(text)) {
        return { context: {
            campusRank: user.campusRank, yearRank: user.yearRank, points: user.totalPoints,
            platforms: (await linkedStats(user)).map(({ name, points, solved }) => ({ name, points, solved }))
        } };
    }
    if (/\b(debug|implement|algorithm|complexity|syntax|write code|python|javascript|sql|java|array|function|sorting|sort|binary search|linked list|async|mutex|time complexity|dynamic programming|hash map|graph|tree|stack|queue)\b/.test(text)) return null;
    if (!user.sicId && /\b(compare|comparison|behind|above me)\b/.test(text)) {
        return answer("Complete your registration to compare students.", ["dashboard"]);
    }
    const platform = platforms.find(p => p.pattern.test(text));
    const selected = platform ? [platform] : platforms;
    if (/\b(how many points|points (?:for|per)|worth)\b/.test(text) && /\b(easy|medium|hard)\b/.test(text) &&
        (!platform || ["LeetCode", "HackerRank", "GeeksforGeeks"].includes(platform.name))) {
        const match = text.match(/\b(?:(\d+)\s+)?(easy|medium|hard)\b/);
        const amount = Number(match[1] || 1);
        const value = { easy: 1, medium: 2, hard: 3 }[match[2]];
        if (Number.isSafeInteger(amount * value) && !/\b(and|plus)\b/.test(text)) {
            return answer("On LeetCode, HackerRank and GeeksforGeeks, " + amount + " " + match[2] +
                " solves earn **" + (amount * value) + " points** (" + value + " each).");
        }
        return answer("Easy, Medium and Hard solves earn 1, 2 and 3 points respectively on LeetCode, HackerRank and GeeksforGeeks.");
    }
    const scoreIssue = /\b(points?|score|solves?)\b/.test(text)
        && /\b(didn't|did not|haven't|hasn't|has not|not|never|unchanged|missing|stuck)\b/.test(text)
        && /\b(increase\w*|chang\w*|updat\w*|count\w*|appear\w*|move\w*|unchanged|missing|stuck)\b/.test(text);
    if (scoreIssue || /\b(sync|synced|syncing|last updated|not updated|refresh my stats)\b/.test(text)) {
        const stats = await linkedStats(user, selected);
        const lines = stats.map(p => "- " + p.name + ": " + (p.updated ? clock.format(p.updated) + " IST" : "No successful sync yet") +
            (p.advice ? ". " + p.advice : ""));
        return answer(["Stats sync automatically every two hours. Next scheduled run at " + clock.format(nextSync(now)) + " IST.", ...lines,
            /points?|score|solves?/.test(text) && "Check whether the solve was accepted and counted before. CodeChef requires complete groups at lower ratings. GeeksforGeeks School and Basic solves earn no points.",
            !lines.length && "No linked accounts for this selection."].filter(Boolean).join("\n"), ["dashboard"]);
    }
    if (/\b(yesterday|this week|last week|7 days|seven days|consistent\w*|progress|trend|rank change|rank movement|today)\b/.test(text)
        && /\b(rank|points|score|progress|trend|improving|improved|movement|consistent\w*)\b/.test(text)) {
        return progress(user, text, now);
    }
    const scope = scopeFor(text, user);
    const top = text.match(/\btop\s*(\d+)\b/);
    if (top && (!Number.isSafeInteger(Number(top[1])) || Number(top[1]) < 1)) return answer("Please choose a valid rank.");
    if (top && /\b(reach|enter|get|need|away|behind|into|break|make|target|cutoff|join)\b/.test(text)) {
        if (platform) return answer("Rank targets currently use combined points. Try asking about the campus top 10.");
        return targetRank(user, scope, Number(top[1]));
    }
    if (/\b(above me|ahead of me|below me|behind me|next rank)\b/.test(text)) {
        const below = /below me|behind me/.test(text);
        const current = await position(user, scope);
        if (!current) return answer("I don't have a rank for you in that group yet.");
        if (!below && current === 1) return answer("You're already first in this group.");
        const other = await User.findOne({ ...ranked, ...scope, campusRank: below ? { $gt: user.campusRank } : { $gt: 0, $lt: user.campusRank } })
            .select(fields).sort({ campusRank: below ? 1 : -1 }).lean();
        return other ? studentAnswer(user, other) : answer("There's no ranked student after you in this group.");
    }
    if (/\b(how far|gap|behind|compare (us|with (him|her|them))|their (score|rank)|his rank|her rank|points do i need to pass)\b/.test(text)) {
        return typeof previousTarget === "string" && previousTarget.length <= 70
            ? findStudent(user, previousTarget) : answer("Which student do you mean? Try “Compare me with” followed by their SIC ID.");
    }
    if (/\b(how many|number of|total|count)\b/.test(text) && /\b(students?|users?|admins?|registered)\b/.test(text)) {
        const admins = /\badmins?\b/.test(text);
        const count = await User.countDocuments({ ...scope, role: admins ? "admin" : "student", sicId: { $ne: null } });
        return answer("There are " + count + (admins ? " admins" : " registered students") + " in this group.");
    }
    if (top || (/\bleaderboard\b/.test(text) && !/\b(my|am i|do i)\b/.test(text)) || /\b(leading|leads|topper|toppers|ranked first|ranked #1|ranked 1st|highest[- ]rated|highest rating|most points|most solved|top coder|podium)\b/.test(text)
        || /\bwho\b.*\b(first|rank 1|top|number one|best|highest|most|leading)\b/.test(text)) {
        const limit = top ? Number(top[1]) : /podium/.test(text) ? 3 : /leaderboard|toppers/.test(text) && !/who/.test(text) ? 5 : 1;
        if (limit < 1 || limit > 10) return answer("I can list up to 10 students. Open the leaderboard for the full list.");
        return leaders(user, scope, platform, text, limit);
    }
    const sic = text.match(/\b\d{2}[a-z]{2,5}\d{1,4}\b/);
    if (sic) return findStudent(user, sic[0]);
    const named = text.match(/(?:compare (?:me |my stats )?(?:to |with )?|rank of |points of |profile of |stats of |who is |where is )(.+?)\??$/)
        || text.match(/^(?:what's |what is )?(.+?)'s (?:rank|points|stats|score)\??$/);
    if (named && !/^(the |my |your |campus |you|niraj mallik|switch)/.test(named[1])) return findStudent(user, named[1]);
    if (/\b(weakest|strongest|best platform|worst platform|which platform|focus on|solve next|performance|my stats|how many (problems|questions).*solved|my solves)\b/.test(text)
        || (platform && /\b(my|i)\b.*\b(points|solved|score)\b/.test(text))) {
        return performance(user, selected);
    }
    if (/\b(my (campus |overall |year |branch |batch )?(rank|ranking|position|score|points|profile)|where (do i stand|am i ranked)|points do i have|my standing)\b/.test(text)) {
        const rank = await position(user, scope);
        const label = scope.branch ? "Branch" : scope.year ? "Year" : "Campus";
        return answer((rank ? label + " rank **#" + rank + "**" : "Rank pending") + " · " + user.totalPoints + " points.",
            ["profile", "leaderboard", "sync"], user.sicId);
    }
    if (/\b(campus rank|year rank|branch rank|my ranking|compare students|standings|my results)\b/.test(text)) {
        return answer("Ask for your campus or branch rank, a top-10 target, or a comparison using a student's SIC ID.");
    }
    return null;
}

module.exports = { campusAnswer, viewerFields, coachReport };
