import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { usePageActions } from '../../context/PageActionsContext';
import { departemenApi, dashboardApi } from '../../services/api';
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { RiArrowDownLine, RiRefreshLine, RiAlertLine } from 'react-icons/ri';
import './DepartemenDashboardPage.css';

// ── Helpers ──────────────────────────────────────────────────────────────────
function getInitials(nama = '') {
  return nama.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

function badgeClass(status) {
  if (status === 'selesai') return 'badge-success';
  if (status === 'terlambat') return 'badge-danger';
  if (status === 'draft') return 'badge-warning';
  return 'badge-light-warning';
}

function statusLabel(status) {
  if (status === 'selesai') return 'Selesai';
  if (status === 'terlambat') return 'Terlambat';
  if (status === 'draft') return 'Dalam Proses';
  return 'Belum';
}

// ── Component ────────────────────────────────────────────────────────────────
export default function DepartemenDashboardPage() {
  const { id } = useParams(); // departemen UUID
  const { registerActions, clearActions } = usePageActions();

  const [activeShift, setActiveShift] = useState('');
  const [filterRekap, setFilterRekap] = useState('Semua');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Data dari API
  const [dept, setDept] = useState(null);       // detail departemen (nama, mesin, template)
  const [metrics, setMetrics] = useState({ total: 0, selesai: 0, draft: 0, terlambat: 0 });
  const [submissions, setSubmissions] = useState([]);
  const [byMesin, setByMesin] = useState([]);
  const [trenData, setTrenData] = useState([]);

  useEffect(() => {
    registerActions(null);
    return () => clearActions();
  }, [registerActions, clearActions]);

  // Fetch detail departemen (nama, template list, mesin)
  useEffect(() => {
    if (!id) return;
    departemenApi.detail(id)
      .then(data => setDept(data))
      .catch(err => console.error('Gagal fetch dept:', err));
  }, [id]);

  // Fetch dashboard data (submissions, metrics, byMesin)
  const fetchDashboard = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const params = { tanggal: today, departemen_id: id };
      if (activeShift) params.shift = activeShift;

      const [dashData, trenArr] = await Promise.all([
        dashboardApi.get(params),
        dashboardApi.tren({ departemen_id: id }),
      ]);

      setMetrics(dashData.metrics || { total: 0, selesai: 0, draft: 0, terlambat: 0 });
      setSubmissions(dashData.submissions || []);
      setByMesin(dashData.byMesin || []);
      setTrenData(trenArr || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id, activeShift]);

  useEffect(() => { fetchDashboard(); }, [fetchDashboard]);

  // Filter rekap tabel
  const rekapFiltered = submissions.filter(s => {
    if (filterRekap === 'Selesai') return s.status === 'selesai';
    if (filterRekap === 'Terlambat') return s.status === 'terlambat';
    if (filterRekap === 'Belum') return s.status === 'draft';
    return true;
  });

  // Unique operators dari submissions hari ini
  const operatorMap = {};
  submissions.forEach(s => {
    if (!operatorMap[s.operator]) {
      operatorMap[s.operator] = { nama: s.operator, statuses: [] };
    }
    operatorMap[s.operator].statuses.push(s.status);
  });
  const operators = Object.values(operatorMap).map(op => {
    const allDone = op.statuses.every(st => st === 'selesai');
    const anyLate = op.statuses.some(st => st === 'terlambat');
    const anyDraft = op.statuses.some(st => st === 'draft');
    const status = allDone ? 'Selesai' : anyLate ? 'Terlambat' : anyDraft ? 'Sedang isi' : 'Belum';
    return { ...op, status };
  });

  // ── Render ─────────────────────────────────────────────────────────────────
  if (loading && !dept) {
    return (
      <div className="page-wrap dd-page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
        <div style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
          <RiRefreshLine style={{ fontSize: 32, animation: 'spin 1s linear infinite', marginBottom: 8 }} />
          <div>Memuat data departemen...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-wrap dd-page">

      {/* SHIFT TABS */}
      <div className="dd-shift-tabs">
        {['', 'A', 'B', 'C'].map(s => (
          <button
            key={s}
            className={`dd-shift-btn ${activeShift === s ? 'active' : ''}`}
            onClick={() => setActiveShift(s)}
          >
            {s === '' ? 'Semua Shift' : `Shift ${s}`}
          </button>
        ))}
        <button className="dd-shift-btn dd-refresh-btn" onClick={fetchDashboard} title="Refresh">
          <RiRefreshLine style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
        </button>
      </div>

      {error && (
        <div className="dd-error-box"><RiAlertLine style={{ verticalAlign: 'middle', marginRight: 4 }} /> {error}</div>
      )}

      {/* STAT CARDS */}
      <div className="dd-stat-row">
        <div className="dd-stat-card">
          <div className="dd-stat-label">Total CS</div>
          <div className="dd-stat-value">{metrics.total}</div>
        </div>
        <div className="dd-stat-card">
          <div className="dd-stat-label">Selesai</div>
          <div className="dd-stat-value text-success">{metrics.selesai}</div>
        </div>
        <div className="dd-stat-card">
          <div className="dd-stat-label">Draft / Proses</div>
          <div className="dd-stat-value text-warning">{metrics.draft}</div>
        </div>
        <div className="dd-stat-card">
          <div className="dd-stat-label">Terlambat</div>
          <div className="dd-stat-value text-danger">{metrics.terlambat}</div>
        </div>
      </div>

      {/* DAFTAR CHECKSHEET dari template dept */}
      <div className="dd-section">
        <h3 className="dd-section-title">
          Daftar Checksheet — {dept?.nama || '...'}
          {dept?._count?.template > 0 && (
            <span className="dd-section-count">{dept._count.template} template aktif</span>
          )}
        </h3>
        <div className="dd-cs-scroll">
          {/* Template yang terdaftar di departemen ini */}
          {dept?.template?.length === 0 && (
            <div className="dd-cs-empty">Belum ada template checksheet untuk departemen ini.</div>
          )}
          {dept?.template?.map(tmpl => {
            // Cari submission terkait template ini hari ini
            const related = submissions.filter(s => s.template_id === tmpl.id);
            const done = related.filter(s => s.status === 'selesai');
            const status = related.length === 0
              ? 'belum'
              : done.length === related.length
                ? 'selesai'
                : related.some(s => s.status === 'terlambat')
                  ? 'terlambat'
                  : 'draft';
            const lastSub = related.sort((a, b) => new Date(b.mulai_at) - new Date(a.mulai_at))[0];
            const subLabel = lastSub
              ? `${statusLabel(lastSub.status)} oleh ${lastSub.operator}`
              : `${tmpl._count?.submission || 0} total submission`;

            return (
              <div key={tmpl.id} className="dd-cs-card">
                <div className="dd-cs-header">
                  <span className="dd-cs-name">{tmpl.nama}</span>
                  <span className={`dd-badge ${badgeClass(status)}`}>{statusLabel(status)}</span>
                </div>
                <div className="dd-cs-sub">
                  {tmpl.shift ? `Shift ${tmpl.shift} — ` : ''}{subLabel}
                </div>
              </div>
            );
          })}

          {/* Submission hari ini yang tidak ada template-nya (edge case) */}
          {!dept?.template && submissions.map(s => (
            <div key={s.id} className="dd-cs-card">
              <div className="dd-cs-header">
                <span className="dd-cs-name">{s.template}</span>
                <span className={`dd-badge ${badgeClass(s.status)}`}>{statusLabel(s.status)}</span>
              </div>
              <div className="dd-cs-sub">{s.mesin} — {s.operator}</div>
            </div>
          ))}
        </div>
      </div>

      {/* MID ROW: STATUS AREA & TREN */}
      <div className="dd-grid-2">
        {/* Status per mesin */}
        <div className="dd-card">
          <h3 className="dd-card-title">Status per area / mesin</h3>
          <div className="dd-progress-list">
            {byMesin.length === 0 && !loading && (
              <div style={{ color: 'var(--text-muted)', fontSize: 13, padding: '8px 0' }}>
                Tidak ada aktivitas hari ini.
              </div>
            )}
            {byMesin.map(m => {
              const pct = m.total > 0 ? Math.round((m.selesai / m.total) * 100) : 0;
              const colorClass = pct === 100 ? 'bg-success' : pct >= 50 ? 'bg-warning' : 'bg-danger';
              return (
                <div key={m.mesin_id} className="dd-progress-item">
                  <div className="dd-prog-header">
                    <span>{m.kode} — {m.mesin}</span>
                    <span className={pct < 100 ? 'text-warning' : ''}>{m.selesai}/{m.total}</span>
                  </div>
                  <div className="dd-prog-bar">
                    <div className={`dd-prog-fill ${colorClass}`} style={{ width: `${Math.max(pct, 3)}%` }} />
                  </div>
                </div>
              );
            })}

            {/* Mesin dari dept yang belum ada submission */}
            {dept?.mesin?.filter(m => !byMesin.find(bm => bm.mesin_id === m.id)).map(m => (
              <div key={m.id} className="dd-progress-item">
                <div className="dd-prog-header">
                  <span>{m.kode} — {m.nama}</span>
                  <span className="text-danger">0/?</span>
                </div>
                <div className="dd-prog-bar">
                  <div className="dd-prog-fill bg-danger" style={{ width: '3%' }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Tren 7 hari */}
        <div className="dd-card">
          <h3 className="dd-card-title">Tren 7 hari terakhir</h3>
          <div className="dd-chart-wrap">
            <ResponsiveContainer width="100%" height={160}>
              <BarChart
                data={trenData.map(t => ({ ...t, color: t.persen >= 100 ? '#4ADE80' : t.persen >= 75 ? '#FBBF24' : '#F87171' }))}
                barSize={28}
                margin={{ top: 20 }}
              >
                <XAxis dataKey="hari" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#6B7280' }} />
                <Tooltip
                  cursor={{ fill: 'transparent' }}
                  contentStyle={{ borderRadius: 8, fontSize: 12 }}
                  formatter={(v, name) => [name === 'persen' ? `${v}%` : v, name === 'persen' ? 'Ketercapaian' : name]}
                />
                <Bar dataKey="persen" radius={[4, 4, 0, 0]}>
                  {trenData.map((t, i) => (
                    <Cell
                      key={i}
                      fill={t.persen >= 100 ? '#4ADE80' : t.persen >= 75 ? '#FBBF24' : t.persen > 0 ? '#F87171' : '#E5E7EB'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="dd-chart-sub">
            Rata-rata: {trenData.length > 0
              ? Math.round(trenData.reduce((a, b) => a + b.persen, 0) / trenData.filter(t => t.total > 0).length || 0)
              : 0}% | Data 7 hari terakhir
          </div>
        </div>
      </div>

      {/* MID ROW 2: STATUS OPERATOR */}
      <div className="dd-grid-2">
        <div className="dd-card">
          <h3 className="dd-card-title">Status operator hari ini</h3>
          <div className="dd-operator-list">
            {operators.length === 0 && (
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Belum ada operator aktif hari ini.</div>
            )}
            {operators.map((op, i) => {
              const cls = op.status === 'Selesai' ? 'success' : op.status === 'Terlambat' ? 'danger' : op.status === 'Sedang isi' ? 'warning-light' : 'danger';
              return (
                <div key={i} className="dd-operator-item">
                  <div className="dd-op-avatar">{getInitials(op.nama)}</div>
                  <div className="dd-op-info">
                    <div className="dd-op-name">{op.nama}</div>
                    <div className="dd-op-area">{op.statuses.length} checksheet</div>
                  </div>
                  <div className={`dd-op-badge badge-${cls}`}>{op.status}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Notifikasi dinamis */}
        <div className="dd-card">
          <h3 className="dd-card-title">Status checksheet hari ini</h3>
          <div className="dd-notif-list">
            {submissions.length === 0 && (
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Belum ada data hari ini.</div>
            )}
            {submissions.slice(0, 8).map(s => (
              <div key={s.id} className="dd-notif-item">
                <div className={`dd-notif-dot dot-${s.status === 'selesai' ? 'success' : s.status === 'terlambat' ? 'danger' : 'warning'}`} />
                <div className="dd-notif-content">
                  <div className="dd-notif-msg">{s.template} — {s.mesin}</div>
                  <div className="dd-notif-sub">
                    Shift {s.shift} — {statusLabel(s.status)} oleh {s.operator}
                    {s.jumlah_item > 0 && ` (${s.jumlah_item} item)`}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* BOTTOM: REKAP TABLE */}
      <div className="dd-card dd-rekap-card">
        <h3 className="dd-card-title">Rekap checklist hari ini</h3>
        <div className="dd-filter-tabs">
          {['Semua', 'Selesai', 'Belum', 'Terlambat'].map(f => (
            <button
              key={f}
              className={`dd-filter-btn ${filterRekap === f ? 'active' : ''}`}
              onClick={() => setFilterRekap(f)}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="dd-table-wrap">
          <table className="dd-table">
            <thead>
              <tr>
                <th>Template / CS</th>
                <th>Mesin / Area</th>
                <th>Operator</th>
                <th>Shift</th>
                <th>Waktu</th>
                <th>Item Terisi</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rekapFiltered.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px 0' }}>
                  Tidak ada data.
                </td></tr>
              ) : rekapFiltered.map(s => (
                <tr key={s.id}>
                  <td className="font-semibold">{s.template}</td>
                  <td>{s.mesin}</td>
                  <td>{s.operator}</td>
                  <td>Shift {s.shift}</td>
                  <td>{s.mulai_at ? new Date(s.mulai_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                  <td>{s.jumlah_item > 0 ? `${s.jumlah_item} item` : '—'}</td>
                  <td>
                    <span className={`dd-badge ${badgeClass(s.status)}`}>{statusLabel(s.status)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rekapFiltered.length > 10 && (
            <button className="dd-btn-more">
              <RiArrowDownLine />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
