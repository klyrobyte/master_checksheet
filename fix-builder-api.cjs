const fs = require('fs');

let page = fs.readFileSync('src/pages/master-checksheet/TemplateBuilderPage.jsx', 'utf8');

// 1. Add tipeJawabanList state
if (!page.includes('tipeJawabanList')) {
  page = page.replace(
    `const [kelompokList, setKelompokList] = useState(['PEMERIKSAAN UTAMA']);`,
    `const [kelompokList, setKelompokList] = useState(['PEMERIKSAAN UTAMA']);
  const [tipeJawabanList, setTipeJawabanList] = useState([]);`
  );

  // 2. Fetch tipe jawaban on mount
  page = page.replace(
    `useEffect(() => {
    if (!id) {`,
    `useEffect(() => {
    fetch('/api/tipe-jawaban').then(r => r.json()).then(data => setTipeJawabanList(data)).catch(console.error);
    if (!id) {`
  );

  // 3. Update Tipe Jawaban dropdown in the table
  // Replace the TIPE_FIELD map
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

  // 4. Update saving logic
  // For finalItems, we need to map custom_id to tipe_field: 'dropdown' and save options in opsi.
  page = page.replace(
    `tipe_field: it.tipe_field || 'ok_ng',
          satuan: it.satuan || null,
          kelompok: it.kelompok || null,
          urutan: idx,
          sisi_id: it.sisi_uid ? (newSisiDbMapping[it.sisi_uid] || it.sisi_uid) : null,
          opsi: JSON.stringify({ kategori: it.kategori || 'input_biasa' }),`,
    `tipe_field: it.tipe_field && it.tipe_field.startsWith('custom_') ? 'dropdown' : (it.tipe_field || 'ok_ng'),
          satuan: it.satuan || null,
          kelompok: it.kelompok || null,
          urutan: idx,
          sisi_id: it.sisi_uid ? (newSisiDbMapping[it.sisi_uid] || it.sisi_uid) : null,
          opsi: (() => {
            let options = [];
            let isDropdown = it.tipe_field && it.tipe_field.startsWith('custom_');
            if (isDropdown) {
              const tjId = it.tipe_field.replace('custom_', '');
              const tj = tipeJawabanList.find(t => t.id === tjId);
              if (tj) options = tj.opsi || [];
            } else if (it.tipe_field === 'dropdown') {
              try {
                options = JSON.parse(it.opsi).options || [];
              } catch(e) {}
            }
            return JSON.stringify({ kategori: it.kategori || 'input_biasa', options, custom_id: isDropdown ? it.tipe_field.replace('custom_', '') : null });
          })(),`
  );

  // 5. Update loading logic for loadedItems
  // Map back `dropdown` to `custom_${custom_id}` if custom_id exists
  page = page.replace(
    `const loadedItems = (tmpl.template_item || []).map(it => ({
            ...it,
            _uid: it.id,
            sisi_uid: it.sisi_id || '',
            kategori: (() => { try { return JSON.parse(it.opsi).kategori; } catch(e) { return 'input_biasa'; } })(),
          }));`,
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
          });`
  );

  fs.writeFileSync('src/pages/master-checksheet/TemplateBuilderPage.jsx', page);
  console.log('Fixed API integration in TemplateBuilder');
} else {
  console.log('Already added');
}
