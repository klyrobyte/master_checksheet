/**
 * OperatorHome — Halaman utama operator setelah login
 * Cards dikelompokkan berdasarkan Kategori Checksheet (template),
 * lalu per mesin yang sudah ditugaskan ke template tersebut.
 */
import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { mesinTemplateApi, submissionApi } from '../../services/api';
import { getKategoriForListPage } from '../../utils/kategoriUtils';
import {
  RiSettings3Line, RiCheckLine, RiRefreshLine,
  RiTimeLine, RiBuildingLine, RiBuilding4Line, RiFileList3Line, RiUserLine
} from 'react-icons/ri';
import './OperatorHome.css';

function getShiftInfo() {
  const h = new Date().getHours();
  if (h >= 6 && h < 18) return { label: 'Shift A', jam: '06:00–18:00', kode: 'A' };
  return { label: 'Shift B', jam: '18:00–06:00', kode: 'B' };
}

function getSalam() {
  const h = new Date().getHours();
  if (h < 11) return 'Selamat Pagi';
  if (h < 15) return 'Selamat Siang';
  if (h < 19) return 'Selamat Sore';
  return 'Selamat Malam';
}

const WAKTU_ALL   = ['awal', 'tengah', 'akhir'];
const WAKTU_LABEL = { awal: 'Awal', tengah: 'Tengah', akhir: 'Akhir' };

export default function OperatorHome() {
  const { user, activeSC } = useAuth();
  const navigate = useNavigate();
  const { kategoriId } = useParams();

  const shift    = getShiftInfo();
  const today    = new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const todayISO = new Date().toISOString().slice(0, 10);

  // pairs = array of { id, mesin_id, template_id, mesin: {...}, template: {...} }
  const [allPairs,    setAllPairs]    = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading,     setLoading]     = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [mtPairs, subs] = await Promise.all([
        mesinTemplateApi.list({}),
        submissionApi.list({ tanggal: todayISO, show_all: 'true' }),
      ]);
      setAllPairs(Array.isArray(mtPairs) ? mtPairs : []);
      setSubmissions(Array.isArray(subs) ? subs : []);
    } catch (e) {
      console.error(e.message);
    } finally {
      setLoading(false);
    }
  }, [user, todayISO]);

  const activeKategori = kategoriId || 'produksi'; // default
  const katList = getKategoriForListPage();
  const katObj = katList.find(k => k.id === activeKategori) || katList[0];

  const pairs = useMemo(() => {
    let list = allPairs;
    const scFilter = activeSC || user?.sc_id;
    if (scFilter) {
      list = list.filter(p => {
        const mScId = p.mesin?.departemen?.sc_id || p.mesin?.departemen?.sc?.id;
        const tScId = p.template?.departemen?.sc_id || p.template?.departemen?.sc?.id;
        const pScId = mScId || tScId;
        return String(pScId) === String(scFilter);
      });
    }
    // Filter by type matching the category types
    return list.filter(p => {
      const tType = p.template?.tipe_pengisian;
      return katObj.tipe.includes(tType);
    });
  }, [allPairs, katObj, activeSC, user]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Re-fetch saat halaman kembali aktif (setelah kembali dari halaman pengisian)
  useEffect(() => {
    const onFocus = () => fetchData();
    const onVisible = () => { if (document.visibilityState === 'visible') fetchData(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [fetchData]);

  // Status per template+mesin per waktu
  function getWaktuStatus(templateId, mesinId) {
    const subs = submissions.filter(
      s => s.template_id === templateId && s.mesin_id === mesinId
    );
    const waktuMap = {};
    subs.forEach(s => { waktuMap[s.waktu_cek] = s; });
    const done = WAKTU_ALL.filter(w => waktuMap[w]);
    let overall = 'belum';
    if (done.length === 3 && subs.every(s => s.status === 'selesai')) overall = 'selesai';
    else if (done.length > 0) overall = 'sebagian';
    return { overall, done: done.length, waktuMap };
  }

  // Group pairs by mesin (Category)
  const grouped = pairs.reduce((acc, pair) => {
    const mId   = pair.mesin_id;
    const mNama = pair.mesin?.nama || 'Unknown Machine';
    if (!acc[mId]) acc[mId] = { mesin: pair.mesin, templates: [] };
    acc[mId].templates.push(pair);
    return acc;
  }, {});

  const totalCards   = pairs.length;
  const selesaiCount = pairs.filter(p => getWaktuStatus(p.template_id, p.mesin_id).overall === 'selesai').length;

  return (
    <div className="op-home" style={{ padding: 24, paddingBottom: 80 }}>

      {/* ── Greeting Banner ──────────────────────────────────── */}
      <div style={{
        background: 'linear-gradient(135deg, #0F2A56 0%, #1E40AF 100%)',
        borderRadius: 16, padding: '20px 24px', marginBottom: 24,
        color: '#fff', position: 'relative', overflow: 'hidden',
        boxShadow: '0 4px 20px rgba(15,42,86,0.3)',
      }}>
        <div style={{ position: 'absolute', right: -20, top: -20, width: 120, height: 120, borderRadius: '50%', background: 'rgba(255,255,255,0.06)' }} />
        <div style={{ position: 'absolute', right: 60, bottom: -30, width: 80, height: 80, borderRadius: '50%', background: 'rgba(255,255,255,0.04)' }} />

        <div style={{ position: 'relative', zIndex: 2 }}>
          <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 4 }}>
            {getSalam()}, {user?.nama?.split(' ')[0] || 'Operator'}! 👋
          </div>
          <div style={{ fontSize: 13, opacity: 0.88, marginBottom: 10 }}>{today}</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(4px)', padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700 }}>
              <RiTimeLine /> {shift.label} — {shift.jam}
            </span>
            {user?.departemen?.nama && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: 'rgba(255,255,255,0.18)', padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700 }}>
                <RiBuildingLine /> {user.departemen.nama}
              </span>
            )}
            {user?.sc?.nama && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: 'rgba(255,255,255,0.18)', padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700 }}>
                <RiBuilding4Line /> {user.sc.nama}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── Summary Bar ─────────────────────────────────────── */}
      {!loading && totalCards > 0 && (
        <div className="op-summary-bar">
          <span className="op-summary-icon" style={{ color: selesaiCount === totalCards ? '#16A34A' : '#F59E0B' }}>
            {selesaiCount === totalCards ? <RiCheckLine /> : <RiSettings3Line />}
          </span>
          <span className="op-summary-text">
            <strong>{selesaiCount}</strong> dari <strong>{totalCards}</strong> checksheet selesai hari ini
          </span>
          <button className="op-refresh-btn" onClick={fetchData}>
            <RiRefreshLine style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
          </button>
        </div>
      )}

      {/* ── Checksheet List grouped by Mesin ── */}
      {katObj.comingSoon ? (
        <div className="op-empty-state">
          <div style={{ fontSize: 40, marginBottom: 12, color: 'var(--accent)' }}>{katObj.icon}</div>
          <p style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{katObj.label}</p>
          <p style={{ color: 'var(--text-muted)' }}>Fitur checksheet ini sedang dalam tahap pengembangan (Coming Soon).</p>
        </div>
      ) : loading ? (
        <div className="op-loading">
          <RiRefreshLine style={{ animation: 'spin 1s linear infinite', fontSize: 24 }} />
          <span>Memuat checksheet...</span>
        </div>
      ) : Object.keys(grouped).length === 0 ? (
        <div className="op-empty-state">
          <RiSettings3Line size={36} />
          <p>Belum ada checksheet yang ditugaskan<br />untuk departemen kamu.</p>
        </div>
      ) : (
        Object.values(grouped).map(({ mesin, templates }) => (
          <div key={mesin?.id} style={{ marginBottom: 28 }}>
            {/* Category (Mesin) Header */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12,
              padding: '10px 14px', background: 'linear-gradient(135deg, var(--surface-2) 0%, var(--surface) 100%)',
              borderRadius: 10, borderLeft: '4px solid var(--accent)',
              boxShadow: 'var(--shadow-sm)',
            }}>
              <RiSettings3Line style={{ color: 'var(--accent)', fontSize: 18 }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text)' }}>{mesin?.nama}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {mesin?.kode}{mesin?.area?.nama ? ` • ${mesin.area.nama}` : ''}
                </div>
              </div>
              <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-muted)' }}>
                {templates.length} checksheet
              </span>
            </div>

            <div className="op-cs-grid">
              {templates.map(pair => {
                const st    = getWaktuStatus(pair.template_id, pair.mesin_id);
                const isDone = st.overall === 'selesai';
                return (
                  <button
                    key={pair.id}
                    className={`op-cs-card ${isDone ? 'op-cs-done' : 'op-cs-active'}`}
                    onClick={() => navigate(`/operator/fill/${pair.template_id}/${pair.mesin_id}`)}
                  >
                    <div className={`op-cs-icon ${isDone ? 'icon-done' : 'icon-active'}`}>
                      {isDone ? <RiCheckLine /> : <RiFileList3Line />}
                    </div>
                    <div className="op-cs-info" style={{ width: '100%' }}>
                      <div className="op-cs-name">{pair.template?.nama}</div>
                      <div className="op-cs-sub" style={{ marginBottom: 10 }}>
                        Part: {pair.template?.nama_part || '-'}
                      </div>
                      {/* Per-waktu progress rows */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {WAKTU_ALL.map(w => {
                          const sub   = st.waktuMap[w];
                          const done  = sub?.status === 'selesai';
                          const draft = sub && !done;
                          const fillerName = sub?.users?.nama ? sub.users.nama.split(' ')[0] : null;
                          return (
                            <div key={w} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                              <span style={{
                                fontSize: 10, padding: '2px 8px', borderRadius: 12, fontWeight: 700,
                                background: done ? '#D1FAE5' : draft ? '#DBEAFE' : '#F3F4F6',
                                color:      done ? '#065F46' : draft ? '#1E3A8A' : '#9CA3AF',
                                display: 'inline-flex', alignItems: 'center', gap: 4, minWidth: 54, justifyContent: 'center',
                              }}>
                                {WAKTU_LABEL[w]} {done ? <RiCheckLine /> : draft ? <RiTimeLine /> : null}
                              </span>
                              {fillerName ? (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }} title={sub.users.nama}><RiUserLine /> {fillerName}</span>
                              ) : (
                                <span style={{ fontSize: 10, color: '#D1D5DB' }}>—</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    <div className={`op-cs-dot ${isDone ? 'dot-done' : st.overall === 'sebagian' ? 'dot-partial' : 'dot-pending'}`} />
                  </button>
                );
              })}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
