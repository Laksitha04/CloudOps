const express = require("express");
const cors = require("cors");
const { rateLimit } = require("express-rate-limit");

const incidentRoutes = require("./routes/incidentRoutes");

// Production rate limit for the incident API. These defaults are part of the
// production security posture — do not weaken them. Tests pass an explicit
// `rateLimit` option to override behaviour for the test process only.
const PRODUCTION_RATE_LIMIT = Object.freeze({ windowMs: 60 * 1000, max: 100 });

function createApp({ rateLimit: rateLimitConfig } = {}) {
    const app = express();

    const allowedOrigin =
        process.env.CORS_ORIGIN || "http://localhost:5173";

    app.use(cors({ origin: allowedOrigin }));
    app.use(express.json());

    app.get("/", (req, res) => {
        res.send("CloudOps API is running");
    });

    if (rateLimitConfig === false) {
        app.use("/api/incidents", incidentRoutes);
    } else {
        const config = rateLimitConfig || PRODUCTION_RATE_LIMIT;
        const limiter = rateLimit({
            windowMs: config.windowMs,
            max: config.max,
            message: {
                message: "Too many requests. Please try again later."
            }
        });

        app.use("/api/incidents", limiter, incidentRoutes);
    }

    // Handle unknown routes
    app.use((req, res) => {
        res.status(404).json({
            message: "Not found"
        });
    });

    // Centralized error handling
    app.use((err, req, res, next) => {
        console.error(err);

        const status = err.statusCode || err.status || 500;

        res.status(status).json({
            message: status >= 500
                ? "Internal Server Error"
                : err.message
        });
    });

    return app;
}

module.exports = createApp;
module.exports.PRODUCTION_RATE_LIMIT = PRODUCTION_RATE_LIMIT;
