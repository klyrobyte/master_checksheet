const fs = require('fs');
let page = fs.readFileSync('src/pages/operator/ChecksheetFillGrid.jsx', 'utf8');

page = page.replace(
  `tipeJawabanApi.list().then(r => r.data).catch(() => []),`,
  `tipeJawabanApi.list().catch(() => []),`
);

fs.writeFileSync('src/pages/operator/ChecksheetFillGrid.jsx', page);
console.log('Fixed tipeJawabanApi response in ChecksheetFillGrid');
