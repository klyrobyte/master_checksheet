import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { laporanApi, departemenApi, mesinApi, templateApi, templateSisiApi, sisiFotoApi, submissionApi } from '../../services/api';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from 'recharts';
import {
  RiDownloadLine, RiFileExcel2Line, RiFilePdfLine,
  RiRefreshLine, RiArrowDownSLine, RiArrowUpSLine,
  RiCalendarLine, RiArrowLeftLine, RiFileList3Line, RiCheckLine, RiEdit2Line, RiCloseLine,
} from 'react-icons/ri';
import * as XLSX from 'xlsx';
import { useAuth } from '../../context/AuthContext';
import { usePageActions } from '../../context/PageActionsContext';
import { generateLaporanPDF } from '../../utils/pdfUtils';
import { exportChecksheetToPDF } from '../../utils/pdfExport';
import './LaporanPage.css';

const COLORS = ['#22C55E', '#EF4444', '#F59E0B'];

function statusLabel(s) {
  if (s === 'selesai') return 'Selesai';
  if (s === 'terlambat') return 'Terlambat';
  if (s === 'draft') return 'Draft';
  return s;
}

function hasilLabel(h) {
  if (h === 'ok') return 'OK';
  if (h === 'ng') return 'NG';
  return '—';
}

export default function LaporanPage() {
  const navigate = useNavigate();
  const { user, activeSC } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { registerActions, clearActions } = usePageActions();

  const today = new Date().toISOString().slice(0, 10);
  // Default: tampilkan 7 hari terakhir agar data langsung muncul
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const defaultDari = sevenDaysAgo.toISOString().slice(0, 10);

  // Period quick-select
  const [periode, setPeriode] = useState('minggu'); // hari | minggu | bulan | custom

  function getPeriodRange(p) {
    const now = new Date();
    const iso = (d) => d.toISOString().slice(0, 10);
    if (p === 'hari')  return { dari: iso(now), sampai: iso(now), label: now.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) };
    if (p === 'minggu') {
      const mon = new Date(now); mon.setDate(now.getDate() - now.getDay() + 1);
      const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
      return { dari: iso(mon), sampai: iso(sun), label: `Minggu ${mon.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} – ${sun.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}` };
    }
    if (p === 'bulan') {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      const last  = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return { dari: iso(first), sampai: iso(last), label: now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) };
    }
    return null; // custom
  }

  const [filter, setFilter] = useState(() => {
    const r = getPeriodRange('minggu');
    // Default: tampilkan hanya yang selesai agar langsung relevan
    return { tanggal_dari: r.dari, tanggal_sampai: r.sampai, departemen_id: '', mesin_id: '', shift: user?.shift || '', status: 'selesai' };
  });

  const periodeLabel = periode !== 'custom'
    ? (getPeriodRange(periode)?.label || '')
    : `${filter.tanggal_dari} s/d ${filter.tanggal_sampai}`;

  const [data, setData] = useState([]);
  const [depts, setDepts] = useState([]);
  const [mesins, setMesins] = useState([]);
  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState(null); // detail item yang dibuka

  // Fetch daftar departemen untuk dropdown filter
  useEffect(() => {
    departemenApi.list(activeSC || undefined)
      .then(d => setDepts(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, [activeSC]);

  // Fetch daftar mesin berdasarkan departemen yang dipilih
  useEffect(() => {
    const params = {};
    if (filter.departemen_id) params.departemen_id = filter.departemen_id;
    if (activeSC) params.sc_id = activeSC;
    mesinApi.list(params)
      .then(m => setMesins(Array.isArray(m) ? m : []))
      .catch(() => {});
  }, [filter.departemen_id, activeSC]);

  // Fetch laporan
  const fetchLaporan = useCallback(async () => {
    setLoading(true);
    try {
      const params = { ...filter };
      delete params.status; // Filter status diurus di frontend agar grouping konsisten
      // activeSC adalah string (sc_id), bukan object
      if (activeSC && user?.role === 'admin') params.sc_id = activeSC;
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k]; });
      const res = await laporanApi.get(params);
      
      let fetchedData = res.data || [];
      // Frontend fallback filter jika backend belum direstart
      if (user?.role === 'operator') {
        fetchedData = fetchedData.filter(d => d.operator_nik === user.nik || d.operator === user.nama);
      }
      
      setData(fetchedData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filter, activeSC, user?.role]);

  // Auto-fetch saat pertama load dan tiap filter berubah
  useEffect(() => { fetchLaporan(); }, [fetchLaporan]);

  // Grouping data per mesin + tanggal + shift
  const groupedDataArray = useMemo(() => {
    const grouped = {};
    data.forEach(d => {
      const key = `${d.tanggal}_${d.shift}_${d.mesin_id || d.template_id}_${d.operator_nik || d.operator}`;
      if (!grouped[key]) {
        grouped[key] = {
          id: key,
          tanggal: d.tanggal,
          departemen: d.departemen,
          mesin: d.mesin,
          mesin_id: d.mesin_id,
          template: d.template,
          operator: d.operator,
          shift: d.shift,
          sc: d.sc,
          subs: {},
          itemsMap: {},
        };
      }
      grouped[key].subs[d.waktu_cek] = d;
    });

    return Object.values(grouped).map(g => {
      Object.values(g.subs).forEach(sub => {
        (sub.items || []).forEach(it => {
          if (!g.itemsMap[it.item_id]) {
            g.itemsMap[it.item_id] = {
              item_id: it.item_id,
              nama_item: it.nama_item,
              standar: it.standar,
              satuan: it.satuan,
              hasil: {}, nilai: {}, catatan: {}
            };
          }
          g.itemsMap[it.item_id].hasil[sub.waktu_cek] = it.hasil;
          const val = it.nilai_angka != null ? `${it.nilai_angka}` : (it.nilai_teks || '');
          g.itemsMap[it.item_id].nilai[sub.waktu_cek] = val;
          g.itemsMap[it.item_id].catatan[sub.waktu_cek] = it.catatan || '';
        });
      });
      g.items = Object.values(g.itemsMap);
      delete g.itemsMap;

      let countDone = 0;
      let countTerlambat = 0;
      let countDraft = 0;
      // Harus 3 terisi untuk selesai (awal, tengah, akhir)
      ['awal', 'tengah', 'akhir'].forEach(w => {
        const sub = g.subs[w];
        if (sub && sub.status === 'selesai') countDone++;
        else if (sub && sub.status === 'terlambat') countTerlambat++;
        else countDraft++;
      });

      if (countDone === 3) g.status = 'selesai';
      else if (countTerlambat > 0) g.status = 'terlambat';
      else g.status = 'sebagian';

      return g;
    });
  }, [data]);

  // Terapkan filter status lokal
  const finalData = useMemo(() => {
    if (!filter.status) return groupedDataArray;
    return groupedDataArray.filter(g => {
      if (filter.status === 'draft') return g.status === 'sebagian' || g.status === 'draft';
      return g.status === filter.status;
    });
  }, [groupedDataArray, filter.status]);

  const summary = useMemo(() => {
    return {
      total: finalData.length,
      selesai: finalData.filter(d => d.status === 'selesai').length,
      draft: finalData.filter(d => d.status === 'sebagian' || d.status === 'draft').length,
      terlambat: finalData.filter(d => d.status === 'terlambat').length,
    };
  }, [finalData]);

  const chartData = useMemo(() => {
    const byDate = {};
    finalData.forEach(l => {
      const d = new Date(l.tanggal).toISOString().slice(0, 10);
      if (!byDate[d]) byDate[d] = { tanggal: d, selesai: 0, draft: 0, terlambat: 0 };
      if (l.status === 'selesai') byDate[d].selesai++;
      else if (l.status === 'terlambat') byDate[d].terlambat++;
      else byDate[d].draft++;
    });
    return Object.values(byDate).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  }, [finalData]);

  const pieData = useMemo(() => {
    let ok = 0, ng = 0;
    finalData.forEach(l => {
      l.items.forEach(it => {
        ['awal','tengah','akhir'].forEach(w => {
           if (it.hasil[w] === 'ok') ok++;
           else if (it.hasil[w] === 'ng') ng++;
        });
      });
    });
    return [{ name: 'OK', value: ok }, { name: 'NG', value: ng }].filter(p => p.value > 0);
  }, [finalData]);

  const filteredRawData = useMemo(() => {
    return finalData.flatMap(g => Object.values(g.subs).filter(Boolean));
  }, [finalData]);

  // Export PDF per Mesin — gabungkan semua mesin dalam 1 PDF
  function exportPDFPerMesin() {
    if (filteredRawData.length === 0) return;
    generateLaporanPDF(filteredRawData, periodeLabel);
  }

  async function downloadCombinedPDF(l) {
    try {
      const template = await templateApi.detail(l.template_id || l.subs['akhir']?.template_id || l.subs['tengah']?.template_id || l.subs['awal']?.template_id);
      const sisiData = await templateSisiApi.list(template.id).catch(() => []);
      const sisiList = Array.isArray(sisiData) ? sisiData : [];
      
      const sisiFotos = {};
      if (sisiList.length > 0 && l.mesin_id) {
        await Promise.all(sisiList.map(async (si) => {
          try {
            const fotos = await sisiFotoApi.list(si.id, l.mesin_id);
            if (fotos && fotos.length > 0) sisiFotos[si.id] = fotos[0].foto_url;
          } catch (_) {}
        }));
      }

      const answers = {};
      const bnfByWaktu = {};
      const submissions = {};
      const beratAktualMap = {};
      const shotNumberMap = {};

      for (const w of ['awal', 'tengah', 'akhir']) {
        const subForWaktu = l.subs[w];
        if (subForWaktu && subForWaktu.status === 'selesai') {
          // get the full detail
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
      
      const anySub = l.subs['akhir'] || l.subs['tengah'] || l.subs['awal'];

      const { blob, filename } = await exportChecksheetToPDF({
        template,
        mesin: { id: l.mesin_id, nama: l.mesin },
        submissions,
        answers,
        beratAktualMap,
        shotNumberMap,
        bnfByWaktu,
        sisiList,
        sisiFotos,
        shift: l.shift,
        tanggal: l.tanggal,
        departemenNama: l.departemen || user?.departemen?.nama,
        scNama: l.sc || user?.sc?.nama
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

  function exportExcel() {
    const rows = [];
    finalData.forEach(l => {
      if (!l.items || l.items.length === 0) {
        rows.push({
          Tanggal: new Date(l.tanggal).toLocaleDateString('id-ID'),
          SC: l.sc, Departemen: l.departemen,
          Mesin: l.mesin, Template: l.template,
          Operator: l.operator, Shift: l.shift,
          Status_Laporan: l.status,
          'Nama Item': '', Standar: '',
          'Hasil Awal': '', 'Hasil Tengah': '', 'Hasil Akhir': '',
          'Nilai Awal': '', 'Nilai Tengah': '', 'Nilai Akhir': '',
        });
      } else {
        l.items.forEach(it => {
          rows.push({
            Tanggal: new Date(l.tanggal).toLocaleDateString('id-ID'),
            SC: l.sc, Departemen: l.departemen,
            Mesin: l.mesin, Template: l.template,
            Operator: l.operator, Shift: l.shift,
            Status_Laporan: l.status,
            'Nama Item': it.nama_item,
            Standar: it.standar,
            'Hasil Awal': hasilLabel(it.hasil.awal),
            'Hasil Tengah': hasilLabel(it.hasil.tengah),
            'Hasil Akhir': hasilLabel(it.hasil.akhir),
            'Nilai Awal': it.nilai.awal,
            'Nilai Tengah': it.nilai.tengah,
            'Nilai Akhir': it.nilai.akhir,
          });
        });
      }
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Laporan Detail');
    XLSX.writeFile(wb, `laporan_${filter.tanggal_dari}_${filter.tanggal_sampai}.xlsx`);
  }


  useEffect(() => {
    registerActions(
      <>
        <Button variant="outline" size="sm" icon={<RiFileExcel2Line />} onClick={exportExcel}>Excel</Button>
        <Button variant="dark" size="sm" icon={<RiFilePdfLine />} onClick={exportPDFPerMesin}
          disabled={finalData.length === 0}>
          PDF per Mesin {finalData.length > 0 && `(${[...new Set(finalData.map(d => d.mesin_id || d.template_id))].length})`}
        </Button>
      </>
    );
    return () => clearActions();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, filter, periodeLabel]);

  return (
    <div className="page-wrap" style={{ padding: '0 24px' }}>
      
      {/* Back Button for GL / TL / Operator */}
      {!isAdmin && (
        <div style={{ margin: '16px 0 8px 0', display: 'flex', alignItems: 'center' }}>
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
        </div>
      )}

      {/* PERIOD SELECTOR + FILTER BAR */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-body" style={{ padding: '14px 20px' }}>

          {/* Period quick buttons */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <RiCalendarLine style={{ color: 'var(--text-muted)', fontSize: 16 }} />
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Periode:</span>
            {[
              { key: 'hari', label: 'Hari Ini' },
              { key: 'minggu', label: 'Minggu Ini' },
              { key: 'bulan', label: 'Bulan Ini' },
              { key: 'custom', label: 'Custom' },
            ].map(p => (
              <button
                key={p.key}
                onClick={() => {
                  setPeriode(p.key);
                  if (p.key !== 'custom') {
                    const r = getPeriodRange(p.key);
                    setFilter(f => ({ ...f, tanggal_dari: r.dari, tanggal_sampai: r.sampai }));
                  }
                }}
                style={{
                  padding: '5px 14px', borderRadius: 20, border: 'none', cursor: 'pointer',
                  fontSize: 13, fontWeight: 600,
                  background: periode === p.key ? 'var(--accent, #3B82F6)' : 'var(--bg-dark, #F3F4F6)',
                  color: periode === p.key ? '#fff' : 'var(--text-primary)',
                  transition: 'background 0.15s',
                }}
              >
                {p.label}
              </button>
            ))}
            {periode !== 'custom' && (
              <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 4 }}>
                📅 {periodeLabel}
              </span>
            )}
          </div>

          {/* Custom date range — hanya tampil kalau Custom dipilih */}
          {periode === 'custom' && (
            <div className="filter-row" style={{ flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
              <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <label className="form-label" style={{ whiteSpace: 'nowrap', marginBottom: 0 }}>Dari</label>
                <input type="date" className="form-control" value={filter.tanggal_dari}
                  onChange={e => setFilter(f => ({ ...f, tanggal_dari: e.target.value }))} />
              </div>
              <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <label className="form-label" style={{ whiteSpace: 'nowrap', marginBottom: 0 }}>Sampai</label>
                <input type="date" className="form-control" value={filter.tanggal_sampai}
                  onChange={e => setFilter(f => ({ ...f, tanggal_sampai: e.target.value }))} />
              </div>
            </div>
          )}

          {/* Filter tambahan */}
          <div className="filter-row" style={{ flexWrap: 'wrap', gap: 10 }}>
            {isAdmin ? (
              <>
                <select className="form-control filter-select" value={filter.departemen_id}
                  onChange={e => setFilter(f => ({ ...f, departemen_id: e.target.value, mesin_id: '' }))}>
                  <option value="">Semua Dept</option>
                  {depts.map(d => <option key={d.id} value={d.id}>{d.nama}</option>)}
                </select>
                <select className="form-control filter-select" value={filter.mesin_id}
                  onChange={e => setFilter(f => ({ ...f, mesin_id: e.target.value }))}>
                  <option value="">Semua Mesin</option>
                  {mesins.map(m => <option key={m.id} value={m.id}>{m.nama}</option>)}
                </select>
              </>
            ) : user?.role === 'operator' ? (
              <span style={{
                padding: '6px 12px', background: '#ECFDF5', color: '#047857',
                borderRadius: 8, fontSize: 13, fontWeight: 600,
              }}>
                👤 Hasil Checksheet Saya ({user?.nama?.split(' ')[0]})
              </span>
            ) : (
              <span style={{
                padding: '6px 12px', background: '#EFF6FF', color: '#1D4ED8',
                borderRadius: 8, fontSize: 13, fontWeight: 600,
              }}>
                📂 {user?.departemen?.nama || 'Departemen Saya'}
              </span>
            )}

            {user?.role !== 'operator' && (
              user?.shift ? (
                <span style={{
                  padding: '6px 12px', background: 'var(--bg-dark)', color: 'var(--text)',
                  borderRadius: 8, fontSize: 13, fontWeight: 600, border: '1px solid var(--border)'
                }}>
                  Shift {user.shift}
                </span>
              ) : (
                <select className="form-control filter-select" value={filter.shift}
                  onChange={e => setFilter(f => ({ ...f, shift: e.target.value }))}>
                  <option value="">Semua Shift</option>
                  <option value="A">Shift A</option>
                  <option value="B">Shift B</option>
                </select>
              )
            )}

            <select className="form-control filter-select" value={filter.status}
              onChange={e => setFilter(f => ({ ...f, status: e.target.value }))}>
              <option value="">Semua Status</option>
              <option value="selesai">Selesai</option>
              <option value="draft">Draft</option>
              <option value="terlambat">Terlambat</option>
            </select>

            <Button variant="primary" size="sm" icon={loading ? <RiRefreshLine style={{ animation: 'spin 1s linear infinite' }} /> : <RiDownloadLine />} onClick={fetchLaporan}>
              {loading ? 'Loading...' : 'Tampilkan'}
            </Button>
            <Button variant="outline" size="sm" onClick={() => {
              const r = getPeriodRange('minggu');
              setPeriode('minggu');
              setFilter({ tanggal_dari: r.dari, tanggal_sampai: r.sampai, departemen_id: '', mesin_id: '', shift: user?.shift || '', status: 'selesai' });
            }}>
              Reset
            </Button>
          </div>
        </div>
      </div>

      {/* SUMMARY CARDS */}
      <div className="grid-4" style={{ marginBottom: 20 }}>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--bg-dark)', color: 'var(--text-secondary)' }}><RiFileList3Line /></div>
          <div><div className="stat-value">{summary.total}</div><div className="stat-label">Total Checksheet</div></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--ok-light)', color: 'var(--ok-dark)' }}><RiCheckLine /></div>
          <div><div className="stat-value">{summary.selesai}</div><div className="stat-label">Selesai</div></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--warning-light)', color: 'var(--warning)' }}><RiEdit2Line /></div>
          <div><div className="stat-value">{summary.draft}</div><div className="stat-label">Draft</div></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--ng-light)', color: 'var(--ng-dark)' }}><RiCloseLine /></div>
          <div><div className="stat-value">{summary.terlambat}</div><div className="stat-label">Terlambat</div></div>
        </div>
      </div>

      {/* CHARTS */}
      {chartData.length > 0 && (
        <div className="grid-2" style={{ marginBottom: 20 }}>
          <div className="card">
            <div className="card-header"><span className="card-title">Tren Status per Tanggal</span></div>
            <div className="card-body">
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={chartData} barSize={14}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="tanggal" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Bar dataKey="selesai" name="Selesai" fill="#22C55E" radius={[4,4,0,0]} stackId="a" />
                  <Bar dataKey="draft" name="Draft" fill="#F59E0B" radius={[4,4,0,0]} stackId="a" />
                  <Bar dataKey="terlambat" name="Terlambat" fill="#EF4444" radius={[4,4,0,0]} stackId="a" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          {pieData.length > 0 && (
            <div className="card">
              <div className="card-header"><span className="card-title">Distribusi OK / NG Item</span></div>
              <div className="card-body" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={4}
                      dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      labelLine={false} fontSize={12}>
                      {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {/* DETAIL TABLE — dengan expand per-submission */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Detail Hasil Checksheet</span>
          <Badge variant="info">{finalData.length} Hasil Checksheet (Mesin/Hari)</Badge>
        </div>
        <div className="table-wrap" style={{ border: 'none', borderRadius: 0 }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
              <RiRefreshLine style={{ fontSize: 28, animation: 'spin 1s linear infinite' }} />
              <div>Memuat data hasil checksheet...</div>
            </div>
          ) : finalData.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
              <div style={{ fontSize: 32, marginBottom: 12, color: 'var(--text-muted)' }}><RiFileList3Line /></div>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>Tidak ada hasil checksheet selesai</div>
              <div style={{ fontSize: 12 }}>Coba ubah periode atau filter, atau pastikan operator sudah menyelesaikan pengisian.</div>
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th style={{ width: 32 }}></th>
                  <th>Tanggal</th>
                  <th>Dept</th>
                  <th>Mesin</th>
                  <th>Template</th>
                  <th>Operator</th>
                  <th>Shift</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {finalData.map(l => (
                  <>
                    <tr key={l.id}
                      style={{ cursor: 'pointer', background: expandedId === l.id ? 'var(--bg-dark)' : '' }}
                      onClick={() => setExpandedId(expandedId === l.id ? null : l.id)}
                    >
                      <td>
                        <span style={{ color: 'var(--text-muted)', display: 'flex', justifyContent: 'center' }}>
                          {expandedId === l.id ? <RiArrowUpSLine /> : <RiArrowDownSLine />}
                        </span>
                      </td>
                      <td>{new Date(l.tanggal).toLocaleDateString('id-ID')}</td>
                      <td>{l.departemen}</td>
                      <td><Badge variant="default">{l.mesin}</Badge></td>
                      <td style={{ fontWeight: 500 }}>{l.template}</td>
                      <td>{l.operator}</td>
                      <td>Shift {l.shift}</td>
                      <td>
                        <Badge variant={l.status === 'selesai' ? 'success' : l.status === 'terlambat' ? 'danger' : 'warning'}>
                          {l.status === 'sebagian' ? 'Sebagian (Draft)' : statusLabel(l.status)}
                        </Badge>
                      </td>
                    </tr>

                    {/* Expand: tampilkan semua item checksheet gabungan */}
                    {expandedId === l.id && l.items?.length > 0 && (
                      <tr key={`${l.id}-detail`}>
                        <td colSpan={8} style={{ padding: '0', background: 'var(--bg-dark)' }}>
                          <div style={{ padding: '12px 16px', overflowX: 'auto', width: '100%', boxSizing: 'border-box' }}>
                            <table style={{ minWidth: '700px', width: '100%', fontSize: 12, marginTop: 8 }}>
                            <thead>
                              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                                <th rowSpan={2} style={{ padding: '6px 8px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 600 }}>Item Pengecekan</th>
                                <th rowSpan={2} style={{ padding: '6px 8px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 600 }}>Standar</th>
                                <th colSpan={3} style={{ padding: '6px 8px', textAlign: 'center', color: 'var(--text-muted)', fontWeight: 600, borderBottom: '1px solid var(--border)' }}>Hasil (OK/NG)</th>
                                <th colSpan={3} style={{ padding: '6px 8px', textAlign: 'center', color: 'var(--text-muted)', fontWeight: 600, borderBottom: '1px solid var(--border)' }}>Nilai</th>
                              </tr>
                              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                                <th style={{ padding: '4px 8px', textAlign: 'center', color: 'var(--text-muted)', fontWeight: 500 }}>Awal</th>
                                <th style={{ padding: '4px 8px', textAlign: 'center', color: 'var(--text-muted)', fontWeight: 500 }}>Tengah</th>
                                <th style={{ padding: '4px 8px', textAlign: 'center', color: 'var(--text-muted)', fontWeight: 500 }}>Akhir</th>
                                <th style={{ padding: '4px 8px', textAlign: 'center', color: 'var(--text-muted)', fontWeight: 500 }}>Awal</th>
                                <th style={{ padding: '4px 8px', textAlign: 'center', color: 'var(--text-muted)', fontWeight: 500 }}>Tengah</th>
                                <th style={{ padding: '4px 8px', textAlign: 'center', color: 'var(--text-muted)', fontWeight: 500 }}>Akhir</th>
                              </tr>
                            </thead>
                            <tbody>
                              {l.items.map((it, idx) => {
                                const renderHasil = (val) => {
                                  if (val === 'ok') return <Badge variant="success" style={{ fontSize: 10, padding: '2px 6px' }}>OK</Badge>;
                                  if (val === 'ng') return <Badge variant="danger" style={{ fontSize: 10, padding: '2px 6px' }}>NG</Badge>;
                                  return <span style={{ color: 'var(--text-muted)' }}>—</span>;
                                };
                                return (
                                  <tr key={idx} style={{ borderBottom: '1px solid var(--border-light)' }}>
                                    <td style={{ padding: '6px 8px' }}>{it.nama_item}</td>
                                    <td style={{ padding: '6px 8px', color: 'var(--text-muted)' }}>{it.standar || '—'}</td>
                                    <td style={{ padding: '6px 8px', textAlign: 'center' }}>{renderHasil(it.hasil.awal)}</td>
                                    <td style={{ padding: '6px 8px', textAlign: 'center' }}>{renderHasil(it.hasil.tengah)}</td>
                                    <td style={{ padding: '6px 8px', textAlign: 'center' }}>{renderHasil(it.hasil.akhir)}</td>
                                    <td style={{ padding: '6px 8px', textAlign: 'center' }}>{it.nilai.awal || '—'}</td>
                                    <td style={{ padding: '6px 8px', textAlign: 'center' }}>{it.nilai.tengah || '—'}</td>
                                    <td style={{ padding: '6px 8px', textAlign: 'center' }}>{it.nilai.akhir || '—'}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                          <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
                            {l.status === 'selesai' && (
                              <Button variant="dark" size="sm" icon={<RiFilePdfLine />} onClick={() => downloadCombinedPDF(l)}>
                                Download PDF Checksheet
                              </Button>
                            )}
                          </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
