const fs = require('fs');
let sidebar = fs.readFileSync('src/components/layout/Sidebar.jsx', 'utf8');

if (!sidebar.includes('/tipe-jawaban')) {
  sidebar = sidebar.replace(
    `<NavLink to="/template" className={({ isActive }) => \`nav-man-item \${isActive ? 'active' : ''}\`}>
                  <div className="man-icon-box"><RiCheckboxMultipleBlankLine /></div>
                  <span>Template Checksheet</span>
                </NavLink>`,
    `<NavLink to="/template" className={({ isActive }) => \`nav-man-item \${isActive ? 'active' : ''}\`}>
                  <div className="man-icon-box"><RiCheckboxMultipleBlankLine /></div>
                  <span>Template Checksheet</span>
                </NavLink>
                <NavLink to="/tipe-jawaban" className={({ isActive }) => \`nav-man-item \${isActive ? 'active' : ''}\`}>
                  <div className="man-icon-box"><RiFileList3Line /></div>
                  <span>Tipe Jawaban</span>
                </NavLink>`
  );
  fs.writeFileSync('src/components/layout/Sidebar.jsx', sidebar);
}
console.log('Fixed Sidebar Link');
