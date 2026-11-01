const express = require("express");
const router = express.Router();
const transporter = require("../config/email");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const rateLimit = require("express-rate-limit");
const crypto = require("crypto");

const authenticateToken = require("../middleware/authMiddleware");
const User = require("../models/User");
const OTP = require("../models/OTP");
const RefreshToken = require("../models/RefreshToken");
const LeetCodeStats = require("../models/LeetCodeStats");
const CodeforcesStats = require("../models/CodeforcesStats");
const HackerRankStats = require("../models/HackerRankStats");
const CodeChefStats = require("../models/CodeChefStats");
const GeeksforGeeksStats = require("../models/GeeksforGeeksStats");
const {
    syncStudentStats,
    syncStudentCodeforcesStats,
    syncStudentHackerRankStats,
    syncStudentCodeChefStats,
    syncStudentGeeksforGeeksStats
} = require("../services/syncService");
const { refreshAllCampusRanks } = require("../services/rankService");
const { calculateAcademicYearFromSic } = require("../services/yearProgressionService");

const escapeRegex = (s) => (s ? String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : "");

const {
    sendOtpSchema,
    verifyOtpSchema,
    completeProfileSchema,
    updateProfileSchema
} = require("../validation/authValidation");

const asyncHandler = require("../middleware/asyncHandler");


const REFRESH_TOKEN_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

const createRefreshToken = async (userId) => {

    const refreshToken = crypto.randomBytes(64).toString("hex");

    const tokenHash = crypto
        .createHash("sha256")
        .update(refreshToken)
        .digest("hex");

    await RefreshToken.create({
        userId,
        tokenHash,
        expiresAt: new Date(
            Date.now() + REFRESH_TOKEN_LIFETIME_MS
        )
    });

    return refreshToken;
};


// Per-email OTP limiter: allows at most 4 OTP requests per email in 15 minutes.
// This ensures students sharing a college/hostel Wi-Fi NAT don't block each other.
const otpEmailLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 4,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (req) => {
        const email = req.body?.email;
        if (typeof email === "string" && email.trim()) {
            return `email_${email.trim().toLowerCase()}`;
        }
        return req.ip;
    },
    message: {
        message: "Too many OTP requests for this email. Please wait 15 minutes before requesting another code."
    }
});

// Per-IP OTP safety net: prevents automated bots from flooding /send-otp with thousands of different emails.
// Set generously to 120 requests per 15 minutes so an entire computer lab on campus Wi-Fi can register smoothly.
const otpIpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 120,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        message: "Too many requests from this network. Please try again later."
    }
});

/*
    SEND OTP
*/

router.post(
    "/send-otp",
    otpIpLimiter,
    otpEmailLimiter,
    asyncHandler(async (req, res) => {

        const result = sendOtpSchema.safeParse(req.body);

        if (!result.success) {
            return res.status(400).json({
                message: result.error.issues[0].message
            });
        }

        const email = result.data.email;


        // OTP limiter per email

        const existingOtp = await OTP.findOne({ email });

        if (existingOtp) {

            const elapsedTime =
                Date.now() - existingOtp.createdAt.getTime();

            if (elapsedTime < 60 * 1000) {

                const remainingSeconds = Math.ceil(
                    (60 * 1000 - elapsedTime) / 1000
                );

                return res.status(429).json({
                    message: `Please wait ${remainingSeconds} seconds before requesting another OTP.`
                });
            }
        }


        // Generate OTP

        const otp = Math.floor(
            100000 + Math.random() * 900000
        );


        // Hash OTP before storing it

        const otpHash = await bcrypt.hash(
            otp.toString(),
            10
        );


        // Remove existing OTP

        await OTP.deleteMany({ email });


        // Store hashed OTP

        await OTP.create({
            email,
            otpHash,
            expiresAt: new Date(
                Date.now() + 5 * 60 * 1000
            )
        });


        const mailOptions = {

            from: `"Campus Code" <${process.env.EMAIL_USER}>`,

            to: email,

            subject: "Campus Code verification code",

            html: `
                <div style="
                    margin: 0;
                    padding: 40px 20px;
                    background-color: #0b1120;
                    font-family: Arial, Helvetica, sans-serif;
                ">

                    <div style="
                        max-width: 560px;
                        margin: auto;
                    ">

                        <div style="
                            text-align: center;
                            padding: 10px 0 28px;
                        ">

                            <div style="
                                font-size: 28px;
                                font-weight: 800;
                                letter-spacing: 1px;
                                color: #ffffff;
                            ">
                                CAMPUS CODE
                            </div>

                            <div style="
                                margin-top: 8px;
                                font-size: 13px;
                                color: #8fa3bf;
                                letter-spacing: 0.5px;
                            ">
                                Learn • Solve • Compete
                            </div>

                        </div>


                        <div style="
                            background-color: #ffffff;
                            border-radius: 16px;
                            padding: 42px 35px;
                            text-align: center;
                        ">

                            <div style="
                                font-size: 28px;
                                font-weight: 700;
                                color: #111827;
                                margin-bottom: 12px;
                            ">
                                Verify your email
                            </div>


                            <div style="
                                font-size: 15px;
                                line-height: 24px;
                                color: #64748b;
                                margin-bottom: 30px;
                            ">
                                Use the verification code below to
                                continue to Campus Code.
                            </div>


                            <div style="
                                display: inline-block;
                                background-color: #f1f5ff;
                                border: 1px solid #dbe5ff;
                                border-radius: 12px;
                                padding: 18px 30px;
                                margin-bottom: 20px;
                            ">

                                <div style="
                                    font-size: 34px;
                                    font-weight: 800;
                                    letter-spacing: 8px;
                                    color: #2563eb;
                                ">
                                    ${otp}
                                </div>

                            </div>


                            <div style="
                                font-size: 13px;
                                color: #64748b;
                                margin-bottom: 30px;
                            ">
                                This code expires in
                                <strong>5 minutes</strong>.
                            </div>


                            <div style="
                                height: 1px;
                                background-color: #e5e7eb;
                                margin: 0 0 25px;
                            "></div>


                            <div style="
                                font-size: 12px;
                                line-height: 20px;
                                color: #94a3b8;
                            ">
                                If you didn't request this verification
                                code, you can safely ignore this email.
                            </div>

                        </div>


                        <div style="
                            text-align: center;
                            padding: 25px 0 5px;
                            font-size: 12px;
                            color: #64748b;
                        ">
                            CAMPUS CODE • ${new Date().getFullYear()}
                        </div>

                    </div>

                </div>
            `
        };


        try {

            await transporter.sendMail(mailOptions);

            return res.json({
                message: "OTP sent successfully."
            });

        } catch (error) {

            console.error(
                "Error sending OTP email:",
                error
            );

            await OTP.deleteMany({ email });

            return res.status(500).json({
                message: "Failed to send OTP email."
            });
        }

    })
);


/*
    VERIFY OTP
*/

router.post(
    "/verify-otp",
    asyncHandler(async (req, res) => {

        const result = verifyOtpSchema.safeParse(req.body);

        if (!result.success) {
            return res.status(400).json({
                message: result.error.issues[0].message
            });
        }

        const email = result.data.email;
        const enteredOtp = result.data.otp;


        if (!email || !enteredOtp) {
            return res.status(400).json({
                message: "Email and OTP are required."
            });
        }


        const storedOtp = await OTP.findOne({ email });


        if (!storedOtp) {
            return res.status(400).json({
                message:
                    "No OTP found. Please request a new OTP."
            });
        }


        // Check expiration

        if (
            Date.now() >
            storedOtp.expiresAt.getTime()
        ) {

            await OTP.deleteOne({
                _id: storedOtp._id
            });

            return res.status(400).json({
                message:
                    "OTP has expired. Please request a new OTP."
            });
        }


        // Maximum 5 attempts

        if (storedOtp.attempts >= 5) {

            await OTP.deleteOne({
                _id: storedOtp._id
            });

            return res.status(429).json({
                message:
                    "Too many incorrect attempts. Please request a new OTP."
            });
        }


        // Compare OTP with stored hash

        const isValid = await bcrypt.compare(
            enteredOtp,
            storedOtp.otpHash
        );


        if (!isValid) {

            storedOtp.attempts += 1;

            await storedOtp.save();

            return res.status(400).json({
                message: "Invalid OTP."
            });
        }


        // OTP successfully verified

        await OTP.deleteOne({
            _id: storedOtp._id
        });


        // Find existing user or create new one

        let user = await User.findOne({ email });


        if (!user) {
            try {
                user = await User.create({
                    email
                });
            } catch (createErr) {
                if (createErr.code === 11000) {
                    user = await User.findOne({ email });
                }
                if (!user) {
                    throw createErr;
                }
            }
        }


        // Generate access token

        const accessToken = jwt.sign(
            {
                userId: user._id,
                email: user.email,
                name: user.name || "Admin"
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "15m"
            }
        );


        // Generate refresh token

        const refreshToken =
            await createRefreshToken(user._id);


        return res.json({

            message:
                "OTP verified successfully.",

            accessToken,

            refreshToken
        });

    })
);


/*
    COMPLETE / UPDATE PROFILE
*/

router.post(
    "/complete-profile",
    authenticateToken,
    asyncHandler(async (req, res) => {

        const result = completeProfileSchema.safeParse(req.body);

        if (!result.success) {
            return res.status(400).json({
                message: result.error.issues[0].message
            });
        }

        const {
            name,
            sicId,
            year,
            branch,
            whatsappNumber,
            leetcodeUsername,
            codeforcesUsername,
            hackerrankUsername,
            codechefUsername,
            geeksforgeeksUsername
        } = result.data;

        const email = req.user.email;

        // Find the account created after OTP verification
        const user = await User.findOne({ email });

        if (!user) {
            return res.status(404).json({
                message: "User account not found."
            });
        }

        // Profile has already been completed
        if (
            user.name ||
            user.sicId ||
            user.year ||
            user.whatsappNumber ||
            user.leetcodeUsername ||
            user.codeforcesUsername ||
            user.hackerrankUsername ||
            user.codechefUsername ||
            user.geeksforgeeksUsername
        ) {
            return res.status(409).json({
                message: "Profile already exists."
            });
        }

        // Check duplicate SIC ID
        const existingSic = await User.findOne({
            sicId,
            _id: { $ne: user._id }
        });

        if (existingSic) {
            return res.status(409).json({
                message: "SIC ID is already registered."
            });
        }

        // Check duplicate LeetCode username if provided
        if (leetcodeUsername) {
            const existingLeetcode = await User.findOne({
                leetcodeUsername: new RegExp("^" + escapeRegex(leetcodeUsername) + "$", "i"),
                _id: { $ne: user._id }
            });

            if (existingLeetcode) {
                return res.status(409).json({
                    message: "LeetCode username is already registered."
                });
            }
        }

        // Check duplicate Codeforces username if provided
        if (codeforcesUsername) {
            const existingCf = await User.findOne({
                codeforcesUsername: new RegExp("^" + escapeRegex(codeforcesUsername) + "$", "i"),
                _id: { $ne: user._id }
            });

            if (existingCf) {
                return res.status(409).json({
                    message: "Codeforces username is already registered."
                });
            }
        }

        // Check duplicate HackerRank username if provided
        if (hackerrankUsername) {
            const existingHr = await User.findOne({
                hackerrankUsername: new RegExp("^" + escapeRegex(hackerrankUsername) + "$", "i"),
                _id: { $ne: user._id }
            });

            if (existingHr) {
                return res.status(409).json({
                    message: "HackerRank username is already registered."
                });
            }
        }

        // Check duplicate CodeChef username if provided
        if (codechefUsername) {
            const existingCc = await User.findOne({
                codechefUsername: new RegExp("^" + escapeRegex(codechefUsername) + "$", "i"),
                _id: { $ne: user._id }
            });

            if (existingCc) {
                return res.status(409).json({
                    message: "CodeChef username is already registered."
                });
            }
        }

        // Check duplicate GeeksforGeeks username if provided
        if (geeksforgeeksUsername) {
            const existingGfg = await User.findOne({
                geeksforgeeksUsername: new RegExp("^" + escapeRegex(geeksforgeeksUsername) + "$", "i"),
                _id: { $ne: user._id }
            });

            if (existingGfg) {
                return res.status(409).json({
                    message: "GeeksforGeeks username is already registered."
                });
            }
        }

        // Derive academic year from SIC ID and reject graduated batches
        const sicResult = calculateAcademicYearFromSic(sicId, branch);
        if (sicResult) {
            if (sicResult.isGraduated) {
                return res.status(400).json({
                    message: `According to your SIC ID (${sicId}), your batch (${sicResult.program}) has already graduated. Only currently enrolled students are eligible.`
                });
            }
            // Allow manual year if provided within valid bounds for the program (e.g., year-back student),
            // otherwise default to the calculated year from SIC ID!
            if (year && Number(year) >= 1 && Number(year) <= sicResult.maxYear) {
                user.year = Number(year);
            } else {
                user.year = sicResult.calculatedYear;
            }
        } else {
            user.year = year;
        }

        // Complete the existing account
        user.name = name;
        user.sicId = sicId;
        user.branch = branch || "Computer Science and Engineering";
        user.termsAcceptedAt = new Date();
        user.yearUpdatedAt = new Date();
        user.whatsappNumber = whatsappNumber;
        if (leetcodeUsername) user.leetcodeUsername = leetcodeUsername;
        if (codeforcesUsername) user.codeforcesUsername = codeforcesUsername;
        if (hackerrankUsername) user.hackerrankUsername = hackerrankUsername;
        if (codechefUsername) user.codechefUsername = codechefUsername;
        if (geeksforgeeksUsername) user.geeksforgeeksUsername = geeksforgeeksUsername;

        await user.save();

        // Initialize and sync stats documents across platforms idempotently
        const syncPromises = [];

        if (user.leetcodeUsername) {
            syncPromises.push(
                LeetCodeStats.findOneAndUpdate(
                    { userId: user._id },
                    { $set: { leetcodeUsername: user.leetcodeUsername } },
                    { upsert: true, returnDocument: "after" }
                ).then((stats) => syncStudentStats(stats, { force: true })).catch((e) => {
                    console.error(`Initial LeetCode sync error for ${user.leetcodeUsername}:`, e.message);
                })
            );
        }

        if (user.codeforcesUsername) {
            syncPromises.push(
                CodeforcesStats.findOneAndUpdate(
                    { userId: user._id },
                    { $set: { codeforcesUsername: user.codeforcesUsername } },
                    { upsert: true, returnDocument: "after" }
                ).then((stats) => syncStudentCodeforcesStats(stats, { force: true })).catch((e) => {
                    console.error(`Initial Codeforces sync error for ${user.codeforcesUsername}:`, e.message);
                })
            );
        }

        if (user.hackerrankUsername) {
            syncPromises.push(
                HackerRankStats.findOneAndUpdate(
                    { userId: user._id },
                    { $set: { hackerrankUsername: user.hackerrankUsername } },
                    { upsert: true, returnDocument: "after" }
                ).then((stats) => syncStudentHackerRankStats(stats, { force: true })).catch((e) => {
                    console.error(`Initial HackerRank sync error for ${user.hackerrankUsername}:`, e.message);
                })
            );
        }

        if (user.codechefUsername) {
            syncPromises.push(
                CodeChefStats.findOneAndUpdate(
                    { userId: user._id },
                    { $set: { codechefUsername: user.codechefUsername } },
                    { upsert: true, returnDocument: "after" }
                ).then((stats) => syncStudentCodeChefStats(stats, { force: true })).catch((e) => {
                    console.error(`Initial CodeChef sync error for ${user.codechefUsername}:`, e.message);
                })
            );
        }

        if (user.geeksforgeeksUsername) {
            syncPromises.push(
                GeeksforGeeksStats.findOneAndUpdate(
                    { userId: user._id },
                    { $set: { geeksforgeeksUsername: user.geeksforgeeksUsername } },
                    { upsert: true, returnDocument: "after" }
                ).then((stats) => syncStudentGeeksforGeeksStats(stats, { force: true })).catch((e) => {
                    console.error(`Initial GeeksforGeeks sync error for ${user.geeksforgeeksUsername}:`, e.message);
                })
            );
        }

        await Promise.allSettled(syncPromises);

        // Recalculate campus and year ranks across database so new student is instantly positioned with zero clash
        await refreshAllCampusRanks().catch((e) => console.error("[Registration] Ranking refresh error:", e.message));

        return res.status(201).json({
            message: "Profile created successfully.",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                sicId: user.sicId,
                year: user.year,
                branch: user.branch || "Computer Science and Engineering",
                termsAcceptedAt: user.termsAcceptedAt,
                leetcodeUsername: user.leetcodeUsername,
                codeforcesUsername: user.codeforcesUsername,
                hackerrankUsername: user.hackerrankUsername,
                codechefUsername: user.codechefUsername,
                geeksforgeeksUsername: user.geeksforgeeksUsername,
                profilePicture: user.profilePicture,
                role: user.role
            }
        });
    })
);

//Profile modificatons

router.patch(
    "/update-profile",
    authenticateToken,
    asyncHandler(async (req, res) => {
        const user = await User.findOne({
            email: req.user.email
        });

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        // Locked field checks: once set, handles can only be updated by an admin
        if (user.leetcodeUsername && req.body?.leetcodeUsername !== undefined && req.body.leetcodeUsername !== user.leetcodeUsername) {
            return res.status(403).json({
                message:
                    "Your LeetCode username is locked. Please contact an admin via the Dashboard page to change it."
            });
        }

        if (user.codeforcesUsername && req.body?.codeforcesUsername !== undefined && req.body.codeforcesUsername !== user.codeforcesUsername) {
            return res.status(403).json({
                message:
                    "Your Codeforces username is locked. Please contact an admin via the Dashboard page to change it."
            });
        }

        if (user.hackerrankUsername && req.body?.hackerrankUsername !== undefined && req.body.hackerrankUsername !== user.hackerrankUsername) {
            return res.status(403).json({
                message:
                    "Your HackerRank username is locked. Please contact an admin via the Dashboard page to change it."
            });
        }

        if (user.codechefUsername && req.body?.codechefUsername !== undefined && req.body.codechefUsername !== user.codechefUsername) {
            return res.status(403).json({
                message:
                    "Your CodeChef username is locked. Please contact an admin via the Dashboard page to change it."
            });
        }

        if (user.geeksforgeeksUsername && req.body?.geeksforgeeksUsername !== undefined && req.body.geeksforgeeksUsername !== user.geeksforgeeksUsername) {
            return res.status(403).json({
                message:
                    "Your GeeksforGeeks username is locked. Please contact an admin via the Dashboard page to change it."
            });
        }

        const result = updateProfileSchema.safeParse(req.body);

        if (!result.success) {
            return res.status(400).json({
                message: result.error.issues[0].message
            });
        }

        const {
            name,
            year,
            branch,
            whatsappNumber,
            leetcodeUsername,
            codeforcesUsername,
            hackerrankUsername,
            codechefUsername,
            geeksforgeeksUsername
        } = result.data;

        if (name !== undefined) {
            user.name = name;
        }

        if (year !== undefined && year !== user.year) {
            if (user.sicId) {
                const sicResult = calculateAcademicYearFromSic(user.sicId, user.branch);
                if (sicResult && year > sicResult.maxYear) {
                    return res.status(400).json({
                        message: `Year cannot exceed ${sicResult.maxYear} for your program (${sicResult.program}).`
                    });
                }
            }
            user.year = year;
            user.yearUpdatedAt = new Date();
        }

        if (branch !== undefined) {
            user.branch = branch;
        }

        if (whatsappNumber !== undefined) {
            user.whatsappNumber = whatsappNumber;
        }

        const syncPromises = [];

        // If LeetCode username wasn't set yet, allow initial link
        if (!user.leetcodeUsername && leetcodeUsername) {
            const existingLc = await User.findOne({
                leetcodeUsername: new RegExp("^" + escapeRegex(leetcodeUsername) + "$", "i"),
                _id: { $ne: user._id }
            });
            if (existingLc) {
                return res.status(409).json({ message: "LeetCode username is already registered." });
            }
            user.leetcodeUsername = leetcodeUsername;
            syncPromises.push(
                LeetCodeStats.findOneAndUpdate(
                    { userId: user._id },
                    { $set: { leetcodeUsername } },
                    { upsert: true, returnDocument: "after" }
                ).then((doc) => syncStudentStats(doc, { force: true })).catch(() => {})
            );
        }

        // If Codeforces username wasn't set yet, allow initial link
        if (!user.codeforcesUsername && codeforcesUsername) {
            const existingCf = await User.findOne({
                codeforcesUsername: new RegExp("^" + escapeRegex(codeforcesUsername) + "$", "i"),
                _id: { $ne: user._id }
            });
            if (existingCf) {
                return res.status(409).json({ message: "Codeforces username is already registered." });
            }
            user.codeforcesUsername = codeforcesUsername;
            syncPromises.push(
                CodeforcesStats.findOneAndUpdate(
                    { userId: user._id },
                    { $set: { codeforcesUsername } },
                    { upsert: true, returnDocument: "after" }
                ).then((doc) => syncStudentCodeforcesStats(doc, { force: true })).catch(() => {})
            );
        }

        // If HackerRank username wasn't set yet, allow initial link
        if (!user.hackerrankUsername && hackerrankUsername) {
            const existingHr = await User.findOne({
                hackerrankUsername: new RegExp("^" + escapeRegex(hackerrankUsername) + "$", "i"),
                _id: { $ne: user._id }
            });
            if (existingHr) {
                return res.status(409).json({ message: "HackerRank username is already registered." });
            }
            user.hackerrankUsername = hackerrankUsername;
            syncPromises.push(
                HackerRankStats.findOneAndUpdate(
                    { userId: user._id },
                    { $set: { hackerrankUsername } },
                    { upsert: true, returnDocument: "after" }
                ).then((doc) => syncStudentHackerRankStats(doc, { force: true })).catch(() => {})
            );
        }

        // If CodeChef username wasn't set yet, allow initial link
        if (!user.codechefUsername && codechefUsername) {
            const existingCc = await User.findOne({
                codechefUsername: new RegExp("^" + escapeRegex(codechefUsername) + "$", "i"),
                _id: { $ne: user._id }
            });
            if (existingCc) {
                return res.status(409).json({ message: "CodeChef username is already registered." });
            }
            user.codechefUsername = codechefUsername;
            syncPromises.push(
                CodeChefStats.findOneAndUpdate(
                    { userId: user._id },
                    { $set: { codechefUsername } },
                    { upsert: true, returnDocument: "after" }
                ).then((doc) => syncStudentCodeChefStats(doc, { force: true })).catch(() => {})
            );
        }

        // If GeeksforGeeks username wasn't set yet, allow initial link
        if (!user.geeksforgeeksUsername && geeksforgeeksUsername) {
            const existingGfg = await User.findOne({
                geeksforgeeksUsername: new RegExp("^" + escapeRegex(geeksforgeeksUsername) + "$", "i"),
                _id: { $ne: user._id }
            });
            if (existingGfg) {
                return res.status(409).json({ message: "GeeksforGeeks username is already registered." });
            }
            user.geeksforgeeksUsername = geeksforgeeksUsername;
            syncPromises.push(
                GeeksforGeeksStats.findOneAndUpdate(
                    { userId: user._id },
                    { $set: { geeksforgeeksUsername } },
                    { upsert: true, returnDocument: "after" }
                ).then((doc) => syncStudentGeeksforGeeksStats(doc, { force: true })).catch(() => {})
            );
        }

        await user.save();
        await Promise.allSettled(syncPromises);

        // Recalculate campus and year ranks across database
        await refreshAllCampusRanks().catch((e) => console.error("[Update Profile] Ranking refresh error:", e.message));

        return res.json({
            message: "Profile updated successfully.",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                sicId: user.sicId,
                year: user.year,
                branch: user.branch || "Computer Science and Engineering",
                termsAcceptedAt: user.termsAcceptedAt,
                whatsappNumber: user.whatsappNumber,
                leetcodeUsername: user.leetcodeUsername,
                codeforcesUsername: user.codeforcesUsername,
                hackerrankUsername: user.hackerrankUsername,
                codechefUsername: user.codechefUsername,
                geeksforgeeksUsername: user.geeksforgeeksUsername,
                profilePicture: user.profilePicture,
                role: user.role
            }
        });
    })
);


/*
    REFRESH ACCESS TOKEN
*/

router.post(
    "/refresh",
    asyncHandler(async (req, res) => {

        const { refreshToken } = req.body;


        if (!refreshToken) {

            return res.status(401).json({
                message:
                    "Refresh token is required."
            });
        }


        const tokenHash = crypto
            .createHash("sha256")
            .update(refreshToken)
            .digest("hex");


        const storedToken =
            await RefreshToken.findOne({
                tokenHash
            });


        if (!storedToken) {

            return res.status(401).json({
                message:
                    "Invalid refresh token."
            });
        }


        if (
            storedToken.expiresAt <
            new Date()
        ) {

            await RefreshToken.deleteOne({
                _id: storedToken._id
            });

            return res.status(401).json({
                message:
                    "Refresh token has expired."
            });
        }


        const user =
            await User.findById(
                storedToken.userId
            );


        if (!user) {

            await RefreshToken.deleteOne({
                _id: storedToken._id
            });

            return res.status(401).json({
                message:
                    "User not found."
            });
        }


        const accessToken = jwt.sign(
            {
                userId: user._id,
                email: user.email,
                name: user.name || "Admin"
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "15m"
            }
        );


        // Sliding window: extend the refresh token's expiration date by another 30 days on active use
        storedToken.expiresAt = new Date(Date.now() + REFRESH_TOKEN_LIFETIME_MS);
        await storedToken.save();

        return res.json({
            accessToken
        });

    })
);


/*
    LOGOUT
*/

router.post(
    "/logout",
    asyncHandler(async (req, res) => {

        const { refreshToken } = req.body;


        if (!refreshToken) {

            return res.status(400).json({
                message:
                    "Refresh token is required."
            });
        }


        const tokenHash = crypto
            .createHash("sha256")
            .update(refreshToken)
            .digest("hex");


        await RefreshToken.deleteOne({
            tokenHash
        });


        return res.json({
            message:
                "Logged out successfully."
        });

    })
);

//My profile

router.get(
    "/me",
    authenticateToken,
    asyncHandler(async (req, res) => {

        // Find the logged-in user
        const user = await User.findById(
            req.user.userId
        ).select("-__v");

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        // Find the user's statistics across platforms
        const [stats, cfStats, hrStats, ccStats, gfgStats] = await Promise.all([
            LeetCodeStats.findOne({ userId: user._id }).select("-__v"),
            CodeforcesStats.findOne({ userId: user._id }).select("-__v"),
            HackerRankStats.findOne({ userId: user._id }).select("-__v"),
            CodeChefStats.findOne({ userId: user._id }).select("-__v"),
            GeeksforGeeksStats.findOne({ userId: user._id }).select("-__v")
        ]);

        return res.json({
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                sicId: user.sicId,
                year: user.year,
                branch: user.branch || "Computer Science and Engineering",
                termsAcceptedAt: user.termsAcceptedAt,
                whatsappNumber: user.whatsappNumber,
                leetcodeUsername: user.leetcodeUsername,
                codeforcesUsername: user.codeforcesUsername,
                hackerrankUsername: user.hackerrankUsername,
                codechefUsername: user.codechefUsername,
                geeksforgeeksUsername: user.geeksforgeeksUsername,
                profilePicture: user.profilePicture,
                role: user.role
            },

            leetcode: stats
                ? {
                    totalSolved: stats.totalSolved,
                    easySolved: stats.easySolved,
                    mediumSolved: stats.mediumSolved,
                    hardSolved: stats.hardSolved,
                    points: stats.leetcodePoints,
                    leetcodeRank: stats.leetcodeRank,
                    lastUpdated: stats.lastUpdated
                }
                : null,

            codeforces: cfStats
                ? {
                    rating: cfStats.rating,
                    rank: cfStats.rank,
                    easySolved: cfStats.easySolved,
                    mediumSolved: cfStats.mediumSolved,
                    hardSolved: cfStats.hardSolved,
                    totalSolved: cfStats.totalSolved,
                    points: cfStats.codeforcesPoints || cfStats.points,
                    lastUpdated: cfStats.lastUpdated
                }
                : null,

            hackerrank: hrStats
                ? {
                    easySolved: hrStats.easySolved,
                    mediumSolved: hrStats.mediumSolved,
                    hardSolved: hrStats.hardSolved,
                    totalSolved: hrStats.totalSolved,
                    points: hrStats.hackerrankPoints || hrStats.points,
                    badgesCount: hrStats.badgesCount,
                    starsCount: hrStats.starsCount,
                    certificatesCount: hrStats.certificatesCount,
                    lastUpdated: hrStats.lastUpdated
                }
                : null,

            codechef: ccStats
                ? {
                    rating: ccStats.rating,
                    maxRating: ccStats.maxRating,
                    stars: ccStats.stars,
                    globalRank: ccStats.globalRank,
                    countryRank: ccStats.countryRank,
                    easySolved: ccStats.easySolved,
                    mediumSolved: ccStats.mediumSolved,
                    hardSolved: ccStats.hardSolved,
                    totalSolved: ccStats.totalSolved,
                    points: ccStats.codechefPoints,
                    lastUpdated: ccStats.lastUpdated
                }
                : null,

            geeksforgeeks: gfgStats
                ? {
                    totalSolved: gfgStats.totalSolved,
                    basicSolved: gfgStats.basicSolved,
                    easySolved: gfgStats.easySolved,
                    mediumSolved: gfgStats.mediumSolved,
                    hardSolved: gfgStats.hardSolved,
                    points: gfgStats.geeksforgeeksPoints,
                    codingScore: gfgStats.codingScore,
                    instituteRank: gfgStats.instituteRank,
                    lastUpdated: gfgStats.lastUpdated
                }
                : null
        });

    })
);


module.exports = router;