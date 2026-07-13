import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { scApi, departemenApi } from '../../services/api';
import {
  RiHome5Line, RiBuilding4Line, RiFileList3Line, RiHistoryLine,
  RiArrowDownSLine, RiArrowUpSLine, RiMore2Fill,
  RiCheckboxMultipleBlankLine, RiSettings3Line,
  RiToolsLine, RiTeamLine, RiBankLine, RiUserSettingsLine, RiBuildingLine,
  RiRefreshLine, RiBuilding2Line, RiShieldUserLine, RiMenuLine, RiCloseLine
} from 'react-icons/ri';
import { getKategoriForListPage } from '../../utils/kategoriUtils';
import './Sidebar.css';

export default function Sidebar({ collapsed, mobileOpen, onToggle }) {
  const { user, activeSC, switchSC, logout, isAdmin, isSuperAdmin, isAdminWilayah } = useAuth();
  const [deptOpen, setDeptOpen] = useState(true);
  const [depts, setDepts] = useState([]);
  const [scList, setScList] = useState([]);
  const [loadingDepts, setLoadingDepts] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const navigate = useNavigate();

  const isGL = user?.role === 'gl';
  const isTL = user?.role === 'tl';
  const isSupervisor = isGL || isTL;  // GL & TL: punya halaman supervisor
  const canSeeDepts = isAdmin;        // Hanya Admin yang lihat accordion departemen
  
  const kategoriList = getKategoriForListPage();

  // Fetch daftar SC (untuk switcher admin)
  useEffect(() => {
    if (!isSuperAdmin) return;
    scApi.list().then(data => setScList(Array.isArray(data) ? data : [])).catch(() => {});
  }, [isSuperAdmin]);

  // Fetch departemen setiap kali activeSC berubah
  useEffect(() => {
    if (!user) return;
    setLoadingDepts(true);
    const scToUse = activeSC || user?.sc_id || undefined;
    departemenApi.list(scToUse)
      .then(data => setDepts(Array.isArray(data) ? data : []))
      .catch(() => setDepts([]))
      .finally(() => setLoadingDepts(false));
  }, [activeSC, user]);

  function getDeptIcon(nama = '') {
    const n = nama.toLowerCase();
    if (n.includes('resin') || n.includes('inject')) return <RiSettings3Line />;
    if (n.includes('paint') || n.includes('cat')) return <RiToolsLine />;
    if (n.includes('util')) return <RiBuildingLine />;
    if (n.includes('weld') || n.includes('las')) return <RiToolsLine />;
    if (n.includes('assy') || n.includes('rakit')) return <RiTeamLine />;
    return <RiBuilding4Line />;
  }

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
      {/* Header */}
      <div className="sidebar-header">
        <div className="sh-brand">
          <img src="/logo-sugity.png" alt="Sugity Logo" className="sh-logo" />
          <div className="sh-text">
            <div className="sh-title">Master Checksheet</div>
            <div className="sh-sub">PT Sugity Creatives</div>
          </div>
        </div>
        <button className="sidebar-toggle-btn" onClick={onToggle}>
          {(!collapsed || mobileOpen) ? <RiCloseLine /> : <RiMenuLine />}
        </button>
      </div>

      {/* SC Switcher — hanya Super Admin */}
      {!collapsed && isSuperAdmin && scList.length > 0 && (
        <div className="sidebar-switcher-wrap">
          <div className="sc-switcher">
            {scList.map(sc => {
              // Extract the first part of the location (e.g. "Cibitung, Bekasi" -> "Cibitung")
              const shortLoc = (sc.lokasi || sc.nama || '').split(',')[0].trim();
              return (
                <button
                  key={sc.id}
                  className={`sc-btn ${activeSC === sc.id ? 'active' : ''}`}
                  onClick={() => switchSC(sc.id)}
                >
                  {sc.kode}-{shortLoc}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* SC info untuk non-super admin (Admin Wilayah & other roles) */}
      {!collapsed && !isSuperAdmin && user?.sc && (
        <div className="sidebar-switcher-wrap">
          <div className="sc-info-badge">
            <RiBankLine style={{ marginRight: 6 }} />
            {user.sc.kode} — {user.sc.nama}
          </div>
        </div>
      )}

      {/* Navigation Body */}
      <div className="sidebar-body">
        {/* Section: Checksheet (Dinamis dari kategoriUtils) */}
        <div className="nav-section">
          <div className="section-header">
            <span className="section-title">Checksheet</span>
          </div>
          <nav className="nav-group">
            {kategoriList.map(k => {
              // Menentukan rute berdasarkan ID kategori
              let routePath = `/operator/kategori/${k.id}`;
              if (isAdmin || isSupervisor) {
                routePath = `/supervisor/kategori/${k.id}`;
              }
              
              // Fallback for default (produksi) to go to root
              if (k.id === 'produksi') {
                routePath = (isAdmin || isSupervisor) ? '/supervisor' : '/operator';
              }

              return (
                <NavLink 
                  key={k.id} 
                  to={routePath} 
                  end={k.id === 'produksi'}
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                >
                  <span className="nav-icon" style={{ fontSize: 18 }}>{k.icon}</span>
                  <span>{k.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>
        {/* Section: Laporan */}
        <div className="nav-section">
          <div className="section-header">
            <span className="section-title">Laporan</span>
          </div>
          <nav className="nav-group">
            <NavLink to="/laporan" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <RiFileList3Line className="nav-icon" />
              <span>Hasil Checksheet</span>
            </NavLink>
          </nav>
        </div>

        {/* Section: Riwayat */}
        <div className="nav-section">
          <div className="section-header">
            <span className="section-title">Riwayat</span>
          </div>
          <nav className="nav-group">
            <NavLink to="/riwayat" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <RiHistoryLine className="nav-icon" />
              <span>Riwayat</span>
            </NavLink>
          </nav>
        </div>

        {/* Manajemen — Admin & Supervisor */}
        {(isAdmin || isGL || isTL) && (
          <div className="nav-section">
            <div className="section-header">
              <span className="section-title">Manajemen</span>
              {isAdmin ? <span className="badge-admin">ADMIN</span> : <span className="badge-admin">SPV</span>}
            </div>

            <nav className="nav-group">
              {(isAdmin || isGL) && (
                <>
                  <NavLink to="/template" className={({ isActive }) => `nav-man-item ${isActive ? 'active' : ''}`}>
                    <div className="man-icon-box"><RiCheckboxMultipleBlankLine /></div>
                    <span>Template Checksheet</span>
                  </NavLink>
                  {isAdmin && (
                    <NavLink to="/kategori-checksheet" className={({ isActive }) => `nav-man-item ${isActive ? 'active' : ''}`}>
                      <div className="man-icon-box"><RiFileList3Line /></div>
                      <span>Kategori Checksheet</span>
                    </NavLink>
                  )}
                </>
              )}

              {isAdmin && (
                <>
                  <NavLink to="/sc-management" className={({ isActive }) => `nav-man-item ${isActive ? 'active' : ''}`}>
                    <div className="man-icon-box"><RiBankLine /></div>
                    <span>SC Manajemen</span>
                  </NavLink>

                  <NavLink to="/departemen" className={({ isActive }) => `nav-man-item ${isActive ? 'active' : ''}`}>
                    <div className="man-icon-box"><RiBuildingLine /></div>
                    <span>Departemen Manajemen</span>
                  </NavLink>
                </>
              )}

              <NavLink to="/mesin" className={({ isActive }) => `nav-man-item ${isActive ? 'active' : ''}`}>
                <div className="man-icon-box"><RiToolsLine /></div>
                <span>Machines &amp; Part Manajemen</span>
              </NavLink>

              {isAdmin && (
                <>
                  <NavLink to="/users" className={({ isActive }) => `nav-man-item ${isActive ? 'active' : ''}`}>
                    <div className="man-icon-box"><RiUserSettingsLine /></div>
                    <span>User &amp; Role Management</span>
                  </NavLink>
                  <NavLink to="/pic-management" className={({ isActive }) => `nav-man-item ${isActive ? 'active' : ''}`}>
                    <div className="man-icon-box"><RiShieldUserLine /></div>
                    <span>PIC Management</span>
                  </NavLink>
                </>
              )}
            </nav>
          </div>
        )}
      </div>

      {/* Footer User Profile */}
      <div className="sidebar-footer">
        <div className="user-profile">
          <div className="user-avatar-box">
            {user?.nama?.charAt(0)?.toUpperCase() || 'U'}
          </div>
            <div className="user-details">
              <div className="user-name">{user?.nama || user?.username || 'User'}</div>
              <div className="user-role">
                {isAdminWilayah ? 'Admin Wilayah' :
                 isSuperAdmin ? 'Super Admin' :
                 user?.role === 'admin' ? 'Administrator' :
                 user?.role === 'gl' ? 'Group Leader' :
                 user?.role === 'tl' ? 'Team Leader' :
                 user?.role === 'operator' ? 'Operator' : (user?.role || '').toUpperCase()}
                {user?.shift ? ` · Shift ${user.shift}` : ''}
                {user?.departemen?.nama && ` · ${user.departemen.nama}`}
                {user?.sc?.kode && ` (${user.sc.kode})`}
              </div>
            </div>
          <button
            className="user-more"
            onClick={() => setShowLogoutModal(true)}
            title="Logout"
          >
            <RiMore2Fill />
          </button>
        </div>
      </div>

      {/* Logout Modal */}
      {showLogoutModal && (
        <div className="logout-modal-overlay">
          <div className="logout-modal">
            <h3>Konfirmasi Logout</h3>
            <p>Apakah Anda yakin ingin keluar dari aplikasi?</p>
            <div className="logout-modal-actions">
              <button 
                className="btn-cancel-logout" 
                onClick={() => setShowLogoutModal(false)}
              >
                Batal
              </button>
              <button 
                className="btn-confirm-logout" 
                onClick={() => {
                  setShowLogoutModal(false);
                  logout();
                  navigate('/login');
                }}
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
