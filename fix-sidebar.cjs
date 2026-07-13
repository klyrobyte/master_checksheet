const fs = require('fs');

let sidebarJsx = fs.readFileSync('src/components/layout/Sidebar.jsx', 'utf8');
sidebarJsx = sidebarJsx.replace(
`      <div className="sidebar-header">
        <img src="/logo-sugity.png" alt="Sugity Logo" className="sh-logo" />
        <div className="sh-text">
          <div className="sh-title">Master Checksheet</div>
          <div className="sh-sub">PT Sugity Creatives</div>
        </div>
      </div>`,
`      <div className="sidebar-header">
        <div className="sh-brand">
          <img src="/logo-sugity.png" alt="Sugity Logo" className="sh-logo" />
          <div className="sh-text">
            <div className="sh-title">Master Checksheet</div>
            <div className="sh-sub">PT Sugity Creatives</div>
          </div>
        </div>
        <button className="sidebar-toggle-btn" onClick={onToggle}>
          <RiMenuLine />
        </button>
      </div>`
);
// Import RiMenuLine if not already imported
if (!sidebarJsx.includes('RiMenuLine')) {
  sidebarJsx = sidebarJsx.replace(
    `import {`,
    `import { RiMenuLine, `
  );
}
fs.writeFileSync('src/components/layout/Sidebar.jsx', sidebarJsx);

let sidebarCss = fs.readFileSync('src/components/layout/Sidebar.css', 'utf8');
sidebarCss = sidebarCss.replace(
`.sidebar-header {
  padding: 24px 20px 20px;
  display: flex;
  align-items: center;
  gap: 12px;
}`,
`.sidebar-header {
  padding: 24px 20px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.sh-brand {
  display: flex;
  align-items: center;
  gap: 12px;
}
.sidebar-toggle-btn {
  background: none;
  border: none;
  color: rgba(255,255,255,0.6);
  font-size: 20px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
  border-radius: 4px;
}
.sidebar-toggle-btn:hover {
  background: rgba(255,255,255,0.1);
  color: #fff;
}
.collapsed .sh-brand {
  display: none;
}
.collapsed .sidebar-header {
  padding: 24px 10px 20px;
  justify-content: center;
}`
);
fs.writeFileSync('src/components/layout/Sidebar.css', sidebarCss);
console.log('Fixed sidebar');
