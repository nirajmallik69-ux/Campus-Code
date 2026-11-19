const z = require("zod");
const { extractCleanHandle } = require("../utils/handleUtils");
const { validateIndianMobile } = require("../utils/phoneUtils");

// Coerce because query params always arrive as strings.
const listStudentsQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().max(100).optional(),
    year: z.coerce.number().int().min(1).max(5).optional()
});

// undefined = field omitted (no change); null = explicitly clear the handle
const cleanHandle = (val) => (val === undefined ? undefined : extractCleanHandle(val) ?? null);

// Fields an admin is allowed to edit on a student's behalf.
// Email and SIC ID are deliberately excluded even here - both are
// used as lookup/identity keys elsewhere (login, public profile
// URLs), so changing them needs more care than a simple field edit
// and wasn't part of what was asked for.
const adminUpdateStudentSchema = z.object({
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
        .enum([
            "Computer Science and Engineering",
            "Electrical and Electronics Engineering",
            "VLSI",
            "Electronics and Communication Engineering",
            "IMCA",
            "MCA"
        ], {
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
        .nullable()
        .transform(cleanHandle),

    codeforcesUsername: z
        .string()
        .optional()
        .nullable()
        .transform(cleanHandle),

    hackerrankUsername: z
        .string()
        .optional()
        .nullable()
        .transform(cleanHandle),

    codechefUsername: z
        .string()
        .optional()
        .nullable()
        .transform(cleanHandle),

    geeksforgeeksUsername: z
        .string()
        .optional()
        .nullable()
        .transform(cleanHandle)
});

module.exports = {
    listStudentsQuerySchema,
    adminUpdateStudentSchema
};
