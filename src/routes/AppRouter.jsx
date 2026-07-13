import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useState } from 'react';
import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';

// Pages
import LoginPage from '../pages/auth/LoginPage';
import DashboardPage from '../pages/dashboard/DashboardPage';
import ChecksheetListPage from '../pages/master-checksheet/ChecksheetListPage';
import TemplateBuilderPage from '../pages/master-checksheet/TemplateBuilderPage';
import DepartemenPage from '../pages/departemen/DepartemenPage';
import MesinPage from '../pages/mesin/MesinPage';
import UserManagementPage from '../pages/users/UserManagementPage';
import LaporanPage from '../pages/laporan/LaporanPage';
import RiwayatPage from '../pages/riwayat/RiwayatPage';
import SCManagementPage from '../pages/sc-management/SCManagementPage';
import DepartemenDashboardPage from '../pages/departemen/DepartemenDashboardPage';
import SupervisorPage from '../pages/supervisor/SupervisorPage';
import PICManagementPage from '../pages/pic/PICManagementPage';
import TipeJawabanPage from '../pages/master-checksheet/TipeJawabanPage';
import ManajemenKategoriPage from '../pages/master-checksheet/ManajemenKategoriPage';

import RegionalSelectPage from '../pages/operator/RegionalSelectPage';
import ChecksheetPickPage from '../pages/operator/ChecksheetPickPage';
import ChecksheetFillPage from '../pages/operator/ChecksheetFillPage';
import OperatorHome from '../pages/operator/OperatorHome';
import ChecksheetFillGrid from '../pages/operator/ChecksheetFillGrid';
import ComingSoonPage from '../pages/placeholder/ComingSoonPage';

// Role dari DB: admin | gl | tl | operator
const ADMIN_ONLY       = ['admin'];
const MANAGEMENT_ROLES = ['admin', 'gl', 'tl']; // laporan, riwayat, supervisor
const SUPERVISOR_ROLES = ['gl', 'tl'];
const ALL_ROLES        = ['admin', 'gl', 'tl', 'operator'];

function ProtectedRoute({ children, allowedRoles }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // GL/TL → supervisor, operator → operator
    if (['gl', 'tl'].includes(user.role)) return <Navigate to="/supervisor" replace />;
    if (user.role === 'operator') return <Navigate to="/operator" replace />;
    return <Navigate to="/login" replace />;
  }
  return children ? children : <Outlet />;
}

function MainLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="app-shell">
      <Sidebar collapsed={sidebarCollapsed} mobileOpen={mobileOpen} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      {mobileOpen && <div className="modal-overlay" onClick={() => setMobileOpen(false)} style={{ zIndex: 150 }} />}
      <div className={`main-content ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <TopBar 
          collapsed={sidebarCollapsed}
          onMenuToggle={() => {
            if (window.innerWidth <= 1024) setMobileOpen(!mobileOpen);
            else setSidebarCollapsed(!sidebarCollapsed);
          }} 
        />
        <div style={{ padding: '0 0 40px 0' }}>
          <Outlet />
        </div>
      </div>
    </div>
  );
}

export default function AppRouter() {
  const { user } = useAuth();

  const defaultRedirect = user
    ? (user.role === 'admin'
        ? '/dashboard'
        : ['gl', 'tl'].includes(user.role)
          ? '/supervisor'
          : '/operator')
    : '/login';

  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate to={defaultRedirect} replace /> : <LoginPage />}
      />

      {/* ── Admin only: dashboard + master data ── */}
      <Route element={<ProtectedRoute allowedRoles={ADMIN_ONLY}><MainLayout /></ProtectedRoute>}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/dashboard/kategori/:kategoriId" element={<DashboardPage />} />
        <Route path="/departemen-dashboard/:id" element={<DepartemenDashboardPage />} />
        <Route path="/departemen" element={<DepartemenPage />} />
        <Route path="/users" element={<UserManagementPage />} />
        <Route path="/sc-management" element={<SCManagementPage />} />
          <Route path="/tipe-jawaban" element={<TipeJawabanPage />} />
        <Route path="/pic-management" element={<PICManagementPage />} />
        <Route path="/kategori-checksheet" element={<ManajemenKategoriPage />} />
      </Route>

      {/* ── Template Checksheet (Admin + GL) ── */}
      <Route element={<ProtectedRoute allowedRoles={['admin', 'gl']}><MainLayout /></ProtectedRoute>}>
        <Route path="/template" element={<ChecksheetListPage />} />
        <Route path="/template/:id" element={<TemplateBuilderPage />} />
        <Route path="/master-checksheet" element={<ChecksheetListPage />} />
        <Route path="/master-checksheet/tambah" element={<TemplateBuilderPage />} />
        <Route path="/master-checksheet/edit/:id" element={<TemplateBuilderPage />} />
      </Route>

      {/* ── Mesin Management (Admin + GL + TL) ── */}
      <Route element={<ProtectedRoute allowedRoles={MANAGEMENT_ROLES}><MainLayout /></ProtectedRoute>}>
        <Route path="/mesin" element={<MesinPage />} />
      </Route>

      {/* ── Laporan & Riwayat (Semua Role): laporan & riwayat ── */}
      <Route element={<ProtectedRoute allowedRoles={ALL_ROLES}><MainLayout /></ProtectedRoute>}>
        <Route path="/laporan" element={<LaporanPage />} />
        <Route path="/riwayat" element={<RiwayatPage />} />
        <Route path="/checksheet-manpower" element={<ComingSoonPage />} />
        <Route path="/checksheet-machine" element={<ComingSoonPage />} />
      </Route>

      {/* ── Supervisor (GL + TL + Admin): halaman beranda dept ── */}
      <Route element={<ProtectedRoute allowedRoles={['admin', 'superadmin', 'gl', 'tl']}><MainLayout /></ProtectedRoute>}>
        <Route path="/supervisor" element={<SupervisorPage />} />
        <Route path="/supervisor/kategori/:kategoriId" element={<SupervisorPage />} />
        <Route path="/supervisor/fill/:templateId/:mesinId" element={<ChecksheetFillGrid />} />
      </Route>

      {/* ── Operator: beranda dengan sidebar ── */}
      <Route element={<ProtectedRoute allowedRoles={['operator']}><MainLayout /></ProtectedRoute>}>
        <Route path="/operator" element={<OperatorHome />} />
        <Route path="/operator/kategori/:kategoriId" element={<OperatorHome />} />
      </Route>

      {/* ── Operator: isi checksheet (tanpa sidebar) ── */}
      <Route element={<ProtectedRoute allowedRoles={['operator']} />}>
        <Route path="/operator/fill/:templateId/:mesinId" element={<ChecksheetFillGrid />} />
        <Route path="/operator/:regional/checksheet" element={<ChecksheetPickPage />} />
        <Route path="/operator/:regional/fill/:id" element={<ChecksheetFillPage />} />
      </Route>

      {/* Fallback */}
      <Route path="/" element={<Navigate to={defaultRedirect} replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

