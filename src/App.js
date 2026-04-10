import { useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  updateDoc,
} from 'firebase/firestore';
import './App.css';
import { db } from './firebase';

const STATUS_OPTIONS = ['New', 'Contacted', 'Converted'];

const emptyLeads = [];

const formatDate = (isoString) =>
  new Date(isoString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

function App() {
  const [leads, setLeads] = useState([]);
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    description: '',
  });

  const leadsRef = useMemo(() => collection(db, 'leads'), []);

  const refreshLeads = async () => {
    setIsRefreshing(true);
    setLoadError('');
    try {
      const snapshot = await getDocs(leadsRef);
      const data = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      }));
      setLeads(data);
    } catch (error) {
      setLeads(emptyLeads);
      setLoadError('Unable to load leads right now. Please try again.');
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    let ignore = false;

    const loadLeads = async () => {
      try {
        setLoadError('');
        const snapshot = await getDocs(leadsRef);
        const data = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        }));
        if (!ignore) {
          setLeads(data);
        }
      } catch (error) {
        if (!ignore) {
          setLeads(emptyLeads);
          setLoadError('Unable to load leads right now. Please try again.');
        }
      }
    };

    loadLeads();
    return () => {
      ignore = true;
    };
  }, [leadsRef]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);

    const payload = {
      name: formData.name.trim(),
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      message: formData.description.trim(),
      status: 'New',
      receivedAt: new Date().toISOString(),
      notes: '',
    };

    try {
      const docRef = await addDoc(leadsRef, payload);
      setLeads((prev) => [{ id: docRef.id, ...payload }, ...prev]);
    } catch (error) {
      // Keep UI consistent by not creating local-only leads when Firestore fails.
    } finally {
      setIsSubmitting(false);
      setSubmitted(true);
      setFormData({ name: '', email: '', phone: '', description: '' });
    }
  };

  const updateLeadStatus = (id, status) => {
    setLeads((prev) =>
      prev.map((lead) => (lead.id === id ? { ...lead, status } : lead))
    );
    updateDoc(doc(db, 'leads', id), { status }).catch(() => null);
  };

  const updateLeadNotes = (id, notes) => {
    setLeads((prev) =>
      prev.map((lead) => (lead.id === id ? { ...lead, notes } : lead))
    );
    updateDoc(doc(db, 'leads', id), { notes }).catch(() => null);
  };

  const deleteLeads = (ids) => {
    setLeads((prev) => prev.filter((lead) => !ids.includes(lead.id)));
    ids.forEach((id) => {
      deleteDoc(doc(db, 'leads', id)).catch(() => null);
    });
  };

  return (
    <BrowserRouter>
      <div className="app-shell">
        <Routes>
          <Route
            path="/"
            element={
              <PublicLanding
                submitted={submitted}
                isSubmitting={isSubmitting}
                formData={formData}
                onChange={handleChange}
                onSubmit={handleSubmit}
              />
            }
          />
          <Route
            path="/admin-portal"
            element={
              <AdminGate
                leads={leads}
                isRefreshing={isRefreshing}
                loadError={loadError}
                onRefresh={refreshLeads}
                onUpdateStatus={updateLeadStatus}
                onUpdateNotes={updateLeadNotes}
                onDeleteLeads={deleteLeads}
              />
            }
          />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;

function PublicLanding({ submitted, isSubmitting, formData, onChange, onSubmit }) {
  return (
    <>
      <header className="topbar">
        <div className="brand">Vault</div>
      </header>
      <main className="landing">
        <section className="contact-card">
          <div className="contact-header">
            <p className="eyebrow">Client Intake</p>
            <h1>Tell us about your next big project.</h1>
            <p className="subtle">
              Share a few details and our team will reach out within one business
              day.
            </p>
          </div>

          {!submitted ? (
            <form className="contact-form" onSubmit={onSubmit}>
              <label>
                Full Name
                <input
                  name="name"
                  value={formData.name}
                  onChange={onChange}
                  type="text"
                  placeholder="Jordan Lee"
                  required
                />
              </label>
              <label>
                Business Email
                <input
                  name="email"
                  value={formData.email}
                  onChange={onChange}
                  type="email"
                  placeholder="jordan@company.com"
                  required
                />
              </label>
              <label>
                Phone Number
                <input
                  name="phone"
                  value={formData.phone}
                  onChange={onChange}
                  type="tel"
                  placeholder="+1 (555) 123-4567"
                  required
                />
              </label>
              <label>
                Project Description
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={onChange}
                  placeholder="What do you want to build or improve?"
                  rows="4"
                  required
                />
              </label>
              <button className="primary-btn" type="submit">
                {isSubmitting ? 'Sending...' : 'Submit Inquiry'}
              </button>
            </form>
          ) : (
            <div className="success-state">
              <div className="success-icon">OK</div>
              <h2>Thank you, we will contact you shortly.</h2>
              <p>
                A confirmation email is on the way. We will follow up within one
                business day.
              </p>
            </div>
          )}
        </section>
      </main>
    </>
  );
}

function AdminGate({
  leads,
  isRefreshing,
  loadError,
  onRefresh,
  onUpdateStatus,
  onUpdateNotes,
  onDeleteLeads,
}) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = (event) => {
    event.preventDefault();
    if (password === 'admin123') {
      setIsAuthenticated(true);
      setError('');
      setPassword('');
    } else {
      setError('Incorrect password. Please try again.');
    }
  };

  if (!isAuthenticated) {
    return (
      <main className="landing">
        <section className="contact-card">
          <div className="contact-header">
            <p className="eyebrow">Staff Access</p>
            <h1>Staff Login</h1>
            <p className="subtle">
              Enter your credentials to access the lead management console.
            </p>
          </div>
          <form className="contact-form" onSubmit={handleLogin}>
            <label>
              Admin Password
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter password"
                required
              />
            </label>
            {error ? <p className="error-text">{error}</p> : null}
            <button className="primary-btn" type="submit">
              Unlock Admin
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <AdminDashboard
      leads={leads}
      isRefreshing={isRefreshing}
      loadError={loadError}
      onRefresh={onRefresh}
      onUpdateStatus={onUpdateStatus}
      onUpdateNotes={onUpdateNotes}
      onDeleteLeads={onDeleteLeads}
    />
  );
}

function AdminDashboard({
  leads,
  isRefreshing,
  loadError,
  onRefresh,
  onUpdateStatus,
  onUpdateNotes,
  onDeleteLeads,
}) {
  const [activeLeadId, setActiveLeadId] = useState(null);
  const [draftNotes, setDraftNotes] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [sortOrder, setSortOrder] = useState('newest');
  const [selectedLeadIds, setSelectedLeadIds] = useState([]);

  const activeLead = useMemo(
    () => leads.find((lead) => lead.id === activeLeadId) || null,
    [activeLeadId, leads]
  );

  useEffect(() => {
    setSelectedLeadIds((prev) =>
      prev.filter((id) => leads.some((lead) => lead.id === id))
    );
  }, [leads]);

  const openModal = (lead) => {
    setActiveLeadId(lead.id);
    setDraftNotes(lead.notes || '');
  };

  const saveNotes = () => {
    onUpdateNotes(activeLeadId, draftNotes);
    setActiveLeadId(null);
  };

  const clearModal = () => {
    setActiveLeadId(null);
  };

  const filteredLeads = useMemo(() => {
    const filtered =
      filterStatus === 'All'
        ? leads
        : leads.filter((lead) => lead.status === filterStatus);

    return [...filtered].sort((a, b) => {
      const dateA = new Date(a.receivedAt).getTime();
      const dateB = new Date(b.receivedAt).getTime();
      return sortOrder === 'newest' ? dateB - dateA : dateA - dateB;
    });
  }, [filterStatus, leads, sortOrder]);

  const selectedSet = useMemo(
    () => new Set(selectedLeadIds),
    [selectedLeadIds]
  );

  const toggleLeadSelection = (id) => {
    setSelectedLeadIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allVisibleSelected =
    filteredLeads.length > 0 &&
    filteredLeads.every((lead) => selectedSet.has(lead.id));

  const toggleAllVisible = () => {
    if (allVisibleSelected) {
      const visibleIds = new Set(filteredLeads.map((lead) => lead.id));
      setSelectedLeadIds((prev) => prev.filter((id) => !visibleIds.has(id)));
      return;
    }

    setSelectedLeadIds((prev) => {
      const next = new Set(prev);
      filteredLeads.forEach((lead) => next.add(lead.id));
      return Array.from(next);
    });
  };

  const handleExport = () => {
    const rows = filteredLeads.map((lead) => ({
      id: lead.id,
      name: lead.name,
      email: lead.email,
      phone: lead.phone,
      status: lead.status,
      receivedAt: lead.receivedAt,
      notes: lead.notes || '',
      message: lead.message || '',
    }));

    const headers = Object.keys(rows[0] || {
      id: '',
      name: '',
      email: '',
      phone: '',
      status: '',
      receivedAt: '',
      notes: '',
      message: '',
    });

    const escapeCsv = (value) => {
      const safe = String(value ?? '');
      if (safe.includes('"') || safe.includes(',') || safe.includes('\n')) {
        return `"${safe.replace(/"/g, '""')}"`;
      }
      return safe;
    };

    const csv = [
      headers.join(','),
      ...rows.map((row) => headers.map((key) => escapeCsv(row[key])).join(',')),
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `leads-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleRefresh = async () => {
    await onRefresh();
  };

  const handleAddNote = () => {
    if (selectedLeadIds.length !== 1) return;
    const selectedLead = leads.find((lead) => lead.id === selectedLeadIds[0]);
    if (selectedLead) {
      openModal(selectedLead);
    }
  };

  const handleDelete = () => {
    if (selectedLeadIds.length === 0) return;
    onDeleteLeads(selectedLeadIds);
    setSelectedLeadIds([]);
  };

  return (
    <main className="dashboard">
      <div className="admin-shell">
        <aside className="sidebar">
          <div className="sidebar-logo">VAULT</div>
          <nav className="sidebar-nav">
            <button className="nav-link active">LEADS</button>
          </nav>
        </aside>

        <section className="dashboard-content">
          <div className="dashboard-header">
            <div>
              <p className="eyebrow">Command Center</p>
              <h1>Leads</h1>
              <p className="subtle">
                Monitor inbound leads, update status, and keep notes tight.
              </p>
            </div>
          </div>

          <div className="control-bar">
            <div className="control-group">
              <label className="control-label" htmlFor="filter-status">
                Filter / Sort
              </label>
              <div className="control-stack">
                <select
                  id="filter-status"
                  value={filterStatus}
                  onChange={(event) => setFilterStatus(event.target.value)}
                >
                  <option value="All">All Leads</option>
                  <option value="New">New</option>
                  <option value="Contacted">Contacted</option>
                  <option value="Converted">Converted</option>
                </select>
                <select
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value)}
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                </select>
              </div>
            </div>

            <div className="control-actions">
              <button className="ghost-btn" type="button" onClick={handleExport}>
                Export to CSV
              </button>
              <button
                className="ghost-btn"
                type="button"
                onClick={handleRefresh}
              >
                {isRefreshing ? 'Refreshing...' : 'Refresh'}
              </button>
              <button
                className="primary-btn"
                type="button"
                onClick={handleAddNote}
                disabled={selectedLeadIds.length !== 1}
              >
                Add Note
              </button>
              <button
                className="ghost-btn danger"
                type="button"
                onClick={handleDelete}
                disabled={selectedLeadIds.length === 0}
              >
                Delete
              </button>
            </div>
          </div>

          <div className="table-card">
            <div className="table-header">
              <h3>All Leads</h3>
              <div className="pill-group">
                <span className="pill">{filteredLeads.length} total</span>
                {selectedLeadIds.length ? (
                  <span className="pill">{selectedLeadIds.length} selected</span>
                ) : null}
              </div>
            </div>
            {loadError ? (
              <div className="load-error">
                <p className="error-text">{loadError}</p>
                <button
                  className="ghost-btn"
                  type="button"
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                >
                  {isRefreshing ? 'Retrying...' : 'Retry'}
                </button>
              </div>
            ) : null}
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleAllVisible}
                        aria-label="Select all visible leads"
                      />
                    </th>
                    <th>Name</th>
                    <th>Date Received</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLeads.map((lead) => (
                    <tr key={lead.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedSet.has(lead.id)}
                          onChange={() => toggleLeadSelection(lead.id)}
                          aria-label={`Select ${lead.name}`}
                        />
                      </td>
                      <td>
                        <div className="lead-name">{lead.name}</div>
                        <div className="lead-meta">{lead.email}</div>
                      </td>
                      <td>{formatDate(lead.receivedAt)}</td>
                      <td>
                        <span
                          className={`status-badge status-${lead.status.toLowerCase()}`}
                        >
                          {lead.status}
                        </span>
                      </td>
                      <td>
                        <div className="action-row">
                          <select
                            value={lead.status}
                            onChange={(event) =>
                              onUpdateStatus(lead.id, event.target.value)
                            }
                          >
                            {STATUS_OPTIONS.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                          <button
                            className="action-btn action-eye"
                            type="button"
                            onClick={() => openModal(lead)}
                            aria-label={`View ${lead.name}`}
                          >
                            EYE
                          </button>
                          <button
                            className="action-btn action-note"
                            type="button"
                            onClick={() => openModal(lead)}
                            aria-label={`Notes for ${lead.name}`}
                          >
                            NOTE
                          </button>
                          <button
                            className="action-btn action-trash"
                            type="button"
                            onClick={() => onDeleteLeads([lead.id])}
                            aria-label={`Delete ${lead.name}`}
                          >
                            DEL
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredLeads.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="empty-state">
                        No leads match this filter.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>

      {activeLead ? (
        <div className="modal-backdrop" onClick={clearModal}>
          <div
            className="modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="modal-header">
              <div>
                <p className="eyebrow">Lead Details</p>
                <h2>{activeLead.name}</h2>
              </div>
              <button className="icon-btn" onClick={clearModal} type="button">
                X
              </button>
            </div>
            <div className="modal-body">
              <div className="modal-section info-blocks">
                <h4>Client Info</h4>
                <div className="info-block">Name: {activeLead.name}</div>
                <div className="info-block">Email: {activeLead.email}</div>
                <div className="info-block">Phone: {activeLead.phone}</div>
                <div className="info-block">Project: {activeLead.message}</div>
              </div>
              <div className="modal-section notes-section">
                <h4>Follow-up Notes</h4>
                <textarea
                  value={draftNotes}
                  onChange={(event) => setDraftNotes(event.target.value)}
                  placeholder="Capture next steps or reminders..."
                  rows="4"
                />
              </div>
            </div>
            <div className="modal-footer">
              <button className="ghost-btn" onClick={clearModal} type="button">
                Cancel
              </button>
              <button className="primary-btn" onClick={saveNotes} type="button">
                Save Notes
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

