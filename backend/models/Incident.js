const mongoose = require("mongoose");

const incidentSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true
        },
        description: {
            type: String,
            required: true
        },
        severity: {
            type: String,
            enum: ["Low", "Medium", "High", "Critical"],
            required: true
        },
        status: {
            type: String,
            enum: ["Open", "Investigating", "Resolved"],
            default: "Open"
        },
        affectedService: {
            type: String,
            required: true
        },
        timeline: [
            {
                note: String,
                timestamp: {
                    type: Date,
                    default: Date.now
                }
            }
        ]
    },
    { timestamps: true }
);

module.exports = mongoose.model("Incident", incidentSchema);