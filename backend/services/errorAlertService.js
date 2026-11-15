const transporter = require("../config/email");
const User = require("../models/User");

// ---------------------------------------------------------------------------
// Rate Limiting & Quota Safety Locks
// ---------------------------------------------------------------------------
// 1. Max 10 alert emails per 24 hours to preserve daily quota for student OTPs.
const MAX_ALERTS_PER_24H = 10;

// 2. 30-minute cooldown per distinct error signature to prevent spamming.
const COOLDOWN_MS = 30 * 60 * 1000;

// In-memory tracking
const sentTimestamps = [];
const cooldownMap = new Map();

/**
 * Returns how many alerts were sent in the last 24 hours.
 */
function getRecentAlertsCount() {
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    while (sentTimestamps.length > 0 && sentTimestamps[0] < oneDayAgo) {
        sentTimestamps.shift();
    }
    return sentTimestamps.length;
}

/**
 * Generates a consistent signature for deduplicating identical errors.
 */
function generateSignature(err, req, context) {
    const name = err?.name || "Error";
    const msg = (err?.message || "").substring(0, 120);
    const route = req ? `${req.method || ""} ${req.baseUrl || ""}${req.path || ""}` : (context || "system");
    return `${name}::${route}::${msg}`;
}

/**
 * Resolves the destination email(s) for admin alerts:
 * 1. process.env.ADMIN_ALERT_EMAIL (comma-separated list supported)
 * 2. process.env.EMAIL_USER
 * 3. First admin in the database
 */
async function resolveRecipients() {
    const fromEnv = (process.env.ADMIN_ALERT_EMAIL || "").trim();
    if (fromEnv) {
        return fromEnv;
    }

    if (process.env.EMAIL_USER && process.env.EMAIL_USER.trim()) {
        return process.env.EMAIL_USER.trim();
    }

    try {
        const admin = await User.findOne({ role: "admin" }).select("email").lean();
        if (admin?.email) {
            return admin.email;
        }
    } catch {
        // DB might be down; ignore error
    }

    return null;
}

/**
 * Formats a clean, readable date string in Indian Standard Time (IST).
 */
function formatISTDate(date = new Date()) {
    try {
        return new Intl.DateTimeFormat("en-IN", {
            timeZone: "Asia/Kolkata",
            dateStyle: "medium",
            timeStyle: "medium",
            hour12: true
        }).format(date) + " IST";
    } catch {
        return date.toUTCString();
    }
}

/**
 * Strips sensitive data (passwords, tokens, OTPs) from request bodies.
 */
function sanitizeRequestBody(body) {
    if (!body || typeof body !== "object") return null;
    try {
        const copy = JSON.parse(JSON.stringify(body));
        const sensitiveKeys = ["password", "otp", "token", "refreshToken", "accessToken", "secret"];
        for (const key of Object.keys(copy)) {
            if (sensitiveKeys.some((s) => key.toLowerCase().includes(s))) {
                copy[key] = "[REDACTED]";
            }
        }
        return JSON.stringify(copy, null, 2);
    } catch {
        return null;
    }
}

/**
 * Builds the dark-themed HTML alert email template.
 */
function buildAlertHtml({ err, req, context, timestampStr, suppressedCount, dailyCount }) {
    const errorName = err?.name || "Unknown Error";
    const errorMessage = err?.message || "No error message provided";
    const stackTrace = (err?.stack || "No stack trace available")
        .split("\n")
        .slice(0, 10)
        .join("\n");

    const endpoint = req
        ? `${req.method} ${req.originalUrl || req.url || ""}`
        : (context || "Background Process / Uncaught Exception");

    const userInfo = req?.user
        ? `${req.user.name || "Student"} (${req.user.email || req.user.sicId || req.user.userId || "N/A"})`
        : "Unauthenticated / Visitor";

    const sanitizedBody = sanitizeRequestBody(req?.body);

    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Campus Code System Alert</title>
</head>
<body style="margin: 0; padding: 32px 16px; background-color: #0b1120; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f1f5f9;">
    <div style="max-width: 620px; margin: 0 auto; background-color: #111827; border-radius: 14px; border: 1px solid #dc2626; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
        
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #7f1d1d 0%, #450a0a 100%); padding: 22px 28px; border-bottom: 1px solid #ef4444;">
            <div style="font-size: 11px; letter-spacing: 1.5px; font-weight: 800; color: #fca5a5; text-transform: uppercase;">
                CAMPUS CODE • SYSTEM ALERT
            </div>
            <div style="font-size: 22px; font-weight: 800; color: #ffffff; margin-top: 6px;">
                Critical Backend Error Detected
            </div>
        </div>

        <!-- Body -->
        <div style="padding: 24px 28px;">
            
            <!-- Error Banner -->
            <div style="background-color: #1e1b2e; border-left: 4px solid #ef4444; border-radius: 6px; padding: 14px 18px; margin-bottom: 22px;">
                <div style="font-size: 13px; font-weight: 700; color: #ef4444; text-transform: uppercase; letter-spacing: 0.5px;">
                    ${errorName}
                </div>
                <div style="font-size: 15px; font-weight: 600; color: #f87171; margin-top: 4px; word-break: break-word;">
                    ${errorMessage}
                </div>
            </div>

            <!-- Details Table -->
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 22px; font-size: 13px;">
                <tr>
                    <td style="padding: 8px 0; color: #94a3b8; width: 130px; font-weight: 600;">Endpoint:</td>
                    <td style="padding: 8px 0; color: #e2e8f0; font-family: monospace; font-size: 13px;">${endpoint}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 0; color: #94a3b8; font-weight: 600;">Time:</td>
                    <td style="padding: 8px 0; color: #e2e8f0;">${timestampStr}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 0; color: #94a3b8; font-weight: 600;">Triggered By:</td>
                    <td style="padding: 8px 0; color: #e2e8f0;">${userInfo}</td>
                </tr>
                ${suppressedCount > 0 ? `
                <tr>
                    <td style="padding: 8px 0; color: #f59e0b; font-weight: 600;">Repeated:</td>
                    <td style="padding: 8px 0; color: #fbbf24; font-weight: 700;">Suppressed ${suppressedCount} duplicate occurrences during 30m cooldown</td>
                </tr>
                ` : ""}
            </table>

            <!-- Stack Trace -->
            <div style="margin-bottom: 22px;">
                <div style="font-size: 12px; font-weight: 700; color: #cbd5e1; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.5px;">
                    Stack Trace (First 10 Lines)
                </div>
                <pre style="background-color: #030712; border: 1px solid #1f2937; border-radius: 8px; padding: 14px; font-size: 11px; line-height: 1.5; color: #93c5fd; overflow-x: auto; font-family: Consolas, Monaco, 'Courier New', monospace; margin: 0; white-space: pre-wrap; word-break: break-all;">${stackTrace}</pre>
            </div>

            ${sanitizedBody ? `
            <div style="margin-bottom: 22px;">
                <div style="font-size: 12px; font-weight: 700; color: #cbd5e1; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.5px;">
                    Request Payload (Sanitized)
                </div>
                <pre style="background-color: #030712; border: 1px solid #1f2937; border-radius: 8px; padding: 12px; font-size: 11px; line-height: 1.4; color: #a7f3d0; overflow-x: auto; font-family: Consolas, Monaco, 'Courier New', monospace; margin: 0; white-space: pre-wrap;">${sanitizedBody}</pre>
            </div>
            ` : ""}

            <!-- Safety Footer -->
            <div style="background-color: #0f172a; border-radius: 8px; padding: 12px 16px; border: 1px solid #1e293b; font-size: 12px; color: #94a3b8; line-height: 1.4;">
                <strong style="color: #cbd5e1;">🛡️ Quota Safety Protection:</strong><br>
                This error is on a <strong>30-minute cooldown</strong> to prevent inbox spam. Daily limit: <strong>${dailyCount}/${MAX_ALERTS_PER_24H}</strong> alerts sent today. Student OTP emails remain fully protected.
            </div>

        </div>

        <div style="background-color: #090d16; padding: 14px 28px; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #1f2937;">
            Campus Code Server Alert System • Automated Monitoring
        </div>
    </div>
</body>
</html>
    `;
}

/**
 * Dispatches an error alert email asynchronously with strict quota guards.
 *
 * @param {Object} params
 * @param {Error} params.err - The error object
 * @param {Object} [params.req] - Express request object (optional)
 * @param {string} [params.context] - Description if triggered outside HTTP routes (optional)
 */
function sendErrorAlert({ err, req, context } = {}) {
    // Run entirely in setImmediate so calling execution (HTTP response, event loop) is never delayed
    setImmediate(async () => {
        try {
            if (!err) return;

            // Check daily quota limit
            const currentDailyCount = getRecentAlertsCount();
            if (currentDailyCount >= MAX_ALERTS_PER_24H) {
                console.warn(
                    `[errorAlertService] Daily alert limit reached (${currentDailyCount}/${MAX_ALERTS_PER_24H}). Alert suppressed to preserve student OTP email quota.`
                );
                return;
            }

            // Check duplicate cooldown
            const signature = generateSignature(err, req, context);
            const now = Date.now();
            const lastRecord = cooldownMap.get(signature);

            if (lastRecord && (now - lastRecord.lastSentAt) < COOLDOWN_MS) {
                lastRecord.suppressedCount = (lastRecord.suppressedCount || 0) + 1;
                console.log(
                    `[errorAlertService] Error "${signature}" is on cooldown (${Math.round((COOLDOWN_MS - (now - lastRecord.lastSentAt)) / 1000)}s remaining). Suppressed count: ${lastRecord.suppressedCount}.`
                );
                return;
            }

            // Resolve alert destination
            const recipient = await resolveRecipients();
            if (!recipient) {
                console.warn("[errorAlertService] No recipient configured for admin error alert (set ADMIN_ALERT_EMAIL or EMAIL_USER).");
                return;
            }

            const suppressedCount = lastRecord?.suppressedCount || 0;
            const timestampStr = formatISTDate(new Date());

            const html = buildAlertHtml({
                err,
                req,
                context,
                timestampStr,
                suppressedCount,
                dailyCount: currentDailyCount + 1
            });

            const sender = process.env.EMAIL_USER
                ? `"Campus Code Alerts" <${process.env.EMAIL_USER}>`
                : undefined;

            await transporter.sendMail({
                from: sender,
                to: recipient,
                subject: `🚨 [Campus Code Error] ${err.name || "Error"}: ${(err.message || "").substring(0, 60)}`,
                html
            });

            // Update safety records
            sentTimestamps.push(now);
            cooldownMap.set(signature, {
                lastSentAt: now,
                suppressedCount: 0
            });

            console.log(`[errorAlertService] Error alert sent successfully to ${recipient} (Daily count: ${sentTimestamps.length}/${MAX_ALERTS_PER_24H}).`);
        } catch (sendErr) {
            // Never throw inside alert service
            console.error("[errorAlertService] Failed to dispatch admin error alert:", sendErr.message);
        }
    });
}

module.exports = {
    sendErrorAlert,
    getRecentAlertsCount,
    MAX_ALERTS_PER_24H,
    COOLDOWN_MS
};
