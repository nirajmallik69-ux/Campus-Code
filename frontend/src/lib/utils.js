// Shared formatting helpers used across pages/components.

export function formatNumber(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return Number(value).toLocaleString("en-US");
}

export function formatOrdinalRank(rank) {
  if (!rank && rank !== 0) return "—";
  const n = Number(rank);
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export function formatRelativeTime(dateInput) {
  if (!dateInput) return "Never synced";

  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "Never synced";

  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.round(diffMs / 1000);

  if (diffSec < 30) return "Just now";
  if (diffSec < 60) return `${diffSec} seconds ago`;

  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin} minute${diffMin === 1 ? "" : "s"} ago`;

  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? "" : "s"} ago`;

  const diffDay = Math.round(diffHr / 24);
  if (diffDay < 30) return `${diffDay} day${diffDay === 1 ? "" : "s"} ago`;

  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatDateTime(dateInput) {
  if (!dateInput) return "—";
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

export function getInitials(name) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function leetcodeProfileUrl(username) {
  if (!username) return null;
  return `https://leetcode.com/u/${encodeURIComponent(username)}/`;
}

export function codeforcesProfileUrl(username) {
  if (!username) return null;
  return `https://codeforces.com/profile/${encodeURIComponent(username)}`;
}

export function hackerrankProfileUrl(username) {
  if (!username) return null;
  return `https://www.hackerrank.com/profile/${encodeURIComponent(username)}`;
}

export function codechefProfileUrl(username) {
  if (!username) return null;
  return `https://www.codechef.com/users/${encodeURIComponent(username)}`;
}

export function geeksforgeeksProfileUrl(username) {
  if (!username) return null;
  return `https://www.geeksforgeeks.org/user/${encodeURIComponent(username)}/`;
}

export function isValidSiliconEmail(email) {
  return /^[^\s@]+@silicon\.ac\.in$/i.test(email.trim());
}

/**
 * Validates and normalizes an Indian WhatsApp mobile number.
 * Rejects absurd/dummy patterns such as:
 * - Non-Indian prefixes (not starting with 6, 7, 8, or 9)
 * - Identical repeating digits (e.g. 0000000000, 9999999999)
 * - Obvious sequential digits (1234567890, 9876543210)
 * - 5+ consecutive identical digits (e.g. 9000000000, 9800000001)
 * - Numbers with fewer than 4 distinct digits (e.g. 9898989898)
 */
export function validateIndianMobile(raw) {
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

export function isValidIndianMobile(phone) {
  return validateIndianMobile(phone).valid;
}

// Friendly network/API error message, since raw errors like
// "AxiosError 500" should never reach the user.
export function friendlyErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  if (!error) return fallback;
  const apiMessage = error.data?.message || error.response?.data?.message;
  if (apiMessage && typeof apiMessage === "string") {
    if (apiMessage === "Internal server error.") {
      return fallback;
    }
    return apiMessage;
  }
  if (error.message === "Failed to fetch") {
    return "Unable to connect to Campus Code.";
  }
  if (error.message && error.message !== "Internal server error.") {
    return error.message;
  }
  return fallback;
}

export const MAX_PROFILE_PICTURE_BYTES = 500 * 1024;
export const ALLOWED_PROFILE_PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function validateProfilePicture(file) {
  if (!file) return "Please choose an image.";
  if (!ALLOWED_PROFILE_PICTURE_TYPES.includes(file.type)) {
    return "Only JPG, PNG and WebP images are allowed.";
  }
  if (file.size > MAX_PROFILE_PICTURE_BYTES) {
    return "Profile picture must be 500 KB or smaller.";
  }
  return null;
}
