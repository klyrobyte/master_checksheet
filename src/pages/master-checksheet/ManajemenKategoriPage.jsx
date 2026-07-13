/**
 * ManajemenKategoriPage — Admin manage tipe/kategori checksheet
 * Route: /admin/kategori-checksheet
 */
import { useState, useEffect } from 'react';
import { usePageActions } from '../../context/PageActionsContext';
import {
  RiAddLine, RiDeleteBinLine, RiAlertLine, RiPencilLine, RiCheckLine, RiCloseLine,
} from 'react-icons/ri';
import { getAllKategori, saveCustomKategoris, loadCustomKategoris, SVG_ICON_OPTIONS, renderCustomIcon } from '../../utils/kategoriUtils';

const COLOR_OPTIONS = ['#2563EB', '#16A34A', '#7C3AED', '#EA580C', '#DC2626', '#0891B2', '#B45309', '#0F766E'];

export default function ManajemenKategoriPage() {
  const { registerActions, clearActions } = usePageActions();
  const [customList, setCustomList] = useState(loadCustomKategoris);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({ label: '', desc: '', iconStr: 'file', color: '#2563EB' });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [success, setSuccess] = useState('');

  useEffect(() => {
    registerActions(
      <button
        style={{ display: 'flex', alignItems: 'center', gap: 6, height: 36, padding: '0 16px', border: '1.5px solid #3B82F6', borderRadius: 8, background: '#3B82F6', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
        onClick={() => { setShowForm(true); setEditId(null); setForm({ label: '', desc: '', iconStr: 'file', color: '#2563EB' }); }}
      >
        <RiAddLine /> Tambah Kategori
      </button>
    );
    return () => clearActions();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSave() {
    if (!form.label.trim()) return;
    let updated;
    if (editId) {
      updated = customList.map(k => k.id === editId ? { ...k, ...form } : k);
    } else {
      const newItem = {
        id: 'custom_' + Date.now(),
        ...form,
        tipe_db: '—',
        isBuiltin: false,
        comingSoon: false,
      };
      updated = [...customList, newItem];
    }
    setCustomList(updated);
    saveCustomKategoris(updated);
    setShowForm(false);
    setEditId(null);
    setSuccess(editId ? 'Kategori berhasil diperbarui.' : 'Kategori baru berhasil ditambahkan.');
    setTimeout(() => setSuccess(''), 3000);
  }

  function handleDelete() {
    if (!deleteTarget) return;
    const updated = customList.filter(k => k.id !== deleteTarget.id);
    setCustomList(updated);
    saveCustomKategoris(updated);
    setDeleteTarget(null);
    setSuccess('Kategori berhasil dihapus.');
    setTimeout(() => setSuccess(''), 3000);
  }

  const allKategoris = getAllKategori();

  return (
    <div className="page-wrap" style={{ maxWidth: 900 }}>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text)', margin: 0 }}>
          Manajemen Kategori Checksheet
        </h2>
        <p style={{ fontSize: 14, color: 'var(--text-muted)', marginTop: 6 }}>
          Kelola tipe dan kategori checksheet yang tersedia dalam sistem. Kategori bawaan tidak dapat dihapus.
        </p>
      </div>

      {success && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px', background: '#D1FAE5', color: '#065F46', borderRadius: 8, marginBottom: 16, fontSize: 13, fontWeight: 600 }}>
          <RiCheckLine /> {success}
        </div>
      )}

      {/* Daftar Kategori */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {allKategoris.map(k => (
          <div
            key={k.id}
            style={{
              display: 'flex', alignItems: 'center', gap: 16,
              padding: '16px 20px',
              background: 'var(--surface)',
              border: `2px solid ${k.isBuiltin ? 'var(--border)' : k.color}`,
              borderRadius: 12,
              boxShadow: 'var(--shadow-sm)',
              opacity: k.comingSoon ? 0.7 : 1,
            }}
          >
            {/* Icon */}
            <div style={{
              width: 48, height: 48, borderRadius: 12,
              background: k.color + '18',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 22, flexShrink: 0,
            }}>
              {renderCustomIcon(k.iconStr, k.icon)}
            </div>

            {/* Info */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--text)' }}>{k.label}</span>
                {k.isBuiltin && (
                  <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 20, background: 'var(--surface-2)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
                    BAWAAN
                  </span>
                )}
                {k.comingSoon && (
                  <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 20, background: '#FEF3C7', color: '#92400E', border: '1px solid #FDE68A' }}>
                    COMING SOON
                  </span>
                )}
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.5 }}>{k.desc}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                DB tipe_pengisian: <code style={{ background: 'var(--surface-2)', padding: '1px 5px', borderRadius: 4 }}>{k.tipe_db}</code>
              </div>
            </div>

            {/* Color dot */}
            <div style={{ width: 12, height: 12, borderRadius: '50%', background: k.color, flexShrink: 0 }} />

            {/* Actions (only for custom) */}
            {!k.isBuiltin && (
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  title="Edit"
                  onClick={() => {
                    setEditId(k.id);
                    setForm({ label: k.label, desc: k.desc, iconStr: k.iconStr || 'file', color: k.color });
                    setShowForm(true);
                  }}
                  style={{ width: 32, height: 32, borderRadius: 8, border: '1.5px solid var(--border)', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)' }}
                >
                  <RiPencilLine />
                </button>
                <button
                  title="Hapus"
                  onClick={() => setDeleteTarget(k)}
                  style={{ width: 32, height: 32, borderRadius: 8, border: '1.5px solid #FCA5A5', background: '#FEF2F2', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#EF4444' }}
                >
                  <RiDeleteBinLine />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Form Tambah/Edit */}
      {showForm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: 20 }}>
          <div style={{ background: 'var(--surface)', borderRadius: 16, padding: 28, width: '100%', maxWidth: 440, boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{editId ? 'Edit Kategori' : 'Tambah Kategori Baru'}</h3>
              <button onClick={() => { setShowForm(false); setEditId(null); }} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: 'var(--text-muted)' }}>
                <RiCloseLine />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Nama Kategori *
                </label>
                <input
                  style={{ width: '100%', height: 38, border: '1.5px solid var(--border)', borderRadius: 8, padding: '0 12px', fontSize: 14, background: 'var(--surface)', color: 'var(--text)', boxSizing: 'border-box' }}
                  placeholder="Contoh: CS Quality Control"
                  value={form.label}
                  onChange={e => setForm(f => ({ ...f, label: e.target.value }))}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Deskripsi
                </label>
                <textarea
                  style={{ width: '100%', border: '1.5px solid var(--border)', borderRadius: 8, padding: '8px 12px', fontSize: 14, background: 'var(--surface)', color: 'var(--text)', resize: 'vertical', minHeight: 72, boxSizing: 'border-box' }}
                  placeholder="Jelaskan tujuan dan cara pengisian checksheet ini..."
                  value={form.desc}
                  onChange={e => setForm(f => ({ ...f, desc: e.target.value }))}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Ikon
                </label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {SVG_ICON_OPTIONS.map(ic => (
                    <button
                      key={ic.id}
                      onClick={(e) => { e.preventDefault(); setForm(f => ({ ...f, iconStr: ic.id })); }}
                      style={{ width: 36, height: 36, borderRadius: 8, border: form.iconStr === ic.id ? '2px solid #3B82F6' : '1.5px solid var(--border)', background: form.iconStr === ic.id ? '#EFF6FF' : 'var(--surface)', fontSize: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >
                      {ic.component}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Warna
                </label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {COLOR_OPTIONS.map(c => (
                    <button
                      key={c}
                      onClick={() => setForm(f => ({ ...f, color: c }))}
                      style={{ width: 28, height: 28, borderRadius: '50%', background: c, border: form.color === c ? '3px solid #111' : '2px solid transparent', cursor: 'pointer', transition: 'all 0.15s' }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
              <button
                onClick={() => { setShowForm(false); setEditId(null); }}
                style={{ flex: 1, height: 38, borderRadius: 8, border: '1.5px solid var(--border)', background: 'var(--surface)', fontSize: 13, fontWeight: 600, cursor: 'pointer', color: 'var(--text-secondary)' }}
              >
                Batal
              </button>
              <button
                onClick={handleSave}
                disabled={!form.label.trim()}
                style={{ flex: 1, height: 38, borderRadius: 8, border: 'none', background: '#3B82F6', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', opacity: form.label.trim() ? 1 : 0.5 }}
              >
                {editId ? 'Simpan Perubahan' : 'Tambah Kategori'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteTarget && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: 20 }}>
          <div style={{ background: 'var(--surface)', borderRadius: 16, padding: 28, width: '100%', maxWidth: 360, textAlign: 'center' }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>🗑️</div>
            <h3 style={{ margin: '0 0 8px', color: 'var(--text)' }}>Hapus Kategori?</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 20 }}>
              Yakin ingin menghapus <strong>{deleteTarget.label}</strong>? Tindakan ini tidak dapat dibatalkan.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setDeleteTarget(null)} style={{ flex: 1, height: 38, borderRadius: 8, border: '1.5px solid var(--border)', background: 'var(--surface)', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Batal</button>
              <button onClick={handleDelete} style={{ flex: 1, height: 38, borderRadius: 8, border: 'none', background: '#EF4444', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
