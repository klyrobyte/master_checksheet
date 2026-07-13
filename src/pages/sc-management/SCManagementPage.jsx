import { useState, useEffect } from 'react';
import { usePageActions } from '../../context/PageActionsContext';
import { scApi } from '../../services/api';
import { RiAddLine, RiDeleteBinLine, RiEditLine, RiBankLine, RiCloseLine, RiCheckLine } from 'react-icons/ri';
import './SCManagementPage.css';

export default function SCManagementPage() {
  const { registerActions, clearActions } = usePageActions();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [showAdd, setShowAdd] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  
  const [form, setForm] = useState({ kode: '', nama: '', lokasi: '', aktif: true });
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await scApi.list();
      setData(Array.isArray(res) ? res : []);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    registerActions(
      <button className="sc-btn-tambah" onClick={() => {
        setForm({ kode: '', nama: '', lokasi: '', aktif: true });
        setEditTarget(null);
        setShowAdd(true);
      }}>
        <RiAddLine /> Tambah SC
      </button>
    );
    return () => clearActions();
  }, [registerActions, clearActions]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editTarget) {
        await scApi.update(editTarget.id, form);
      } else {
        await scApi.create(form);
      }
      setShowAdd(false);
      setEditTarget(null);
      loadData();
    } catch (e) {
      alert('Gagal menyimpan SC');
    }
    setSaving(false);
  }

  async function handleDelete() {
    setSaving(true);
    try {
      await scApi.remove(deleteTarget.id);
      setDeleteTarget(null);
      loadData();
    } catch (e) {
      alert('Gagal menghapus SC');
    }
    setSaving(false);
  }

  const openEdit = (sc) => {
    setForm({
      kode: sc.kode || '',
      nama: sc.nama || '',
      lokasi: sc.lokasi || '',
      aktif: sc.aktif !== false
    });
    setEditTarget(sc);
  };

  return (
    <div className="page-wrap">
      {/* Stat cards */}
      <div className="sc-stat-row">
        <div className="sc-stat-card">
          <div className="sc-stat-icon" style={{ background: '#EFF6FF', color: '#3B82F6' }}>
            <RiBankLine />
          </div>
          <div>
            <div className="sc-stat-value">{data.length}</div>
            <div className="sc-stat-label">Total SC</div>
          </div>
        </div>
        <div className="sc-stat-card">
          <div className="sc-stat-icon" style={{ background: '#F0FDF4', color: '#16A34A' }}>
            <RiBankLine />
          </div>
          <div>
            <div className="sc-stat-value">{data.filter(d => d.aktif).length}</div>
            <div className="sc-stat-label">SC Aktif</div>
          </div>
        </div>
        <div className="sc-stat-card">
          <div className="sc-stat-icon" style={{ background: '#F5F3FF', color: '#7C3AED' }}>
            <RiBankLine />
          </div>
          <div>
            <div className="sc-stat-value">{data.reduce((a, b) => a + (b._count?.departemen || 0), 0)}</div>
            <div className="sc-stat-label">Total Departemen</div>
          </div>
        </div>
        <div className="sc-stat-card">
          <div className="sc-stat-icon" style={{ background: '#FFF7ED', color: '#C2410C' }}>
            <RiBankLine />
          </div>
          <div>
            <div className="sc-stat-value">{data.reduce((a, b) => a + (b._count?.users || 0), 0)}</div>
            <div className="sc-stat-label">Total Users</div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="sc-table-wrap">
        <table className="sc-table">
          <thead>
            <tr>
              <th>Kode</th>
              <th>Nama SC</th>
              <th>Lokasi</th>
              <th>Dept</th>
              <th>Users</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="sc-empty">Memuat data...</td></tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={7} className="sc-empty">Belum ada data SC.</td>
              </tr>
            ) : (
              data.map(sc => (
                <tr key={sc.id}>
                  <td>
                    <span className="sc-kode-badge">{sc.kode}</span>
                  </td>
                  <td className="sc-td-nama">
                    <RiBankLine className="sc-row-icon" />
                    {sc.nama}
                  </td>
                  <td className="sc-td-lokasi">{sc.lokasi}</td>
                  <td>{sc._count?.departemen || 0}</td>
                  <td>{sc._count?.users || 0}</td>
                  <td>
                    <span className={`sc-status-badge ${sc.aktif ? 'aktif' : 'nonaktif'}`}>
                      {sc.aktif ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td>
                    <div className="sc-aksi-wrap">
                      <button className="sc-btn-edit" title="Edit" onClick={() => openEdit(sc)}>
                        <RiEditLine />
                      </button>
                      <button
                        className="sc-btn-delete"
                        title="Hapus"
                        onClick={() => setDeleteTarget(sc)}
                      >
                        <RiDeleteBinLine />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Modal */}
      {(showAdd || editTarget) && (
        <div className="sc-modal-overlay" onClick={() => { setShowAdd(false); setEditTarget(null); }}>
          <div className="sc-modal" onClick={e => e.stopPropagation()}>
            <div className="sc-modal-header">
              <h3>{editTarget ? 'Edit SC' : 'Tambah SC'}</h3>
              <button className="sc-modal-close" onClick={() => { setShowAdd(false); setEditTarget(null); }}><RiCloseLine /></button>
            </div>
            <form className="sc-modal-body" onSubmit={handleSave}>
              <div className="form-group">
                <label className="form-label">Kode SC</label>
                <input required className="form-control" placeholder="Contoh: SC3" value={form.kode} onChange={e => setForm({ ...form, kode: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Nama SC</label>
                <input required className="form-control" placeholder="Contoh: SC 3 - Surabaya" value={form.nama} onChange={e => setForm({ ...form, nama: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Lokasi</label>
                <input required className="form-control" placeholder="Contoh: Surabaya, Jawa Timur" value={form.lokasi} onChange={e => setForm({ ...form, lokasi: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Status</label>
                <select className="form-control" value={form.aktif ? 'Aktif' : 'Nonaktif'} onChange={e => setForm({ ...form, aktif: e.target.value === 'Aktif' })}>
                  <option value="Aktif">Aktif</option>
                  <option value="Nonaktif">Nonaktif</option>
                </select>
              </div>
              <div className="sc-modal-footer">
                <button type="button" className="sc-btn-batal" onClick={() => { setShowAdd(false); setEditTarget(null); }}>Batal</button>
                <button type="submit" className="sc-btn-simpan" disabled={saving}>
                  {saving ? 'Menyimpan...' : <><RiCheckLine /> Simpan</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteTarget && (
        <div className="sc-modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="sc-modal sc-modal-sm" onClick={e => e.stopPropagation()}>
            <div className="sc-modal-header">
              <h3>Hapus SC</h3>
              <button className="sc-modal-close" onClick={() => setDeleteTarget(null)}><RiCloseLine /></button>
            </div>
            <div className="sc-modal-body">
              <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                Yakin ingin menghapus <strong>{deleteTarget.nama}</strong>?
              </p>
            </div>
            <div className="sc-modal-footer">
              <button type="button" className="sc-btn-batal" onClick={() => setDeleteTarget(null)}>Batal</button>
              <button type="button" className="sc-btn-hapus" onClick={handleDelete} disabled={saving}>
                {saving ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
