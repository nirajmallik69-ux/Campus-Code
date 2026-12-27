const mongoose = require("mongoose");
const { extractCleanHandle } = require("../utils/handleUtils");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: false,
            trim: true,
            index: true,
            set: (val) => {
                if (!val || typeof val !== "string") return val;
                return val
                    .trim()
                    .replace(/\s+/g, " ")
                    .split(" ")
                    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : ""))
                    .join(" ");
            }
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        sicId: {
            type: String,
            required: false,
            uppercase: true,
            trim: true
        },

        year: {
            type: Number,
            required: false,
            min: 1,
            max: 5
        },

        // The last time `year` was set - either at onboarding or by
        // any subsequent manual/admin/automatic change. The yearly
        // auto-progression job (services/yearProgressionService.js)
        // uses this to know when a full year has passed since a
        // student's year was last touched, rather than counting from
        // account creation - so a manual correction (e.g. an admin
        // fixing a wrong year) restarts the one-year countdown from
        // that correction, not from whenever the account was made.
        yearUpdatedAt: {
            type: Date,
            default: null
        },

        termsAcceptedAt: {
            type: Date,
            default: null
        },

        branch: {
            type: String,
            required: false,
            enum: [
                "Computer Science and Engineering",
                "Electrical and Electronics Engineering",
                "VLSI",
                "Electronics and Communication Engineering",
                "IMCA",
                "MCA"
            ],
            default: "Computer Science and Engineering"
        },

        whatsappNumber: {
            type: String,
            required: false,
            trim: true
        },

        leetcodeUsername: {
            type: String,
            required: false,
            trim: true
        },

        codeforcesUsername: {
            type: String,
            required: false,
            trim: true
        },

        hackerrankUsername: {
            type: String,
            required: false,
            trim: true
        },

        codechefUsername: {
            type: String,
            required: false,
            trim: true
        },

        geeksforgeeksUsername: {
            type: String,
            required: false,
            trim: true
        },

        profilePicture: {
            type: String,
            default: null
        },

        profilePicturePublicId: {
            type: String,
            default: null
        },

        role: {
            type: String,
            enum: ["student", "admin"],
            default: "student"
        },

        campusRank: {
            type: Number,
            default: null,
            index: true
        },

        yearRank: {
            type: Number,
            default: null,
            index: true
        },

        totalPoints: {
            type: Number,
            default: 0,
            index: true
        },

        createdAt: {
            type: Date,
            default: Date.now
        }
    }
);

// Use partial unique indexes so null/missing values during onboarding do not collide
userSchema.index(
    { sicId: 1 },
    {
        unique: true,
        partialFilterExpression: { sicId: { $type: "string" } }
    }
);

userSchema.index(
    { leetcodeUsername: 1 },
    {
        unique: true,
        partialFilterExpression: { leetcodeUsername: { $type: "string" } }
    }
);

userSchema.index(
    { codeforcesUsername: 1 },
    {
        unique: true,
        partialFilterExpression: { codeforcesUsername: { $type: "string" } }
    }
);

userSchema.index(
    { hackerrankUsername: 1 },
    {
        unique: true,
        partialFilterExpression: { hackerrankUsername: { $type: "string" } }
    }
);

userSchema.index(
    { codechefUsername: 1 },
    {
        unique: true,
        partialFilterExpression: { codechefUsername: { $type: "string" } }
    }
);

userSchema.index(
    { geeksforgeeksUsername: 1 },
    {
        unique: true,
        partialFilterExpression: { geeksforgeeksUsername: { $type: "string" } }
    }
);

// Support newest-first admin pagination with and without a year filter.
userSchema.index({ role: 1, createdAt: -1, _id: -1 });
userSchema.index({ year: 1, role: 1, createdAt: -1, _id: -1 });
userSchema.index({ role: 1, totalPoints: -1 });
userSchema.index({ year: 1, yearRank: 1 });
userSchema.index({ role: 1, campusRank: 1 });

// Ensure coding handles are always stripped of '@' symbols and whitespace before persisting,
// and never stored as empty strings or literal nulls which would collide in unique indexes.
userSchema.pre("save", function () {
    const sanitizeHandle = (val) => {
        if (!val || typeof val !== "string") return undefined;
        return extractCleanHandle(val) || undefined;
    };

    const lc = sanitizeHandle(this.leetcodeUsername);
    if (lc) { this.leetcodeUsername = lc; } else { this.set("leetcodeUsername", undefined); }

    const cf = sanitizeHandle(this.codeforcesUsername);
    if (cf) { this.codeforcesUsername = cf; } else { this.set("codeforcesUsername", undefined); }

    const hr = sanitizeHandle(this.hackerrankUsername);
    if (hr) { this.hackerrankUsername = hr; } else { this.set("hackerrankUsername", undefined); }

    const cc = sanitizeHandle(this.codechefUsername);
    if (cc) { this.codechefUsername = cc; } else { this.set("codechefUsername", undefined); }

    const gfg = sanitizeHandle(this.geeksforgeeksUsername);
    if (gfg) { this.geeksforgeeksUsername = gfg; } else { this.set("geeksforgeeksUsername", undefined); }

    if (this.sicId !== undefined) {
        const cleanSic = (this.sicId || "").toString().replace(/[@\s]/g, "").trim().toUpperCase();
        if (cleanSic) { this.sicId = cleanSic; } else { this.set("sicId", undefined); }
    }
});

const User = mongoose.model("User", userSchema);

module.exports = User;