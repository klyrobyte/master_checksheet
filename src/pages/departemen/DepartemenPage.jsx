import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { usePageActions } from '../../context/PageActionsContext';
import { departemenApi, scApi } from '../../services/api';
import {
  RiAddLine, RiDeleteBinLine, RiBuildingLine, RiSettings3Line,
  RiToolsLine, RiPencilLine, RiRefreshLine, RiCheckLine, RiCloseLine,
  RiBuilding4Line, RiTeamLine, RiBankLine, RiAlertLine
} from 'react-icons/ri';
import './DepartemenPage.css';

function getDeptIcon(nama = '') {
  const n = nama.toLowerCase();
  if (n.includes('resin') || n.includes('inject')) return <RiSettings3Line />;
  if (n.includes('paint') || n.includes('cat')) return <RiToolsLine />;
  if (n.includes('assy') || n.includes('rakit')) return <RiTeamLine />;
  if (n.includes('weld') || n.includes('las')) return <RiToolsLine />;
  if (n.includes('qc') || n.includes('quality')) return <RiCheckLine />;
  if (n.includes('util')) return <RiBuildingLine />;
  return <RiBuilding4Line />;
}

const EMPTY_FORM = { sc_id: '', kode: '', nama: '' };

export default function DepartemenPage() {
  const { user, activeSC } = useAuth();
  const { registerActions, clearActions } = usePageActions();

  const [depts, setDepts] = useState([]);
  const [scList, setScList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Modal states
  const [showAdd, setShowAdd] = useState(false);
  const [editTarget, setEditTarget] = useState(null);  // {id, kode, nama, sc_id}
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Form
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');

  // Drag and drop state
  const [draggedIdx, setDraggedIdx] = useState(null);

  // ── Fetch ─────────────────────────────────────────────────────────────
  const fetchDepts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await departemenApi.list(activeSC || undefined);
      setDepts(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [activeSC]);

  useEffect(() => {
    scApi.list()
      .then(d => {
        setScList(Array.isArray(d) ? d : []);
        // Default form sc ke SC aktif
        if (d.length > 0) {
          const active = d.find(s => s.id === activeSC) || d[0];
          setForm(f => ({ ...f, sc_id: active.id }));
        }
      })
      .catch(() => {});
  }, [activeSC]);

  useEffect(() => { fetchDepts(); }, [fetchDepts]);

  useEffect(() => {
    registerActions(
      <button className="dept-btn-tambah" onClick={openAdd}>
        <RiAddLine /> Tambah Departemen
      </button>
    );
    return () => clearActions();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scList]);

  // ── CRUD ──────────────────────────────────────────────────────────────
  function openAdd() {
    const defaultSC = scList.find(s => s.id === activeSC) || scList[0];
    setForm({ sc_id: defaultSC?.id || '', kode: '', nama: '', areas: '' });
    setFormError('');
    setShowAdd(true);
  }

  function openEdit(d) {
    setEditTarget(d);
    setForm({ sc_id: d.sc_id, kode: d.kode, nama: d.nama, areas: d.area ? d.area.map(a => a.nama).join(', ') : '' });
    setFormError('');
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!form.sc_id) return setFormError('Pilih SC terlebih dahulu');
    if (!form.kode.trim()) return setFormError('Kode tidak boleh kosong');
    if (!form.nama.trim()) return setFormError('Nama tidak boleh kosong');

    setSaving(true);
    setFormError('');
    try {
      if (editTarget) {
        await departemenApi.update(editTarget.id, { kode: form.kode.toUpperCase().trim(), nama: form.nama.trim(), areas: form.areas.split(',').map(a=>a.trim()).filter(Boolean) });
        setEditTarget(null);
      } else {
        await departemenApi.create({ sc_id: form.sc_id, kode: form.kode.toUpperCase().trim(), nama: form.nama.trim(), areas: form.areas.split(',').map(a=>a.trim()).filter(Boolean) });
        setShowAdd(false);
      }
      setForm(EMPTY_FORM);
      fetchDepts();
    } catch (e) {
      setFormError(e.message || 'Gagal menyimpan');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await departemenApi.remove(deleteTarget.id);
      setDeleteTarget(null);
      fetchDepts();
    } catch (e) {
      setError(e.message || 'Gagal menghapus');
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────
  const filtered = depts.filter(d => !activeSC || d.sc_id === activeSC);

  function handleDragStart(e, idx) {
    setDraggedIdx(idx);
    e.dataTransfer.effectAllowed = 'move';
    // Small delay to allow the drag image to capture the card before we hide it or dim it
    setTimeout(() => e.target.classList.add('dragging'), 0);
  }

  function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }

  function handleDrop(e, dropIdx) {
    e.preventDefault();
    const draggedEl = document.querySelector('.dragging');
    if (draggedEl) draggedEl.classList.remove('dragging');

    if (draggedIdx === null || draggedIdx === dropIdx) return;
    
    const nextFiltered = [...filtered];
    const item = nextFiltered.splice(draggedIdx, 1)[0];
    nextFiltered.splice(dropIdx, 0, item);

    setDepts(prev => {
      const newDepts = [];
      let fIdx = 0;
      for (let i = 0; i < prev.length; i++) {
        if (!activeSC || prev[i].sc_id === activeSC) {
          newDepts.push(nextFiltered[fIdx++]);
        } else {
          newDepts.push(prev[i]);
        }
      }
      return newDepts;
    });
    setDraggedIdx(null);
  }

  function handleDragEnd(e) {
    e.target.classList.remove('dragging');
    setDraggedIdx(null);
  }

  // Stat per SC
  const totalMesin = depts.reduce((a, d) => a + (d._count?.mesin || 0), 0);
  const totalTemplate = depts.reduce((a, d) => a + (d._count?.template || 0), 0);

  return (
    <div className="page-wrap">

      {/* Stat cards */}
      <div className="dept-stat-row">
        <div className="dept-stat-card">
          <div className="dept-stat-icon" style={{ background: '#EFF6FF', color: '#3B82F6' }}>
            <RiBuildingLine />
          </div>
          <div>
            <div className="dept-stat-value">{depts.length}</div>
            <div className="dept-stat-label">Total Departemen</div>
          </div>
        </div>
        <div className="dept-stat-card">
          <div className="dept-stat-icon" style={{ background: '#F5F3FF', color: '#7C3AED' }}>
            <RiToolsLine />
          </div>
          <div>
            <div className="dept-stat-value">{totalMesin}</div>
            <div className="dept-stat-label">Total Mesin / Area</div>
          </div>
        </div>
        <div className="dept-stat-card">
          <div className="dept-stat-icon" style={{ background: '#F0FDF4', color: '#16A34A' }}>
            <RiBankLine />
          </div>
          <div>
            <div className="dept-stat-value">{scList.length}</div>
            <div className="dept-stat-label">Supply Chain</div>
          </div>
        </div>
        <div className="dept-stat-card">
          <div className="dept-stat-icon" style={{ background: '#FFF7ED', color: '#EA580C' }}>
            <RiCheckLine />
          </div>
          <div>
            <div className="dept-stat-value">{totalTemplate}</div>
            <div className="dept-stat-label">Template Checksheet</div>
          </div>
        </div>
      </div>

      {error && <div className="dd-error-box"><RiAlertLine style={{ verticalAlign: 'middle', marginRight: 4 }} /> {error}</div>}

      {/* Cards Grid */}
      <div className="dept-cards-grid">
        {loading && depts.length === 0 && (
          <div className="dept-empty">
            <RiRefreshLine size={28} style={{ animation: 'spin 1s linear infinite' }} />
            <p>Memuat departemen...</p>
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="dept-empty">
            <RiBuildingLine size={28} />
            <p>Belum ada departemen. Klik <strong>Tambah Departemen</strong> untuk memulai.</p>
          </div>
        )}

        {filtered.map((d, idx) => (
          <div 
            key={d.id} 
            className={`dept-card ${!d.aktif ? 'dept-card-inactive' : ''}`}
            draggable
            onDragStart={(e) => handleDragStart(e, idx)}
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, idx)}
            onDragEnd={handleDragEnd}
            style={{ cursor: 'grab' }}
          >
            <div className="dept-card-icon" style={{ cursor: 'grab' }}>{getDeptIcon(d.nama)}</div>
            <div className="dept-card-body">
              <div className="dept-card-nama">{d.nama}</div>
              <div className="dept-card-kode">{d.kode}</div>
              <div className="dept-card-sc">{d.sc?.kode} — {d.sc?.nama}</div>
              <div className="dept-card-meta">
                <span className="dept-meta-item">
                  <RiToolsLine /> {d._count?.mesin || 0} Mesin
                </span>
                <span className="dept-meta-item">
                  <RiCheckLine /> {d._count?.template || 0} Template
                </span>
              </div>
            </div>
            <div className="dept-card-actions">
              <button className="dept-card-edit" onClick={() => openEdit(d)} title="Edit">
                <RiPencilLine />
              </button>
              <button className="dept-card-delete" onClick={() => setDeleteTarget(d)} title="Hapus">
                <RiDeleteBinLine />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="dept-table-wrap">
        <div className="dept-table-header">
          <span className="dept-table-title">Daftar Departemen</span>
          <span className="dept-table-count">{filtered.length} departemen</span>
        </div>
        <table className="dept-table">
          <thead>
            <tr>
              <th>Kode</th>
              <th>Nama Departemen</th>
              <th>SC</th>
              <th>Mesin</th>
              <th>Template CS</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && !loading ? (
              <tr>
                <td colSpan={7} className="dept-table-empty">
                  Belum ada departemen. Tambah melalui tombol di atas.
                </td>
              </tr>
            ) : filtered.map(d => (
              <tr key={d.id}>
                <td><span className="dept-kode-badge">{d.kode}</span></td>
                <td className="dept-td-nama">
                  <span className="dept-td-icon">{getDeptIcon(d.nama)}</span>
                  {d.nama}
                </td>
                <td><span className="dept-sc-badge">{d.sc?.kode}</span></td>
                <td>{d._count?.mesin || 0}</td>
                <td>{d._count?.template || 0}</td>
                <td>
                  <span className={`dept-status-badge ${d.aktif ? 'aktif' : 'nonaktif'}`}>
                    {d.aktif ? 'Aktif' : 'Nonaktif'}
                  </span>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className="dept-btn-edit" onClick={() => openEdit(d)} title="Edit">
                      <RiPencilLine />
                    </button>
                    <button className="dept-btn-delete" onClick={() => setDeleteTarget(d)} title="Hapus">
                      <RiDeleteBinLine />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Modal Tambah ─────────────────────────────────────────────── */}
      {showAdd && (
        <div className="dept-modal-overlay" onClick={() => setShowAdd(false)}>
          <div className="dept-modal" onClick={e => e.stopPropagation()}>
            <div className="dept-modal-header">
              <h3>Tambah Departemen Baru</h3>
              <button className="dept-modal-close" onClick={() => setShowAdd(false)}><RiCloseLine /></button>
            </div>
            <form className="dept-modal-body" onSubmit={handleSave}>
              <div className="form-group">
                <label className="form-label">Supply Chain (SC) <span style={{ color: 'red' }}>*</span></label>
                <select
                  className="form-control"
                  value={form.sc_id}
                  onChange={e => setForm(f => ({ ...f, sc_id: e.target.value }))}
                  required
                >
                  <option value="">-- Pilih SC --</option>
                  {scList.map(sc => (
                    <option key={sc.id} value={sc.id}>{sc.kode} — {sc.nama}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Kode Departemen <span style={{ color: 'red' }}>*</span></label>
                <input
                  required
                  className="form-control"
                  placeholder="Contoh: RESIN, PNT, ASSY"
                  value={form.kode}
                  onChange={e => setForm(f => ({ ...f, kode: e.target.value.toUpperCase() }))}
                  style={{ textTransform: 'uppercase' }}
                />
                <div className="form-hint">Kode singkat, huruf kapital, tanpa spasi</div>
              </div>
              <div className="form-group">
                <label className="form-label">Nama Lengkap Departemen <span style={{ color: 'red' }}>*</span></label>
                <input
                  required
                  className="form-control"
                  placeholder="Contoh: Resin Injection"
                  value={form.nama}
                  onChange={e => setForm(f => ({ ...f, nama: e.target.value }))}
                />
              </div>
              {formError && <div className="dept-form-error"><RiAlertLine style={{ verticalAlign: 'middle', marginRight: 4 }} /> {formError}</div>}
              <div className="dept-modal-footer">
                <button type="button" className="dept-btn-batal" onClick={() => setShowAdd(false)}>Batal</button>
                <button type="submit" className="dept-btn-simpan" disabled={saving}>
                  {saving ? 'Menyimpan...' : <><RiCheckLine /> Simpan</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal Edit ───────────────────────────────────────────────── */}
      {editTarget && (
        <div className="dept-modal-overlay" onClick={() => setEditTarget(null)}>
          <div className="dept-modal" onClick={e => e.stopPropagation()}>
            <div className="dept-modal-header">
              <h3>Edit Departemen</h3>
              <button className="dept-modal-close" onClick={() => setEditTarget(null)}><RiCloseLine /></button>
            </div>
            <form className="dept-modal-body" onSubmit={handleSave}>
              <div className="form-group">
                <label className="form-label">SC</label>
                <input
                  className="form-control"
                  value={scList.find(s => s.id === editTarget.sc_id)?.nama || ''}
                  disabled
                  style={{ opacity: 0.6 }}
                />
                <div className="form-hint">SC tidak dapat diubah setelah dibuat</div>
              </div>
              <div className="form-group">
                <label className="form-label">Kode Departemen <span style={{ color: 'red' }}>*</span></label>
                <input
                  required
                  className="form-control"
                  value={form.kode}
                  onChange={e => setForm(f => ({ ...f, kode: e.target.value.toUpperCase() }))}
                  style={{ textTransform: 'uppercase' }}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Nama Lengkap <span style={{ color: 'red' }}>*</span></label>
                <input
                  required
                  className="form-control"
                  value={form.nama}
                  onChange={e => setForm(f => ({ ...f, nama: e.target.value }))}
                />
              </div>
              {formError && <div className="dept-form-error"><RiAlertLine style={{ verticalAlign: 'middle', marginRight: 4 }} /> {formError}</div>}
              <div className="dept-modal-footer">
                <button type="button" className="dept-btn-batal" onClick={() => setEditTarget(null)}>Batal</button>
                <button type="submit" className="dept-btn-simpan" disabled={saving}>
                  {saving ? 'Menyimpan...' : <><RiCheckLine /> Update</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Konfirmasi Hapus ─────────────────────────────────────────── */}
      {deleteTarget && (
        <div className="dept-modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="dept-modal dept-modal-sm" onClick={e => e.stopPropagation()}>
            <div className="dept-modal-header">
              <h3>Hapus Departemen</h3>
              <button className="dept-modal-close" onClick={() => setDeleteTarget(null)}><RiCloseLine /></button>
            </div>
            <div className="dept-modal-body">
              <div className="dept-delete-warning">
                <RiDeleteBinLine size={32} style={{ color: '#EF4444' }} />
                <p>Yakin ingin menghapus departemen:</p>
                <strong style={{ fontSize: 16 }}>{deleteTarget.nama} ({deleteTarget.kode})</strong>
                {(deleteTarget._count?.mesin > 0 || deleteTarget._count?.template > 0) && (
                  <div className="dept-delete-caution">
                    <RiAlertLine style={{ verticalAlign: 'middle', marginRight: 4 }} /> Departemen ini masih memiliki {deleteTarget._count?.mesin || 0} mesin dan {deleteTarget._count?.template || 0} template.
                    Hapus mesin dan template terlebih dahulu.
                  </div>
                )}
              </div>
            </div>
            <div className="dept-modal-footer">
              <button className="dept-btn-batal" onClick={() => setDeleteTarget(null)}>Batal</button>
              <button
                className="dept-btn-hapus"
                onClick={handleDelete}
                disabled={saving || deleteTarget._count?.mesin > 0 || deleteTarget._count?.template > 0}
              >
                {saving ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
