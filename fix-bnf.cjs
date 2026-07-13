const fs = require('fs');
const file = 'src/pages/operator/ChecksheetFillGrid.jsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
`    function confirmMarker() {
      if (!bnfPending) return;
      setBnfMarkers(prev => [...prev, { ...bnfPending, jenis_temuan: bnfJenis, keterangan: bnfKet }]);
      setBnfPending(null);
      setBnfKet('');
    }`,
`    function confirmMarker() {
      if (!bnfPending) return;
      setBnfMarkers(prev => [...prev, { ...bnfPending, jenis_temuan: bnfJenis, keterangan: bnfKet, template_item_id: pendingNgItem?.id || null }]);
      setBnfPending(null);
      setBnfKet('');
    }`
);

content = content.replace(
`    async function saveBnf() {
      if (!bnfModal || bnfMarkers.length === 0) { setBnfModal(null); return; }`,
`    async function saveBnf() {
      if (!bnfModal || bnfMarkers.length === 0) { setBnfModal(null); setPendingNgItem(null); return; }`
);

content = content.replace(
`            sisi_id: bnfModal.id,
            jenis_temuan: m.jenis_temuan,`,
`            sisi_id: bnfModal.id,
            template_item_id: m.template_item_id || null,
            jenis_temuan: m.jenis_temuan,`
);

content = content.replace(
`        setBnfModal(null);
      } catch (e) {`,
`        setBnfModal(null);
        setPendingNgItem(null);
      } catch (e) {`
);

// 2. Update onClick={() => toggle(item.id, w)}
content = content.replace(
`onClick={() => toggle(item.id, w)}`,
`onClick={() => toggle(item, w, idx + 1, view)}`
);

// 3. Update Modal Header
content = content.replace(
`<h3 style={{ margin: 0, fontSize: 16, color: '#111827' }}>Temuan BNF - {bnfModal.nama_sisi || 'Semua Sisi'}</h3>
                <button onClick={() => setBnfModal(null)} style={{ background: 'none', border: 'none', fontSize: 24, color: '#9CA3AF', cursor: 'pointer' }}><RiCloseLine /></button>`,
`<h3 style={{ margin: 0, fontSize: 16, color: '#111827' }}>
                  {pendingNgItem ? \`Tandai Titik NG - \${pendingNgItem.nama}\` : \`Temuan BNF - \${bnfModal.nama_sisi || 'Semua Sisi'}\`}
                </h3>
                <button type="button" onClick={() => { setBnfModal(null); setPendingNgItem(null); }} style={{ background: 'none', border: 'none', fontSize: 24, color: '#9CA3AF', cursor: 'pointer' }}><RiCloseLine /></button>`
);

// 4. Update Jenis Temuan UI
content = content.replace(
`                    <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                      {BNF_JENIS.map(j => (
                        <button key={j} onClick={() => setBnfJenis(j)} style={{ flex: 1, padding: '8px 0', borderRadius: 6, border: \`2px solid \${bnfJenis === j ? BNF_COLORS[j] : 'transparent'}\`, background: bnfJenis === j ? \`\${BNF_COLORS[j]}20\` : '#E5E7EB', color: bnfJenis === j ? BNF_COLORS[j] : '#4B5563', fontWeight: 700, cursor: 'pointer' }}>
                          Tipe {j}
                        </button>
                      ))}
                    </div>`,
`                    {!pendingNgItem && (
                      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                        {BNF_JENIS.map(j => (
                          <button type="button" key={j} onClick={() => setBnfJenis(j)} style={{ flex: 1, padding: '8px 0', borderRadius: 6, border: \`2px solid \${bnfJenis === j ? BNF_COLORS[j] : 'transparent'}\`, background: bnfJenis === j ? \`\${BNF_COLORS[j]}20\` : '#E5E7EB', color: bnfJenis === j ? BNF_COLORS[j] : '#4B5563', fontWeight: 700, cursor: 'pointer' }}>
                            Tipe {j}
                          </button>
                        ))}
                      </div>
                    )}`
);

// 5. Update Footer Tutup Button
content = content.replace(
`<button onClick={() => setBnfModal(null)} style={{ padding: '8px 16px', borderRadius: 6, border: '1px solid #D1D5DB', background: '#fff', color: '#4B5563', fontWeight: 600, cursor: 'pointer' }}>Tutup</button>`,
`<button type="button" onClick={() => { setBnfModal(null); setPendingNgItem(null); }} style={{ padding: '8px 16px', borderRadius: 6, border: '1px solid #D1D5DB', background: '#fff', color: '#4B5563', fontWeight: 600, cursor: 'pointer' }}>Tutup</button>`
);

// 6. Fix Render of Existing Markers to show Number
content = content.replace(
`{b.jenis_temuan}`,
`{b.template_item_id ? ((template?.template_item?.findIndex(i => i.id === b.template_item_id) ?? -1) + 1) : b.jenis_temuan}`
);

// Fix render of pending markers
content = content.replace(
`{m.jenis_temuan}`,
`{m.template_item_id ? ((template?.template_item?.findIndex(i => i.id === m.template_item_id) ?? -1) + 1) : m.jenis_temuan}`
);

fs.writeFileSync(file, content);
console.log('Fixed');
