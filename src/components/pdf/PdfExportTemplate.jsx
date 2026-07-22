import React from 'react';
import {
  RiCheckLine, RiCloseLine, RiTimeLine, RiShieldUserLine, RiBuilding4Line
} from 'react-icons/ri';
import '../../pages/operator/ChecksheetFillGrid.css';

const WAKTU = ['awal', 'tengah', 'akhir'];
const WAKTU_LABEL = { awal: 'Awal', tengah: 'Tengah', akhir: 'Akhir' };

export default function PdfExportTemplate({
  template,
  mesin,
  submissions = {}, // { awal: sub, tengah: sub, akhir: sub }
  answers = {},
  beratAktualMap = {},
  shotNumberMap = {},
  bnfByWaktu = {},
  sisiList = [],
  sisiFotos = {},
  shift,
  tanggal,
  departemenNama,
  scNama
}) {
  const items = template?.template_item || [];

  const viewsToRender = sisiList.length > 0
    ? [...sisiList]
    : [{ id: 'global', nama_sisi: 'Semua Sisi' }];

  const checkIsAngkaNg = (val, item, tmpl) => {
    if (val === undefined || val === null || val === '') return false;
    const numVal = parseFloat(val);
    if (isNaN(numVal)) return false;

    if (item.standar && item.standar !== 'TIDAK ADA' && item.standar.trim() !== '') {
      const std = item.standar.replace(/\s/g, '').replace(',', '.');
      const rangeMatch = std.match(/^([\d.]+)-([\d.]+)$/);
      if (rangeMatch) return numVal < parseFloat(rangeMatch[1]) || numVal > parseFloat(rangeMatch[2]);
      
      const pmMatch = std.match(/^([\d.]+)(?:[±]|\+\/-)([\d.]+)$/);
      if (pmMatch) {
        const base = parseFloat(pmMatch[1]);
        const tol  = parseFloat(pmMatch[2]);
        return numVal < (base - tol) || numVal > (base + tol);
      }

      const gtMatch = std.match(/^>([\d.]+)$/);
      if (gtMatch) return numVal <= parseFloat(gtMatch[1]);
      
      const ltMatch = std.match(/^<([\d.]+)$/);
      if (ltMatch) return numVal >= parseFloat(ltMatch[1]);

      const singleMatch = std.match(/^([\d.]+)$/);
      if (singleMatch) return numVal !== parseFloat(singleMatch[1]);
    }

    if (tmpl?.berat_std != null && tmpl?.toleransi != null) {
      const bawah = parseFloat(tmpl.berat_std) - parseFloat(tmpl.toleransi);
      const atas  = parseFloat(tmpl.berat_std) + parseFloat(tmpl.toleransi);
      return numVal < bawah || numVal > atas;
    }
    return false;
  };

  const getSub = (w) => submissions[w] || {};

  // Hitung stats per waktu untuk judge ring
  const calcStats = (w) => {
    let ok = 0, ng = 0;
    const wItems = sisiList.length > 0
      ? sisiList.flatMap(view =>
          (template?.template_item || [])
            .filter(item => item.sisi_id === view.id || !item.sisi_id)
            .map(item => ({ ...item, _key: item.id + '_' + view.id }))
        )
      : (template?.template_item || []).map(item => ({ ...item, _key: item.id + '_global' }));

    wItems.forEach(item => {
      const val = answers[item._key]?.[w];
      if (item.tipe_field === 'angka') {
        if (val != null && val !== '') ok++;
      } else {
        if (val === 'ok') ok++;
        else if (val === 'ng') ng++;
      }
    });
    return { ok, ng, total: wItems.length };
  };

  // Ambil info part dari submissions atau template
  const anySubArr = Object.values(submissions);
  const anySub = anySubArr[0] || {};
  const dpNamaPart = anySub.nama_part ?? template?.nama_part;
  const dpModel    = anySub.model     ?? template?.model;
  const dpBeratStd = anySub.berat_std ?? template?.berat_std;
  const dpToleransi= anySub.toleransi ?? template?.toleransi;
  const dpNoPart   = anySub.no_part   ?? template?.no_part;
  const minOk = dpBeratStd && dpToleransi ? (parseFloat(dpBeratStd) - parseFloat(dpToleransi)) : null;
  const maxOk = dpBeratStd && dpToleransi ? (parseFloat(dpBeratStd) + parseFloat(dpToleransi)) : null;

  const tglFormatted = new Date(tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="cs-fill-grid-page" style={{ width: '1440px', background: '#fff', boxSizing: 'border-box', position: 'relative' }}>

      {/* ── Sticky Top Bar (static for PDF) ─────────────────────────── */}
      <div style={{ padding: '8px 16px', background: '#fff', borderBottom: '2px solid #E5E7EB', display: 'flex', flexDirection: 'column', gap: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.06)', marginBottom: 16 }}>

        {/* Row 1: Title & Waktu Status */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
          {/* Left: Title */}
          <div>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#111827', textTransform: 'uppercase', letterSpacing: '-0.5px' }}>
              {template?.nama || 'MASTER CHECKSHEET'}
            </div>
            <div style={{ fontSize: 13, color: '#6B7280', marginTop: 6, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontWeight: 500 }}>
              {departemenNama && <span>{departemenNama}</span>}
              {departemenNama && <span style={{ color: '#D1D5DB' }}>•</span>}
              {mesin?.nama && <span>Mesin {mesin.nama}</span>}
              {mesin?.nama && <span style={{ color: '#D1D5DB' }}>•</span>}
              <span style={{ background: '#EFF6FF', color: '#1D4ED8', padding: '2px 8px', borderRadius: 12, fontWeight: 700, fontSize: 11, border: '1px solid #BFDBFE' }}>Shift {shift}</span>
              <span>{tglFormatted}</span>
            </div>
          </div>

          {/* Right: Waktu Tabs (status only) */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
            <div style={{ fontSize: 10, fontWeight: 800, color: '#9CA3AF', letterSpacing: 0.5, textTransform: 'uppercase' }}>STATUS PENGISIAN</div>
            <div style={{ display: 'flex', background: '#F3F4F6', padding: 4, borderRadius: 10, border: '1px solid #E5E7EB' }}>
              {WAKTU.map(w => {
                const sub = submissions[w];
                const isDone = sub?.status === 'selesai';
                return (
                  <div key={w} style={{ padding: '6px 14px', borderRadius: 8, fontSize: 12, fontWeight: 700,
                    background: isDone ? '#DCFCE7' : '#F9FAFB',
                    color: isDone ? '#059669' : '#9CA3AF',
                    display: 'flex', alignItems: 'center', gap: 6 }}>
                    {isDone && <span>✓</span>}
                    {WAKTU_LABEL[w]}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Row 2: Part Info + Berat per Waktu */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'stretch', flexWrap: 'wrap' }}>

          {/* Left: Identitas Part */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'row', gap: 24, alignItems: 'center', background: '#F9FAFB', padding: '8px 16px', borderRadius: 10, border: '1px solid #E5E7EB' }}>
            <div style={{ flexShrink: 0 }}>
              <div style={{ fontSize: 9, fontWeight: 800, color: '#9CA3AF', letterSpacing: 0.5, marginBottom: 2 }}>IDENTITAS PART</div>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#111827', textTransform: 'uppercase' }}>{dpNamaPart || '—'}</div>
              <div style={{ fontSize: 11, color: '#6B7280', marginTop: 2, fontWeight: 500 }}>
                {dpModel || '—'} <span style={{ color: '#D1D5DB', margin: '0 6px' }}>•</span> No. {dpNoPart || '—'}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 20, alignItems: 'center', borderLeft: '1px solid #E5E7EB', paddingLeft: 24 }}>
              <div>
                <div style={{ fontSize: 9, fontWeight: 800, color: '#9CA3AF', letterSpacing: 0.5, marginBottom: 2 }}>BERAT STD</div>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#374151' }}>{dpBeratStd ? `${dpBeratStd} gr` : '—'}</div>
              </div>
              <div>
                <div style={{ fontSize: 9, fontWeight: 800, color: '#9CA3AF', letterSpacing: 0.5, marginBottom: 2 }}>TOLERANSI</div>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#374151' }}>{dpToleransi ? `±${dpToleransi} gr` : '—'}</div>
              </div>
              <div style={{ paddingLeft: 20, borderLeft: '1px solid #E5E7EB' }}>
                <div style={{ fontSize: 9, fontWeight: 800, color: '#9CA3AF', letterSpacing: 0.5, marginBottom: 2 }}>RANGE OK</div>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#059669' }}>{minOk && maxOk ? `${minOk} – ${maxOk} gr` : '—'}</div>
              </div>
            </div>
          </div>

          {/* Right: Actual per Waktu */}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {WAKTU.map(w => {
              const { ok, ng, total } = calcStats(w);
              const isAllOk = ok === total && ng === 0 && total > 0;
              const isNg = ng > 0;
              const berat = beratAktualMap[w];
              const beratNum = berat ? parseFloat(berat) : null;
              const beratNg = beratNum !== null && dpBeratStd && dpToleransi
                ? (beratNum < minOk || beratNum > maxOk) : false;
              return (
                <div key={w} style={{ background: '#F0F9FF', padding: '8px 14px', borderRadius: 10, border: '1px solid #BAE6FD', display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'center', minWidth: 90 }}>
                  <div style={{ fontSize: 9, fontWeight: 800, color: '#0284C7', letterSpacing: 0.5 }}>ACTUAL — {WAKTU_LABEL[w].toUpperCase()}</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: beratNg ? '#EF4444' : '#0F172A' }}>
                    {berat || '—'} <span style={{ fontSize: 11, fontWeight: 700, color: '#64748B' }}>gr</span>
                  </div>
                  <div style={{ fontSize: 10, fontWeight: 800, color: isNg ? '#EF4444' : isAllOk ? '#16A34A' : '#9CA3AF' }}>
                    {isNg ? '✗ NG' : isAllOk ? '✓ OK' : `${ok}/${total}`}
                  </div>
                  {shotNumberMap[w] && (
                    <div style={{ fontSize: 9, color: '#6B7280', fontWeight: 600 }}>Shot: {shotNumberMap[w]}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>


      <div className="csfg-sisi-grid" style={{ display: 'grid', gridTemplateColumns: (sisiList.length === 0 || sisiList.length === 1) ? '1fr' : 'repeat(auto-fit, minmax(500px, 1fr))', gap: 20 }}>
        {viewsToRender.map(view => {
          const viewItems = items.filter(item => {
            if (view.id === 'global') return true;
            return item.sisi_id === view.id || !item.sisi_id;
          }).map(item => ({ ...item, _viewId: view.id, _key: item.id + '_' + view.id }));

          if (viewItems.length === 0) return null;

          const viewGroups = viewItems.reduce((acc, item) => {
            const grp = item.kelompok || 'PEMERIKSAAN';
            if (!acc[grp]) acc[grp] = [];
            acc[grp].push(item);
            return acc;
          }, {});

          return (
            <div key={view.id} className="csfg-sisi-card" style={{ background: '#fff', borderRadius: 12, border: '1px solid #E5E7EB', overflow: 'hidden', display: 'flex', flexDirection: 'column', breakInside: 'avoid' }}>
              <div style={{ padding: '12px 16px', background: '#F9FAFB', borderBottom: '1px solid #E5E7EB', fontWeight: 600, color: '#374151' }}>
                {view.nama_sisi}
              </div>

              {sisiFotos[view.id] && (
                <div style={{ position: 'relative', width: '100%', height: 300, background: '#111827', overflow: 'hidden' }}>
                  <img src={sisiFotos[view.id]} alt={view.nama_sisi} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  {WAKTU.map(w => (bnfByWaktu[w] || []).filter(b => b.sisi_id === view.id).map((b, bIdx) => (
                    <div key={`${w}-${bIdx}`} style={{ position: 'absolute', left: `${b.tap_x * 100}%`, top: `${b.tap_y * 100}%`, transform: 'translate(-50%, -50%)', padding: '4px 8px', borderRadius: 12, whiteSpace: 'nowrap', background: '#EF4444', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 'bold', border: '2px solid #fff' }}>
                      {b.template_item_id ? `${(items.findIndex(i => i.id === b.template_item_id) ?? -1) + 1}. ${w.charAt(0).toUpperCase() + w.slice(1)}` : 'NG'}
                    </div>
                  )))}
                </div>
              )}

              <div className="csfg-table-wrap" style={{ border: 'none', borderRadius: 0 }}>
                <table className="csfg-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th className="col-num" style={{ textAlign: 'center', padding: '8px', borderBottom: '2px solid #E5E7EB' }}>No.</th>
                      <th className="col-item" style={{ padding: '8px', borderBottom: '2px solid #E5E7EB', textAlign: 'left' }}>Item Pengecekan</th>
                      <th className="col-std" style={{ padding: '8px', borderBottom: '2px solid #E5E7EB', textAlign: 'left' }}>Standar</th>
                      {WAKTU.map(w => (
                        <th key={w} className="col-waktu" style={{ padding: '8px', borderBottom: '2px solid #E5E7EB', textAlign: 'center' }}>
                          {WAKTU_LABEL[w]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(viewGroups).map(([grpName, grpItems]) => (
                      <React.Fragment key={grpName}>
                        {Object.keys(viewGroups).length > 1 && (
                          <tr className="csfg-group-row">
                            <td colSpan={3 + WAKTU.length} className="csfg-group-label" style={{ padding: '8px', background: '#F3F4F6', fontWeight: 600 }}>{grpName}</td>
                          </tr>
                        )}
                        {grpItems.map((item, idx) => {
                          const isNumber = item.tipe_field === 'angka';
                          let isPerhitunganItem = false;
                          try { isPerhitunganItem = JSON.parse(item.opsi || '{}').kategori === 'perhitungan'; } catch(e){}

                          return (
                            <tr key={item._key} className="csfg-data-row">
                              <td className="col-num" style={{ textAlign: 'center', padding: '8px', borderBottom: '1px solid #F3F4F6' }}>{idx + 1}</td>
                              <td className="col-item" style={{ padding: '8px', borderBottom: '1px solid #F3F4F6' }}>{item.nama}</td>
                              <td className="col-std" style={{ padding: '8px', borderBottom: '1px solid #F3F4F6' }}>{item.standar || '—'}</td>
                              {WAKTU.map(w => {
                                const val = answers[item._key]?.[w];
                                let isAngkaNg = false;
                                if (isNumber && isPerhitunganItem && val) {
                                  isAngkaNg = checkIsAngkaNg(val, item, template);
                                }
                                const isOkNgPerhitunganNg = !isNumber && isPerhitunganItem && val === 'ng';

                                return (
                                  <td key={w} className="col-waktu" style={{ padding: '8px', borderBottom: '1px solid #F3F4F6', textAlign: 'center', background: (isAngkaNg || isOkNgPerhitunganNg) ? '#FEF2F2' : 'transparent' }}>
                                    {isNumber ? (
                                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                                        <span style={{ fontWeight: 600, color: isAngkaNg ? '#EF4444' : '#374151' }}>
                                          {val || '—'} {item.satuan}
                                        </span>
                                      </div>
                                    ) : (
                                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                                        {val === 'ok' ? (
                                          <div style={{ padding: '2px 8px', background: '#DCFCE7', color: '#16A34A', borderRadius: 4, fontSize: 12, fontWeight: 700 }}>OK</div>
                                        ) : val === 'ng' ? (
                                          <div style={{ padding: '2px 8px', background: '#FEE2E2', color: '#DC2626', borderRadius: 4, fontSize: 12, fontWeight: 700 }}>NG</div>
                                        ) : (
                                          <span style={{ color: '#9CA3AF' }}>—</span>
                                        )}
                                      </div>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Ringkasan Keterangan NG (posisi dibawah item checksheet & diatas PIC) ── */}
      <div style={{ marginTop: 24, marginBottom: 16, padding: 12, background: '#FFF5F5', border: '1px solid #FECACA', borderRadius: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: '#DC2626', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
          ⚠️ DAFTAR KETERANGAN TEMUAN NG (AWAL / TENGAH / AKHIR)
        </div>
        <div style={{ display: 'flex', gap: 16, justifyContent: 'space-between' }}>
          {WAKTU.map(w => {
            const bnfList = bnfByWaktu[w] || [];
            
            // Gather item NG entries for timing w
            const itemNgList = [];
            viewsToRender.forEach(view => {
              const vItems = items.filter(i => view.id === 'global' || i.sisi_id === view.id || !i.sisi_id);
              vItems.forEach((item, idx) => {
                const key = item.id + '_' + view.id;
                const val = answers[key]?.[w];
                const isNumber = item.tipe_field === 'angka';
                let isPerhitunganItem = false;
                try { isPerhitunganItem = JSON.parse(item.opsi || '{}').kategori === 'perhitungan'; } catch(e){}

                const isAngkaNg = isNumber && isPerhitunganItem && val && checkIsAngkaNg(val, item, template);
                const isNgVal = val === 'ng' || (isPerhitunganItem && !isNumber && val === 'ng');

                if (isAngkaNg || isNgVal) {
                  itemNgList.push({
                    viewName: view.nama_sisi,
                    itemNum: idx + 1,
                    itemName: item.nama,
                    standar: item.standar,
                    value: val,
                    satuan: item.satuan || '',
                  });
                }
              });
            });

            const hasNg = bnfList.length > 0 || itemNgList.length > 0;

            return (
              <div key={w} style={{ flex: 1, padding: 10, borderRadius: 6, background: hasNg ? '#FEF2F2' : '#F9FAFB', border: `1px solid ${hasNg ? '#FCA5A5' : '#E5E7EB'}` }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: hasNg ? '#DC2626' : '#6B7280', marginBottom: 6, textTransform: 'uppercase', display: 'flex', justifyContent: 'space-between' }}>
                  <span>{WAKTU_LABEL[w]}</span>
                  {hasNg && <span style={{ background: '#DC2626', color: '#fff', padding: '1px 6px', borderRadius: 4, fontSize: 9, fontWeight: 800 }}>NG</span>}
                </div>

                {!hasNg ? (
                  <div style={{ fontSize: 11, color: '#16A34A', fontWeight: 600 }}>✓ Tidak ada temuan NG</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 11 }}>
                    {/* Item NG from Checksheet Table */}
                    {itemNgList.length > 0 && (
                      <div>
                        <div style={{ fontWeight: 700, color: '#991B1B', fontSize: 10, marginBottom: 2 }}>[Item Checksheet NG]:</div>
                        {itemNgList.map((ing, iIdx) => (
                          <div key={iIdx} style={{ background: '#fff', padding: '4px 6px', borderRadius: 4, border: '1px solid #FECACA', marginBottom: 4 }}>
                            <span style={{ fontWeight: 700, color: '#DC2626' }}>No. {ing.itemNum} ({ing.viewName}):</span> {ing.itemName}
                            <div style={{ color: '#4B5563', fontSize: 10, marginTop: 1 }}>Nilai: <strong>{ing.value} {ing.satuan}</strong> (Std: {ing.standar || '—'})</div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Image BNF NG Findings */}
                    {bnfList.length > 0 && (
                      <div>
                        <div style={{ fontWeight: 700, color: '#991B1B', fontSize: 10, marginBottom: 2 }}>[Temuan Foto Gambar]:</div>
                        {bnfList.map((b, bIdx) => {
                          const sNama = sisiList.find(s => s.id === b.sisi_id)?.nama_sisi || 'Semua Sisi';
                          const linkedItem = items.find(i => i.id === b.template_item_id);
                          return (
                            <div key={bIdx} style={{ background: '#fff', padding: '4px 6px', borderRadius: 4, border: '1px solid #FECACA', marginBottom: 4 }}>
                              <span style={{ fontWeight: 700, color: '#DC2626' }}>[{sNama}]</span> {linkedItem ? `No. ${(items.findIndex(i => i.id === linkedItem.id) + 1)} - ${linkedItem.nama}` : ''}
                              <div style={{ color: '#1F2937', fontWeight: 600, marginTop: 1 }}>{b.keterangan || 'Penandaan NG pada gambar'}</div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ marginTop: 32, display: 'flex', justifyContent: 'space-between', borderTop: '2px solid #E5E7EB', paddingTop: 20 }}>
        {WAKTU.map(w => {
          const sub = submissions[w];
          return (
            <div key={w} style={{ flex: 1, padding: 12, borderRight: w !== 'akhir' ? '1px solid #E5E7EB' : 'none' }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#374151', marginBottom: 12 }}>
                Tanda Tangan ({WAKTU_LABEL[w]})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <RiShieldUserLine style={{ color: '#6B7280' }} />
                  <span style={{ fontSize: 13, fontWeight: 600, color: '#4B5563' }}>Operator:</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>
                    {sub?.pic?.nama || sub?.users?.nama || '—'}
                  </span>
                </div>
                {sub?.pic_role && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#4B5563', paddingLeft: 22 }}>Role:</span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#111827', background: '#DBEAFE', padding: '2px 8px', borderRadius: 4 }}>
                      {sub.pic_role}
                    </span>
                  </div>
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <RiTimeLine style={{ color: '#6B7280' }} />
                  <span style={{ fontSize: 13, fontWeight: 600, color: '#4B5563' }}>Waktu Selesai:</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>
                    {sub?.selesai_at ? new Date(sub.selesai_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '—'}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
