/**
 * SupervisorPage — Halaman beranda GL / TL
 * Route: /supervisor
 *
 * Features:
 *  - Summary bar checksheet hari ini
 *  - Monitoring tabel per mesin: siapa isi, waktu kirim, terlambat/tepat waktu
 *  - Filter tanggal & shift
 *  - Cetak PDF per submission
 */
import { useState, useEffect, useCallback, useMemo, Fragment } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { templateApi, templateSisiApi, sisiFotoApi, mesinTemplateApi, submissionApi, picApi, departemenApi } from '../../services/api';
import {
  RiSettings3Line, RiCheckLine, RiRefreshLine, RiUserLine, RiTimeLine,
  RiCheckboxCircleLine, RiLoader4Line, RiFilePdfLine, RiAlertLine,
  RiEyeLine, RiShieldCheckLine, RiCloseLine, RiCalendarLine,
  RiBuilding4Line, RiFileList3Line
} from 'react-icons/ri';
import { exportChecksheetToPDF } from '../../utils/pdfExport';
import PdfViewerModal from '../../components/ui/PdfViewerModal';
import './SupervisorPage.css';

const WAKTU_ALL   = ['awal', 'tengah', 'akhir'];
const WAKTU_LABEL = { awal: 'Awal', tengah: 'Tengah', akhir: 'Akhir' };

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

function generateLocation(mesin) {
  if (!mesin) return '—';
  const parts = [];
  // Factory part dari area.nama
  if (mesin.area?.nama) {
    const match = mesin.area.nama.match(/(\d+)/);
    if (match) parts.push(`F.${match[1]}`);
    else parts.push(mesin.area.nama);
  }
  // Machine part dari kode dan ton
  const mcPart = mesin.kode ? `MC #${mesin.kode}${mesin.ton ? `-${mesin.ton}T` : ''}` : null;
  if (mcPart) parts.push(mcPart);
  return parts.join(' / ') || '—';
}

import { useParams } from 'react-router-dom';
import { getKategoriForListPage } from '../../utils/kategoriUtils';

export default function SupervisorPage() {
  const { user, activeSC } = useAuth();
  const navigate = useNavigate();
  const { kategoriId } = useParams();
  
  const shift  = getShiftInfo();
  const today  = new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const todayISO = new Date().toISOString().slice(0, 10);

  const [allPairs,    setAllPairs]    = useState([]); // mesin_template records
  const [submissions, setSubmissions] = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [expandedCard, setExpandedCard] = useState(null); // key of expanded card
  const [pdfViewerUrl, setPdfViewerUrl] = useState(null);
  const [pdfFileName, setPdfFileName] = useState('');

  const [filterDate,  setFilterDate]  = useState(todayISO);
  const [filterShift, setFilterShift] = useState(user?.shift || shift.kode);
  const [filterDept,  setFilterDept]  = useState(user?.departemen_id || '');
  const [deptList,    setDeptList]    = useState([]);

  // Approval Modal State
  const [approvalModal, setApprovalModal] = useState(null); // { card, waktuMap }
  const [picList, setPicList] = useState([]);
  const [selectedPicId, setSelectedPicId] = useState('');
  const [approving, setApproving] = useState(false);

  // Load daftar departemen untuk switcher
  useEffect(() => {
    const scId = activeSC || user?.sc_id;
    departemenApi.list(scId || undefined)
      .then(list => {
        const arr = Array.isArray(list) ? list : [];
        setDeptList(arr);
        // Jika user punya departemen tetap, set sebagai default
        if (!filterDept && user?.departemen_id) setFilterDept(user.departemen_id);
      })
      .catch(() => setDeptList([]));
  }, [activeSC, user]);

  // Fetch PICs for approval
  useEffect(() => {
    if (['gl', 'tl'].includes(user?.role)) {
      picApi.listByRole(user.role.toUpperCase())
        .then(res => setPicList(res))
        .catch(err => console.error('Failed to load PICs', err));
    }
  }, [user]);

  const handleApproveAll = async () => {
    if (!selectedPicId) {
      alert('Pilih nama Anda (PIC) terlebih dahulu.');
      return;
    }
    setApproving(true);
    try {
      const { waktuMap } = approvalModal;
      const promises = WAKTU_ALL.map(w => {
        const sub = waktuMap[w];
        if (sub && sub.status === 'selesai' && !sub.pic_id) {
          return submissionApi.selesai(sub.id, { pic_id: selectedPicId, pic_role: user.role.toUpperCase() });
        }
        return Promise.resolve();
      });
      await Promise.all(promises);
      setApprovalModal(null);
      setSelectedPicId('');
      fetchData(); // reload data to show updated pic_id
    } catch (e) {
      console.error(e);
      alert('Gagal menyetujui checksheet.');
    } finally {
      setApproving(false);
    }
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [mtPairs, subs] = await Promise.all([
        mesinTemplateApi.list({}),
        submissionApi.list({ tanggal: filterDate, shift: filterShift || undefined, show_all: 'true' }),
      ]);
      setAllPairs(Array.isArray(mtPairs) ? mtPairs : []);
      setSubmissions(Array.isArray(subs) ? subs  : []);
    } catch (e) {
      console.error(e.message);
    } finally {
      setLoading(false);
    }
  }, [user, filterDate, filterShift]);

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
    // Filter by departemen
    if (filterDept) {
      list = list.filter(p => {
        const mDeptId = p.mesin?.departemen_id || p.mesin?.departemen?.id;
        const tDeptId = p.template?.departemen_id || p.template?.departemen?.id;
        const deptId = mDeptId || tDeptId;
        return String(deptId) === String(filterDept);
      });
    }
    return list.filter(p => {
      const tType = p.template?.tipe_pengisian;
      return katObj.tipe.includes(tType);
    });
  }, [allPairs, katObj, activeSC, user, filterDept]);

  useEffect(() => { fetchData(); }, [fetchData]);

  async function handleCetakPDF(card, d) {
    try {
      const template = await templateApi.detail(card.templateId);
      const sisiData = await templateSisiApi.list(template.id).catch(() => []);
      const sisiList = Array.isArray(sisiData) ? sisiData : [];
      
      const sisiFotos = {};
      if (sisiList.length > 0 && card.mesinId) {
        await Promise.all(sisiList.map(async (si) => {
          try {
            const fotos = await sisiFotoApi.list(si.id, card.mesinId);
            if (fotos && fotos.length > 0) sisiFotos[si.id] = fotos[0].foto_url;
          } catch (_) {}
        }));
      }

      const answers = {};
      const bnfByWaktu = {};
      const submissions = {};
      const beratAktualMap = {};
      const shotNumberMap = {};

      for (const w of WAKTU_ALL) {
        if (d.waktuMap[w] && d.waktuMap[w].status === 'selesai') {
          const detail = await submissionApi.detail(d.waktuMap[w].id);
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

      const anySub = submissions['akhir'] || submissions['tengah'] || submissions['awal'] || {};

      const { blob, filename } = await exportChecksheetToPDF({
        template,
        mesin: card.mesin,
        submissions,
        answers,
        beratAktualMap,
        shotNumberMap,
        bnfByWaktu,
        sisiList,
        sisiFotos,
        shift: anySub.shift || user?.shift || 'A',
        tanggal: filterDate,
        departemenNama: anySub.mesin?.departemen?.nama || user?.departemen?.nama,
        scNama: anySub.mesin?.departemen?.sc?.nama || user?.sc?.nama
      });

      const url = URL.createObjectURL(blob);
      setPdfViewerUrl(url);
      setPdfFileName(filename);
    } catch (e) {
      console.error('Gagal cetak PDF:', e);
      alert('Gagal cetak PDF: ' + e.message);
    }
  }

  // Build cards from mesin_template pairs
  const cards = pairs.map(p => ({
    template: p.template,
    mesin: p.mesin,
    key: `${p.template_id}_${p.mesin_id}`,
    templateId: p.template_id,
    mesinId: p.mesin_id,
  }));

  function getCardData(templateId, mesinId) {
    const filtered = submissions.filter(
      s => s.template_id === templateId && s.mesin_id === mesinId
    );
    const waktuMap = {};
    filtered.forEach(s => { waktuMap[s.waktu_cek] = s; });

    const done    = WAKTU_ALL.filter(w => waktuMap[w]);
    const selesai = filtered.filter(s => s.status === 'selesai').length;
    const operators = [...new Set(filtered.map(s => s.users?.nama).filter(Boolean))];

    let status = 'belum';
    if (selesai === 3) status = 'selesai';
    else if (done.length > 0) status = 'sebagian';

    const isApproved = done.length === 3 && filtered.every(s => s.status === 'selesai' && s.pic_id);

    return { status, done: done.length, total: 3, operators, waktuMap, isApproved };
  }

  const selesaiCount   = cards.filter(c => getCardData(c.templateId, c.mesinId).status === 'selesai').length;
  const totalCards     = cards.length;



  return (
    <div className="sv-page">

      {/* ── Header ──────────────────────────────────────────────── */}
      <div className="sv-header-info">
        <div>
          <div className="sv-greeting">{getSalam()}, {user?.nama?.split(' ')[0] || 'Supervisor'}</div>
          <div className="sv-dept-label">
            {user?.sc?.nama || '—'} · {filterDept
              ? `Departemen ${deptList.find(d => String(d.id) === String(filterDept))?.nama || user?.departemen?.nama || ''}`
              : 'Semua Departemen'
            }
            {user?.area?.nama ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}> · <RiBuilding4Line /> {user.area.nama}</span> : ''}
          </div>

          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{today}</div>
        </div>

        {/* Filter */}
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', background: 'var(--surface)', padding: '8px 14px', borderRadius: 12, border: '1px solid var(--border)', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 8px', color: 'var(--text)', fontWeight: 600, fontSize: 13 }}>
            {new Date(filterDate).toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' })}
            <RiCalendarLine size={16} style={{ color: 'var(--text)' }} />
          </div>
          {user?.shift ? (
            <div style={{ padding: '0 8px', color: 'var(--text)', fontWeight: 600, fontSize: 13 }}>Shift {user.shift}</div>
          ) : (
            <select
              value={filterShift}
              onChange={e => setFilterShift(e.target.value)}
              style={{ border: 'none', background: 'transparent', outline: 'none', color: 'var(--text)', fontWeight: 600, cursor: 'pointer', fontSize: 13 }}
            >
              <option value="">Semua Shift</option>
              <option value="A">Shift A</option>
              <option value="B">Shift B</option>
            </select>
          )}
          <span style={{ color: 'var(--border)' }}>|</span>
          <select
            value={filterDept}
            onChange={e => setFilterDept(e.target.value)}
            style={{ border: 'none', background: 'transparent', outline: 'none', color: 'var(--text)', fontWeight: 600, cursor: 'pointer', fontSize: 13 }}
          >
            <option value="">Semua Departemen</option>
            {deptList.map(d => (
              <option key={d.id} value={String(d.id)}>{d.nama}</option>
            ))}
          </select>
          <button onClick={fetchData} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent)', display: 'flex', padding: 2 }}>
            <RiRefreshLine style={{ animation: loading ? 'spin 1s linear infinite' : 'none', fontSize: 18 }} />
          </button>
        </div>
      </div>

      {/* ── Summary Bar ─────────────────────────────────────────── */}
      {!loading && totalCards > 0 && (
        <div className="sv-summary-bar">
          <div className="sv-summary-item">
            <RiCheckboxCircleLine className="sv-sum-icon ok" />
            <span><strong>{selesaiCount}</strong> Selesai</span>
          </div>
          <div className="sv-summary-divider" />
          <div className="sv-summary-item">
            <RiLoader4Line className="sv-sum-icon pending" />
            <span><strong>{totalCards - selesaiCount}</strong> Belum selesai</span>
          </div>
          <div className="sv-summary-divider" />
          <div className="sv-summary-item">
            <RiSettings3Line className="sv-sum-icon total" />
            <span><strong>{totalCards}</strong> Total checksheet</span>
          </div>
        </div>
      )}

      {/* ── Content ─────────────────────────────────────────────── */}
      <div className="sv-content">
        {katObj.comingSoon ? (
          <div className="sv-empty">
            <div style={{ fontSize: 40, marginBottom: 12, color: 'var(--accent)' }}>{katObj.icon}</div>
            <p style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{katObj.label}</p>
            <p style={{ color: 'var(--text-muted)' }}>Fitur checksheet ini sedang dalam tahap pengembangan (Coming Soon).</p>
          </div>
        ) : loading ? (
          <div className="sv-loading">
            <RiRefreshLine style={{ animation: 'spin 1s linear infinite', fontSize: 24 }} />
            <span>Memuat data checksheet...</span>
          </div>
        ) : cards.length === 0 ? (
          <div className="sv-empty">
            <RiSettings3Line size={40} />
            <p>Belum ada template checksheet<br />untuk departemen ini.</p>
          </div>
        ) : (
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--surface-2)', borderBottom: '2px solid var(--border)' }}>
                  <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 700, fontSize: 12, color: 'var(--text-secondary)' }}>Part</th>
                  <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 700, fontSize: 12, color: 'var(--text-secondary)' }}>Location</th>
                  {WAKTU_ALL.map(w => (
                    <th key={w} style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 700, fontSize: 12, color: 'var(--text-secondary)', minWidth: 120 }}>
                      Waktu {WAKTU_LABEL[w]}
                    </th>
                  ))}
                  <th style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 700, fontSize: 12, color: 'var(--text-secondary)' }}>Status</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 700, fontSize: 12, color: 'var(--text-secondary)' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {cards.map((card, idx) => {
                      const d = getCardData(card.templateId, card.mesinId);
                      const isExpanded = expandedCard === card.key;

                      return (
                        <Fragment key={card.key}>
                          <tr style={{
                            borderBottom: '1px solid var(--border)',
                            background: idx % 2 === 0 ? 'var(--surface)' : 'var(--surface-2)',
                            transition: 'background 0.15s',
                          }}>
                            {/* Part */}
                            <td style={{ padding: '12px 16px' }}>
                              <div style={{ fontWeight: 600, fontSize: 13 }}>{card.template?.nama_part || '—'}</div>
                              {card.template?.model && (
                                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{card.template.model}</div>
                              )}
                              {card.template?.no_part && (
                                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>No: {card.template.no_part}</div>
                              )}
                            </td>

                            {/* Location */}
                            <td style={{ padding: '12px 16px' }}>
                              <div style={{ fontWeight: 500, fontSize: 13 }}>{generateLocation(card.mesin)}</div>
                              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{card.mesin?.nama}</div>
                            </td>

                            {/* Per-waktu cells */}
                            {WAKTU_ALL.map(w => {
                              const sub = d.waktuMap[w];
                              const isDone  = sub?.status === 'selesai';
                              const isDraft = sub && !isDone;
                              const jam     = sub?.selesai_at
                                ? new Date(sub.selesai_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                                : null;

                              return (
                                <td key={w} style={{ padding: '10px 12px', textAlign: 'center', verticalAlign: 'middle' }}>
                                  {isDone ? (
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                                      <span style={{
                                        display: 'inline-flex', alignItems: 'center', gap: 4,
                                        padding: '3px 10px', borderRadius: 20,
                                        background: '#D1FAE5',
                                        color: '#065F46',
                                        fontWeight: 700, fontSize: 11,
                                      }}>
                                        <RiCheckLine />
                                        Selesai
                                      </span>
                                      {(sub.pic?.nama || sub.users?.nama) && (
                                        <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                                          <RiUserLine style={{ fontSize: 11, verticalAlign: 'middle' }} /> {sub.pic?.nama || sub.users?.nama}
                                        </span>
                                      )}
                                      {jam && (
                                        <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                                          <RiTimeLine style={{ fontSize: 11, verticalAlign: 'middle' }} /> {jam}
                                        </span>
                                      )}
                                    </div>
                                  ) : isDraft ? (
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 20, background: '#FEF9C3', color: '#713F12', fontWeight: 600, fontSize: 11 }}>
                                        <RiTimeLine /> Draft
                                      </span>
                                      {(sub.pic?.nama || sub.users?.nama) && (
                                        <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                                          <RiUserLine style={{ fontSize: 11, verticalAlign: 'middle' }} /> {sub.pic?.nama || sub.users?.nama}
                                        </span>
                                      )}
                                    </div>
                                  ) : (
                                    <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>— Belum</span>
                                  )}
                                </td>
                              );
                            })}

                            {/* Overall status */}
                            <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                              <span style={{
                                display: 'inline-block', padding: '4px 12px', borderRadius: 20, fontSize: 11, fontWeight: 700,
                                background: d.status === 'selesai' ? '#D1FAE5' : d.status === 'sebagian' ? '#DBEAFE' : '#F3F4F6',
                                color:      d.status === 'selesai' ? '#065F46' : d.status === 'sebagian' ? '#1E3A8A' : '#6B7280',
                              }}>
                                {d.status === 'selesai' ? '✓ Selesai' : d.status === 'sebagian' ? `${d.done}/3 Waktu` : '— Belum'}
                              </span>
                            </td>

                            {/* Action buttons */}
                            <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>
                                <button
                                  className={`sv-fill-btn ${d.status === 'selesai' ? 'btn-done' : 'btn-fill'}`}
                                  onClick={() => {
                                    if (d.status === 'selesai' && !d.isApproved) {
                                      setApprovalModal({ card, waktuMap: d.waktuMap });
                                    } else {
                                      navigate(`/supervisor/fill/${card.template.id}/${card.mesin?.id || 'no-mesin'}`);
                                    }
                                  }}
                                  disabled={d.status === 'selesai' && d.isApproved}
                                  style={{ minWidth: 90, fontSize: 11, background: d.status === 'selesai' && !d.isApproved ? '#10B981' : undefined, color: d.status === 'selesai' && !d.isApproved ? '#fff' : undefined, borderColor: d.status === 'selesai' && !d.isApproved ? '#059669' : undefined }}
                                >
                                  {d.status === 'selesai' && d.isApproved ? <RiCheckLine /> : d.status === 'selesai' && !d.isApproved ? <RiShieldCheckLine /> : <RiSettings3Line />}
                                  {d.status === 'selesai' && d.isApproved ? 'Selesai' : d.status === 'selesai' && !d.isApproved ? 'Approve' : d.status === 'sebagian' ? 'Lanjut' : 'Isi'}
                                </button>
                                {d.status === 'selesai' && (
                                  <button
                                    onClick={() => handleCetakPDF(card, d)}
                                    style={{
                                      display: 'flex', alignItems: 'center', gap: 4, minWidth: 90,
                                      padding: '5px 10px', borderRadius: 6, fontSize: 11,
                                      border: '1px solid #FCA5A5', background: '#FEF2F2',
                                      color: '#DC2626', cursor: 'pointer',
                                    }}
                                  >
                                    <RiFilePdfLine /> Cetak PDF
                                  </button>
                                )}
                                <button
                                  onClick={() => setExpandedCard(isExpanded ? null : card.key)}
                                  style={{
                                    display: 'flex', alignItems: 'center', gap: 4, minWidth: 90,
                                    padding: '5px 10px', borderRadius: 6, fontSize: 11,
                                    border: '1px solid var(--border)', background: 'var(--surface)',
                                    color: 'var(--text-secondary)', cursor: 'pointer',
                                  }}
                                >
                                  <RiEyeLine /> {isExpanded ? 'Tutup' : 'Detail'}
                                </button>
                              </div>
                            </td>
                          </tr>

                          {/* ── Expanded detail row ────────────── */}
                          {isExpanded && (
                            <tr style={{ background: '#F0F9FF', borderBottom: '1px solid var(--border)' }}>
                              <td colSpan={7} style={{ padding: '16px 20px' }}>
                                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <RiFileList3Line /> Detail Pengisian — {card.mesin?.nama || card.template.nama}
                                </div>
                                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                                  {WAKTU_ALL.map(w => {
                                    const sub = d.waktuMap[w];
                                    return (
                                      <div key={w} style={{
                                        flex: 1, minWidth: 160, background: 'var(--surface)',
                                        border: '1px solid var(--border)', borderRadius: 8, padding: '12px 14px',
                                        borderLeft: `4px solid ${sub?.status === 'selesai' ? '#10B981' : sub ? '#3B82F6' : '#E5E7EB'}`,
                                      }}>
                                        <div style={{ fontWeight: 700, marginBottom: 6, fontSize: 13 }}>
                                          Waktu {WAKTU_LABEL[w]}
                                        </div>
                                        {sub ? (
                                          <>
                                            <div style={{ fontSize: 11, display: 'flex', flexDirection: 'column', gap: 3 }}>
                                              <span><strong>Pengisi:</strong> {sub.pic?.nama || sub.users?.nama || '—'}</span>
                                              <span><strong>Status:</strong>{' '}
                                                <span style={{ color: sub.status === 'selesai' ? '#065F46' : '#1E40AF', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                                  {sub.status === 'selesai' ? <><RiCheckLine /> Selesai</> : <><RiTimeLine /> Draft</>}
                                                </span>
                                              </span>
                                              {sub.mulai_at && (
                                                <span><strong>Mulai:</strong> {new Date(sub.mulai_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                                              )}
                                              {sub.selesai_at && (
                                                <span><strong>Selesai:</strong> {new Date(sub.selesai_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                                              )}
                                              <span><strong>Shift:</strong> {sub.shift}</span>
                                            </div>
                                            {sub.status === 'selesai' && (
                                              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 8 }}>
                                                {!sub.pic_id ? (
                                                  <button
                                                    onClick={() => setApprovalModal({ card, waktuMap: { [w]: sub } })}
                                                    style={{
                                                      display: 'flex', alignItems: 'center', gap: 4,
                                                      padding: '4px 10px', borderRadius: 5,
                                                      border: '1px solid #059669', background: '#D1FAE5',
                                                      color: '#065F46', cursor: 'pointer', fontSize: 11, fontWeight: 600,
                                                    }}
                                                  >
                                                    <RiShieldCheckLine /> Approve
                                                  </button>
                                                ) : (
                                                  <div style={{ fontSize: 10, color: '#059669', display: 'flex', alignItems: 'center', gap: 4, fontWeight: 600, marginTop: 2 }}>
                                                    <RiShieldCheckLine /> Approved by {sub.pic?.nama || 'Leader'}
                                                  </div>
                                                )}
                                              </div>
                                            )}
                                          </>
                                        ) : (
                                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Belum diisi</div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
        )}
      </div>

      {/* ── PDF Viewer Modal ── */}
      {pdfViewerUrl && (
        <PdfViewerModal
          pdfUrl={pdfViewerUrl}
          fileName={pdfFileName}
          onClose={() => {
            URL.revokeObjectURL(pdfViewerUrl);
            setPdfViewerUrl(null);
          }}
        />
      )}
      {/* ── Approval Modal ── */}
      {approvalModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#fff', width: '100%', maxWidth: 400, borderRadius: 12, overflow: 'hidden', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
            <div style={{ padding: '16px 20px', background: '#F9FAFB', borderBottom: '1px solid #E5E7EB', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 16, color: '#111827', display: 'flex', alignItems: 'center', gap: 8 }}>
                <RiShieldCheckLine style={{ color: '#10B981' }} /> Persetujuan Leader
              </h3>
              <button onClick={() => setApprovalModal(null)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#6B7280' }}>
                <RiCloseLine />
              </button>
            </div>
            <div style={{ padding: 20 }}>
              <div style={{ fontSize: 13, color: '#4B5563', marginBottom: 16 }}>
                Anda akan menyetujui checksheet untuk <strong>{approvalModal.card?.mesin?.nama}</strong>. Pastikan data sudah diperiksa.
              </div>
              <div className="form-group" style={{ marginBottom: 20 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 6, display: 'block' }}>Pilih Nama Anda ({user?.role?.toUpperCase()})</label>
                <select
                  className="form-control"
                  value={selectedPicId}
                  onChange={e => setSelectedPicId(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #D1D5DB', fontSize: 14 }}
                >
                  <option value="">-- Pilih PIC --</option>
                  {picList.map(p => (
                    <option key={p.id} value={p.id}>{p.nama} {p.nik ? `(${p.nik})` : ''}</option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button
                  onClick={() => setApprovalModal(null)}
                  style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid #D1D5DB', background: '#fff', color: '#4B5563', fontWeight: 600, cursor: 'pointer' }}
                >
                  Batal
                </button>
                <button
                  onClick={handleApproveAll}
                  disabled={!selectedPicId || approving}
                  style={{
                    padding: '8px 16px', borderRadius: 8, border: 'none', background: '#10B981', color: '#fff', fontWeight: 600, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 6, opacity: (!selectedPicId || approving) ? 0.5 : 1
                  }}
                >
                  {approving ? <RiLoader4Line style={{ animation: 'spin 1s linear infinite' }} /> : <RiShieldCheckLine />}
                  Setujui
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
