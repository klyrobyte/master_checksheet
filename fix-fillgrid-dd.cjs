const fs = require('fs');
let content = fs.readFileSync('src/pages/operator/ChecksheetFillGrid.jsx', 'utf8');

if (!content.includes("tipe_field === 'dropdown'")) {
  // 1. In toggle function, if it's dropdown, we don't toggle OK/NG immediately unless it's a special logic?
  // Wait, if it's a dropdown, the user selects a value. We need a handleDropdownChange function!
  content = content.replace(
    `function toggle(item, waktu, itemNumber, view) {`,
    `function handleDropdown(item, waktu, value) {
    if (waktu !== activeWaktu) return;
    if (existingSubs[waktu]?.status === 'selesai') return;
    setAnswers(prev => ({ ...prev, [item.id]: { ...prev[item.id], [waktu]: value } }));
  }

  function toggle(item, waktu, itemNumber, view) {`
  );

  // 2. In judgeStats, what counts as OK or NG for a dropdown?
  // If val != null and val !== '', it's OK?
  // We'll consider any selection as OK for now, unless they want specific NG triggers.
  content = content.replace(
    `if (val === 'ok' || (item.tipe_field === 'angka' && val != null && val !== '')) ok++;`,
    `if (val === 'ok' || ((item.tipe_field === 'angka' || item.tipe_field === 'dropdown') && val != null && val !== '')) ok++;`
  );

  // 3. Render the dropdown in the table cell
  content = content.replace(
    `{item.tipe_field === 'teks' && (`,
    `{item.tipe_field === 'dropdown' && (
                                          <select
                                            className="form-control"
                                            value={val || ''}
                                            onChange={e => handleDropdown(item, w, e.target.value)}
                                            disabled={!isCurrentCol || locked}
                                            style={{ minWidth: 120, padding: '6px 8px', fontSize: 13 }}
                                          >
                                            <option value="">-- Pilih --</option>
                                            {(() => {
                                              try {
                                                const parsed = JSON.parse(item.opsi);
                                                return (parsed.options || []).map(opt => (
                                                  <option key={opt} value={opt}>{opt}</option>
                                                ));
                                              } catch(e) { return null; }
                                            })()}
                                          </select>
                                        )}
                                        {item.tipe_field === 'teks' && (`
  );

  fs.writeFileSync('src/pages/operator/ChecksheetFillGrid.jsx', content);
  console.log('Fixed FillGrid Dropdown');
}
