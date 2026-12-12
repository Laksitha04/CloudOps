
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const rateLimit = require("express-rate-limit");
require("dotenv").config();

const connectDB = require("./config/db");

const app = express();

const allowedOrigin =
    process.env.CORS_ORIGIN || "http://localhost:5173";

app.use(cors({ origin: allowedOrigin }));
app.use(express.json());

const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: 100,
    message: {
        message: "Too many requests. Please try again later."
    }
});

app.get("/", (req, res) => {
    res.send("CloudOps API is running");
});

const incidentRoutes = require("./routes/incidentRoutes");

app.use("/api/incidents", limiter, incidentRoutes);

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

const PORT = Number(process.env.PORT) || 5001;

const startServer = async () => {
    try {
        if (!process.env.MONGO_URI) {
            throw new Error("MONGO_URI is missing");
        }

        await connectDB();

        const server = app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

        server.on("error", (error) => {
            console.error("Server startup failed:", error.message);
            process.exit(1);
        });

        let shuttingDown = false;

        const shutdown = () => {
            if (shuttingDown) return;
            shuttingDown = true;

            console.log("Shutting down gracefully...");

            server.close(async () => {
                try {
                    await mongoose.disconnect();
                    console.log("MongoDB disconnected");
                    process.exit(0);
                } catch (error) {
                    console.error("Shutdown failed:", error.message);
                    process.exit(1);
                }
            });
        };

        process.on("SIGTERM", shutdown);
        process.on("SIGINT", shutdown);

    } catch (error) {
        console.error("Startup failed:", error.message);
        process.exit(1);
    }
};

startServer();
