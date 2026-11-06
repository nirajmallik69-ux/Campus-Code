const axios = require("axios");

// Brevo & Resend HTTPS Transactional Email API with Failover & Key Pooling
//
// Why HTTPS APIs over raw SMTP:
// Cloud hosts like Render block outbound TCP ports 25, 465, and 587 to prevent spam botnets.
// Standard HTTPS requests over port 443 are never blocked by any cloud provider.
//
// Free Tier Limitations & Failover:
// - Brevo free tier: 300 emails/day per account.
// - Resend free tier: 100 emails/day (or 3,000/month).
//
// When account #1 hits its 300/day limit, Brevo returns a quota/credit error (400/402/429).
// This module automatically detects quota exhaustion and seamlessly fails over to the next
// configured provider/key, placing the exhausted key on cooldown for 12 hours.
//
// Supported Environment Variables:
// - BREVO_API_KEY: Primary Brevo account API key
// - BREVO_API_KEY_SECONDARY or BREVO_API_KEY_2: Backup Brevo account API key
// - BREVO_API_KEYS: Comma-separated list of extra Brevo keys ("key1,key2,key3")
// - RESEND_API_KEY: Optional Resend API key
// - RESEND_FROM: Optional custom Resend verified sender address

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";
const RESEND_API_URL = "https://api.resend.com/emails";

// In-memory provider status tracking for quota & cooldown
const providerStatus = new Map();

function markExhausted(id, durationMs = 12 * 60 * 60 * 1000) {
    providerStatus.set(id, {
        exhaustedUntil: Date.now() + durationMs
    });
}

function isAvailable(id) {
    const status = providerStatus.get(id);
    if (!status || !status.exhaustedUntil) return true;
    if (Date.now() > status.exhaustedUntil) {
        providerStatus.delete(id);
        return true;
    }
    return false;
}

// Parses `"Campus Code" <user@example.com>` into { name, email },
// the shape Brevo's API expects for the sender field.
function parseFrom(from) {
    const match = /^"?([^"<]*)"?\s*<(.+)>$/.exec(from || "");
    if (match) {
        return { name: match[1].trim() || undefined, email: match[2].trim() };
    }
    return { email: (from || "").trim() };
}

// Inspects HTTP response to detect if quota / credits are exhausted
function isQuotaExceeded(err) {
    if (!err) return false;
    const status = err.response?.status;
    const data = err.response?.data;
    const code = String(data?.code || "").toLowerCase();
    const msg = String(data?.message || err.message || "").toLowerCase();

    // HTTP 402 (Payment Required) or 429 (Rate Limit / Quota Exceeded)
    if (status === 402 || status === 429) return true;

    // Common quota error keywords across email APIs
    const keywords = [
        "quota",
        "credit",
        "limit",
        "exceeded",
        "not_enough_credits",
        "daily_limit",
        "plan_limit"
    ];
    return keywords.some(k => code.includes(k) || msg.includes(k));
}

// Build list of all configured providers from environment
function buildProviders() {
    const list = [];

    // 1. Primary Brevo API key
    if (process.env.BREVO_API_KEY && process.env.BREVO_API_KEY.trim()) {
        list.push({
            id: "brevo-primary",
            name: "Brevo (Primary)",
            type: "brevo",
            apiKey: process.env.BREVO_API_KEY.trim()
        });
    }

    // 2. Secondary Brevo API key
    const secondaryKey = (process.env.BREVO_API_KEY_SECONDARY || process.env.BREVO_API_KEY_2 || "").trim();
    if (secondaryKey && secondaryKey !== process.env.BREVO_API_KEY?.trim()) {
        list.push({
            id: "brevo-secondary",
            name: "Brevo (Secondary)",
            type: "brevo",
            apiKey: secondaryKey
        });
    }

    // 3. Optional pool of additional Brevo keys (comma-separated)
    if (process.env.BREVO_API_KEYS) {
        const extraKeys = process.env.BREVO_API_KEYS
            .split(",")
            .map(k => k.trim())
            .filter(Boolean);

        extraKeys.forEach((key, idx) => {
            if (!list.some(p => p.apiKey === key)) {
                list.push({
                    id: `brevo-pool-${idx + 1}`,
                    name: `Brevo (Pool #${idx + 1})`,
                    type: "brevo",
                    apiKey: key
                });
            }
        });
    }

    // 4. Optional Resend API key
    if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim()) {
        list.push({
            id: "resend",
            name: "Resend",
            type: "resend",
            apiKey: process.env.RESEND_API_KEY.trim()
        });
    }

    return list;
}

// Return available candidates; if all are on cooldown, retry all
function getCandidates(providers) {
    const available = providers.filter(p => isAvailable(p.id));
    return available.length > 0 ? available : providers;
}

// Send via Brevo HTTPS API
async function sendWithBrevo(provider, { from, to, subject, html }) {
    const response = await axios.post(
        BREVO_API_URL,
        {
            sender: parseFrom(from),
            to: [{ email: to }],
            subject,
            htmlContent: html
        },
        {
            timeout: 10000,
            headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
                "api-key": provider.apiKey
            }
        }
    );
    return response.data;
}

// Send via Resend HTTPS API
async function sendWithResend(provider, { from, to, subject, html }) {
    const resendFrom = process.env.RESEND_FROM || from;
    const response = await axios.post(
        RESEND_API_URL,
        {
            from: resendFrom,
            to: [to],
            subject,
            html
        },
        {
            timeout: 10000,
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${provider.apiKey}`
            }
        }
    );
    return response.data;
}

const transporter = {
    sendMail: async ({ from, to, subject, html }) => {
        const providers = buildProviders();

        if (providers.length === 0) {
            throw new Error(
                "[email] No email service configured. Please set BREVO_API_KEY in environment variables."
            );
        }

        const candidates = getCandidates(providers);
        const errors = [];

        for (const provider of candidates) {
            try {
                let result;
                if (provider.type === "brevo") {
                    result = await sendWithBrevo(provider, { from, to, subject, html });
                } else if (provider.type === "resend") {
                    result = await sendWithResend(provider, { from, to, subject, html });
                } else {
                    throw new Error(`Unsupported provider type: ${provider.type}`);
                }

                return result;
            } catch (err) {
                const isQuota = isQuotaExceeded(err);
                const errMsg = err.response?.data?.message || err.message;

                if (isQuota) {
                    console.warn(`[email] Quota exceeded for "${provider.name}": ${errMsg}. Marking exhausted for 12 hours.`);
                    markExhausted(provider.id, 12 * 60 * 60 * 1000);
                } else {
                    console.warn(`[email] Provider "${provider.name}" failed: ${errMsg}. Retrying next available provider.`);
                    markExhausted(provider.id, 60 * 1000);
                }

                errors.push({
                    provider: provider.name,
                    status: err.response?.status,
                    error: errMsg
                });
            }
        }

        const details = errors.map(e => `[${e.provider} (status ${e.status || "N/A"}): ${e.error}]`).join(", ");
        throw new Error(`[email] All email providers failed to deliver message to ${to}: ${details}`);
    }
};

module.exports = transporter;
