const z = require("zod");
const { extractCleanHandle } = require("../utils/handleUtils");
const { validateIndianMobile } = require("../utils/phoneUtils");

const sendOtpSchema = z.object({
    email: z
        .string()
        .email("Invalid email address.")
        .endsWith("@silicon.ac.in", "Use only your Silicon email.")
        .transform((email) => email.toLowerCase().trim())
});

const verifyOtpSchema = z.object({
    email: z
        .string()
        .email("Invalid email address.")
        .endsWith("@silicon.ac.in", "Use only your Silicon email.")
        .transform((email) => email.toLowerCase().trim()),

    otp: z
        .union([z.string(), z.number()])
        .transform((otp) => String(otp))
        .refine((otp) => /^\d{6}$/.test(otp), {
            message: "OTP must be exactly 6 digits."
        })
});

const ALLOWED_BRANCHES = [
    "Computer Science and Engineering",
    "Electrical and Electronics Engineering",
    "VLSI",
    "Electronics and Communication Engineering",
    "IMCA",
    "MCA"
];

// Reusable handle sanitizer: extracts handle from URLs, drops placeholders, and strips spaces/@
const cleanHandle = (val) => extractCleanHandle(val);

const completeProfileSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, "Name must be at least 2 characters long")
        .transform((val) =>
            val
                .replace(/\s+/g, " ")
                .split(" ")
                .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : ""))
                .join(" ")
        ),

    sicId: z
        .string()
        .trim()
        .transform((val) => val.replace(/[@\s]/g, "").toUpperCase())
        .refine((val) => val.length >= 3, { message: "SIC ID is required." }),

    year: z
        .number()
        .int("Year must be an integer")
        .min(1, "Year must be between 1 and 5")
        .max(5, "Year must be between 1 and 5"),

    branch: z
        .enum(ALLOWED_BRANCHES, {
            errorMap: () => ({ message: "Please select a valid branch." })
        })
        .default("Computer Science and Engineering"),

    whatsappNumber: z
        .string()
        .trim()
        .transform((val) => {
            const res = validateIndianMobile(val);
            return res.valid ? res.clean : val.replace(/\D/g, "");
        })
        .refine((val) => validateIndianMobile(val).valid, {
            message: "Enter a valid 10-digit Indian WhatsApp number (e.g. 9876543210). Absurd or dummy numbers are not allowed."
        }),

    leetcodeUsername: z
        .string()
        .optional()
        .transform(cleanHandle),

    codeforcesUsername: z
        .string()
        .optional()
        .transform(cleanHandle),

    hackerrankUsername: z
        .string()
        .optional()
        .transform(cleanHandle),

    codechefUsername: z
        .string()
        .optional()
        .transform(cleanHandle),

    geeksforgeeksUsername: z
        .string()
        .optional()
        .transform(cleanHandle),

    termsAccepted: z
        .boolean()
        .optional()
        .default(true)
}).refine(
    (data) => Boolean(data.leetcodeUsername || data.codeforcesUsername || data.hackerrankUsername || data.codechefUsername || data.geeksforgeeksUsername),
    {
        message: "Please provide at least one coding profile (LeetCode, Codeforces, HackerRank, CodeChef, or GeeksforGeeks).",
        path: ["leetcodeUsername"]
    }
);

const updateProfileSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, "Name must be at least 2 characters long")
        .transform((val) =>
            val
                .replace(/\s+/g, " ")
                .split(" ")
                .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : ""))
                .join(" ")
        )
        .optional(),

    year: z
        .number()
        .int("Year must be an integer")
        .min(1, "Year must be between 1 and 5")
        .max(5, "Year must be between 1 and 5")
        .optional(),

    branch: z
        .enum(ALLOWED_BRANCHES, {
            errorMap: () => ({ message: "Please select a valid branch." })
        })
        .optional(),

    whatsappNumber: z
        .string()
        .trim()
        .transform((val) => {
            const res = validateIndianMobile(val);
            return res.valid ? res.clean : val.replace(/\D/g, "");
        })
        .refine((val) => validateIndianMobile(val).valid, {
            message: "Enter a valid 10-digit Indian WhatsApp number (e.g. 9876543210). Absurd or dummy numbers are not allowed."
        })
        .optional(),

    leetcodeUsername: z
        .string()
        .optional()
        .transform(cleanHandle),

    codeforcesUsername: z
        .string()
        .optional()
        .transform(cleanHandle),

    hackerrankUsername: z
        .string()
        .optional()
        .transform(cleanHandle),

    codechefUsername: z
        .string()
        .optional()
        .transform(cleanHandle),

    geeksforgeeksUsername: z
        .string()
        .optional()
        .transform(cleanHandle)
});

module.exports = {
    ALLOWED_BRANCHES,
    sendOtpSchema,
    verifyOtpSchema,
    completeProfileSchema,
    updateProfileSchema
};