// In-memory fake for the Incident model's database operations.
//
// The routes talk to Mongoose through five model methods (create, find,
// findById, findByIdAndUpdate, findByIdAndDelete) plus document.save() on the
// timeline route. This helper replaces those methods with an in-memory store
// so the API tests run with no database connection, no credentials, and no
// access to MongoDB Atlas.
//
// Validation fidelity: candidates are still real Mongoose documents built
// from the actual Incident schema, and validate() runs for real before
// anything is "stored". That keeps required / minlength / enum errors (and
// trimming) identical to production. Deliberate simplifications — acceptable
// for API contract tests, revisit if the routes change:
//   - Update validation validates the whole resulting document, which is
//     equivalent to runValidators:true for the paths this app uses.
//   - find() matching implements only the filter shapes the current route
//     builds: top-level equality plus $or of case-insensitive $regex terms.

const { mock } = require("node:test");
const mongoose = require("mongoose");
const Incident = require("../../models/Incident");

const store = new Map();
let clock = 0;
let failNextFindError = null;

// Monotonic timestamps so "newest first" ordering is deterministic.
function nextTimestamp() {
    clock += 1;
    return new Date(Date.now() + clock);
}

function toPlain(doc) {
    return doc.toObject();
}

function matchesFilter(doc, filter) {
    const data = toPlain(doc);
    for (const [key, condition] of Object.entries(filter || {})) {
        if (key === "$or") {
            const any = condition.some((sub) =>
                Object.entries(sub).every(([field, cond]) => matchesField(data[field], cond))
            );
            if (!any) return false;
        } else if (!matchesField(data[key], condition)) {
            return false;
        }
    }
    return true;
}

function matchesField(value, condition) {
    if (
        condition &&
        typeof condition === "object" &&
        !(condition instanceof RegExp) &&
        ("$regex" in condition || "$options" in condition)
    ) {
        const regex =
            condition.$regex instanceof RegExp
                ? condition.$regex
                : new RegExp(condition.$regex, condition.$options || "");
        return regex.test(value == null ? "" : String(value));
    }
    return value === condition;
}

function sortDocuments(docs, spec) {
    const entries = Object.entries(spec || {});
    if (entries.length === 0) return docs;
    const [field, direction] = entries[0];
    const sign = direction === -1 ? -1 : 1;
    return [...docs].sort((a, b) => {
        const av = a[field];
        const bv = b[field];
        if (av < bv) return -sign;
        if (av > bv) return sign;
        return 0;
    });
}

// Documents returned by the routes (e.g. the timeline route) call .save().
// Without a connection Mongoose buffers that forever, so give stored
// documents a no-op save that re-validates and resolves with the document.
function attachSave(doc) {
    doc.save = async function save() {
        await this.validate();
        return this;
    };
    return doc;
}

async function fakeCreate(data) {
    const doc = new Incident(data);
    await doc.validate();
    const now = nextTimestamp();
    doc.createdAt = now;
    doc.updatedAt = new Date(now.getTime() + 1);
    attachSave(doc);
    store.set(String(doc._id), doc);
    return doc;
}

function fakeFind(filter = {}) {
    return {
        sort(spec) {
            return (async () => {
                if (failNextFindError) {
                    const error = failNextFindError;
                    failNextFindError = null;
                    throw error;
                }
                const matched = [...store.values()].filter((doc) =>
                    matchesFilter(doc, filter)
                );
                return sortDocuments(matched.map(toPlain), spec);
            })();
        }
    };
}

async function fakeFindById(id) {
    return store.get(String(id)) || null;
}

async function fakeFindByIdAndUpdate(id, updates) {
    const existing = store.get(String(id));
    if (!existing) return null;

    const candidate = new Incident(toPlain(existing));
    candidate.set(updates);
    await candidate.validate(); // throws ValidationError; store untouched

    candidate.createdAt = existing.createdAt;
    candidate.updatedAt = nextTimestamp();
    attachSave(candidate);
    store.set(String(id), candidate);
    return candidate;
}

async function fakeFindByIdAndDelete(id) {
    const existing = store.get(String(id)) || null;
    if (existing) store.delete(String(id));
    return existing;
}

function installFakes() {
    mock.method(Incident, "create", fakeCreate);
    mock.method(Incident, "find", fakeFind);
    mock.method(Incident, "findById", fakeFindById);
    mock.method(Incident, "findByIdAndUpdate", fakeFindByIdAndUpdate);
    mock.method(Incident, "findByIdAndDelete", fakeFindByIdAndDelete);
}

function resetFakes() {
    store.clear();
    clock = 0;
    failNextFindError = null;
}

// One-shot switch: the next find() rejects with `error`, letting a test
// exercise the routes' 500 handling without disturbing other stubs.
function failNextFind(error) {
    failNextFindError = error;
}

module.exports = { installFakes, resetFakes, failNextFind, Incident, mongoose };
