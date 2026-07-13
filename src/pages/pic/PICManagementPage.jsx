import { useState, useEffect, useCallback } from 'react';
import { picApi, scApi, departemenApi, areaApi } from '../../services/api';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import {
  RiAddLine, RiDeleteBinLine, RiEditLine, RiRefreshLine,
  RiShieldUserLine, RiSearchLine,
} from 'react-icons/ri';
import { useAuth } from '../../context/AuthContext';
import { usePageActions } from '../../context/PageActionsContext';
import './PICManagementPage.css';

// ── Konstanta Role PIC ────────────────────────────────────────────────────────
const PIC_ROLES = [
  { value: 'TL', label: 'TL (Team Leader)',   variant: 'info',    color: '#3B82F6' },
  { value: 'GL', label: 'GL (Group Leader)',  variant: 'primary', color: '#8B5CF6' },
  { value: 'KY', label: 'KY (Koordinator)',   variant: 'warning', color: '#F59E0B' },
];

const BLANK_FORM = {
  nama: '', nik: '', role: 'TL',
  sc_id: '', departemen_id: '', area_id: '',
};

function getRoleInfo(role) {
  return PIC_ROLES.find(r => r.value === role) || { label: role, variant: 'default', color: '#6B7280' };
}

export default function PICManagementPage() {
  const { user: me, activeSC, isAdminWilayah } = useAuth();
  const { registerActions, clearActions } = usePageActions();

  const [data,      setData]      = useState([]);
  const [scList,    setScList]    = useState([]);
  const [deptList,  setDeptList]  = useState([]);
  const [areaList,  setAreaList]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [err,       setErr]       = useState(null);
  const [saving,    setSaving]    = useState(false);

  // Filter
  const [filterRole,  setFilterRole]  = useState('');
  const [filterSearch, setFilterSearch] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [showAdd,      setShowAdd]      = useState(false);
  const [editTarget,   setEditTarget]   = useState(null);
  const [form,         setForm]         = useState(BLANK_FORM);

  // ── Fetch PIC list ──────────────────────────────────────────────────────────
  const fetchPIC = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const params = {};
      const scFilter = me?.sc_id || activeSC;
      if (scFilter) params.sc_id = scFilter;
      if (filterRole) params.role = filterRole;
      const list = await picApi.list(params);
      setData(Array.isArray(list) ? list : []);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, [me, activeSC, filterRole]);

  // ── Load SC + initial fetch ─────────────────────────────────────────────────
  useEffect(() => {
    fetchPIC();
    scApi.list()
      .then(d => setScList(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, [fetchPIC]);

  // ── Cascade dropdowns ────────────────────────────────────────────────────────
  async function handleScChange(scId) {
    setForm(f => ({ ...f, sc_id: scId, departemen_id: '', area_id: '' }));
    setDeptList([]);
    setAreaList([]);
    if (scId) {
      try {
        const d = await departemenApi.list(scId);
        setDeptList(Array.isArray(d) ? d : []);
      } catch (e) {}
    }
  }

  async function handleDeptChange(deptId) {
    setForm(f => ({ ...f, departemen_id: deptId, area_id: '' }));
    setAreaList([]);
    if (deptId) {
      try {
        const d = await areaApi.list(deptId);
        setAreaList(Array.isArray(d) ? d : []);
      } catch (e) {}
    }
  }

  // ── TopBar action button ────────────────────────────────────────────────────
  useEffect(() => {
    registerActions(
      <Button icon={<RiAddLine />} onClick={() => {
        const defaultSc = me?.sc_id || activeSC || '';
        setForm({ ...BLANK_FORM, sc_id: defaultSc });
        if (defaultSc) {
          departemenApi.list(defaultSc)
            .then(d => setDeptList(Array.isArray(d) ? d : []))
            .catch(() => {});
        }
        setShowAdd(true);
      }}>
        Tambah PIC
      </Button>
    );
    return () => clearActions();
  }, [me, activeSC, registerActions, clearActions]);

  // ── Load cascade on edit open ───────────────────────────────────────────────
  useEffect(() => {
    if (!editTarget) return;
    const targetSc   = editTarget.sc?.id   || editTarget.sc_id;
    const targetDept = editTarget.departemen?.id || editTarget.departemen_id;
    if (targetSc)   departemenApi.list(targetSc).then(d => setDeptList(Array.isArray(d) ? d : [])).catch(() => {});
    if (targetDept) areaApi.list(targetDept).then(d => setAreaList(Array.isArray(d) ? d : [])).catch(() => {});
  }, [editTarget]);

  // ── CRUD handlers ────────────────────────────────────────────────────────────
  async function handleAdd(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await picApi.create({
        nama:          form.nama,
        nik:           form.nik || null,
        role:          form.role,
        sc_id:         form.sc_id,
        departemen_id: form.departemen_id || null,
        area_id:       form.area_id || null,
      });
      setShowAdd(false);
      fetchPIC();
    } catch (e) {
      alert('Gagal: ' + e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleEdit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await picApi.update(editTarget.id, {
        nama:          form.nama,
        nik:           form.nik || null,
        role:          form.role,
        sc_id:         form.sc_id,
        departemen_id: form.departemen_id || null,
        area_id:       form.area_id || null,
      });
      setEditTarget(null);
      fetchPIC();
    } catch (e) {
      alert('Gagal: ' + e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    try {
      await picApi.remove(deleteTarget.id);
      setDeleteTarget(null);
      fetchPIC();
    } catch (e) {
      alert('Gagal hapus: ' + e.message);
    }
  }

  function openEdit(pic) {
    setEditTarget(pic);
    setForm({
      nama:          pic.nama,
      nik:           pic.nik || '',
      role:          pic.role,
      sc_id:         pic.sc?.id   || pic.sc_id   || '',
      departemen_id: pic.departemen?.id || pic.departemen_id || '',
      area_id:       pic.area?.id || pic.area_id || '',
    });
  }

  // ── Filter client-side (nama/nik search) ────────────────────────────────────
  const filtered = data.filter(p => {
    if (!filterSearch) return true;
    const q = filterSearch.toLowerCase();
    return (
      p.nama?.toLowerCase().includes(q) ||
      p.nik?.toLowerCase().includes(q)
    );
  });

  // ── Render form modal ────────────────────────────────────────────────────────
  const renderForm = (onSubmit, isEdit) => (
    <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Nama + NIK */}
      <div className="grid-2" style={{ gap: 12 }}>
        <div className="form-group">
          <label className="form-label">Nama Lengkap <span style={{ color: 'red' }}>*</span></label>
          <input
            required
            className="form-control"
            placeholder="Nama PIC"
            value={form.nama}
            onChange={e => setForm({ ...form, nama: e.target.value })}
          />
        </div>
        <div className="form-group">
          <label className="form-label">NIK (opsional)</label>
          <input
            className="form-control"
            placeholder="000001"
            value={form.nik}
            onChange={e => setForm({ ...form, nik: e.target.value })}
          />
        </div>
      </div>

      {/* Role */}
      <div className="form-group">
        <label className="form-label">Role / Jabatan PIC <span style={{ color: 'red' }}>*</span></label>
        <div className="pic-role-selector">
          {PIC_ROLES.map(r => (
            <button
              type="button"
              key={r.value}
              className={`pic-role-btn ${form.role === r.value ? 'active' : ''}`}
              style={{ '--role-color': r.color }}
              onClick={() => setForm(f => ({ ...f, role: r.value }))}
            >
              <RiShieldUserLine />
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* SC */}
      <div className="form-group">
        <label className="form-label">SC / Regional <span style={{ color: 'red' }}>*</span></label>
        <select
          required
          className="form-control"
          value={form.sc_id}
          onChange={e => handleScChange(e.target.value)}
          disabled={isAdminWilayah}
        >
          <option value="">— Pilih SC —</option>
          {scList.map(s => <option key={s.id} value={s.id}>{s.nama} ({s.kode})</option>)}
        </select>
      </div>

      {/* Departemen */}
      <div className="grid-2" style={{ gap: 12 }}>
        <div className="form-group">
          <label className="form-label">Departemen (opsional)</label>
          <select
            className="form-control"
            value={form.departemen_id}
            onChange={e => handleDeptChange(e.target.value)}
            disabled={!form.sc_id}
          >
            <option value="">— Semua Departemen —</option>
            {deptList.map(d => <option key={d.id} value={d.id}>{d.nama}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">Area (opsional)</label>
          <select
            className="form-control"
            value={form.area_id}
            onChange={e => setForm({ ...form, area_id: e.target.value })}
            disabled={!form.departemen_id}
          >
            <option value="">— Semua Area —</option>
            {areaList.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
          </select>
        </div>
      </div>

      <div className="pic-info-note">
        <RiShieldUserLine />
        PIC tidak memiliki akun login. Data ini digunakan untuk identifikasi penanggung jawab pada form checksheet.
      </div>
    </form>
  );

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="page-wrap">
      {err && (
        <div className="dd-error-box">
          {err}
          <button onClick={fetchPIC} style={{ marginLeft: 8, textDecoration: 'underline' }}>
            Coba lagi
          </button>
        </div>
      )}

      {/* Filter bar */}
      <div className="pic-filter-bar">
        <div className="pic-search-wrap">
          <RiSearchLine className="pic-search-icon" />
          <input
            className="form-control pic-search-input"
            placeholder="Cari nama atau NIK..."
            value={filterSearch}
            onChange={e => setFilterSearch(e.target.value)}
          />
        </div>
        <div className="pic-role-filter">
          <button
            className={`pic-filter-btn ${filterRole === '' ? 'active' : ''}`}
            onClick={() => setFilterRole('')}
          >
            Semua Role
          </button>
          {PIC_ROLES.map(r => (
            <button
              key={r.value}
              className={`pic-filter-btn ${filterRole === r.value ? 'active' : ''}`}
              style={{ '--role-color': r.color }}
              onClick={() => setFilterRole(prev => prev === r.value ? '' : r.value)}
            >
              {r.value}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <div className="table-wrap" style={{ border: 'none', borderRadius: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Nama PIC</th>
                <th>NIK</th>
                <th>Role</th>
                <th>SC · Departemen · Area</th>
                <th style={{ width: 90 }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: 28 }}>
                    <RiRefreshLine style={{ animation: 'spin 1s linear infinite', fontSize: 20 }} /> Memuat...
                  </td>
                </tr>
              )}

              {!loading && filtered.map(pic => {
                const roleInfo = getRoleInfo(pic.role);
                return (
                  <tr key={pic.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div
                          className="pic-avatar"
                          style={{ background: roleInfo.color }}
                        >
                          {pic.nama.substring(0, 2).toUpperCase()}
                        </div>
                        <div style={{ fontWeight: 600 }}>{pic.nama}</div>
                      </div>
                    </td>
                    <td>
                      {pic.nik
                        ? <span style={{ fontFamily: 'monospace', fontSize: 13 }}>{pic.nik}</span>
                        : <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>—</span>
                      }
                    </td>
                    <td>
                      <Badge variant={roleInfo.variant}>{roleInfo.label}</Badge>
                    </td>
                    <td style={{ fontSize: 12 }}>
                      <div style={{ fontWeight: 600 }}>{pic.sc?.nama || '—'}</div>
                      <div style={{ color: 'var(--text-muted)' }}>
                        {pic.departemen?.nama || 'Semua Dept'}
                        {pic.area ? ` · ${pic.area.nama}` : ''}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="action-btn" onClick={() => openEdit(pic)} title="Edit">
                          <RiEditLine />
                        </button>
                        <button className="action-btn delete" onClick={() => setDeleteTarget(pic)} title="Nonaktifkan">
                          <RiDeleteBinLine />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                    <div style={{ fontSize: 28, marginBottom: 8 }}>🛡️</div>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>Belum ada data PIC</div>
                    <div style={{ fontSize: 12 }}>Klik "Tambah PIC" untuk menambahkan Person In Charge baru.</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer count */}
        {!loading && filtered.length > 0 && (
          <div className="pic-table-footer">
            Menampilkan <strong>{filtered.length}</strong> dari <strong>{data.length}</strong> PIC
          </div>
        )}
      </div>

      {/* Delete Modal */}
      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Nonaktifkan PIC"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Batal</Button>
            <Button variant="danger" onClick={handleDelete}>Nonaktifkan</Button>
          </>
        }
      >
        <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
          Yakin ingin menonaktifkan PIC <strong>{deleteTarget?.nama}</strong>?
          PIC yang dinonaktifkan tidak akan muncul di daftar pilihan form checksheet.
        </p>
      </Modal>

      {/* Add Modal */}
      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Tambah PIC Baru"
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setShowAdd(false)}>Batal</Button>
            <Button variant="primary" onClick={handleAdd} disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan PIC'}
            </Button>
          </>
        }
      >
        {renderForm(handleAdd, false)}
      </Modal>

      {/* Edit Modal */}
      <Modal
        open={!!editTarget}
        onClose={() => setEditTarget(null)}
        title={`Edit PIC — ${editTarget?.nama || ''}`}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditTarget(null)}>Batal</Button>
            <Button variant="primary" onClick={handleEdit} disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </Button>
          </>
        }
      >
        {renderForm(handleEdit, true)}
      </Modal>
    </div>
  );
}
