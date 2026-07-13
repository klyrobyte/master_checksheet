import { useState, useEffect, useCallback } from 'react';
import { usersApi, scApi, departemenApi, areaApi } from '../../services/api';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { RiAddLine, RiDeleteBinLine, RiEditLine, RiRefreshLine } from 'react-icons/ri';
import { useAuth } from '../../context/AuthContext';
import { usePageActions } from '../../context/PageActionsContext';

const ROLE_LABELS = {
  admin: { label: 'Admin (Super / Wilayah)', variant: 'primary' },
  gl: { label: 'GL (Group Leader)', variant: 'info' },
  tl: { label: 'TL (Team Leader)', variant: 'info' },
  operator: { label: 'Operator', variant: 'default' },
};

const BLANK_FORM = {
  nama: '', nik: '', username: '', password: '',
  role: 'operator', shift: '', sc_id: '', departemen_id: '', area_id: '',
};

export default function UserManagementPage() {
  const { user: me, activeSC, isAdminWilayah } = useAuth();
  const { registerActions, clearActions } = usePageActions();

  const [data, setData] = useState([]);
  const [scList, setScList] = useState([]);
  const [deptList, setDeptList] = useState([]);
  const [areaList, setAreaList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [form, setForm] = useState(BLANK_FORM);

  // Fetch users list - scoped dynamically by activeSC or admin's lock
  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const scFilter = me?.sc_id || activeSC || undefined;
      const users = await usersApi.list(scFilter ? { sc_id: scFilter } : {});
      setData(Array.isArray(users) ? users : []);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, [me, activeSC]);

  // Load SC List once and fetch initial user list
  useEffect(() => {
    fetchUsers();
    scApi.list()
      .then(d => setScList(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, [fetchUsers]);

  // Handle SC selection change in forms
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

  // Handle Department selection change in forms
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

  // Set action button on TopBar dynamically
  useEffect(() => {
    registerActions(
      <Button
        icon={<RiAddLine />}
        onClick={() => {
          const defaultSc = me?.sc_id || activeSC || '';
          setForm({ ...BLANK_FORM, sc_id: defaultSc });
          if (defaultSc) {
            departemenApi.list(defaultSc).then(d => setDeptList(Array.isArray(d) ? d : [])).catch(() => {});
          }
          setShowAdd(true);
        }}
      >
        Tambah User
      </Button>
    );
    return () => clearActions();
  }, [me, activeSC, registerActions, clearActions]);

  // Add User
  async function handleAdd(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await usersApi.create({
        nama: form.nama,
        nik: form.nik || null,
        username: form.username,
        password: form.password,
        role: form.role,
        shift: form.shift || null,
        sc_id: form.sc_id || null,
        departemen_id: form.departemen_id || null,
        area_id: form.area_id || null,
      });
      setShowAdd(false);
      fetchUsers();
    } catch (e) {
      alert('Gagal: ' + e.message);
    } finally {
      setSaving(false);
    }
  }

  // Edit User
  async function handleEdit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await usersApi.update(editTarget.id, {
        nama: form.nama,
        nik: form.nik || null,
        username: form.username,
        password: form.password || undefined,
        role: form.role,
        shift: form.shift || null,
        sc_id: form.sc_id || null,
        departemen_id: form.departemen_id || null,
        area_id: form.area_id || null,
      });
      setEditTarget(null);
      fetchUsers();
    } catch (e) {
      alert('Gagal: ' + e.message);
    } finally {
      setSaving(false);
    }
  }

  // Delete User
  async function handleDelete() {
    try {
      await usersApi.remove(deleteTarget.id);
      setDeleteTarget(null);
      fetchUsers();
    } catch (e) {
      alert('Gagal hapus: ' + e.message);
    }
  }

  // Open Edit Dialog
  function openEdit(u) {
    setEditTarget(u);
    setForm({
      nama: u.nama,
      nik: u.nik || '',
      username: u.username,
      password: '',
      role: u.role,
      shift: u.shift || '',
      sc_id: u.sc?.id || u.sc_id || '',
      departemen_id: u.departemen?.id || u.departemen_id || '',
      area_id: u.area?.id || u.area_id || '',
    });
  }

  // Load cascading dropdowns on Edit Target Change
  useEffect(() => {
    if (!editTarget) return;
    const targetSc = editTarget.sc?.id || editTarget.sc_id;
    const targetDept = editTarget.departemen?.id || editTarget.departemen_id;

    if (targetSc) {
      departemenApi.list(targetSc).then(d => setDeptList(Array.isArray(d) ? d : [])).catch(() => {});
    }
    if (targetDept) {
      areaApi.list(targetDept).then(d => setAreaList(Array.isArray(d) ? d : [])).catch(() => {});
    }
  }, [editTarget]);

  // Restrict what roles admin can assign based on their status
  const allowedRoles = Object.entries(ROLE_LABELS);

  const renderForm = (onSubmit, isEdit) => (
    <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="grid-2" style={{ gap: 12 }}>
        <div className="form-group">
          <label className="form-label">Nama Lengkap</label>
          <input required className="form-control" placeholder="Fulan bin Fulan" value={form.nama} onChange={e => setForm({ ...form, nama: e.target.value })} />
        </div>
        <div className="form-group">
          <label className="form-label">NIK (opsional)</label>
          <input className="form-control" placeholder="000001" value={form.nik} onChange={e => setForm({ ...form, nik: e.target.value })} />
        </div>
      </div>
      <div className="grid-2" style={{ gap: 12 }}>
        <div className="form-group">
          <label className="form-label">Username</label>
          <input required className="form-control" placeholder="fulan_resin" value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} />
        </div>
        <div className="form-group">
          <label className="form-label">{isEdit ? 'Password Baru (kosongi jika tidak diubah)' : 'Password'}</label>
          <input className="form-control" placeholder="******" type="password" required={!isEdit} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
        </div>
      </div>
      <div className="grid-2" style={{ gap: 12 }}>
        <div className="form-group">
          <label className="form-label">Role / Jabatan</label>
          <select className="form-control" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
            {allowedRoles.map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">Shift</label>
          <select className="form-control" value={form.shift} onChange={e => setForm({ ...form, shift: e.target.value })}>
            <option value="">— Semua Shift —</option>
            <option value="A">Shift A (06:00–18:00)</option>
            <option value="B">Shift B (18:00–06:00)</option>
          </select>
        </div>
      </div>
      <div className="form-group">
        <label className="form-label">SC / Regional</label>
        <select className="form-control" value={form.sc_id} onChange={e => handleScChange(e.target.value)} disabled={isAdminWilayah}>
          <option value="">— Pilih SC —</option>
          {scList.map(s => <option key={s.id} value={s.id}>{s.nama} ({s.kode})</option>)}
        </select>
      </div>
      <div className="form-group">
        <label className="form-label">Departemen</label>
        <select className="form-control" value={form.departemen_id} onChange={e => handleDeptChange(e.target.value)} disabled={!form.sc_id}>
          <option value="">— Pilih Departemen —</option>
          {deptList.map(d => <option key={d.id} value={d.id}>{d.nama}</option>)}
        </select>
      </div>
      <div className="form-group">
        <label className="form-label">Area / Factory</label>
        <select className="form-control" value={form.area_id} onChange={e => setForm({ ...form, area_id: e.target.value })} disabled={!form.departemen_id}>
          <option value="">— Pilih Area —</option>
          {areaList.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
        </select>
      </div>
    </form>
  );

  return (
    <div className="page-wrap">
      {err && <div className="dd-error-box">{err} <button onClick={fetchUsers} style={{ marginLeft: 8, textDecoration: 'underline' }}>Coba lagi</button></div>}

      <div className="card">
        <div className="table-wrap" style={{ border: 'none', borderRadius: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Pengguna</th>
                <th>Username / NIK</th>
                <th>Role</th>
                <th>Shift</th>
                <th>SC · Dept · Area</th>
                <th style={{ width: 90 }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 24 }}>
                  <RiRefreshLine style={{ animation: 'spin 1s linear infinite', fontSize: 20 }} /> Memuat...
                </td></tr>
              )}
              {!loading && data.map(u => {
                const roleInfo = ROLE_LABELS[u.role] || { label: u.role, variant: 'default' };
                return (
                  <tr key={u.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 34, height: 34, background: 'var(--accent)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
                        {u.nama.substring(0, 2).toUpperCase()}
                      </div>
                      <div style={{ fontWeight: 600 }}>{u.nama}</div>
                    </div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 500 }}>{u.username}</div>
                    {u.nik && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>NIK: {u.nik}</div>}
                  </td>
                  <td><Badge variant={roleInfo.variant}>{roleInfo.label}</Badge></td>
                  <td>{u.shift ? <Badge variant="default">Shift {u.shift}</Badge> : <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>—</span>}</td>
                  <td style={{ fontSize: 12 }}>
                    {u.sc ? (
                      <div>
                        <div style={{ fontWeight: 600 }}>{u.sc.nama}</div>
                        <div style={{ color: 'var(--text-muted)' }}>
                          {u.departemen?.nama || '—'}
                          {u.area ? ` · ${u.area.nama}` : ''}
                        </div>
                      </div>
                    ) : <span style={{ color: 'var(--text-muted)' }}>Semua Akses</span>}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="action-btn" onClick={() => openEdit(u)} title="Edit"><RiEditLine /></button>
                      {u.id !== me?.id && (
                        <button className="action-btn delete" onClick={() => setDeleteTarget(u)} title="Hapus"><RiDeleteBinLine /></button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {!loading && data.length === 0 && (
              <tr><td colSpan={6} style={{ textAlign: 'center', padding: 20, color: 'var(--text-muted)' }}>Belum ada pengguna.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>

    {/* Delete Modal */}
    <Modal open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Hapus User" size="sm" footer={
      <><Button variant="outline" onClick={() => setDeleteTarget(null)}>Batal</Button><Button variant="danger" onClick={handleDelete}>Hapus</Button></>
    }>
      <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>Yakin ingin menonaktifkan user <strong>{deleteTarget?.nama}</strong>?</p>
    </Modal>

    {/* Add Modal */}
    <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Tambah Pengguna" size="md" footer={
      <><Button variant="outline" onClick={() => setShowAdd(false)}>Batal</Button><Button variant="primary" onClick={handleAdd} disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</Button></>
    }>
      {renderForm(handleAdd, false)}
    </Modal>

    {/* Edit Modal */}
    <Modal open={!!editTarget} onClose={() => setEditTarget(null)} title="Edit Pengguna" size="md" footer={
      <><Button variant="outline" onClick={() => setEditTarget(null)}>Batal</Button><Button variant="primary" onClick={handleEdit} disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</Button></>
    }>
      {renderForm(handleEdit, true)}
    </Modal>
  </div>
);
}
