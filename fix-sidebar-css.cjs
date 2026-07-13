const fs = require('fs');
let css = fs.readFileSync('src/components/layout/Sidebar.css', 'utf8');

// Replace width: 0 with proper collapsed width
css = css.replace(
  /\.sidebar\.collapsed\s*\{[^}]*\}/g,
  `.sidebar.collapsed { width: 76px; }
.sidebar.collapsed span,
.sidebar.collapsed .nav-chevron,
.sidebar.collapsed .sh-sub,
.sidebar.collapsed .badge-admin,
.sidebar.collapsed .sc-selector-wrap,
.sidebar.collapsed .sidebar-logout span { display: none; }
.sidebar.collapsed .nav-item { justify-content: center; padding: 12px; }
.sidebar.collapsed .nav-icon { margin-right: 0; font-size: 22px; }
.sidebar.collapsed .nav-man-item { justify-content: center; padding: 12px; }
.sidebar.collapsed .man-icon-box { margin-right: 0; }
.sidebar.collapsed .sidebar-header { padding: 16px 0; justify-content: center; }`
);

fs.writeFileSync('src/components/layout/Sidebar.css', css);
console.log('Fixed Sidebar CSS');
