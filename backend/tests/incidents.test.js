// API tests for the incident routes.
//
// These tests never connect to a database: the Incident model's data
// methods are replaced with an in-memory fake (see
// tests/helpers/fakeIncidentModel.js) that still runs the real Mongoose
// schema validation. Nothing here loads backend/.env or any credentials,
// no matter which directory the suite is started from. The rate limiter is
// disabled for this suite only, via the explicit `rateLimit: false` option;
// production keeps 100 requests/minute/IP (covered separately by
// tests/rateLimit.test.js).

const { describe, it, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const createApp = require("../app");
const {
    installFakes,
    resetFakes,
    failNextFind,
    mongoose
} = require("./helpers/fakeIncidentModel");

const VALID = {
    title: "API gateway returning 502s",
    description: "Upstream timeouts on /checkout since 09:40 UTC",
    severity: "High",
    affectedService: "api-gateway"
};

const NON_EXISTENT_ID = "507f1f77bcf86cd799439011";
const MALFORMED_IDS = ["not-an-id", "123", "zzzzzzzzzzzzzzzzzzzzzzzz"];

let app;
let api;

before(() => {
    installFakes();
    app = createApp({ rateLimit: false });
    api = request(app);

    // Isolation guard: importing the app and installing the fakes must not
    // have opened any database connection.
    assert.equal(
        mongoose.connection.readyState,
        0,
        "test bootstrap must never connect to MongoDB"
    );
});

beforeEach(() => {
    resetFakes();
});

after(() => {
    // mock.restoreAll is done by the runner's mock context teardown; the
    // final guard re-asserts the suite never connected.
    assert.equal(mongoose.connection.readyState, 0);
});

async function createIncident(overrides = {}) {
    const res = await api.post("/api/incidents").send({ ...VALID, ...overrides });
    assert.equal(res.status, 201, `setup create failed: ${JSON.stringify(res.body)}`);
    return res.body;
}

function assertMessage(res, status, message) {
    assert.equal(res.status, status, `expected ${status}, got ${res.status}: ${JSON.stringify(res.body)}`);
    assert.equal(res.body && res.body.message, message);
}

describe("creation and retrieval", () => {
    it("creates an incident with defaults applied (201)", async () => {
        const res = await api.post("/api/incidents").send(VALID);

        assert.equal(res.status, 201);
        assert.match(res.body._id, /^[0-9a-f]{24}$/);
        assert.equal(res.body.title, VALID.title);
        assert.equal(res.body.description, VALID.description);
        assert.equal(res.body.severity, "High");
        assert.equal(res.body.status, "Open");
        assert.equal(res.body.affectedService, VALID.affectedService);
        assert.deepEqual(res.body.timeline, []);
        assert.ok(res.body.createdAt, "createdAt present");
        assert.ok(res.body.updatedAt, "updatedAt present");
    });

    it("preserves an explicit status and accepts every severity", async () => {
        for (const severity of ["Low", "Medium", "High", "Critical"]) {
            const res = await api
                .post("/api/incidents")
                .send({ ...VALID, severity, status: "Investigating" });
            assert.equal(res.status, 201, severity);
            assert.equal(res.body.severity, severity);
            assert.equal(res.body.status, "Investigating");
        }
    });

    it("trims whitespace-padded string fields", async () => {
        const res = await api.post("/api/incidents").send({
            ...VALID,
            title: "  Padded title  ",
            description: "  Padded description  ",
            affectedService: "  billing  "
        });

        assert.equal(res.status, 201);
        assert.equal(res.body.title, "Padded title");
        assert.equal(res.body.description, "Padded description");
        assert.equal(res.body.affectedService, "billing");
    });

    it("ignores non-editable and unknown fields on create", async () => {
        const res = await api.post("/api/incidents").send({
            ...VALID,
            _id: NON_EXISTENT_ID,
            timeline: [{ note: "preset note" }],
            junk: "nope"
        });

        assert.equal(res.status, 201);
        assert.notEqual(res.body._id, NON_EXISTENT_ID);
        assert.deepEqual(res.body.timeline, []);
        assert.equal(res.body.junk, undefined);
    });

    it("returns an empty list from an empty store", async () => {
        const res = await api.get("/api/incidents");
        assert.equal(res.status, 200);
        assert.deepEqual(res.body, []);
    });

    it("lists incidents newest first", async () => {
        await createIncident({ title: "older incident" });
        await createIncident({ title: "newer incident" });

        const res = await api.get("/api/incidents");
        assert.equal(res.status, 200);
        assert.equal(res.body.length, 2);
        assert.equal(res.body[0].title, "newer incident");
        assert.equal(res.body[1].title, "older incident");
    });

    it("filters by severity and by status", async () => {
        await createIncident({ title: "high one", severity: "High", status: "Open" });
        await createIncident({ title: "low resolved", severity: "Low", status: "Resolved" });

        const bySeverity = await api.get("/api/incidents?severity=High");
        assert.equal(bySeverity.status, 200);
        assert.deepEqual(bySeverity.body.map((i) => i.title), ["high one"]);

        const byStatus = await api.get("/api/incidents?status=Resolved");
        assert.equal(byStatus.status, 200);
        assert.deepEqual(byStatus.body.map((i) => i.title), ["low resolved"]);
    });

    it("searches title, description, and affected service case-insensitively", async () => {
        await createIncident({
            title: "Database CPU at 98%",
            description: "primary node saturated",
            affectedService: "postgres-primary"
        });
        await createIncident({
            title: "Cache warmup",
            description: "redis cluster cold start",
            affectedService: "redis"
        });

        const byTitle = await api.get("/api/incidents?search=DATABASE");
        assert.equal(byTitle.status, 200);
        assert.deepEqual(byTitle.body.map((i) => i.title), ["Database CPU at 98%"]);

        const byDescription = await api.get("/api/incidents?search=saturated");
        assert.deepEqual(byDescription.body.map((i) => i.title), ["Database CPU at 98%"]);

        const byService = await api.get("/api/incidents?search=REDIS");
        assert.deepEqual(byService.body.map((i) => i.title), ["Cache warmup"]);
    });

    it("ignores empty severity and search filters", async () => {
        await createIncident();

        for (const path of ["/api/incidents?severity=", "/api/incidents?search="]) {
            const res = await api.get(path);
            assert.equal(res.status, 200, path);
            assert.equal(res.body.length, 1, path);
        }
    });

    it("get-by-id is not a route: returns the 404 catch-all", async () => {
        const created = await createIncident();
        const res = await api.get(`/api/incidents/${created._id}`);
        assertMessage(res, 404, "Not found");
    });

    it("health check at the API root", async () => {
        const res = await api.get("/");
        assert.equal(res.status, 200);
        assert.equal(res.text, "CloudOps API is running");
    });
});

describe("editing and deletion", () => {
    it("updates a single field and leaves the rest unchanged", async () => {
        const created = await createIncident();

        const res = await api
            .put(`/api/incidents/${created._id}`)
            .send({ title: "Renamed incident" });

        assert.equal(res.status, 200);
        assert.equal(res.body.title, "Renamed incident");
        assert.equal(res.body.description, VALID.description);
        assert.equal(res.body.severity, VALID.severity);
        assert.equal(res.body.status, "Open");
        assert.equal(res.body.affectedService, VALID.affectedService);
    });

    it("updates all five editable fields", async () => {
        const created = await createIncident();

        const res = await api.put(`/api/incidents/${created._id}`).send({
            title: "New title",
            description: "New description",
            severity: "Critical",
            status: "Resolved",
            affectedService: "checkout"
        });

        assert.equal(res.status, 200);
        assert.equal(res.body.title, "New title");
        assert.equal(res.body.description, "New description");
        assert.equal(res.body.severity, "Critical");
        assert.equal(res.body.status, "Resolved");
        assert.equal(res.body.affectedService, "checkout");
    });

    it("rejects empty and non-editable-only update bodies", async () => {
        const created = await createIncident();

        for (const body of [{}, { timeline: [] }, { foo: 1 }, { _id: NON_EXISTENT_ID }]) {
            const res = await api.put(`/api/incidents/${created._id}`).send(body);
            assertMessage(res, 400, "No valid fields to update");
        }
    });

    it("rejects invalid values on update and leaves the document unchanged", async () => {
        const created = await createIncident();

        const badTitle = await api
            .put(`/api/incidents/${created._id}`)
            .send({ title: "" });
        assert.equal(badTitle.status, 400);
        assert.match(badTitle.body.message, /title/);

        const badSeverity = await api
            .put(`/api/incidents/${created._id}`)
            .send({ severity: "Urgent" });
        assert.equal(badSeverity.status, 400);
        assert.match(badSeverity.body.message, /severity/);

        const list = await api.get("/api/incidents");
        assert.equal(list.body[0].title, VALID.title);
        assert.equal(list.body[0].severity, VALID.severity);
    });

    it("deletes an incident (200) and it no longer appears in the list", async () => {
        const created = await createIncident();

        const res = await api.delete(`/api/incidents/${created._id}`);
        assertMessage(res, 200, "Incident deleted successfully");

        const list = await api.get("/api/incidents");
        assert.deepEqual(list.body, []);
    });

    it("deleting twice returns 404 the second time", async () => {
        const created = await createIncident();
        await api.delete(`/api/incidents/${created._id}`);

        const res = await api.delete(`/api/incidents/${created._id}`);
        assertMessage(res, 404, "Incident not found");
    });
});

describe("incident id validation", () => {
    it("rejects malformed ids with 400 on PUT, DELETE, and timeline", async () => {
        for (const id of MALFORMED_IDS) {
            const put = await api.put(`/api/incidents/${id}`).send({ title: "x" });
            assertMessage(put, 400, "Invalid incident id");

            const del = await api.delete(`/api/incidents/${id}`);
            assertMessage(del, 400, "Invalid incident id");

            const timeline = await api
                .post(`/api/incidents/${id}/timeline`)
                .send({ note: "looking into it" });
            assertMessage(timeline, 400, "Invalid incident id");
        }
    });

    it("returns 404 for well-formed but non-existent ids on all three routes", async () => {
        const put = await api
            .put(`/api/incidents/${NON_EXISTENT_ID}`)
            .send({ title: "x" });
        assertMessage(put, 404, "Incident not found");

        const del = await api.delete(`/api/incidents/${NON_EXISTENT_ID}`);
        assertMessage(del, 404, "Incident not found");

        const timeline = await api
            .post(`/api/incidents/${NON_EXISTENT_ID}/timeline`)
            .send({ note: "looking into it" });
        assertMessage(timeline, 404, "Incident not found");
    });

    it("validates the timeline note before the id", async () => {
        // Malformed id AND missing note: the note error wins, because the
        // route checks the note first. This pins that precedence.
        const res = await api.post(`/api/incidents/${MALFORMED_IDS[0]}/timeline`).send({});
        assertMessage(res, 400, "Timeline note is required");
    });
});

describe("missing and empty required fields", () => {
    it("rejects an empty body naming every required field", async () => {
        const res = await api.post("/api/incidents").send({});

        assert.equal(res.status, 400);
        for (const field of ["title", "description", "severity", "affectedService"]) {
            assert.match(res.body.message, new RegExp(field), field);
        }
    });

    it("rejects a request with no body at all", async () => {
        const res = await api.post("/api/incidents");

        assert.equal(res.status, 400);
        assert.match(res.body.message, /title/);
    });

    it("rejects omitting each required field individually", async () => {
        for (const field of ["title", "description", "severity", "affectedService"]) {
            const body = { ...VALID };
            delete body[field];

            const res = await api.post("/api/incidents").send(body);
            assert.equal(res.status, 400, field);
            assert.match(res.body.message, new RegExp(field), field);
        }
    });

    it("rejects empty, whitespace-only, and null string fields", async () => {
        for (const field of ["title", "description", "affectedService"]) {
            for (const value of ["", "   ", null]) {
                const res = await api
                    .post("/api/incidents")
                    .send({ ...VALID, [field]: value });
                assert.equal(res.status, 400, `${field}=${JSON.stringify(value)}`);
                assert.match(res.body.message, new RegExp(field), field);
            }
        }
    });

    it("defaults status to Open when omitted (contrast case)", async () => {
        const res = await api.post("/api/incidents").send(VALID);
        assert.equal(res.status, 201);
        assert.equal(res.body.status, "Open");
    });
});

describe("invalid severity and status values", () => {
    it("rejects invalid severity values on create", async () => {
        for (const severity of ["Urgent", "low", "LOW", " High"]) {
            const res = await api
                .post("/api/incidents")
                .send({ ...VALID, severity });
            assert.equal(res.status, 400, JSON.stringify(severity));
            assert.match(
                res.body.message,
                /is not a valid enum value for path `severity`/,
                JSON.stringify(severity)
            );
        }
    });

    it("rejects invalid status values on create", async () => {
        for (const status of ["Closed", "Pending", "open"]) {
            const res = await api
                .post("/api/incidents")
                .send({ ...VALID, status });
            assert.equal(res.status, 400, JSON.stringify(status));
            assert.match(
                res.body.message,
                /is not a valid enum value for path `status`/,
                JSON.stringify(status)
            );
        }
    });

    it("rejects invalid severity/status filter values", async () => {
        const severity = await api.get("/api/incidents?severity=Urgent");
        assertMessage(severity, 400, "Invalid severity filter");

        const status = await api.get("/api/incidents?status=Closed");
        assertMessage(status, 400, "Invalid status filter");
    });

    it("rejects non-string (repeated) search parameters", async () => {
        // Repeated keys parse to an array, which trips the route's
        // typeof check and returns the documented 400.
        const repeated = await api.get("/api/incidents?search=a&search=b");
        assertMessage(repeated, 400, "Invalid search parameter");

        // Express 5's default query parser keeps "?search[$ne]=x" as a
        // literal key named "search[$ne]" rather than nesting it, so this
        // app never sees a `search` parameter at all: the request is a
        // harmless unfiltered list (200), NOT an injection. There is no
        // Express setting in this codebase that would change that, and
        // changing production query parsing is out of scope — this pins
        // the current, safe behaviour.
        const bracket = await api.get("/api/incidents?search[$ne]=x");
        assert.equal(bracket.status, 200);
        assert.deepEqual(bracket.body, []);
    });

    it("treats regex metacharacters in search as literal text", async () => {
        await createIncident();
        const res = await api.get("/api/incidents?search=(");
        assert.equal(res.status, 200);
        assert.deepEqual(res.body, []);
    });
});

describe("timeline updates", () => {
    it("appends a trimmed note with a timestamp (200)", async () => {
        const created = await createIncident();

        const res = await api
            .post(`/api/incidents/${created._id}/timeline`)
            .send({ note: "  Looking into it  " });

        assert.equal(res.status, 200);
        assert.equal(res.body.timeline.length, 1);
        assert.equal(res.body.timeline[0].note, "Looking into it");
        assert.ok(res.body.timeline[0].timestamp, "timestamp present");
    });

    it("retains sequential timeline entries in order", async () => {
        const created = await createIncident();

        await api.post(`/api/incidents/${created._id}/timeline`).send({ note: "first" });
        const res = await api
            .post(`/api/incidents/${created._id}/timeline`)
            .send({ note: "second" });

        assert.equal(res.status, 200);
        assert.deepEqual(
            res.body.timeline.map((entry) => entry.note),
            ["first", "second"]
        );
    });

    it("rejects missing, empty, whitespace, and non-string notes", async () => {
        const created = await createIncident();

        const bodies = [{}, { note: "" }, { note: "   " }, { note: 42 }, { note: null }, { note: true }, { note: {} }, { note: [] }];
        for (const body of bodies) {
            const res = await api
                .post(`/api/incidents/${created._id}/timeline`)
                .send(body);
            assertMessage(res, 400, "Timeline note is required");
        }

        const list = await api.get("/api/incidents");
        assert.deepEqual(list.body[0].timeline, []);
    });

    it("ignores extra fields in the timeline body", async () => {
        const created = await createIncident();

        const res = await api
            .post(`/api/incidents/${created._id}/timeline`)
            .send({ note: "ok", anything: "else" });

        assert.equal(res.status, 200);
        assert.equal(res.body.timeline[0].note, "ok");
    });
});

describe("api error responses", () => {
    it("returns a JSON 404 for unknown routes", async () => {
        const res = await api.get("/api/bogus-route");
        assertMessage(res, 404, "Not found");
    });

    it("returns 400 with a message for malformed JSON", async () => {
        const res = await api
            .post("/api/incidents")
            .set("Content-Type", "application/json")
            .send("{not valid json");

        assert.equal(res.status, 400);
        assert.equal(typeof res.body.message, "string");
        assert.ok(res.body.message.length > 0);
    });

    it("masks internal failures as a generic 500", async () => {
        failNextFind(new Error("synthetic datastore failure; secret detail"));

        const res = await api.get("/api/incidents");
        assertMessage(res, 500, "Internal Server Error");
        assert.doesNotMatch(JSON.stringify(res.body), /synthetic|secret/);
    });
});
