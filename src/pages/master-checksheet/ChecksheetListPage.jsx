/**
 * ChecksheetListPage — Daftar semua template checksheet dari database
 * Revisi: kategori-based tabs, filter mesin per kategori, kolom nama part, hapus refresh button
 */
import { useState, useEffect, useCallback, useMemo, Fragment } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePageActions } from '../../context/PageActionsContext';
import { useAuth } from '../../context/AuthContext';
import { templateApi, departemenApi, mesinTemplateApi } from '../../services/api';
import {
  RiAddLine, RiPencilLine, RiDeleteBinLine,
  RiFileList3Line, RiSearchLine, RiToolsLine, RiAlertLine,
  RiTimeLine, RiUserLine, RiSettings4Line, RiLeafLine,
} from 'react-icons/ri';
import './ChecksheetListPage.css';

import { getKategoriForListPage } from '../../utils/kategoriUtils';

// ── Definisi Kategori Checksheet ───────────────────────────────────────────
const KATEGORI_CS = getKategoriForListPage();

function getKategoriByTipe(tipe) {
  return KATEGORI_CS.find(k => k.tipe.includes(tipe)) || KATEGORI_CS[0];
}

export default function ChecksheetListPage() {
  const navigate = useNavigate();
  const { user, activeSC } = useAuth();
  const { registerActions, clearActions } = usePageActions();

  const [templates, setTemplates]   = useState([]);
  const [depts, setDepts]           = useState([]);
  const [mesinMap, setMesinMap]     = useState({}); // template_id → [{ mesin }]
  const [allMesinList, setAllMesin] = useState([]); // seluruh mesin untuk filter
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [search, setSearch]         = useState('');
  const [filterDept, setFilterDept] = useState('');
  const [filterKat, setFilterKat]   = useState('produksi'); // tab aktif
  const [filterMesin, setFilterMesin] = useState('');       // filter mesin per kategori
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting]     = useState(false);

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const scFilter = activeSC || user?.sc_id || undefined;
      const tmplParams = filterDept ? { departemen_id: filterDept } : {};
      if (scFilter) tmplParams.sc_id = scFilter;

      const [tmpl, dept, mtPairs] = await Promise.all([
        templateApi.list(tmplParams),
        departemenApi.list(scFilter),
        mesinTemplateApi.list({}),
      ]);

      const tmplArr = Array.isArray(tmpl) ? tmpl : [];
      setTemplates(tmplArr);
      setDepts(Array.isArray(dept) ? dept : []);

      // Build map: template_id → array of assigned machines
      const map = {};
      const mesinSeen = {};
      (Array.isArray(mtPairs) ? mtPairs : []).forEach(pair => {
        if (!map[pair.template_id]) map[pair.template_id] = [];
        map[pair.template_id].push(pair.mesin);
        if (pair.mesin?.id && !mesinSeen[pair.mesin.id]) {
          mesinSeen[pair.mesin.id] = pair.mesin;
        }
      });
      setMesinMap(map);
      setAllMesin(Object.values(mesinSeen));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [filterDept, activeSC, user]);

  useEffect(() => { fetchTemplates(); }, [fetchTemplates]);
  useEffect(() => { setFilterDept(''); setFilterMesin(''); }, [activeSC]);

  useEffect(() => {
    registerActions(
      <button className="csl-btn-tambah" onClick={() => navigate('/master-checksheet/tambah')}>
        <RiAddLine /> Buat Template Baru
      </button>
    );
    return () => clearActions();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await templateApi.remove(deleteTarget.id);
      setDeleteTarget(null);
      fetchTemplates();
    } catch (e) {
      setError(e.message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  // ── Kategori aktif object ───────────────────────────────────────────────
  const katObj = KATEGORI_CS.find(k => k.id === filterKat) || KATEGORI_CS[0];

  // ── Filter templates berdasarkan kategori + search + dept + mesin ──────
  const filtered = useMemo(() => {
    if (katObj.comingSoon) return [];
    const q = search.toLowerCase();
    return templates.filter(t => {
      const matchKat = katObj.tipe.length === 0 ? true : katObj.tipe.includes(t.tipe_pengisian);
      const matchQ   = t.nama?.toLowerCase().includes(q) || t.departemen?.nama?.toLowerCase().includes(q) || t.nama_part?.toLowerCase().includes(q);
      const matchM   = !filterMesin ? true : (mesinMap[t.id] || []).some(m => m?.id === filterMesin);
      return matchKat && matchQ && matchM;
    });
  }, [templates, katObj, search, filterMesin, mesinMap]);

  // ── Mesin yang relevan untuk filter (hanya yang dipakai di kategori ini) ─
  const mesinForKat = useMemo(() => {
    if (katObj.comingSoon) return [];
    const ids = new Set();
    templates
      .filter(t => katObj.tipe.includes(t.tipe_pengisian))
      .forEach(t => (mesinMap[t.id] || []).forEach(m => { if (m?.id) ids.add(m.id); }));
    return allMesinList.filter(m => ids.has(m.id));
  }, [templates, katObj, mesinMap, allMesinList]);

  // ── Group by dept ─────────────────────────────────────────────────────
  const groupedTemplates = useMemo(() => {
    const groups = {};
    filtered.forEach(t => {
      const deptId   = t.departemen?.id || 'no-dept';
      const deptName = t.departemen?.nama
        ? `${t.departemen.nama} (${t.departemen.sc?.kode || ''})`
        : 'Tanpa Departemen';
      if (!groups[deptId]) groups[deptId] = { id: deptId, name: deptName, items: [] };
      groups[deptId].items.push(t);
    });
    return Object.values(groups);
  }, [filtered]);

  return (
    <div className="page-wrap csl-page">

      {/* ── Stat Bar ─────────────────────────────────────────── */}
      <div className="csl-stat-row">
        <div className="csl-stat-card">
          <div className="csl-stat-icon" style={{ background: '#EFF6FF', color: '#3B82F6' }}>
            <RiFileList3Line />
          </div>
          <div>
            <div className="csl-stat-val">{templates.length}</div>
            <div className="csl-stat-lbl">Total Template</div>
          </div>
        </div>
        <div className="csl-stat-card">
          <div className="csl-stat-icon" style={{ background: '#F0FDF4', color: '#16A34A' }}>
            <RiFileList3Line />
          </div>
          <div>
            <div className="csl-stat-val">{templates.filter(t => t.aktif !== false).length}</div>
            <div className="csl-stat-lbl">Aktif</div>
          </div>
        </div>
        <div className="csl-stat-card">
          <div className="csl-stat-icon" style={{ background: '#FFF7ED', color: '#EA580C' }}>
            <RiFileList3Line />
          </div>
          <div>
            <div className="csl-stat-val">{depts.length}</div>
            <div className="csl-stat-lbl">Departemen</div>
          </div>
        </div>
      </div>

      {error && <div className="dd-error-box"><RiAlertLine style={{ verticalAlign: 'middle', marginRight: 4 }} /> {error}</div>}

      {/* ── Kategori Info / Banner ─────────────────────────────── */}
      {katObj.comingSoon ? (
        <div className="csl-coming-soon-banner" style={{ marginTop: 20 }}>
          <div className="csl-cs-icon">{katObj.icon}</div>
          <h3>{katObj.label}</h3>
          <p>{katObj.desc}</p>
          <div className="csl-cs-pill">🚧 Fitur ini sedang dalam pengembangan</div>
        </div>
      ) : (
        <>
          {/* ── Filters ────────────────────────────────────────── */}
          <div className="csl-filter-row" style={{ marginTop: 20 }}>
            {/* Filter Kategori Checksheet (Dropdown) */}
            <select
              className="csl-filter-select"
              value={filterKat}
              onChange={e => {
                setFilterKat(e.target.value);
                setFilterMesin('');
                setSearch('');
              }}
              style={{ fontWeight: 600, color: katObj.color, borderColor: katObj.color }}
            >
              {KATEGORI_CS.map(k => (
                <option key={k.id} value={k.id}>
                  {k.label} {k.comingSoon ? '(Coming Soon)' : ''}
                </option>
              ))}
            </select>

            <div className="csl-search-wrap">
              <RiSearchLine className="csl-search-icon" />
              <input
                className="csl-search-input"
                placeholder={`Cari nama template atau nama part...`}
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            {/* Filter Mesin per Kategori */}
            {mesinForKat.length > 0 && (
              <select
                className="csl-filter-select"
                value={filterMesin}
                onChange={e => setFilterMesin(e.target.value)}
              >
                <option value="">Semua Mesin</option>
                {mesinForKat.map(m => (
                  <option key={m.id} value={m.id}>{m.kode ? `[${m.kode}] ${m.nama}` : m.nama}</option>
                ))}
              </select>
            )}

            {/* Filter Departemen (admin only) */}
            {user?.role === 'admin' ? (
              <select
                className="csl-filter-select"
                value={filterDept}
                onChange={e => setFilterDept(e.target.value)}
              >
                <option value="">Semua Departemen</option>
                {depts.map(d => (
                  <option key={d.id} value={d.id}>{d.nama} ({d.sc?.kode})</option>
                ))}
              </select>
            ) : (
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', background: 'var(--surface)', padding: '6px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center' }}>
                Dept: <span style={{ color: 'var(--accent)', marginLeft: 4 }}>{user?.departemen?.nama || '—'}</span>
              </div>
            )}
          </div>

          {/* ── Table ──────────────────────────────────────────── */}
          <div className="csl-table-wrap">
            <table className="csl-table">
              <thead>
                <tr>
                  <th>{(katObj.label || '').replace('Checksheet', 'Template')}</th>
                  <th>Nama Part</th>
                  <th>Mesin Terdaftar</th>
                  <th>Factory</th>
                  <th>Departemen</th>
                  <th>Items</th>
                  <th>Shift</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={9} className="csl-empty">
                    <span style={{ opacity: 0.6 }}>Memuat...</span>
                  </td></tr>
                ) : groupedTemplates.length === 0 ? (
                  <tr><td colSpan={9} className="csl-empty">
                    {search || filterDept || filterMesin
                      ? 'Tidak ada template yang cocok dengan filter.'
                      : `Belum ada template ${katObj.label}. Klik "+ Buat Template Baru" untuk memulai.`}
                  </td></tr>
                ) : (
                  groupedTemplates.map(group => (
                    <Fragment key={group.id}>
                      <tr className="csl-group-header-row">
                        <td colSpan={9} className="csl-group-header-td">
                          🏢 {group.name} — <span className="csl-group-count">{group.items.length} Template</span>
                        </td>
                      </tr>
                      {group.items.map(t => {
                        const assignedMesin = mesinMap[t.id] || [];
                        return (
                          <tr key={t.id}>
                            <td className="csl-td-nama">
                              <div className="csl-nama-text">{t.nama}</div>
                              {t.deskripsi && <div className="csl-nama-desc">{t.deskripsi}</div>}
                            </td>
                            {/* Kolom Nama Part */}
                            <td>
                              <span style={{ fontSize: 12, color: t.nama_part ? 'var(--text)' : 'var(--text-muted)', fontStyle: t.nama_part ? 'normal' : 'italic' }}>
                                {t.nama_part || '—'}
                              </span>
                              {t.no_part && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>#{t.no_part}</div>}
                            </td>
                            {/* Mesin Terdaftar */}
                            <td style={{ minWidth: 160, maxWidth: 240 }}>
                              {assignedMesin.length === 0 ? (
                                <span style={{ fontSize: 11, color: 'var(--text-muted)', fontStyle: 'italic' }}>Belum ada mesin</span>
                              ) : (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                  {assignedMesin.map(m => (
                                    <span key={m?.id} className="csl-mesin-chip">
                                      <RiToolsLine style={{ fontSize: 10 }} />
                                      {m?.kode || m?.nama}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td>
                              <span className="csl-tipe-badge badge-gray" style={{ background: 'var(--surface-2)', color: 'var(--text)' }}>
                                {t.departemen?.sc?.nama || t.departemen?.sc?.kode || '—'}
                              </span>
                            </td>
                            <td>{t.departemen?.nama || '—'}</td>
                            <td>{t._count?.template_item ?? '—'}</td>
                            <td>{t.shift ? `Shift ${t.shift}` : 'Semua Shift'}</td>
                            <td>
                              <span className={`csl-status-badge ${t.aktif !== false ? 'aktif' : 'nonaktif'}`}>
                                {t.aktif !== false ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </td>
                            <td>
                              <div className="csl-aksi-wrap">
                                <button
                                  className="csl-btn-edit"
                                  onClick={() => navigate(`/master-checksheet/edit/${t.id}`)}
                                  title="Edit"
                                >
                                  <RiPencilLine />
                                </button>
                                <button
                                  className="csl-btn-hapus"
                                  onClick={() => setDeleteTarget(t)}
                                  title="Nonaktifkan"
                                >
                                  <RiDeleteBinLine />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </Fragment>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Delete Modal */}
      {deleteTarget && (
        <div className="csl-modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="csl-modal" onClick={e => e.stopPropagation()}>
            <div className="csl-modal-header">
              <h3>Nonaktifkan Template</h3>
              <button className="csl-modal-close" onClick={() => setDeleteTarget(null)}>×</button>
            </div>
            <div className="csl-modal-body">
              <p>Yakin ingin menonaktifkan template <strong>{deleteTarget.nama}</strong>?<br />
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Template tidak akan dihapus, hanya dinonaktifkan dan tidak tampil ke operator.
                </span>
              </p>
            </div>
            <div className="csl-modal-footer">
              <button className="csl-btn-batal" onClick={() => setDeleteTarget(null)}>Batal</button>
              <button className="csl-btn-konfirm" onClick={handleDelete} disabled={deleting}>
                {deleting ? 'Memproses...' : 'Nonaktifkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
