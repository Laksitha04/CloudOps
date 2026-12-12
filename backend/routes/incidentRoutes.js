const express = require("express");
const Incident = require("../models/Incident");

const router = express.Router();

// Create an incident
router.post("/", async (req, res) => {
    try {
        const incident = await Incident.create(req.body);
        res.status(201).json(incident);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Get all incidents
// Get incidents with search and filters
router.get("/", async (req, res) => {
    try {
        const { severity, status, search } = req.query;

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
        res.status(500).json({ message: error.message });
    }
});
// Update an incident
router.put("/:id", async (req, res) => {
    try {
        const incident = await Incident.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );

        if (!incident) {
            return res.status(404).json({
                message: "Incident not found"
            });
        }

        res.json(incident);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Delete an incident
router.delete("/:id", async (req, res) => {
    try {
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
        res.status(400).json({ message: error.message });
    }
});
// Add a timeline update
router.post("/:id/timeline", async (req, res) => {
    try {
        const { note } = req.body;

        if (typeof note !== "string" || !note.trim()) {
            return res.status(400).json({
                message: "Timeline note is required"
            });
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
        res.status(400).json({ message: error.message });
    }
});

module.exports = router;