// ── API Client  ───────────────────────────────────────────────
// Drop-in replacement for the IndexedDB `db` object.
// All methods are async and mirror the original interface exactly.

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

let _token = localStorage.getItem('ats_token') || null;

function setToken(t) {
  _token = t;
  if (t) localStorage.setItem('ats_token', t);
  else    localStorage.removeItem('ats_token');
}

async function req(method, path, body) {
  const opts = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ..._token ? { Authorization: `Bearer ${_token}` } : {},
    },
  };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(`${BASE}${path}`, opts);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

const get  = (path)        => req('GET',    path);
const post = (path, body)  => req('POST',   path, body);
const del  = (path)        => req('DELETE', path);

// ── Auth ─────────────────────────────────────────────────────
export async function login(email, password) {
  const data = await post('/auth/login', { email, password });
  setToken(data.token);
  return data.user;
}

export function logout() {
  post('/auth/logout').catch(() => {});
  setToken(null);
}

// ── db object (same interface as before) ─────────────────────
const db = {
  // Auth
  async login(email, password) { return login(email, password); },

  // Users
  async getUsers()          { return get('/users'); },
  async upsertUser(u)       { return post('/users', u); },
  async deleteUser(id)      { return del(`/users/${id}`); },

  // Jobs
  async getJobs()           { return get('/jobs'); },
  async upsertJob(j)        { return post('/jobs', j); },
  async deleteJob(id)       { return del(`/jobs/${id}`); },

  // Candidates
  async getCandidates()         { return get('/candidates'); },
  async upsertCandidate(c, _rows) { return post('/candidates', c); },
  async deleteCandidate(id)     { return del(`/candidates/${id}`); },

  // Interviews
  async getInterviews()         { return get('/interviews'); },
  async upsertInterview(iv)     { return post('/interviews', iv); },
  async deleteInterview(id)     { return del(`/interviews/${id}`); },

  // Offers
  async getOffers()             { return get('/offers'); },
  async upsertOffer(o)          { return post('/offers', o); },
  async deleteOffer(id)         { return del(`/offers/${id}`); },

  // Documents
  async getDocuments()          { return get('/documents'); },
  async upsertDocument(d)       { return post('/documents', d); },
  async deleteDocument(id)      { return del(`/documents/${id}`); },

  // Settings
  async getSettings()           { return get('/settings'); },
  async saveSettings(s)         { return post('/settings', s); },

  // Communications
  async getComms()              { return get('/comms'); },
  async addComm(c)              { return post('/comms', c); },

  // Audit log
  async log(userId, action, table, recordId, detail) {
    return post('/logs', { userId, action, table, recordId, detail });
  },
  async getAuditLog()           { return get('/logs'); },

  // Stats / seed status
  async stats()                 { return get('/stats'); },
  async isSeeded()              { const d = await get('/seed/status'); return d.seeded; },
  async seed()                  { return Promise.resolve(); }, // seeding done via SQL
  async reset()                 { return Promise.resolve(); },
};

export default db;
