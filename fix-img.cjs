const fs = require('fs');
let txt = fs.readFileSync('src/pages/operator/ChecksheetFillGrid.jsx', 'utf8');
txt = txt.replace(/<img src=\{sisiFotos\[view\.id\]\}/g, "<img src={sisiFotos[view.id].startsWith('http') ? sisiFotos[view.id] : `${import.meta.env.VITE_API_BASE_URL.replace('/api','')}${sisiFotos[view.id]}`}");
fs.writeFileSync('src/pages/operator/ChecksheetFillGrid.jsx', txt);
let css = fs.readFileSync('src/pages/operator/ChecksheetFillGrid.css', 'utf8');
css = css.replace('.csfg-title {\n  font-size: 18px;', '.csfg-title {\n  font-size: 18px;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;');
css = css.replace('.csfg-sub {\n  font-size: 12px;', '.csfg-sub {\n  font-size: 12px;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;');
fs.writeFileSync('src/pages/operator/ChecksheetFillGrid.css', css);
