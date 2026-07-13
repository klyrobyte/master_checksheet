import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { usePageActions } from '../../context/PageActionsContext';
import { dashboardApi, templateApi, mesinApi } from '../../services/api';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';
import {
  RiFileList3Line, RiCheckboxCircleLine,
  RiToolsLine, RiUserLine, RiRefreshLine,
} from 'react-icons/ri';
import Badge from '../../components/ui/Badge';
import './DashboardPage.css';

function getSalam() {
  const hr = new Date().getHours();
  if (hr < 11) return 'Selamat Pagi';
  if (hr < 15) return 'Selamat Siang';
  if (hr < 19) return 'Selamat Sore';
  return 'Selamat Malam';
}

export default function DashboardPage() {
  const { user, activeSC } = useAuth();
  const { registerActions, clearActions } = usePageActions();

  const [metrics, setMetrics] = useState({ total: 0, selesai: 0, draft: 0 });
  const [byDept, setByDept] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [tren, setTren] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));

  useEffect(() => {
    const dateStr = new Date().toLocaleDateString('id-ID', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    });
    registerActions(<span className="topbar-date-badge">{dateStr}</span>);
    return () => clearActions();
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { tanggal };
      if (activeSC) params.sc_id = activeSC;
      
      const trenParams = {};
      if (activeSC) trenParams.sc_id = activeSC;

      const [dashData, trenData] = await Promise.all([
        dashboardApi.get(params),
        dashboardApi.tren(trenParams),
      ]);
      setMetrics(dashData.metrics || { total: 0, selesai: 0, draft: 0 });
      setByDept(dashData.byDepartemen || []);
      setSubmissions(dashData.submissions || []);
      setTren(trenData || []);
    } catch (err) {
      console.error('Gagal fetch dashboard:', err.message);
    } finally {
      setLoading(false);
    }
  }, [tanggal, activeSC]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const statCards = [
    { label: 'Total CS Hari Ini', value: metrics.total, icon: RiFileList3Line, color: 'var(--accent)', bg: 'var(--accent-light)' },
    { label: 'Selesai', value: metrics.selesai, icon: RiCheckboxCircleLine, color: 'var(--ok-dark)', bg: 'var(--ok-light)' },
    { label: 'Draft / Proses', value: metrics.draft, icon: RiToolsLine, color: '#7C3AED', bg: '#F5F3FF' },
  ];

  return (
    <div className="page-wrap">

      {/* Dynamic Welcome Greeting Banner */}
      <div className="dash-welcome-banner" style={{
        background: 'linear-gradient(135deg, var(--accent, #3B82F6) 0%, #1E3A8A 100%)',
        color: '#fff',
        padding: '20px 24px',
        borderRadius: 'var(--radius-md)',
        marginBottom: '24px',
        boxShadow: 'var(--shadow-md)',
        position: 'relative',
        overflow: 'hidden'
      }}>
        <div style={{ position: 'relative', zIndex: 2 }}>
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 700 }}>
            {getSalam()}, {user?.nama || user?.username || 'Administrator'}!
          </h2>
          <p style={{ margin: '6px 0 0 0', opacity: 0.9, fontSize: '13px' }}>
            Anda masuk sebagai <strong style={{ textDecoration: 'underline' }}>{user?.role === 'admin' ? 'Super Admin / Administrator' : user?.role?.toUpperCase()}</strong>.
            {user?.sc?.nama && ` Lokasi Wilayah: ${user.sc.nama}`} {user?.departemen?.nama && ` · Departemen: ${user.departemen.nama}`}
          </p>
        </div>
        {/* Subtle decorative circles */}
        <div style={{ position: 'absolute', right: '-20px', top: '-20px', width: '120px', height: '120px', borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
        <div style={{ position: 'absolute', right: '60px', bottom: '-40px', width: '80px', height: '80px', borderRadius: '50%', background: 'rgba(255,255,255,0.05)' }} />
      </div>

      {/* Aktivitas Hari Ini */}
      <div className="dash-card">
        <div className="dash-card-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h3>Aktivitas Hari Ini</h3>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 500 }}>
              {new Date(tanggal).toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </span>
            <button
              onClick={fetchData}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: 18, display: 'flex', padding: 4 }}
              title="Refresh"
            >
              <RiRefreshLine style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
            </button>
          </div>
        </div>
        <div className="daily-stats">
          <div className="daily-item">
            <div className="daily-val">{metrics.total}</div>
            <div className="daily-lbl">Checksheet Disubmit</div>
          </div>
          <div className="daily-item">
            <div className="daily-val" style={{ color: 'var(--ok-dark)' }}>{metrics.selesai}</div>
            <div className="daily-lbl">Selesai</div>
          </div>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="stat-grid stat-grid-3" style={{ marginTop: 20 }}>
        {statCards.map(({ label, value, icon: Icon, color, bg }) => (
          <div className="stat-card" key={label}>
            <div className="stat-icon" style={{ background: bg, color }}>
              <Icon />
            </div>
            <div>
              <div className="stat-value">{value}</div>
              <div className="stat-label">{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid-2" style={{ marginTop: 24 }}>
        {/* Tren 7 hari dari API */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Tren Checksheet (7 Hari)</span>
          </div>
          <div className="card-body">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={tren.map(t => ({ hari: t.hari, selesai: t.selesai, total: t.total, persen: t.persen }))}
                barSize={16}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis dataKey="hari" stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg-surface)' }}
                  itemStyle={{ color: 'var(--text-primary)', fontSize: 13 }}
                  formatter={(v, name) => [v, name === 'selesai' ? 'Selesai' : 'Total']}
                />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                <Bar dataKey="selesai" name="Selesai" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="total" name="Total" fill="#e5e7eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Submit Hari Ini */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Submission Terbaru</span>
            <Badge variant={submissions.length > 0 ? 'success' : 'default'}>{submissions.length} data</Badge>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {loading ? (
              <div className="table-empty">
                <RiRefreshLine style={{ animation: 'spin 1s linear infinite', marginRight: 6 }} /> Memuat...
              </div>
            ) : submissions.length === 0 ? (
              <div className="table-empty">Belum ada submission hari ini</div>
            ) : (
              <div className="recent-list">
                {submissions.slice(0, 8).map(s => (
                  <div key={s.id} className="recent-item">
                    <div>
                      <div className="recent-name">{s.template}</div>
                      <div className="recent-sub">{s.mesin} · {s.operator} · Shift {s.shift}</div>
                    </div>
                    <Badge variant={s.status === 'selesai' ? 'success' : 'warning'}>
                      {s.status === 'selesai' ? 'Selesai' : 'Draft'}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Rekap per Departemen */}
      <div className="card" style={{ marginTop: 24 }}>
        <div className="card-header">
          <span className="card-title">Rekap per Departemen — {new Date(tanggal).toLocaleDateString('id-ID')}</span>
          <Badge variant="info">{byDept.length} dept</Badge>
        </div>
        <div className="table-wrap" style={{ border: 'none', borderRadius: 0 }}>
          {byDept.length === 0 && !loading ? (
            <div className="table-empty">Tidak ada data submission untuk tanggal ini.</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>SC</th>
                  <th>Departemen</th>
                  <th>Total CS</th>
                  <th>Selesai</th>
                  <th>Draft</th>
                  <th>Progress</th>
                </tr>
              </thead>
              <tbody>
                {byDept.map(d => {
                  const pct = d.total > 0 ? Math.round((d.selesai / d.total) * 100) : 0;
                  return (
                    <tr key={d.departemen_id}>
                      <td><Badge variant="default">{d.sc}</Badge></td>
                      <td style={{ fontWeight: 500 }}>{d.departemen}</td>
                      <td>{d.total}</td>
                      <td><span style={{ color: 'var(--ok-dark)', fontWeight: 600 }}>{d.selesai}</span></td>
                      <td><span style={{ color: 'var(--text-muted)' }}>{d.draft}</span></td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ flex: 1, background: 'var(--border)', borderRadius: 99, height: 6, overflow: 'hidden' }}>
                            <div style={{ width: `${pct}%`, background: pct === 100 ? '#22C55E' : pct > 50 ? '#F59E0B' : '#EF4444', height: '100%', borderRadius: 99, transition: 'width 0.5s' }} />
                          </div>
                          <span style={{ fontSize: 12, color: 'var(--text-muted)', minWidth: 32 }}>{pct}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
