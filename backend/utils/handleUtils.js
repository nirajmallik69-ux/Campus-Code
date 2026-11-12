const PLACEHOLDERS = new Set([
    "none",
    "n/a",
    "na",
    "null",
    "undefined",
    "-",
    "--",
    "---",
    "----",
    "_",
    "__",
    ".",
    "nil",
    "no",
    "0",
    "false",
    "empty",
    "nothing",
    "not set",
    "not available",
    "not applicable",
    "no account",
    "no_account",
    "noaccount",
    "dont have",
    "don't have",
    "dont_have",
    "n.a.",
    "na.",
    "na_",
    "none.",
    "no id",
    "noid",
    "no_id",
    "my_id",
    "none yet",
    "not yet",
    "not_yet",
    "notyet",
    "not created",
    "not_created",
    "notcreated",
    "not yet created",
    "dash",
    "hr",
    "hackerrank",
    "hacker",
    "user",
    "users",
    "student",
    "students",
    "admin",
    "guest",
    "test",
    "testuser",
    "test_user",
    "demo",
    "sample",
    "dummy",
    "fake",
    "invalid",
    "unknown",
    "developer",
    "coder",
    "hack",
    "college",
    "silicon"
]);

const RESERVED_URL_SEGMENTS = new Set([
    "profile",
    "profiles",
    "u",
    "user",
    "users",
    "certificates",
    "certificate",
    "challenges",
    "challenge",
    "domains",
    "domain",
    "contests",
    "contest",
    "skills-verification",
    "skills",
    "dashboard",
    "leaderboard",
    "leaderboards",
    "administration",
    "settings",
    "inbox",
    "notifications",
    "work",
    "auth",
    "login",
    "signup",
    "register",
    "rest",
    "community",
    "scoring",
    "about-us",
    "privacy",
    "terms-of-service",
    "problems",
    "problem",
    "discuss",
    "explore",
    "practice",
    "jobs",
    "courses",
    "hackerrank",
    "leetcode",
    "codeforces",
    "codechef",
    "geeksforgeeks"
]);

/**
 * Robust platform handle cleaner:
 * 1. Checks if input is a dummy placeholder ("none", "n/a", "null", "dash", etc.) -> returns undefined.
 * 2. If user pasted a full URL (e.g. https://leetcode.com/u/aarav_hero/ or hackerrank.com/profile/tourist),
 *    extracts the actual handle username and ignores non-profile sections.
 * 3. Strips spaces, '@', quotes, and trailing slashes.
 */
const extractCleanHandle = (val) => {
    if (!val || typeof val !== "string") return undefined;
    let str = val.trim();
    if (!str) return undefined;

    // Check placeholder
    if (PLACEHOLDERS.has(str.toLowerCase())) {
        return undefined;
    }

    // Strip URL parameters / fragments
    str = str.split("?")[0].split("#")[0];

    // Check platform specific URL patterns
    const urlPattern = /(?:https?:\/\/)?(?:[a-zA-Z0-9-]+\.)?(?:leetcode\.com\/(?:u\/)?|codeforces\.com\/(?:profile\/)?|hackerrank\.com\/(?:profile\/|u\/)?|codechef\.com\/(?:users\/)?|geeksforgeeks\.org\/(?:user\/|profile\/)?)([^/?#]+)/i;
    const match = str.match(urlPattern);
    if (match && match[1]) {
        str = match[1];
    } else if (str.includes("/")) {
        // If it's a URL or path with slashes, take the last non-empty segment
        const segments = str.split("/").filter(Boolean);
        if (segments.length > 0) {
            str = segments[segments.length - 1];
        }
    }

    // Strip @, spaces, quotes
    str = str.replace(/[@\s"']/g, "").trim();

    if (!str || PLACEHOLDERS.has(str.toLowerCase()) || RESERVED_URL_SEGMENTS.has(str.toLowerCase())) {
        return undefined;
    }

    // Reject raw hostnames or URL protocols
    if (/\.(com|org|net|in|io|co|edu)$/i.test(str) || /^(https?:|www\.)/i.test(str)) {
        return undefined;
    }

    return str;
};

module.exports = {
    extractCleanHandle,
    PLACEHOLDERS,
    RESERVED_URL_SEGMENTS
};
