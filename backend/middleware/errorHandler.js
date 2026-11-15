const { sendErrorAlert } = require("../services/errorAlertService");

const errorHandler = (err, req, res, next) => {
    console.error("[ErrorHandler]", err);

    // MongoDB Duplicate Key Error (E11000)
    if (err.code === 11000 || (err.name === "MongoServerError" && err.code === 11000)) {
        const field = Object.keys(err.keyValue || {})[0] || "field";
        const platformNames = {
            hackerrankUsername: "HackerRank username",
            leetcodeUsername: "LeetCode username",
            codeforcesUsername: "Codeforces username",
            codechefUsername: "CodeChef username",
            geeksforgeeksUsername: "GeeksforGeeks username",
            sicId: "SIC ID",
            email: "Email address"
        };
        const label = platformNames[field] || field;
        return res.status(409).json({
            message: `${label} is already registered by another account.`
        });
    }

    // Mongoose Validation Error
    if (err.name === "ValidationError") {
        const messages = Object.values(err.errors || {}).map((e) => e.message);
        return res.status(400).json({
            message: messages[0] || "Validation failed."
        });
    }

    // Mongoose Cast Error (e.g. invalid ObjectId)
    if (err.name === "CastError") {
        return res.status(400).json({
            message: `Invalid format for ${err.path || "identifier"}.`
        });
    }

    const statusCode = err.statusCode || 500;

    // Dispatch background email alert to admin for critical 500 errors
    if (statusCode === 500) {
        sendErrorAlert({ err, req });
    }

    res.status(statusCode).json({
        message:
            statusCode === 500
                ? (err.message && !err.message.includes("failed with status code")
                    ? err.message
                    : "An unexpected error occurred. Please try again.")
                : err.message
    });
};

module.exports = errorHandler;
