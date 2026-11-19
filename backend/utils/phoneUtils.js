/**
 * Validates and normalizes an Indian WhatsApp mobile number.
 * Rejects absurd/dummy patterns such as:
 * - Non-Indian prefixes (not starting with 6, 7, 8, or 9)
 * - Identical repeating digits (e.g. 0000000000, 9999999999)
 * - Obvious sequential digits (1234567890, 9876543210)
 * - 5+ consecutive identical digits (e.g. 9000000000, 9800000001)
 * - Numbers with fewer than 4 distinct digits (e.g. 9898989898)
 */
function validateIndianMobile(raw) {
    if (!raw || typeof raw !== "string") {
        return { valid: false, message: "WhatsApp number is required." };
    }

    let digits = raw.replace(/\D/g, "");

    // Normalize Indian country code prefixes (+91 or leading 0)
    if (digits.length === 12 && digits.startsWith("91")) {
        digits = digits.slice(2);
    } else if (digits.length === 11 && digits.startsWith("0")) {
        digits = digits.slice(1);
    }

    if (digits.length !== 10) {
        return { valid: false, message: "Enter a valid 10-digit mobile number." };
    }

    // Indian mobile numbers must start with 6, 7, 8, or 9 (TRAI / DoT standards)
    if (!/^[6-9]/.test(digits)) {
        return { valid: false, message: "Mobile number must start with 6, 7, 8, or 9." };
    }

    // Reject all identical repeating digits (e.g., 0000000000, 1111111111, 9999999999)
    if (/^(\d)\1{9}$/.test(digits)) {
        return { valid: false, message: "Repeated dummy numbers (e.g. 0000000000) are not allowed." };
    }

    // Reject 5 or more consecutive identical digits (e.g. 9800000012, 9000000000)
    if (/(\d)\1{4,}/.test(digits)) {
        return { valid: false, message: "Please enter a genuine, active WhatsApp number." };
    }

    // Reject obvious sequential dummy numbers
    const dummySequences = [
        "1234567890",
        "0123456789",
        "9876543210",
        "0987654321",
        "2345678901",
        "8765432109"
    ];
    if (dummySequences.includes(digits)) {
        return { valid: false, message: "Sequential dummy numbers are not allowed." };
    }

    // Reject numbers with fewer than 4 unique digits (e.g. 9898989898, 9191919191)
    const uniqueCount = new Set(digits.split("")).size;
    if (uniqueCount < 4) {
        return { valid: false, message: "Please enter a genuine 10-digit WhatsApp number." };
    }

    return { valid: true, clean: digits };
}

module.exports = { validateIndianMobile };
