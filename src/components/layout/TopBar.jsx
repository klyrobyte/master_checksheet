import { useLocation } from 'react-router-dom';
import { RiMenuLine, RiBellLine } from 'react-icons/ri';
import { useAuth } from '../../context/AuthContext';
import { usePageActions } from '../../context/PageActionsContext';
import './TopBar.css';

/* ── Page meta map ─────────────────────────────── */
const PAGE_META = {
  '/dashboard':                 { title: 'Dashboard',                  sub: 'Ringkasan aktivitas harian' },
  '/template':                  { title: 'Template Checksheet',        sub: 'Admin Panel PT Sugity Creatives' },
  '/master-checksheet':         { title: 'Template Checksheet',        sub: 'Admin Panel PT Sugity Creatives' },
  '/master-checksheet/tambah':  { title: 'Template Checksheet',        sub: 'Admin Panel PT Sugity Creatives' },
  '/laporan':                   { title: 'Hasil Checksheet',           sub: 'Rekap hasil pengisian checksheet' },
  '/riwayat':                   { title: 'Riwayat',                    sub: 'Histori aktivitas checksheet' },
  '/departemen':                { title: 'Departement Management',     sub: 'Admin Panel PT Sugity Creatives' },
  '/mesin':                     { title: 'Machines & Part Management', sub: 'Admin Panel PT Sugity Creatives' },
  '/users':                     { title: 'User & Role Management',     sub: 'Admin Panel PT Sugity Creatives' },
  '/sc-management':             { title: 'SC Management',              sub: 'Admin Panel PT Sugity Creatives' },
  '/pic-management':            { title: 'PIC Management',             sub: 'Admin Panel PT Sugity Creatives' },
  '/operator':                  { title: 'Operator Dashboard',         sub: 'PT Sugity Creatives' },
  '/supervisor':                { title: 'Supervisor Dashboard',       sub: 'PT Sugity Creatives' },
};

function getPageMeta(pathname) {
  if (PAGE_META[pathname]) return PAGE_META[pathname];

  // Departemen dashboard — title akan di-update nanti via pageActions jika perlu
  if (pathname.startsWith('/departemen-dashboard/')) {
    return { title: 'Departement Dashboard', sub: 'PT Sugity Creatives' };
  }
  if (pathname.startsWith('/master-checksheet/edit/')) {
    return { title: 'Edit Template Checksheet', sub: 'Admin Panel PT Sugity Creatives' };
  }
  if (pathname.startsWith('/master-checksheet')) {
    return { title: 'Template Checksheet', sub: 'Admin Panel PT Sugity Creatives' };
  }
  return { title: 'Master Checksheet', sub: 'PT Sugity Creatives' };
}

function formatRole(role) {
  const map = {
    admin: 'Administrator',
    gl: 'Group Leader',
    tl: 'Team Leader',
    operator: 'Operator',
  };
  return map[role] || role || '—';
}

export default function TopBar({ onMenuToggle, collapsed }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { actions } = usePageActions();
  const meta = getPageMeta(pathname);

  const initials = user?.nama
    ? user.nama.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase()
    : '?';

  return (
    <header className={`topbar ${collapsed ? 'collapsed' : ''}`}>
      <button className="topbar-menu-btn" onClick={onMenuToggle}>
        <RiMenuLine />
      </button>

      {/* Page title + subtitle */}
      <div className="topbar-page-info">
        <span className="topbar-page-title">{meta.title}</span>
        <span className="topbar-page-sub">{meta.sub}</span>
      </div>

      {/* Dynamic page actions */}
      {actions && (
        <div className="topbar-page-actions" style={{ marginLeft: 'auto', display: 'flex', gap: '8px', alignItems: 'center' }}>
          {actions}
        </div>
      )}

      {/* Right: bell + user */}
      <div className="topbar-actions">
        <button className="topbar-icon-btn">
          <RiBellLine />
        </button>
        <div className="topbar-user">
          <div className="topbar-avatar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 13 }}>
            {initials}
          </div>
          <div className="topbar-user-info">
            <span className="topbar-username">{user?.nama || user?.username || '—'}</span>
            <span className="topbar-userrole">
              {formatRole(user?.role)}
              {user?.departemen?.nama && ` · ${user.departemen.nama}`}
              {user?.sc?.nama && ` (${user.sc.kode})`}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
