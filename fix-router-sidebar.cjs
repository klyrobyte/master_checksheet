const fs = require('fs');
let router = fs.readFileSync('src/routes/AppRouter.jsx', 'utf8');

if (!router.includes('TipeJawabanPage')) {
  router = router.replace(
    `import Layout from '../components/layout/Sidebar';`,
    `import Layout from '../components/layout/Sidebar';\nimport TipeJawabanPage from '../pages/admin/TipeJawabanPage';`
  );
  if (!router.includes('TipeJawabanPage from')) {
    router = router.replace(
      `import UsersPage from '../pages/users/UsersPage';`,
      `import UsersPage from '../pages/users/UsersPage';\nimport TipeJawabanPage from '../pages/admin/TipeJawabanPage';`
    );
  }
  
  router = router.replace(
    `<Route path="master-checksheet" element={<MasterChecksheetPage />} />`,
    `<Route path="master-checksheet" element={<MasterChecksheetPage />} />\n          <Route path="tipe-jawaban" element={<TipeJawabanPage />} />`
  );
  fs.writeFileSync('src/routes/AppRouter.jsx', router);
}

let sidebar = fs.readFileSync('src/components/layout/Sidebar.jsx', 'utf8');
if (!sidebar.includes('tipe-jawaban')) {
  sidebar = sidebar.replace(
    `<NavLink to="/admin/master-checksheet" className="nav-item">
                <RiFileList3Line className="nav-icon" />
                <span className="nav-text">Master Checksheet</span>
              </NavLink>`,
    `<NavLink to="/admin/master-checksheet" className="nav-item">
                <RiFileList3Line className="nav-icon" />
                <span className="nav-text">Master Checksheet</span>
              </NavLink>
              <NavLink to="/admin/tipe-jawaban" className="nav-item">
                <RiFileList3Line className="nav-icon" />
                <span className="nav-text">Tipe Jawaban</span>
              </NavLink>`
  );
  fs.writeFileSync('src/components/layout/Sidebar.jsx', sidebar);
}
console.log('Fixed Router and Sidebar');
