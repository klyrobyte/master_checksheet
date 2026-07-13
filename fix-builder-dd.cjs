const fs = require('fs');

let builder = fs.readFileSync('src/pages/master-checksheet/TemplateBuilderPage.jsx', 'utf8');

// Add Kategori to table header
if (!builder.includes('<div className="tb-th-kategori">Kategori</div>')) {
  builder = builder.replace(
    `<div className="tb-th-tipe">Tipe Jawaban</div>`,
    `<div className="tb-th-tipe">Tipe Jawaban</div>\n                      <div className="tb-th-kategori" style={{ flex: '0 0 140px', padding: '0 8px' }}>Kategori</div>`
  );
}

// Add Kategori to table row
if (!builder.includes('tb-td-kategori')) {
  builder = builder.replace(
    `                          <div className="tb-td-tipe">`,
    `                          <div className="tb-td-kategori" style={{ flex: '0 0 140px', padding: '0 8px' }}>
                            <select
                              className="form-control"
                              value={item.kategori || 'input_biasa'}
                              onChange={e => updateItem(item._uid, 'kategori', e.target.value)}
                            >
                              <option value="input_biasa">Visual (BNF)</option>
                              <option value="perhitungan">Perhitungan</option>
                            </select>
                          </div>
                          <div className="tb-td-tipe">`
  );
}

// Map kategori from opsi when loading
if (!builder.includes('kategori: (() => { try {')) {
  builder = builder.replace(
    `sisi_uid: it.sisi_id || '',`,
    `sisi_uid: it.sisi_id || '',
              kategori: (() => { try { return JSON.parse(it.opsi).kategori; } catch(e) { return 'input_biasa'; } })(),`
  );
}

// Map kategori to opsi when saving
if (!builder.includes('opsi: JSON.stringify')) {
  builder = builder.replace(
    `sisi_id: it.sisi_uid ? (newSisiDbMapping[it.sisi_uid] || it.sisi_uid) : null,`,
    `sisi_id: it.sisi_uid ? (newSisiDbMapping[it.sisi_uid] || it.sisi_uid) : null,
          opsi: JSON.stringify({ kategori: it.kategori || 'input_biasa' }),`
  );
}

fs.writeFileSync('src/pages/master-checksheet/TemplateBuilderPage.jsx', builder);
console.log('Fixed TemplateBuilder Kategori');
