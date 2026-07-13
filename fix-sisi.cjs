const fs = require('fs');
const file = 'src/pages/operator/ChecksheetFillGrid.jsx';
let content = fs.readFileSync(file, 'utf8');

// 1. Prepare views list
content = content.replace(
`        <div className="csfg-sisi-grid" style={{ display: 'grid', gridTemplateColumns: sisiList.length > 0 ? 'repeat(auto-fit, minmax(500px, 1fr))' : '1fr', gap: 20, marginTop: 16 }}>
          {(sisiList.length > 0 ? sisiList : [{ id: 'global', nama_sisi: 'Semua Sisi' }]).map(view => {
            const viewItems = items.filter(item => !item.sisi_id || item.sisi_id === view.id || view.id === 'global');`,
`        <div className="csfg-sisi-grid" style={{ display: 'grid', gridTemplateColumns: sisiList.length > 0 ? 'repeat(auto-fit, minmax(500px, 1fr))' : '1fr', gap: 20, marginTop: 16 }}>
          {(function() {
            const hasUmum = items.some(i => !i.sisi_id);
            const views = [...(sisiList.length > 0 ? sisiList : [])];
            if (views.length === 0) {
              views.push({ id: 'global', nama_sisi: 'Pemeriksaan Umum (Tanpa Sisi)' });
            } else if (hasUmum) {
              views.push({ id: 'global', nama_sisi: 'Pemeriksaan Umum (Tanpa Sisi)' });
            }
            return views;
          })().map(view => {
            const viewItems = items.filter(item => 
              (view.id === 'global' && !item.sisi_id) || 
              (item.sisi_id === view.id)
            );`
);

fs.writeFileSync(file, content);
console.log('Fixed Sisi');
