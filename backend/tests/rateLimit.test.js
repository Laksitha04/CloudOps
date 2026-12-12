// Rate limiter behaviour test.
//
// This suite deliberately configures a tiny limit on a throwaway app
// instance and proves the limiter answers 429 once that limit is exceeded,
// with the same message production uses. It also pins the production
// defaults so a change to them cannot slip in silently: windowMs 60000
// (one minute) and max 100 requests/minute/IP, exactly as before.
//
// Production behaviour is untouched: backend/server.js calls createApp()
// with no options, which mounts the limiter with PRODUCTION_RATE_LIMIT.
// This file runs in its own process (node --test gives each test file one),
// so its limiter state never interferes with the main suite.

const { describe, it, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const createApp = require("../app");
const {
    installFakes,
    resetFakes,
    mongoose
} = require("./helpers/fakeIncidentModel");

const LIMIT = 3;

let api;

before(() => {
    installFakes();
    const app = createApp({ rateLimit: { windowMs: 60 * 1000, max: LIMIT } });
    api = request(app);

    // Same isolation guard as the main suite: no database connection, ever.
    assert.equal(mongoose.connection.readyState, 0);
});

beforeEach(() => {
    resetFakes();
});

after(() => {
    assert.equal(mongoose.connection.readyState, 0);
});

describe("rate limiting", () => {
    it("returns 429 once the configured limit is exceeded", async () => {
        for (let i = 1; i <= LIMIT; i += 1) {
            const res = await api.get("/api/incidents");
            assert.equal(res.status, 200, `request ${i} within limit`);
        }

        const blocked = await api.get("/api/incidents");
        assert.equal(blocked.status, 429);
        assert.equal(
            blocked.body.message,
            "Too many requests. Please try again later."
        );

        const stillBlocked = await api.get("/api/incidents");
        assert.equal(stillBlocked.status, 429);
    });

    it("keeps the production defaults unchanged (60000ms / 100 requests)", () => {
        assert.deepEqual(createApp.PRODUCTION_RATE_LIMIT, {
            windowMs: 60000,
            max: 100
        });
    });
});
