const express = require("express");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./config/db");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
    res.json({ message: "CloudOps API is running!" });
});

const PORT = process.env.PORT || 5001;

connectDB().then(() => {
    const incidentRoutes = require("./routes/incidentRoutes");
    app.use("/api/incidents", incidentRoutes);
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
});