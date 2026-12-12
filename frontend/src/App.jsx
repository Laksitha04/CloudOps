import { useState, useEffect, useRef } from "react";
import axios from "axios";
import {
  Cloud,
  AlertTriangle,
  Activity,
  CheckCircle,
  Plus,
  Clock,
  Server,
  X,
  Pencil,
  Trash2,
  MessageSquarePlus,
  Search
} from "lucide-react";
import "./App.css";

const API_URL = "http://localhost:5001/api/incidents";

const initialForm = {
  title: "",
  description: "",
  severity: "Low",
  status: "Open",
  affectedService: ""
};

function App() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [timelineIncident, setTimelineIncident] = useState(null);
  const [note, setNote] = useState("");
  const [timelineError, setTimelineError] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const formModalRef = useRef(null);
  const timelineModalRef = useRef(null);
  const triggerRef = useRef(null);

  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const fetchIncidents = async () => {
    // Initial load uses `loading` (list unmounts); later refreshes use
    // `refreshing` so the existing list stays visible while updating.
    setRefreshing(!loading);
    try {
      setError("");
      const response = await axios.get(API_URL);
      setIncidents(response.data);
    } catch (error) {
      setError("Unable to load incidents. Please try again.");
      console.error(error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load on mount, as before
    fetchIncidents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the latest modal state available to the shared keydown handler.
  const modalStateRef = useRef({});
  useEffect(() => {
    modalStateRef.current = {
      showForm,
      timelineIncident,
      saving,
      savingNote
    };
  }, [showForm, timelineIncident, saving, savingNote]);

  useEffect(() => {
    if (!showForm && !timelineIncident) return undefined;

    const handleKeyDown = (e) => {
      const state = modalStateRef.current;

      if (e.key === "Escape") {
        if (state.showForm) {
          if (!state.saving) {
            setShowForm(false);
            triggerRef.current?.focus();
          }
        } else if (state.timelineIncident && !state.savingNote) {
          setTimelineIncident(null);
          triggerRef.current?.focus();
        }
        return;
      }

      if (e.key !== "Tab") return;

      const modal = state.showForm
        ? formModalRef.current
        : timelineModalRef.current;
      if (!modal) return;

      const focusable = Array.from(
        modal.querySelectorAll(
          "button:not(:disabled), input:not(:disabled), " +
          "textarea:not(:disabled), select:not(:disabled), " +
          "a[href]"
        )
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey) {
        if (
          document.activeElement === first ||
          !modal.contains(document.activeElement)
        ) {
          e.preventDefault();
          last.focus();
        }
      } else if (
        document.activeElement === last ||
        !modal.contains(document.activeElement)
      ) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [showForm, timelineIncident]);

  const handleChange = (e) => {
    if (formError) setFormError("");
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const openCreateForm = (e) => {
    triggerRef.current = e?.currentTarget || null;
    setEditingId(null);
    setForm(initialForm);
    setFormError("");
    setShowForm(true);
  };

  const handleEdit = (incident, e) => {
    triggerRef.current = e?.currentTarget || null;
    setEditingId(incident._id);

    setForm({
      title: incident.title,
      description: incident.description,
      severity: incident.severity,
      status: incident.status,
      affectedService: incident.affectedService
    });

    setFormError("");
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setFormError("");

    const data = {
      ...form,
      title: form.title.trim(),
      description: form.description.trim(),
      affectedService: form.affectedService.trim()
    };

    if (!data.title || !data.description || !data.affectedService) {
      setFormError("Please fill in all required fields.");
      return;
    }

    setSaving(true);

    try {
      if (editingId) {
        await axios.put(`${API_URL}/${editingId}`, data);
      } else {
        await axios.post(API_URL, data);
      }

      setForm(initialForm);
      setEditingId(null);
      setShowForm(false);
      setSuccessMessage(
        editingId ? "Incident updated." : "Incident created."
      );
      await fetchIncidents();
    } catch (error) {
      setFormError(
        error.response?.data?.message ||
        "Failed to save incident."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (incident) => {
    if (deletingId) return;
    const confirmed = window.confirm(
      `Are you sure you want to delete "${incident.title}"?`
    );

    if (!confirmed) return;

    setDeletingId(incident._id);
    setDeleteError("");
    setSuccessMessage("");

    try {
      await axios.delete(`${API_URL}/${incident._id}`);
      setSuccessMessage("Incident deleted.");
      await fetchIncidents();
    } catch (error) {
      setDeleteError(
        error.response?.data?.message ||
        "Failed to delete incident."
      );
      console.error(error);
    } finally {
      setDeletingId(null);
    }
  };

  const openTimelineForm = (incident, e) => {
    triggerRef.current = e?.currentTarget || null;
    setTimelineIncident(incident);
    setNote("");
    setTimelineError("");
  };

  const handleTimelineSubmit = async (e) => {
    e.preventDefault();
    if (savingNote) return;
    setTimelineError("");

    if (!note.trim()) {
      setTimelineError("Please enter an update.");
      return;
    }

    setSavingNote(true);

    try {
      await axios.post(
        `${API_URL}/${timelineIncident._id}/timeline`,
        { note: note.trim() }
      );

      setTimelineIncident(null);
      setNote("");
      setSuccessMessage("Timeline update added.");
      await fetchIncidents();
    } catch (error) {
      setTimelineError(
        error.response?.data?.message ||
        "Failed to add timeline update."
      );
    } finally {
      setSavingNote(false);
    }
  };

  const clearFilters = () => {
    setSearch("");
    setSeverityFilter("");
    setStatusFilter("");
    setSuccessMessage("");
  };

  const filteredIncidents = incidents.filter((incident) => {
    const searchText = search.trim().toLowerCase();

    const matchesSearch =
      incident.title.toLowerCase().includes(searchText) ||
      incident.description.toLowerCase().includes(searchText) ||
      incident.affectedService.toLowerCase().includes(searchText);

    const matchesSeverity =
      !severityFilter || incident.severity === severityFilter;

    const matchesStatus =
      !statusFilter || incident.status === statusFilter;

    return matchesSearch && matchesSeverity && matchesStatus;
  });

  const total = incidents.length;

  const open = incidents.filter(
    (i) => i.status === "Open"
  ).length;

  const investigating = incidents.filter(
    (i) => i.status === "Investigating"
  ).length;

  const resolved = incidents.filter(
    (i) => i.status === "Resolved"
  ).length;

  const closeForm = () => {
    if (saving) return;
    setShowForm(false);
    triggerRef.current?.focus();
  };

  const closeTimeline = () => {
    if (savingNote) return;
    setTimelineIncident(null);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (showForm) {
      formModalRef.current
        ?.querySelector("input, textarea, select")
        ?.focus();
    } else if (timelineIncident) {
      timelineModalRef.current
        ?.querySelector("input, textarea, select")
        ?.focus();
    }
  }, [showForm, timelineIncident]);

  return (
    <div className="dashboard">
      <header className="header">
        <div className="brand">
          <Cloud size={32} />
          <h1>CloudOps</h1>
        </div>

        <span>Incident Management System</span>
      </header>

      <main className="main">
        <div className="page-heading">
          <div>
            <h2>Incident Dashboard</h2>
            <p>Monitor, manage and resolve service incidents.</p>
          </div>

          <button
            className="primary-btn"
            onClick={openCreateForm}
          >
            <Plus size={18} /> New Incident
          </button>
        </div>

        <div className="stats">
          <div className="stat-card">
            <Cloud color="#60a5fa" />
            <p>Total Incidents</p>
            <h2>{total}</h2>
          </div>

          <div className="stat-card">
            <AlertTriangle color="#f87171" />
            <p>Open</p>
            <h2>{open}</h2>
          </div>

          <div className="stat-card">
            <Activity color="#fbbf24" />
            <p>Investigating</p>
            <h2>{investigating}</h2>
          </div>

          <div className="stat-card">
            <CheckCircle color="#34d399" />
            <p>Resolved</p>
            <h2>{resolved}</h2>
          </div>
        </div>

        {showForm && (
          <div className="modal-overlay">
            <div
              className="modal"
              ref={formModalRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="form-title"
            >
              <div className="modal-header">
                <h2 id="form-title">
                  {editingId
                    ? "Edit Incident"
                    : "Create New Incident"}
                </h2>

                <button
                  className="close-btn"
                  aria-label="Close form"
                  disabled={saving}
                  onClick={closeForm}
                >
                  <X size={22} />
                </button>
              </div>

              <form onSubmit={handleSubmit}>
                <fieldset
                  className="modal-fields"
                  disabled={saving}
                >
                <label htmlFor="title">
                  Incident Title{" "}
                  <span aria-hidden="true">*</span>
                </label>
                <input
                  id="title"
                  name="title"
                  placeholder="Enter incident title"
                  value={form.title}
                  onChange={handleChange}
                  required
                  aria-invalid={
                    formError && !form.title.trim() ? true : undefined
                  }
                  aria-describedby={
                    formError ? "form-error" : undefined
                  }
                />

                <label htmlFor="description">
                  Description <span aria-hidden="true">*</span>
                </label>
                <textarea
                  id="description"
                  name="description"
                  placeholder="Describe the incident"
                  value={form.description}
                  onChange={handleChange}
                  rows="4"
                  required
                  aria-invalid={
                    formError && !form.description.trim()
                      ? true
                      : undefined
                  }
                  aria-describedby={
                    formError ? "form-error" : undefined
                  }
                />

                <label htmlFor="affectedService">
                  Affected Service{" "}
                  <span aria-hidden="true">*</span>
                </label>

                <input
                  id="affectedService"
                  name="affectedService"
                  placeholder="e.g. Payment Service"
                  value={form.affectedService}
                  onChange={handleChange}
                  required
                  aria-invalid={
                    formError && !form.affectedService.trim()
                      ? true
                      : undefined
                  }
                  aria-describedby={
                    formError ? "form-error" : undefined
                  }
                />

                <label htmlFor="severity">Severity</label>

                <select
                  id="severity"
                  name="severity"
                  value={form.severity}
                  onChange={handleChange}
                >
                  <option>Low</option>
                  <option>Medium</option>
                  <option>High</option>
                  <option>Critical</option>
                </select>

                <label htmlFor="status">Status</label>

                <select
                  id="status"
                  name="status"
                  value={form.status}
                  onChange={handleChange}
                >
                  <option>Open</option>
                  <option>Investigating</option>
                  <option>Resolved</option>
                </select>

                {formError && (
                  <p
                    id="form-error"
                    className="error-message"
                    role="alert"
                  >
                    {formError}
                  </p>
                )}

                <div className="form-actions">
                  <button
                    type="button"
                    className="secondary-btn"
                    disabled={saving}
                    onClick={closeForm}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="primary-btn"
                    disabled={saving}
                  >
                    {saving
                      ? "Saving..."
                      : editingId
                      ? "Save Changes"
                      : "Create Incident"}
                  </button>
                </div>
                </fieldset>
              </form>
            </div>
          </div>
        )}

        {timelineIncident && (
          <div className="modal-overlay">
            <div
              className="modal"
              ref={timelineModalRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="timeline-title"
            >
              <div className="modal-header">
                <h2 id="timeline-title">Add Timeline Update</h2>

                <button
                  className="close-btn"
                  aria-label="Close timeline form"
                  disabled={savingNote}
                  onClick={closeTimeline}
                >
                  <X size={22} />
                </button>
              </div>

              <p>{timelineIncident.title}</p>

              <form onSubmit={handleTimelineSubmit}>
                <fieldset
                  className="modal-fields"
                  disabled={savingNote}
                >
                <label htmlFor="note">
                  Update Note <span aria-hidden="true">*</span>
                </label>

                <textarea
                  id="note"
                  placeholder="Describe the action taken..."
                  value={note}
                  onChange={(e) => {
                    if (timelineError) setTimelineError("");
                    setNote(e.target.value);
                  }}
                  rows="5"
                  required
                  aria-invalid={
                    timelineError && !note.trim() ? true : undefined
                  }
                  aria-describedby={
                    timelineError ? "timeline-error" : undefined
                  }
                />

                {timelineError && (
                  <p
                    id="timeline-error"
                    className="error-message"
                    role="alert"
                  >
                    {timelineError}
                  </p>
                )}

                <div className="form-actions">
                  <button
                    type="button"
                    className="secondary-btn"
                    disabled={savingNote}
                    onClick={closeTimeline}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="primary-btn"
                    disabled={savingNote}
                  >
                    {savingNote ? "Saving..." : "Add Update"}
                  </button>
                </div>
                </fieldset>
              </form>
            </div>
          </div>
        )}

        <section className="incidents">
          <h2>All Incidents</h2>

          <div className="filters">
            <div className="search-box">
              <Search size={18} />

              <input
                type="search"
                aria-label="Search incidents"
                placeholder="Search incidents..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
            >
              <option value="">All Severities</option>
              <option>Low</option>
              <option>Medium</option>
              <option>High</option>
              <option>Critical</option>
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option>Open</option>
              <option>Investigating</option>
              <option>Resolved</option>
            </select>

            <button
              className="secondary-btn"
              onClick={clearFilters}
            >
              Clear Filters
            </button>
          </div>

          <div aria-live="polite">
            {successMessage && !refreshing && (
              <p className="result-count">{successMessage}</p>
            )}
          </div>

          {!loading && !error && incidents.length > 0 && (
            <p className="result-count" aria-live="polite">
              Showing {filteredIncidents.length} of {total} incidents
            </p>
          )}

          {refreshing && (
            <p className="refreshing" role="status">
              Updating incidents...
            </p>
          )}

          {error && (
            <div className="error-message load-error">
              <p id="load-error" role="alert">
                {error}
              </p>
              <button
                type="button"
                className="secondary-btn"
                onClick={fetchIncidents}
                disabled={refreshing}
              >
                Retry
              </button>
            </div>
          )}

          {deleteError && (
            <p
              className="error-message delete-error"
              role="alert"
            >
              {deleteError}
            </p>
          )}

          {loading ? (
            <p role="status">Loading incidents...</p>
          ) : filteredIncidents.length === 0 &&
            !(error && incidents.length === 0) ? (
            <div className="empty-state">
              <Search size={32} />
              <h3>
                {incidents.length === 0
                  ? "No incidents yet"
                  : "No matching incidents"}
              </h3>
              <p>
                {incidents.length === 0
                  ? "Create your first incident to get started."
                  : "Try changing your search or filters."}
              </p>
            </div>
          ) : (
            filteredIncidents.map((incident) => (
              <div
                className="incident-card"
                key={incident._id}
              >
                <div className="incident-top">
                  <h3>{incident.title}</h3>

                  <div className="badges">
                    <span
                      className={`severity ${incident.severity.toLowerCase()}`}
                    >
                      {incident.severity}
                    </span>

                    <span
                      className={`status ${incident.status.toLowerCase()}`}
                    >
                      {incident.status}
                    </span>
                  </div>
                </div>

                <p>{incident.description}</p>

                <div className="incident-details">
                  <span>
                    <Server size={16} />
                    {incident.affectedService}
                  </span>

                  <span>
                    <Clock size={16} />
                    {new Date(
                      incident.createdAt
                    ).toLocaleString()}
                  </span>
                </div>

                <div className="timeline">
                  <h4>Incident Timeline</h4>

                  {incident.timeline.length === 0 ? (
                    <p>No updates yet.</p>
                  ) : (
                    incident.timeline.map((update) => (
                      <div
                        className="timeline-item"
                        key={update._id}
                      >
                        <strong>{update.note}</strong>

                        <p>
                          {new Date(
                            update.timestamp
                          ).toLocaleString()}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                <div className="incident-actions">
                  <button
                    className="update-btn"
                    disabled={deletingId !== null}
                    onClick={(e) => openTimelineForm(incident, e)}
                  >
                    <MessageSquarePlus size={16} />
                    Add Update
                  </button>

                  <button
                    className="edit-btn"
                    disabled={deletingId !== null}
                    onClick={(e) => handleEdit(incident, e)}
                  >
                    <Pencil size={16} /> Edit
                  </button>

                  <button
                    className="delete-btn"
                    disabled={deletingId !== null}
                    onClick={() => handleDelete(incident)}
                  >
                    <Trash2 size={16} />
                    {deletingId === incident._id
                      ? "Deleting..."
                      : "Delete"}
                  </button>
                </div>
              </div>
            ))
          )}
        </section>
      </main>
    </div>
  );
}

export default App;