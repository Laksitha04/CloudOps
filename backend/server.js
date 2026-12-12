
require("dotenv").config();

const mongoose = require("mongoose");

const connectDB = require("./config/db");
const createApp = require("./app");

const app = createApp();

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
