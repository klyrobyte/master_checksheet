/**
 * api.js — Centralized API client untuk Master Checksheet React App
 * Semua request ke Express backend melalui file ini.
 */

const BASE = '/api'; // Vite proxy otomatis meneruskan ke http://localhost:3001

// ── Token helpers ──────────────────────────────────────────────────────────
function getToken() {
  return localStorage.getItem('mc_token');
}

function saveToken(token) {
  localStorage.setItem('mc_token', token);
}

function clearToken() {
  localStorage.removeItem('mc_token');
  localStorage.removeItem('mc_user');
}

// ── Base fetch helper ──────────────────────────────────────────────────────
async function request(method, path, body = null) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);

  const res = await fetch(`${BASE}${path}`, options);

  // Token expired → logout otomatis
  if (res.status === 401) {
    clearToken();
    window.location.href = '/login';
    return;
  }

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan server.');
  return data;
}

const get = (path) => request('GET', path);
const post = (path, body) => request('POST', path, body);
const put = (path, body) => request('PUT', path, body);
const del = (path) => request('DELETE', path);

// ══════════════════════════════════════════════════════════════════════
// AUTH
// ══════════════════════════════════════════════════════════════════════
export const auth = {
  login: async (username, password) => {
    const data = await post('/auth/login', { username, password });
    if (data?.token) saveToken(data.token);
    return data; // { token, user }
  },
  me: () => get('/auth/me'),
  logout: () => {
    clearToken();
    window.location.href = '/login';
  },
};

// ══════════════════════════════════════════════════════════════════════
// SC (Supply Chain)
// ══════════════════════════════════════════════════════════════════════
export const scApi = {
  list: () => get('/sc'),
  create: (body) => post('/sc', body),
  update: (id, body) => put(`/sc/${id}`, body),
  remove: (id) => del(`/sc/${id}`),
};

// ══════════════════════════════════════════════════════════════════════
// DEPARTEMEN
// ══════════════════════════════════════════════════════════════════════
export const departemenApi = {
  list: (sc_id) => get(`/departemen${sc_id ? `?sc_id=${sc_id}` : ''}`),
  detail: (id) => get(`/departemen/${id}`),
  create: (body) => post('/departemen', body),
  update: (id, body) => put(`/departemen/${id}`, body),
  remove: (id) => del(`/departemen/${id}`),
};

// ══════════════════════════════════════════════════════════════════════
// MESIN
// ══════════════════════════════════════════════════════════════════════
export const mesinApi = {
  list: (params = {}) => {
    // Bisa dipanggil dengan: mesinApi.list(deptId_string) atau mesinApi.list({ departemen_id, area_id })
    if (typeof params === 'string') {
      return get(`/mesin${params ? `?departemen_id=${params}` : ''}`);
    }
    const q = new URLSearchParams(params).toString();
    return get(`/mesin${q ? `?${q}` : ''}`);
  },
  create: (body) => post('/mesin', body),
  update: (id, body) => put(`/mesin/${id}`, body),
  remove: (id) => del(`/mesin/${id}`),
};

// ══════════════════════════════════════════════════════════════════════
// MESIN TEMPLATE (Penugasan Kategori Checksheet ke Mesin)
// ══════════════════════════════════════════════════════════════════════
export const mesinTemplateApi = {
  /** Ambil semua pasangan mesin-template dalam scope user */
  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return get(`/mesin-template${q ? `?${q}` : ''}`);
  },
  /** List template yang sudah ditugaskan ke 1 mesin */
  listByMesin: (mesinId) => get(`/mesin-template/mesin/${mesinId}`),
  /** List mesin yang sudah ditugaskan ke 1 template */
  listByTemplate: (templateId) => get(`/mesin-template/template/${templateId}`),
  /** Tugaskan template ke mesin */
  assign: (mesin_id, template_id) => post('/mesin-template', { mesin_id, template_id }),
  /** Hapus penugasan */
  unassign: (id) => del(`/mesin-template/${id}`),
  /** Sync semua mesin untuk 1 template sekaligus (replace all) */
  bulkAssign: (template_id, mesin_ids) => post('/mesin-template/bulk-assign', { template_id, mesin_ids }),
};


// ══════════════════════════════════════════════════════════════════════
// TEMPLATE (Checksheet Template)
// ══════════════════════════════════════════════════════════════════════
export const templateApi = {
  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return get(`/template${q ? `?${q}` : ''}`);
  },
  detail: (id) => get(`/template/${id}`),
  create: (body) => post('/template', body),
  update: (id, body) => put(`/template/${id}`, body),
  remove: (id) => del(`/template/${id}`),
};

// ══════════════════════════════════════════════════════════════════════
// SUBMISSION (Pengisian Operator)
// ══════════════════════════════════════════════════════════════════════
export const submissionApi = {
  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return get(`/submission${q ? `?${q}` : ''}`);
  },
  detail: (id) => get(`/submission/${id}`),
  create: (body) => post('/submission', body),
  saveItems: (id, items, berat_aktual) => put(`/submission/${id}/items`, { items, berat_aktual }),
  selesai: (id, body = {}) => put(`/submission/${id}/selesai`, body),
};

// ══════════════════════════════════════════════════════════════════════
// DASHBOARD
// ══════════════════════════════════════════════════════════════════════
export const dashboardApi = {
  get: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return get(`/dashboard${q ? `?${q}` : ''}`);
  },
  tren: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return get(`/dashboard/tren${q ? `?${q}` : ''}`);
  },
};

// ══════════════════════════════════════════════════════════════════════
// LAPORAN
// ══════════════════════════════════════════════════════════════════════
export const laporanApi = {
  get: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return get(`/laporan${q ? `?${q}` : ''}`);
  },
};

// ══════════════════════════════════════════════════════════════════════
// USERS
// ══════════════════════════════════════════════════════════════════════
export const usersApi = {
  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return get(`/users${q ? `?${q}` : ''}`);
  },
  create: (body) => post('/users', body),
  update: (id, body) => put(`/users/${id}`, body),
  remove: (id) => del(`/users/${id}`),
};

// ══════════════════════════════════════════════════════════════════════
// AREA
// ══════════════════════════════════════════════════════════════════════
export const areaApi = {
  list: (departemen_id) => get(`/area${departemen_id ? `?departemen_id=${departemen_id}` : ''}`),
  create: (body) => post('/area', body),
  update: (id, body) => put(`/area/${id}`, body),
  remove: (id) => del(`/area/${id}`),
};

// ══════════════════════════════════════════════════════════════════════
// PIC MANAGEMENT (Priority 2a / Priority 4)
// ══════════════════════════════════════════════════════════════════════
export const picApi = {
  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return get(`/pic${q ? `?${q}` : ''}`);
  },
  listByRole: (role) => get(`/pic/by-role/${role}`),
  create: (body) => post('/pic', body),
  update: (id, body) => put(`/pic/${id}`, body),
  remove: (id) => del(`/pic/${id}`),
};

// ══════════════════════════════════════════════════════════════════════
// PART MANAGEMENT (Priority 2b / Priority 7)
// ══════════════════════════════════════════════════════════════════════
export const partApi = {
  list: (mesin_id) => get(`/part?mesin_id=${mesin_id}`),
  create: (body) => post('/part', body),
  update: (id, body) => put(`/part/${id}`, body),
  remove: (id) => del(`/part/${id}`),
};

// ══════════════════════════════════════════════════════════════════════
// TEMPLATE SISI (RH/LH/FR View/RR View) (Priority 2c / Priority 6)
// ══════════════════════════════════════════════════════════════════════
export const templateSisiApi = {
  list: (template_id) => get(`/template-sisi?template_id=${template_id}`),
  create: (body) => post('/template-sisi', body),
  update: (id, body) => put(`/template-sisi/${id}`, body),
  remove: (id) => del(`/template-sisi/${id}`),
};

// ══════════════════════════════════════════════════════════════════════
// SISI FOTO (Upload foto per sisi per mesin) (Priority 2d / Priority 10)
// ══════════════════════════════════════════════════════════════════════

/** Upload foto menggunakan FormData (multipart) — bukan JSON */
async function uploadFoto(formData) {
  const token = getToken();
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  // NOTE: Jangan set Content-Type, biarkan browser set boundary otomatis
  const res = await fetch(`${BASE}/sisi-foto`, { method: 'POST', headers, body: formData });
  if (res.status === 401) {
    clearToken();
    window.location.href = '/login';
    return;
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Gagal upload foto.');
  return data;
}

export const sisiFotoApi = {
  list: (template_item_sisi_id, mesin_id) =>
    get(`/sisi-foto?template_item_sisi_id=${template_item_sisi_id}&mesin_id=${mesin_id}`),
  upload: uploadFoto, // FormData dengan field: foto (File), template_item_sisi_id, mesin_id, part_id?
  remove: (id) => del(`/sisi-foto/${id}`),
};

// ══════════════════════════════════════════════════════════════════════
// BNF (Temuan per Submission) (Priority 2e / Priority 8)
// ══════════════════════════════════════════════════════════════════════
export const bnfApi = {
  list: (submission_id) => get(`/bnf?submission_id=${submission_id}`),
  create: (body) => post('/bnf', body),
  remove: (id) => del(`/bnf/${id}`),
};


export const tipeJawabanApi = {
  list: () => get('/tipe-jawaban'),
  create: (body) => post('/tipe-jawaban', body),
  update: (id, body) => put('/tipe-jawaban/' + id, body),
  delete: (id) => del('/tipe-jawaban/' + id),
};
