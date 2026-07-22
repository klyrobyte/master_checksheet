import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePageActions } from '../../context/PageActionsContext';
import { useAuth } from '../../context/AuthContext';
import { submissionApi } from '../../services/api';
import { exportChecksheetToPDF } from '../../utils/pdfExport';
import {
  RiHistoryLine, RiRefreshLine, RiTimeLine, RiUserLine,
  RiCheckboxCircleLine, RiCalendarLine, RiToolsLine,
  RiArrowDownSLine, RiArrowUpSLine, RiFilePdfLine,
  RiArrowLeftLine, RiEdit2Line, RiAlertLine, RiCheckLine, RiCloseLine
} from 'react-icons/ri';
import Badge from '../../components/ui/Badge';
import { templateApi, templateSisiApi, sisiFotoApi } from '../../services/api';
import './RiwayatPage.css';

export default function RiwayatPage() {
  const navigate = useNavigate();
  const { user, activeSC } = useAuth();
  const { registerActions, clearActions } = usePageActions();
  const [riwayat, setRiwayat] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [expandDetail, setExpandDetail] = useState({}); // { id: { loading, data } }

  const currentDate = new Date();
  const [filterMonth, setFilterMonth] = useState('');
  const [filterYear, setFilterYear] = useState('');

  const fetchRiwayat = useCallback(async () => {
    setLoading(true);
    setExpandedId(null);
    try {
      const params = {};
      if (filterMonth) params.month = filterMonth;
      if (filterYear) params.year = filterYear;
      if (!filterMonth && !filterYear) params.all_dates = 'true';

      // Scope by activeSC for admin, or user's sc_id for others
      if (activeSC && user?.role === 'admin') params.sc_id = activeSC;
      const subs = await submissionApi.list(params);
      setRiwayat(Array.isArray(subs) ? subs : []);
    } catch (e) {
      console.error(e.message);
    } finally {
      setLoading(false);
    }
  }, [activeSC, user, filterMonth, filterYear]);

  useEffect(() => { fetchRiwayat(); }, [fetchRiwayat]);

  useEffect(() => {
    registerActions(
      <button
        className="sv-refresh-btn"
        style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 18 }}
        onClick={fetchRiwayat}
        title="Refresh Riwayat"
      >
        <RiRefreshLine />
      </button>
    );
    return () => clearActions();
  }, [fetchRiwayat, registerActions, clearActions]);

  // Expand: load detail submission (dengan submission_item)
  async function toggleExpand(id) {
    if (expandedId === id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(id);
    if (expandDetail[id]) return; // sudah di-cache

    setExpandDetail(prev => ({ ...prev, [id]: { loading: true, data: null } }));
    try {
      const detail = await submissionApi.detail(id);
      setExpandDetail(prev => ({ ...prev, [id]: { loading: false, data: detail } }));
    } catch {
      setExpandDetail(prev => ({ ...prev, [id]: { loading: false, data: null } }));
    }
  }

  async function downloadCombinedPDF(s) {
    try {
      const template = await templateApi.detail(s.template?.id || s.template_id);
      const sisiData = await templateSisiApi.list(template.id).catch(() => []);
      const sisiList = Array.isArray(sisiData) ? sisiData : [];
      
      const sisiFotos = {};
      if (sisiList.length > 0 && s.mesin?.id) {
        await Promise.all(sisiList.map(async (si) => {
          try {
            const fotos = await sisiFotoApi.list(si.id, s.mesin.id);
            if (fotos && fotos.length > 0) sisiFotos[si.id] = fotos[0].foto_url;
          } catch (_) {}
        }));
      }

      const relatedSubs = riwayat.filter(r => r.template_id === (s.template?.id || s.template_id) && r.mesin_id === s.mesin?.id && r.tanggal === s.tanggal && r.shift === s.shift);
      
      const answers = {};
      const bnfByWaktu = {};
      const submissions = {};
      const beratAktualMap = {};
      const shotNumberMap = {};

      for (const w of ['awal', 'tengah', 'akhir']) {
        const subForWaktu = relatedSubs.find(r => r.waktu_cek === w && r.status === 'selesai');
        if (subForWaktu) {
          const detail = await submissionApi.detail(subForWaktu.id);
          submissions[w] = detail;
          bnfByWaktu[w] = detail.bnf_item || [];
          beratAktualMap[w] = detail.berat_aktual;
          shotNumberMap[w] = detail.shot_number;

          (detail.submission_item || []).forEach(it => {
            const key = it.template_item_id + '_' + (it.sisi_id || 'global');
            if (!answers[key]) answers[key] = {};
            let val = null;
            if (it.nilai_angka != null) val = it.nilai_angka.toString();
            else if (it.nilai_teks != null && it.nilai_teks !== '') val = it.nilai_teks;
            else val = it.hasil === 'kosong' ? null : it.hasil;
            answers[key][w] = val;
          });
        }
      }

      const { blob, filename } = await exportChecksheetToPDF({
        template,
        mesin: s.mesin,
        submissions,
        answers,
        beratAktualMap,
        shotNumberMap,
        bnfByWaktu,
        sisiList,
        sisiFotos,
        shift: s.shift,
        tanggal: s.tanggal,
        departemenNama: s.mesin?.departemen?.nama || user?.departemen?.nama,
        scNama: s.mesin?.departemen?.sc?.nama || user?.sc?.nama
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch(e) {
      console.error(e);
      alert('Gagal membuat PDF: ' + e.message);
    }
  }

  // Stat cards
  const today = new Date().toDateString();
  const hariIniSubs = riwayat.filter(s => new Date(s.tanggal).toDateString() === today);
  const selesaiHariIni = hariIniSubs.filter(s => s.status === 'selesai').length;
  const totalMesin = new Set(riwayat.map(s => s.mesin?.id).filter(Boolean)).size;

  // Group by tanggal (descending)
  const riwayatGrouped = riwayat.reduce((acc, s) => {
    const tgl = new Date(s.tanggal).toLocaleDateString('id-ID', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    });
    if (!acc[tgl]) acc[tgl] = [];
    acc[tgl].push(s);
    return acc;
  }, {});

  return (
    <div className="page-wrap" style={{ padding: 24 }}>

      {/* Header & Filter Row */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 16 }}>
        {user?.role !== 'admin' ? (
          <button
            onClick={() => navigate(user?.role === 'operator' ? '/operator' : '/supervisor')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 16px',
              borderRadius: 8,
              border: '1px solid var(--border)',
              background: 'var(--bg-surface, #fff)',
              color: 'var(--text-primary)',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 13,
              boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
              transition: 'all 0.15s ease'
            }}
          >
            <RiArrowLeftLine style={{ fontSize: 16 }} />
            Kembali ke Beranda
          </button>
        ) : (
          <h2 style={{ margin: 0, fontSize: 20, color: 'var(--text-primary)' }}>Riwayat Checksheet</h2>
        )}

        <div style={{ display: 'flex', gap: 12, alignItems: 'center', background: 'var(--surface)', padding: '6px 12px', borderRadius: 10, border: '1px solid var(--border)', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
          <RiCalendarLine style={{ color: 'var(--text-muted)' }} />
          <select 
            value={filterMonth} 
            onChange={e => setFilterMonth(e.target.value ? Number(e.target.value) : '')}
            style={{ border: 'none', background: 'transparent', outline: 'none', fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer', fontSize: 13 }}
          >
            <option value="">Semua Bulan</option>
            {Array.from({length: 12}, (_, i) => i + 1).map(m => (
              <option key={m} value={m}>{new Date(0, m - 1).toLocaleString('id-ID', { month: 'long' })}</option>
            ))}
          </select>
          <span style={{ color: 'var(--border)' }}>|</span>
          <select 
            value={filterYear} 
            onChange={e => setFilterYear(e.target.value ? Number(e.target.value) : '')}
            style={{ border: 'none', background: 'transparent', outline: 'none', fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer', fontSize: 13 }}
          >
            <option value="">Semua Tahun</option>
            {[currentDate.getFullYear() - 2, currentDate.getFullYear() - 1, currentDate.getFullYear(), currentDate.getFullYear() + 1].map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Stat Row ── */}
      {!loading && (
        <div className="rw-stat-row">
          <div className="rw-stat-card">
            <div className="rw-stat-icon" style={{ background: '#DCFCE7', color: '#15803D' }}>
              <RiCheckboxCircleLine />
            </div>
            <div>
              <div className="rw-stat-value">{riwayat.filter(s => s.status === 'selesai').length}</div>
              <div className="rw-stat-label">Total Selesai</div>
            </div>
          </div>
          <div className="rw-stat-card">
            <div className="rw-stat-icon" style={{ background: '#DBEAFE', color: '#1D4ED8' }}>
              <RiCalendarLine />
            </div>
            <div>
              <div className="rw-stat-value">{selesaiHariIni}</div>
              <div className="rw-stat-label">Selesai Hari Ini</div>
            </div>
          </div>
          <div className="rw-stat-card">
            <div className="rw-stat-icon" style={{ background: '#FEF3C7', color: '#92400E' }}>
              <RiToolsLine />
            </div>
            <div>
              <div className="rw-stat-value">{totalMesin}</div>
              <div className="rw-stat-label">Mesin Tercakup</div>
            </div>
          </div>
          <div className="rw-stat-card">
            <div className="rw-stat-icon" style={{ background: '#F3E8FF', color: '#7C3AED' }}>
              <RiHistoryLine />
            </div>
            <div>
              <div className="rw-stat-value">{Object.keys(riwayatGrouped).length}</div>
              <div className="rw-stat-label">Hari Aktif</div>
            </div>
          </div>
        </div>
      )}

      {/* ── Content ── */}
      <div className="sv-content" style={{ marginTop: 0 }}>
        {loading ? (
          <div className="sv-loading">
            <RiRefreshLine style={{ animation: 'spin 1s linear infinite' }} />
            <span>Memuat riwayat...</span>
          </div>
        ) : riwayat.length === 0 ? (
          <div className="rw-empty">
            <RiCheckboxCircleLine size={40} style={{ color: '#15803D' }} />
            <p style={{ fontWeight: 600 }}>Belum ada riwayat pengisian.</p>
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Data akan muncul setelah operator memulai pengisian checksheet.
            </p>
          </div>
        ) : (
          Object.entries(riwayatGrouped).map(([tgl, items]) => (
            <div key={tgl} className="rw-day-group">
              {/* Header tanggal */}
              <div className="rw-day-header">
                <span className="rw-day-label">{tgl}</span>
                <span className="rw-day-count">{items.length} pengisian</span>
              </div>

              {/* Tabel */}
              <div className="rw-table-wrap">
                <table className="rw-table">
                  <thead>
                    <tr>
                      <th style={{ width: 32 }}></th>
                      <th>Mesin / Checksheet</th>
                      <th>Operator</th>
                      <th>Shift</th>
                      <th>Waktu Cek</th>
                      <th>Jam Selesai</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map(s => {
                      const isExpanded = expandedId === s.id;
                      const det = expandDetail[s.id];
                      return (
                        <>
                          <tr
                            key={s.id}
                            style={{ cursor: 'pointer', background: isExpanded ? 'var(--bg-dark, #F9FAFB)' : '' }}
                            onClick={() => toggleExpand(s.id)}
                          >
                            <td>
                              <span style={{ color: 'var(--text-muted)', display: 'flex', justifyContent: 'center' }}>
                                {isExpanded ? <RiArrowUpSLine /> : <RiArrowDownSLine />}
                              </span>
                            </td>
                            <td className="rw-td-nama">
                              {s.mesin?.nama || s.template?.nama || '—'}
                              {s.template?.nama && s.mesin?.nama && (
                                <div><span className="rw-mesin-badge">{s.template.nama}</span></div>
                              )}
                            </td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                <RiUserLine size={13} style={{ color: 'var(--text-muted)' }} />
                                {s.pic?.nama || s.users?.nama || '—'}
                              </div>
                            </td>
                            <td>Shift {s.shift || '—'}</td>
                            <td style={{ textTransform: 'capitalize' }}>{s.waktu_cek || '—'}</td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                <RiTimeLine size={13} style={{ color: 'var(--text-muted)' }} />
                                {s.selesai_at
                                  ? new Date(s.selesai_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                                  : new Date(s.updated_at || s.tanggal).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                                }
                              </div>
                            </td>
                            <td>
                              {s.status === 'selesai' ? (
                                <span className="rw-status-badge rw-badge-selesai" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><RiCheckLine /> Selesai</span>
                              ) : s.status === 'draft' ? (
                                <span className="rw-status-badge rw-badge-draft" style={{ background: '#FEF3C7', color: '#D97706', padding: '4px 8px', borderRadius: '12px', fontSize: '12px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}><RiEdit2Line /> Draft</span>
                              ) : s.status === 'terlambat' ? (
                                <span className="rw-status-badge rw-badge-terlambat" style={{ background: '#FEE2E2', color: '#DC2626', padding: '4px 8px', borderRadius: '12px', fontSize: '12px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}><RiAlertLine /> Terlambat</span>
                              ) : (
                                <span className="rw-status-badge" style={{ background: '#E5E7EB', color: '#374151', padding: '4px 8px', borderRadius: '12px', fontSize: '12px', fontWeight: 600 }}>{s.status}</span>
                              )}
                            </td>
                          </tr>

                          {/* ── Expand: Detail Item Checksheet ── */}
                          {isExpanded && (
                            <tr key={`${s.id}-detail`}>
                              <td colSpan={7} style={{ padding: '0 16px 16px 48px', background: 'var(--bg-dark, #F9FAFB)' }}>
                                {det?.loading ? (
                                  <div style={{ padding: '16px 0', color: 'var(--text-muted)', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <RiRefreshLine style={{ animation: 'spin 1s linear infinite' }} />
                                    Memuat detail checksheet...
                                  </div>
                                ) : det?.data?.submission_item?.length > 0 ? (
                                  <>
                                    <table style={{ width: '100%', fontSize: 13, borderCollapse: 'collapse', marginBottom: 12 }}>
                                      <thead>
                                        <tr style={{ borderBottom: '1px solid var(--border, #E5E7EB)' }}>
                                          <th style={{ padding: '6px 8px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 500, fontSize: 11 }}>No.</th>
                                          <th style={{ padding: '6px 8px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 500, fontSize: 11 }}>Item Pengecekan</th>
                                          <th style={{ padding: '6px 8px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 500, fontSize: 11 }}>Standar</th>
                                          <th style={{ padding: '6px 8px', textAlign: 'center', color: 'var(--text-muted)', fontWeight: 500, fontSize: 11 }}>Hasil</th>
                                          <th style={{ padding: '6px 8px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 500, fontSize: 11 }}>Nilai</th>
                                          <th style={{ padding: '6px 8px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 500, fontSize: 11 }}>Catatan</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {det.data.submission_item.map((it, idx) => (
                                          <tr key={it.id} style={{ borderBottom: '1px solid var(--border-light, #F3F4F6)' }}>
                                            <td style={{ padding: '5px 8px', color: 'var(--text-muted)', fontSize: 11 }}>{idx + 1}</td>
                                            <td style={{ padding: '5px 8px', fontWeight: 500 }}>{it.template_item?.nama || '—'}</td>
                                            <td style={{ padding: '5px 8px', color: 'var(--text-muted)' }}>{it.template_item?.standar || '—'}</td>
                                            <td style={{ padding: '5px 8px', textAlign: 'center' }}>
                                              {it.hasil === 'ok' && <Badge variant="success">OK</Badge>}
                                              {it.hasil === 'ng' && <Badge variant="danger">NG</Badge>}
                                              {it.hasil === 'kosong' && <span style={{ color: 'var(--text-muted)' }}>—</span>}
                                            </td>
                                            <td style={{ padding: '5px 8px' }}>
                                              {it.nilai_angka != null
                                                ? `${it.nilai_angka} ${it.template_item?.satuan || ''}`
                                                : it.nilai_teks || '—'}
                                            </td>
                                            <td style={{ padding: '5px 8px', color: 'var(--text-muted)' }}>{it.catatan || '—'}</td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                    {/* Tombol Download PDF */}
                                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                      {(() => {
                                        const relatedSubs = riwayat.filter(r => r.template_id === (s.template?.id || s.template_id) && r.mesin_id === s.mesin?.id && r.tanggal === s.tanggal && r.shift === s.shift);
                                        const isAllDone = ['awal', 'tengah', 'akhir'].every(w => relatedSubs.some(r => r.waktu_cek === w && r.status === 'selesai'));
                                        
                                        if (isAllDone && s.waktu_cek === 'akhir') {
                                          return (
                                            <button
                                              onClick={e => {
                                                e.stopPropagation();
                                                downloadCombinedPDF(s);
                                              }}
                                              style={{
                                                display: 'flex', alignItems: 'center', gap: 6,
                                                padding: '7px 16px', borderRadius: 8,
                                                border: '1px solid #FCA5A5', background: '#FEF2F2',
                                                color: '#DC2626', cursor: 'pointer', fontSize: 13, fontWeight: 600,
                                              }}
                                            >
                                              <RiFilePdfLine /> Download PDF Checksheet
                                            </button>
                                          );
                                        }
                                        return null;
                                      })()}
                                    </div>
                                  </>
                                ) : (
                                  <div style={{ padding: '12px 0', color: 'var(--text-muted)', fontSize: 13 }}>
                                    Tidak ada item yang diisi untuk submission ini.
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
