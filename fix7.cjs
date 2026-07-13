const fs = require('fs');

let page = fs.readFileSync('src/pages/operator/ChecksheetFillGrid.jsx', 'utf8');

// 1. Add checkPerhitunganBNF
if (!page.includes('checkPerhitunganBNF')) {
  page = page.replace(
    `function handleCetakPDF(waktu) {`,
    `function checkPerhitunganBNF(item, waktu, value, view) {
    if (waktu !== activeWaktu) return;
    if (existingSubs[waktu]?.status === 'selesai') return;
    
    let isPerhitungan = false;
    try { isPerhitungan = JSON.parse(item.opsi || '{}').kategori === 'perhitungan'; } catch(e){}
    if (!isPerhitungan) return;

    let isNg = false;
    if ((item.nama || '').toUpperCase().includes('BERAT') && template?.berat_std && template?.toleransi) {
       const bawah = template.berat_std - template.toleransi;
       const atas = template.berat_std + template.toleransi;
       if (parseFloat(value) < bawah || parseFloat(value) > atas) isNg = true;
    }

    const subId = existingSubs[waktu]?.id;
    if (!subId) return;

    if (isNg) {
      const existingBnf = (bnfByWaktu[waktu] || []).find(b => b.template_item_id === item.id);
      if (!existingBnf) {
        bnfApi.create({
          submission_id: subId,
          sisi_id: (view && view.id !== 'global') ? view.id : (sisiList[0]?.id || null),
          template_item_id: item.id,
          jenis_temuan: 'X',
          keterangan: \`Temuan NG (Perhitungan Berat) - Nilai: \${value}\`,
          tap_x: null,
          tap_y: null
        }).then(async () => {
          const updated = await bnfApi.list(subId);
          setBnfByWaktu(prev => ({ ...prev, [waktu]: updated }));
        }).catch(console.error);
      }
    } else {
      const existingBnf = (bnfByWaktu[waktu] || []).find(b => b.template_item_id === item.id && b.jenis_temuan === 'X');
      if (existingBnf) {
        bnfApi.remove(existingBnf.id).then(async () => {
          const updated = await bnfApi.list(subId);
          setBnfByWaktu(prev => ({ ...prev, [waktu]: updated }));
        });
      }
    }
  }

  function handleCetakPDF(waktu) {`
  );
}

// 2. Modify rendering for numeric inputs
if (!page.includes('checkPerhitunganBNF(item, w, e.target.value, view)')) {
  page = page.replace(
    `{isNumber ? (
                                        <input
                                          type="number"
                                          className="csfg-num-input"
                                          disabled={!isCurrentCol || locked}
                                          value={answers[item.id]?.[w] ?? ''}
                                          onChange={e => {
                                            if (!isCurrentCol || locked) return;
                                            setAnswers(prev => ({
                                              ...prev,
                                              [item.id]: { ...prev[item.id], [w]: e.target.value },
                                            }));
                                          }}
                                          placeholder="—"
                                        />
                                      )`,
    `{isNumber ? (() => {
                                        let isPerhitungan = false;
                                        try { isPerhitungan = JSON.parse(item.opsi || '{}').kategori === 'perhitungan'; } catch(e){}
                                        let isNg = false;
                                        if (isPerhitungan && val) {
                                          if ((item.nama || '').toUpperCase().includes('BERAT') && template?.berat_std && template?.toleransi) {
                                            const bawah = template.berat_std - template.toleransi;
                                            const atas = template.berat_std + template.toleransi;
                                            if (parseFloat(val) < bawah || parseFloat(val) > atas) isNg = true;
                                          }
                                        }

                                        return (
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <input
                                              type="number"
                                              className={\`csfg-num-input \${isNg ? 'ng-text' : ''}\`}
                                              style={isNg ? { color: '#EF4444', borderColor: '#FCA5A5', backgroundColor: '#FEF2F2' } : {}}
                                              disabled={!isCurrentCol || locked}
                                              value={val ?? ''}
                                              onChange={e => {
                                                if (!isCurrentCol || locked) return;
                                                setAnswers(prev => ({
                                                  ...prev,
                                                  [item.id]: { ...prev[item.id], [w]: e.target.value },
                                                }));
                                              }}
                                              onBlur={e => {
                                                checkPerhitunganBNF(item, w, e.target.value, view);
                                              }}
                                              placeholder="—"
                                            />
                                            {isPerhitungan && val && (
                                              <div className={\`csfg-check-btn \${isNg ? 'btn-ng' : 'btn-ok'} btn-readonly\`} style={{ width: 28, height: 28, padding: 0 }}>
                                                {isNg ? <RiCloseLine /> : <RiCheckLine />}
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })()`
  );
}

fs.writeFileSync('src/pages/operator/ChecksheetFillGrid.jsx', page);
console.log('Fixed number inputs');
