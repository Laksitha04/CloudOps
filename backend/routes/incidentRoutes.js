const express = require("express");
const mongoose = require("mongoose");
const Incident = require("../models/Incident");

const router = express.Router();

const SEVERITIES = ["Low", "Medium", "High", "Critical"];
const STATUSES = ["Open", "Investigating", "Resolved"];
const EDITABLE_FIELDS = ["title", "description", "severity", "status", "affectedService"];

function handleError(res, error) {
    if (error.name === "ValidationError") {
        return res.status(400).json({ message: error.message });
    }
    console.error(error);
    return res.status(500).json({ message: "Internal Server Error" });
}

function pickEditableFields(body = {}) {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {};
    }
    const picked = {};
    for (const field of EDITABLE_FIELDS) {
        if (body[field] !== undefined) {
            picked[field] = body[field];
        }
    }
    return picked;
}

// Create an incident
router.post("/", async (req, res) => {
    try {
        const incident = await Incident.create(pickEditableFields(req.body));
        res.status(201).json(incident);
    } catch (error) {
        handleError(res, error);
    }
});

// Get all incidents
// Get incidents with search and filters
router.get("/", async (req, res) => {
    try {
        const { severity, status, search } = req.query;
        if (search !== undefined && typeof search !== "string") {
            return res.status(400).json({
                message: "Invalid search parameter"
            });
        }

        if (severity && !SEVERITIES.includes(severity)) {
            return res.status(400).json({ message: "Invalid severity filter" });
        }

        if (status && !STATUSES.includes(status)) {
            return res.status(400).json({ message: "Invalid status filter" });
        }

        const filter = {};

        if (severity) {
            filter.severity = severity;
        }

        if (status) {
            filter.status = status;
        }

        if (search) {
            const safeSearch = search.replace(
                /[.*+?^${}()|[\]\\]/g, "\\$&"
            );

            filter.$or = [
                { title: { $regex: safeSearch, $options: "i" } },
                { description: { $regex: safeSearch, $options: "i" } },
                { affectedService: { $regex: safeSearch, $options: "i" } }
            ];
        }

        const incidents = await Incident.find(filter)
            .sort({ createdAt: -1 });

        res.json(incidents);
    } catch (error) {
        handleError(res, error);
    }
});
// Update an incident
router.put("/:id", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid incident id" });
        }

        const updates = pickEditableFields(req.body);

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ message: "No valid fields to update" });
        }

        const incident = await Incident.findByIdAndUpdate(
            req.params.id,
            updates,
            { new: true, runValidators: true }
        );

        if (!incident) {
            return res.status(404).json({
                message: "Incident not found"
            });
        }

        res.json(incident);
    } catch (error) {
        handleError(res, error);
    }
});

// Delete an incident
router.delete("/:id", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid incident id" });
        }

        const incident = await Incident.findByIdAndDelete(
            req.params.id
        );

        if (!incident) {
            return res.status(404).json({
                message: "Incident not found"
            });
        }

        res.json({ message: "Incident deleted successfully" });
    } catch (error) {
        handleError(res, error);
    }
});
// Add a timeline update
router.post("/:id/timeline", async (req, res) => {
    try {
        const { note } = req.body || {};

        if (typeof note !== "string" || !note.trim()) {
            return res.status(400).json({
                message: "Timeline note is required"
            });
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid incident id" });
        }

        const incident = await Incident.findById(req.params.id);

        if (!incident) {
            return res.status(404).json({
                message: "Incident not found"
            });
        }

        incident.timeline.push({ note: note.trim() });

        await incident.save();

        res.json(incident);
    } catch (error) {
        handleError(res, error);
    }
});

module.exports = router;
