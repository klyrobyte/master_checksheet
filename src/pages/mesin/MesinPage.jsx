import { useState, useEffect, useCallback } from 'react';
import { mesinApi, departemenApi, areaApi, scApi, partApi, templateApi, mesinTemplateApi } from '../../services/api';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { RiToolsLine, RiAddLine, RiDeleteBinLine, RiEditLine, RiRefreshLine, RiListSettingsLine, RiFileList3Line, RiCheckLine } from 'react-icons/ri';
import { useAuth } from '../../context/AuthContext';
import { usePageActions } from '../../context/PageActionsContext';

const TIPE_OPTIONS = [
  { value: 'mesin', label: 'Mesin' },
  { value: 'line', label: 'Line' },
  { value: 'area', label: 'Area' },
];

export default function MesinPage() {
  const { user: me, activeSC } = useAuth();
  const { registerActions, clearActions } = usePageActions();

  const isAdmin = me?.role === 'admin';
  const canWrite = isAdmin || me?.role === 'gl' || me?.role === 'tl';

  const [data, setData] = useState([]);
  const [scList, setScList] = useState([]);
  const [deptList, setDeptList] = useState([]);
  const [areaList, setAreaList] = useState([]);
  const [filterSC, setFilterSC] = useState(activeSC || '');
  const [filterDept, setFilterDept] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [editTarget, setEditTarget] = useState(null);

  // Part Management State
  const [partMesinTarget, setPartMesinTarget] = useState(null);
  const [parts, setParts] = useState([]);
  const [partForm, setPartForm] = useState({ id: null, kode: '', nama: '' });
  const [loadingParts, setLoadingParts] = useState(false);


  const getBlankForm = useCallback(() => ({
    kode: '', nama: '',
    departemen_id: (!isAdmin && me?.departemen_id) ? me.departemen_id : '',
    area_id: '', tipe: 'mesin', ton: ''
  }), [isAdmin, me]);

  const [form, setForm] = useState(getBlankForm());

  useEffect(() => { setForm(getBlankForm()); }, [getBlankForm]);

  const fetchMesin = useCallback(async () => {
    setLoading(true); setErr(null);
    try {
      const params = {};
      if (isAdmin) {
        if (filterDept) params.departemen_id = filterDept;
        else if (filterSC) params.sc_id = filterSC;
        else if (activeSC) params.sc_id = activeSC;
      } else {
        if (me?.departemen_id) params.departemen_id = me.departemen_id;
        if (me?.sc_id) params.sc_id = me.sc_id;
      }
      const list = await mesinApi.list(params);
      setData(Array.isArray(list) ? list : []);
    } catch (e) { setErr(e.message); }
    finally { setLoading(false); }
  }, [me, activeSC, filterDept, filterSC, isAdmin]);

  useEffect(() => { fetchMesin(); }, [fetchMesin]);

  useEffect(() => {
    scApi.list().then(d => setScList(Array.isArray(d) ? d : [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!isAdmin) {
      if (me?.departemen) { setDeptList([me.departemen]); return; }
      if (me?.departemen_id) {
        departemenApi.list(me.sc_id).then(d => {
          const list = Array.isArray(d) ? d : [];
          setDeptList(list.filter(dept => dept.id === me.departemen_id));
        }).catch(() => {});
      }
      return;
    }
    const scToUse = filterSC || activeSC || me?.sc_id || undefined;
    departemenApi.list(scToUse).then(d => {
      const list = Array.isArray(d) ? d : [];
      setDeptList(list);
    }).catch(() => {});
    setFilterDept('');
  }, [filterSC, activeSC, isAdmin, me]);

  useEffect(() => { setFilterSC(activeSC || ''); }, [activeSC]);

  useEffect(() => {
    if (!form.departemen_id) { setAreaList([]); return; }
    areaApi.list(form.departemen_id).then(d => setAreaList(Array.isArray(d) ? d : [])).catch(() => {});
  }, [form.departemen_id]);

  useEffect(() => {
    if (canWrite) {
      registerActions(
        <Button icon={<RiAddLine />} onClick={() => { setForm(getBlankForm()); setShowAdd(true); }}>Tambah Mesin</Button>
      );
    } else { clearActions(); }
    return () => clearActions();
  }, [canWrite, registerActions, clearActions, getBlankForm]);

  async function handleAdd(e) {
    e.preventDefault(); setSaving(true);
    try {
      await mesinApi.create({ departemen_id: form.departemen_id, area_id: form.area_id || undefined, kode: form.kode, nama: form.nama, tipe: form.tipe, ton: form.ton ? +form.ton : undefined });
      setShowAdd(false); fetchMesin();
    } catch (e) { alert('Gagal: ' + e.message); }
    finally { setSaving(false); }
  }

  async function handleEdit(e) {
    e.preventDefault(); setSaving(true);
    try {
      await mesinApi.update(editTarget.id, { kode: form.kode, nama: form.nama, area_id: form.area_id || undefined, tipe: form.tipe, ton: form.ton ? +form.ton : undefined });
      setEditTarget(null); fetchMesin();
    } catch (e) { alert('Gagal: ' + e.message); }
    finally { setSaving(false); }
  }

  async function handleDelete() {
    try { await mesinApi.remove(deleteTarget.id); setDeleteTarget(null); fetchMesin(); }
    catch (e) { alert('Gagal hapus: ' + e.message); }
  }

  function openEdit(m) {
    setEditTarget(m);
    setForm({ kode: m.kode, nama: m.nama, departemen_id: m.departemen?.id || '', area_id: m.area?.id || '', tipe: m.tipe || 'mesin', ton: m.ton || '' });
    if (m.departemen?.id) areaApi.list(m.departemen.id).then(d => setAreaList(Array.isArray(d) ? d : [])).catch(() => {});
  }

  // --- Part Management ---
  async function loadParts(mesin_id) {
    setLoadingParts(true);
    try { const list = await partApi.list(mesin_id); setParts(Array.isArray(list) ? list : []); }
    catch (e) { alert('Gagal meload part: ' + e.message); }
    finally { setLoadingParts(false); }
  }

  function openPart(m) { setPartMesinTarget(m); setPartForm({ id: null, kode: '', nama: '' }); loadParts(m.id); }

  async function handleSavePart(e) {
    e.preventDefault(); if (!partForm.nama) return; setSaving(true);
    try {
      if (partForm.id) await partApi.update(partForm.id, { kode: partForm.kode, nama: partForm.nama });
      else await partApi.create({ mesin_id: partMesinTarget.id, kode: partForm.kode, nama: partForm.nama });
      setPartForm({ id: null, kode: '', nama: '' }); loadParts(partMesinTarget.id);
    } catch (e) { alert('Gagal simpan part: ' + e.message); }
    finally { setSaving(false); }
  }

  async function handleDeletePart(p) {
    if (!window.confirm(`Hapus part ${p.nama}?`)) return;
    try { await partApi.remove(p.id); loadParts(partMesinTarget.id); }
    catch (e) { alert('Gagal hapus part: ' + e.message); }
  }


  const MesinForm = ({ onSubmit }) => (
    <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="grid-2" style={{ gap: 12 }}>
        <div className="form-group">
          <label className="form-label">Kode Mesin</label>
          <input required className="form-control" placeholder="INJ-A1" value={form.kode} onChange={e => setForm({ ...form, kode: e.target.value })} />
        </div>
        <div className="form-group">
          <label className="form-label">Tipe</label>
          <select className="form-control" value={form.tipe} onChange={e => setForm({ ...form, tipe: e.target.value })}>
            {TIPE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </div>
      <div className="form-group">
        <label className="form-label">Nama Mesin / Part</label>
        <input required className="form-control" placeholder="Mesin Inject A1 (200 Ton)" value={form.nama} onChange={e => setForm({ ...form, nama: e.target.value })} />
      </div>
      <div className="form-group">
        <label className="form-label">Departemen</label>
        <select required className="form-control" value={form.departemen_id} disabled={!isAdmin} onChange={e => setForm({ ...form, departemen_id: e.target.value })}>
          <option value="">— Pilih Departemen —</option>
          {deptList.map(d => <option key={d.id} value={d.id}>{d.nama}</option>)}
        </select>
      </div>
      {areaList.length > 0 && (
        <div className="form-group">
          <label className="form-label">Area / Factory</label>
          <select className="form-control" value={form.area_id} onChange={e => setForm({ ...form, area_id: e.target.value })}>
            <option value="">— Semua Area —</option>
            {areaList.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
          </select>
        </div>
      )}
      <div className="form-group">
        <label className="form-label">Kapasitas (Ton, opsional)</label>
        <input type="number" className="form-control" placeholder="200" value={form.ton} onChange={e => setForm({ ...form, ton: e.target.value })} />
      </div>
    </form>
  );

  return (
    <div className="page-wrap">
      {err && <div className="dd-error-box">{err} <button onClick={fetchMesin} style={{ marginLeft: 8, textDecoration: 'underline' }}>Coba lagi</button></div>}

      {/* Filter Departemen */}
      {isAdmin ? (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 16, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', minWidth: 72 }}>Filter Dept:</span>
          <button onClick={() => setFilterDept('')} style={{ padding: '4px 12px', borderRadius: 20, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600, background: !filterDept ? 'var(--accent, #3B82F6)' : 'var(--bg-dark)', color: !filterDept ? '#fff' : 'var(--text)', transition: 'background 0.15s' }}>Semua Dept</button>
          {deptList.map(d => (
            <button key={d.id} onClick={() => setFilterDept(d.id)} style={{ padding: '4px 12px', borderRadius: 20, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600, background: filterDept === d.id ? 'var(--accent, #3B82F6)' : 'var(--bg-dark)', color: filterDept === d.id ? '#fff' : 'var(--text)', transition: 'background 0.15s' }}>{d.nama}</button>
          ))}
          <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{data.length} mesin ditemukan</span>
        </div>
      ) : (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
            Departemen: <span style={{ color: 'var(--accent, #3B82F6)' }}>{me?.departemen?.nama || '—'}</span>
          </span>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{data.length} mesin ditemukan</span>
        </div>
      )}

      <div className="card">
        <div className="table-wrap" style={{ border: 'none', borderRadius: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama Mesin / Part</th>
                <th>Departemen</th>
                <th>Area / Factory</th>
                <th>Tipe</th>
                <th style={{ width: 110 }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24 }}>
                  <RiRefreshLine style={{ animation: 'spin 1s linear infinite', fontSize: 20 }} /> Memuat...
                </td></tr>
              )}
              {!loading && data.map(m => (
                <tr key={m.id}>
                  <td><Badge variant="default">{m.kode}</Badge></td>
                  <td style={{ fontWeight: 500 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <RiToolsLine color="var(--text-muted)" /> {m.nama}
                      {m.ton && <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{m.ton}T</span>}
                    </div>
                  </td>
                  <td style={{ fontSize: 13 }}>{m.departemen?.nama || '—'}</td>
                  <td style={{ fontSize: 13 }}>
                    {m.area ? <Badge variant="default">{m.area.nama}</Badge> : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                  </td>
                  <td><Badge variant={m.tipe === 'mesin' ? 'info' : 'default'}>{m.tipe}</Badge></td>
                  <td>
                    {canWrite ? (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="action-btn" onClick={() => openPart(m)} title="Kelola Part"><RiListSettingsLine /></button>
                        <button className="action-btn" onClick={() => openEdit(m)} title="Edit"><RiEditLine /></button>
                        <button className="action-btn delete" onClick={() => setDeleteTarget(m)} title="Hapus"><RiDeleteBinLine /></button>
                      </div>
                    ) : (
                      <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>View only</span>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && data.length === 0 && (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 20, color: 'var(--text-muted)' }}>Belum ada data mesin.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Modal */}
      <Modal open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Hapus Mesin" size="sm" footer={
        <><Button variant="outline" onClick={() => setDeleteTarget(null)}>Batal</Button><Button variant="danger" onClick={handleDelete}>Hapus</Button></>
      }>
        <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>Yakin ingin menghapus <strong>{deleteTarget?.nama}</strong>?</p>
      </Modal>

      {/* Add Modal */}
      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Tambah Mesin / Part" size="md" footer={
        <><Button variant="outline" onClick={() => setShowAdd(false)}>Batal</Button><Button variant="primary" onClick={handleAdd} disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</Button></>
      }>
        <MesinForm onSubmit={handleAdd} />
      </Modal>

      {/* Edit Modal */}
      <Modal open={!!editTarget} onClose={() => setEditTarget(null)} title="Edit Mesin" size="md" footer={
        <><Button variant="outline" onClick={() => setEditTarget(null)}>Batal</Button><Button variant="primary" onClick={handleEdit} disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</Button></>
      }>
        <MesinForm onSubmit={handleEdit} />
      </Modal>

      {/* Part Modal */}
      <Modal open={!!partMesinTarget} onClose={() => setPartMesinTarget(null)} title={`Kelola Part: ${partMesinTarget?.nama}`} size="md" footer={
        <Button variant="outline" onClick={() => setPartMesinTarget(null)}>Tutup</Button>
      }>
        <div style={{ marginBottom: 20 }}>
          <form onSubmit={handleSavePart} style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
            <div style={{ flex: 1 }}>
              <label className="form-label" style={{ fontSize: 11 }}>Kode Part</label>
              <input className="form-control" value={partForm.kode || ''} onChange={e => setPartForm({...partForm, kode: e.target.value})} placeholder="Opsional" />
            </div>
            <div style={{ flex: 2 }}>
              <label className="form-label" style={{ fontSize: 11 }}>Nama Part *</label>
              <input required className="form-control" value={partForm.nama || ''} onChange={e => setPartForm({...partForm, nama: e.target.value})} placeholder="Contoh: Panel Instrument" />
            </div>
            <Button variant="primary" type="submit" disabled={saving}>{partForm.id ? 'Update' : 'Tambah'}</Button>
            {partForm.id && <Button variant="outline" onClick={() => setPartForm({ id: null, kode: '', nama: '' })}>Batal</Button>}
          </form>
        </div>
        <div className="table-wrap" style={{ maxHeight: 300, overflowY: 'auto' }}>
          <table>
            <thead><tr><th>Kode</th><th>Nama Part</th><th style={{ width: 80 }}>Aksi</th></tr></thead>
            <tbody>
              {loadingParts && <tr><td colSpan={3} style={{ textAlign: 'center', padding: 20 }}>Memuat part...</td></tr>}
              {!loadingParts && parts.length === 0 && <tr><td colSpan={3} style={{ textAlign: 'center', padding: 20, color: 'var(--text-muted)' }}>Belum ada part untuk mesin ini.</td></tr>}
              {!loadingParts && parts.map(p => (
                <tr key={p.id}>
                  <td>{p.kode ? <Badge variant="default">{p.kode}</Badge> : '—'}</td>
                  <td style={{ fontWeight: 500 }}>{p.nama}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="action-btn" onClick={() => setPartForm(p)} title="Edit"><RiEditLine /></button>
                      <button className="action-btn delete" onClick={() => handleDeletePart(p)} title="Hapus"><RiDeleteBinLine /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal>

    </div>
  );
}
