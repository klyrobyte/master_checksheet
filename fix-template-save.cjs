const fs = require('fs');
let page = fs.readFileSync('src/pages/master-checksheet/TemplateBuilderPage.jsx', 'utf8');

// Add tipeJawabanList to state
if (!page.includes('const [tipeJawabanList, setTipeJawabanList] = useState([]);')) {
  page = page.replace(
    `const [kelompokList, setKelompokList] = useState(['PEMERIKSAAN UTAMA']);`,
    `const [kelompokList, setKelompokList] = useState(['PEMERIKSAAN UTAMA']);
  const [tipeJawabanList, setTipeJawabanList] = useState([]);`
  );
}

// Fetch tipe jawaban on mount
if (!page.includes('fetch(\'/api/tipe-jawaban\')')) {
  page = page.replace(
    `useEffect(() => {
    if (!id) {`,
    `useEffect(() => {
    fetch('/api/tipe-jawaban').then(r => r.json()).then(data => setTipeJawabanList(data)).catch(console.error);
    if (!id) {`
  );
}

// Add custom options to Tipe Jawaban dropdown
if (!page.includes('optgroup label="Tipe Dropdown Custom"')) {
  page = page.replace(
    `{TIPE_FIELD.map(tf => (
                              <option key={tf.id} value={tf.id}>{tf.label}</option>
                            ))}`,
    `{TIPE_FIELD.map(tf => (
                              <option key={tf.id} value={tf.id}>{tf.label}</option>
                            ))}
                            {tipeJawabanList.length > 0 && <optgroup label="Tipe Dropdown Custom">
                              {tipeJawabanList.map(tj => (
                                <option key={tj.id} value={\`custom_\${tj.id}\`}>{tj.nama} (Custom)</option>
                              ))}
                            </optgroup>}`
  );
}

// Fix handleSave for opsi (store kelompok, kategori, options, custom_id)
if (!page.includes('isDropdown')) {
  page = page.replace(
    `sisi_id: it.sisi_uid ? (newSisiDbMapping[it.sisi_uid] || it.sisi_uid) : null,
          opsi: JSON.stringify({ kategori: it.kategori || 'input_biasa' }),`,
    `sisi_id: it.sisi_uid ? (newSisiDbMapping[it.sisi_uid] || it.sisi_uid) : null,
          opsi: (() => {
            let options = [];
            let isDropdown = it.tipe_field && it.tipe_field.startsWith('custom_');
            if (isDropdown) {
              const tjId = it.tipe_field.replace('custom_', '');
              const tj = tipeJawabanList.find(t => t.id === tjId);
              if (tj) {
                try {
                  const parsedTjOpsi = JSON.parse(tj.opsi);
                  options = parsedTjOpsi.options || [];
                } catch(e) {}
              }
            }
            return JSON.stringify({ 
              kategori: it.kategori || 'input_biasa', 
              kelompok: it.kelompok || 'PEMERIKSAAN UTAMA',
              options: options.length ? options : undefined,
              custom_id: isDropdown ? it.tipe_field.replace('custom_', '') : undefined
            });
          })(),
          tipe_field: it.tipe_field && it.tipe_field.startsWith('custom_') ? 'dropdown' : (it.tipe_field || 'ok_ng'),`
  );
}

// Fix loading item to restore kelompok and custom_id
if (!page.includes('parsedOpsi = JSON.parse(it.opsi ||')) {
  page = page.replace(
    `const loadedItems = (tmpl.template_item || []).map(it => {
          let parsedOpsi = {};
          try { parsedOpsi = JSON.parse(it.opsi); } catch(e) {}
          return {
            ...it,
            _uid: it.id,
            sisi_uid: it.sisi_id || '',
            kategori: parsedOpsi.kategori || 'input_biasa',
            tipe_field: parsedOpsi.custom_id ? \`custom_\${parsedOpsi.custom_id}\` : it.tipe_field
          };
        });`,
    `const loadedItems = (tmpl.template_item || []).map(it => {
          let parsedOpsi = {};
          try { parsedOpsi = JSON.parse(it.opsi || '{}'); } catch(e) {}
          return {
            ...it,
            _uid: it.id,
            sisi_uid: it.sisi_id || '',
            kategori: parsedOpsi.kategori || 'input_biasa',
            kelompok: parsedOpsi.kelompok || 'PEMERIKSAAN UTAMA',
            tipe_field: parsedOpsi.custom_id ? \`custom_\${parsedOpsi.custom_id}\` : it.tipe_field
          };
        });`
  );
}

fs.writeFileSync('src/pages/master-checksheet/TemplateBuilderPage.jsx', page);
console.log('Fixed handleSave');
