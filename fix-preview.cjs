const fs = require('fs');
let page = fs.readFileSync('src/pages/master-checksheet/TemplateBuilderPage.jsx', 'utf8');

const oldPreview = `<table className="tb-preview-table">
              <thead>
                <tr>
                  <th className="tb-th-no-prev">#</th>
                  <th className="tb-th-item-prev">Item NG</th>
                  <th className="tb-th-std-prev">Standar</th>
                  {previewKolom.map(k => (
                    <th key={k} className="tb-th-waktu-prev">{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={3 + previewKolom.length} style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>
                      Tambahkan item untuk melihat preview
                    </td>
                  </tr>
                ) : items.map((item, idx) => (
                  <tr key={item._uid}>
                    <td className="tb-td-no-prev">{idx + 1}</td>
                    <td className="tb-td-item-prev">{item.nama || '—'}</td>
                    <td className="tb-td-std-prev">{item.standar || '—'}</td>
                    {previewKolom.map(k => (
                      <td key={k} className="tb-td-cell-prev">
                        {item.tipe_field === 'ok_ng' && (
                          <div className="prev-checkbox-square" />
                        )}
                        {item.tipe_field === 'ada_tidak' && (
                          <div className="prev-checkbox-square" />
                        )}
                        {item.tipe_field === 'angka' && (
                          <div className="prev-num-box">
                            <span>—</span>
                            {item.satuan && <span className="prev-satuan">{item.satuan}</span>}
                          </div>
                        )}
                        {item.tipe_field === 'teks' && (
                          <div className="prev-teks-box">...</div>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>`;

const newPreview = `{(() => {
              const hasGlobal = items.some(i => !i.sisi_uid);
              const viewsToRender = sisiList.length > 0 ? [...sisiList] : [];
              if (hasGlobal || sisiList.length === 0) {
                 viewsToRender.unshift({ _uid: 'global', nama_sisi: sisiList.length > 0 ? 'Global (Berlaku Semua Sisi)' : 'Semua Sisi' });
              }

              return (
                <div style={{ display: 'grid', gridTemplateColumns: sisiList.length > 0 ? 'repeat(auto-fit, minmax(400px, 1fr))' : '1fr', gap: '20px' }}>
                  {viewsToRender.map(view => {
                    const viewItems = items.filter(item => {
                      if (view._uid === 'global') return !item.sisi_uid;
                      return item.sisi_uid === view._uid || item.sisi_uid === view.id;
                    });

                    if (viewItems.length === 0 && view._uid !== 'global') return null;

                    return (
                      <div key={view._uid} style={{ border: '1px solid var(--border)', borderRadius: '12px', overflow: 'hidden' }}>
                        <div style={{ padding: '10px 16px', background: 'var(--surface-2)', borderBottom: '1px solid var(--border)', fontWeight: 600, color: 'var(--text-secondary)' }}>
                          {view.nama_sisi}
                        </div>
                        <table className="tb-preview-table" style={{ margin: 0, border: 'none', borderRadius: 0, width: '100%' }}>
                          <thead>
                            <tr>
                              <th className="tb-th-no-prev">#</th>
                              <th className="tb-th-item-prev">Item NG</th>
                              <th className="tb-th-std-prev">Standar</th>
                              {previewKolom.map(k => (
                                <th key={k} className="tb-th-waktu-prev">{k}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {viewItems.length === 0 ? (
                              <tr>
                                <td colSpan={3 + previewKolom.length} style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>
                                  Tidak ada item di sisi ini
                                </td>
                              </tr>
                            ) : viewItems.map((item, idx) => (
                              <tr key={item._uid}>
                                <td className="tb-td-no-prev">{idx + 1}</td>
                                <td className="tb-td-item-prev">{item.nama || '—'}</td>
                                <td className="tb-td-std-prev">{item.standar || '—'}</td>
                                {previewKolom.map(k => (
                                  <td key={k} className="tb-td-cell-prev">
                                    {item.tipe_field === 'ok_ng' && (
                                      <div className="prev-checkbox-square" />
                                    )}
                                    {item.tipe_field === 'ada_tidak' && (
                                      <div className="prev-checkbox-square" />
                                    )}
                                    {item.tipe_field === 'angka' && (
                                      <div className="prev-num-box">
                                        <span>—</span>
                                        {item.satuan && <span className="prev-satuan">{item.satuan}</span>}
                                      </div>
                                    )}
                                    {item.tipe_field === 'teks' && (
                                      <div className="prev-teks-box">...</div>
                                    )}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })}
                </div>
              );
            })()}`;

if (page.includes('className="tb-preview-table"')) {
  page = page.replace(oldPreview, newPreview);
  fs.writeFileSync('src/pages/master-checksheet/TemplateBuilderPage.jsx', page);
  console.log('Fixed preview grouping by Sisi');
}
