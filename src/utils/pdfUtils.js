/**
 * pdfUtils.js — Utility untuk generate PDF hasil checksheet
 * Versi 2.0 — Layout profesional A4 dengan tanda tangan dan keterangan departemen
 */
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const BRAND_DARK  = [15, 42, 86];   // #0F2A56
const BRAND_MID   = [30, 58, 138];   // #1E3A8A
const BRAND_LIGHT = [219, 234, 254]; // #DBEAFE
const OK_COLOR    = [22, 163, 74];   // green
const NG_COLOR    = [220, 38, 38];   // red
const GRAY        = [107, 114, 128];
const LIGHT_GRAY  = [249, 250, 251];

function drawHeaderBanner(doc, W) {
  // Dark banner top
  doc.setFillColor(...BRAND_DARK);
  doc.rect(0, 0, W, 26, 'F');

  // Accent stripe
  doc.setFillColor(...BRAND_MID);
  doc.rect(0, 22, W, 4, 'F');

  // Company name
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('PT SUGITY CREATIVES', 14, 10);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('MASTER CHECKSHEET SYSTEM', 14, 17);

  // Print date — right side
  const now = new Date();
  const printDate = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
  const printTime = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  doc.text(`Dicetak: ${printDate} ${printTime}`, W - 14, 10, { align: 'right' });

  // Logo placeholder (solid square)
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(W - 52, 3, 36, 18, 2, 2, 'F');
  doc.setTextColor(...BRAND_DARK);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.text('SUGITY', W - 34, 11.5, { align: 'center' });
  doc.setFontSize(5.5);
  doc.setFont('helvetica', 'normal');
  doc.text('CREATIVES', W - 34, 16, { align: 'center' });
}

function drawInfoGrid(doc, infoRows, startY, W) {
  const MARGIN = 14;
  const COLS = 3;
  const colW = (W - MARGIN * 2) / COLS;
  let y = startY;
  const rowCount = Math.ceil(infoRows.length / COLS);

  doc.setFillColor(...BRAND_LIGHT);
  doc.roundedRect(MARGIN, y - 4, W - MARGIN * 2, rowCount * 7 + 4, 2, 2, 'F');

  infoRows.forEach(([label, val], i) => {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const x = MARGIN + col * colW;
    const iy = y + row * 7;

    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...GRAY);
    doc.text(`${label}:`, x + 3, iy);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 30, 30);
    const maxWidth = colW - 30;
    doc.text(String(val || '—'), x + 24, iy, { maxWidth });
  });

  return y + rowCount * 7 + 6;
}

/**
 * Generate PDF satu submission (1 waktu) — portrait A4
 */
export async function generateChecksheetPDFBlob({
  template,
  mesin,
  waktu,
  shift,
  tanggal,
  operatorNama,
  operatorNik = null,
  departemenNama = null,
  scNama = null,
  answers = {},
  beratAktual = null,
  pic = null,
  picRole = null,
  bnfItems = [],
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W = 210;
  const MARGIN = 14;

  const tglFormatted = new Date(tanggal).toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
  const waktuLabel = { awal: 'Awal', tengah: 'Tengah', akhir: 'Akhir' };
  const judulMesin = mesin?.nama || template.nama;
  const deptName = departemenNama || template.departemen?.nama || '—';

  // ── Header Banner ──────────────────────────────────────────────
  drawHeaderBanner(doc, W);

  // ── Document Title ─────────────────────────────────────────────
  let y = 34;
  doc.setFillColor(241, 245, 249);
  doc.rect(MARGIN, y - 4, W - MARGIN * 2, 12, 'F');
  doc.setTextColor(...BRAND_DARK);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('LAPORAN CHECKSHEET PRODUKSI', W / 2, y + 2, { align: 'center' });
  y += 12;

  // ── Info Grid ──────────────────────────────────────────────────
  y += 4;
  const infoRows = [
    ['Template',   template.nama],
    ['Mesin/Part', judulMesin],
    ['Departemen', deptName],
    ['Factory',    scNama || '—'],
    ['Tanggal',    tglFormatted],
    ['Shift/Waktu', `Shift ${shift} / ${waktuLabel[waktu] || waktu}`],
    ['Operator',   operatorNama + (operatorNik ? ` (NIK: ${operatorNik})` : '')],
    ...(beratAktual ? [['Berat Aktual', `${beratAktual} gr`]] : []),
    ...(template.berat_std ? [['Berat Standar', `${template.berat_std} gr`]] : []),
    ...(template.toleransi_min != null ? [['Toleransi', `${template.toleransi_min} – ${template.toleransi_max} gr`]] : []),
  ];
  y = drawInfoGrid(doc, infoRows, y, W);

  // ── Table ──────────────────────────────────────────────────────
  y += 4;
  const items = template.template_item || [];
  const sisiList = template.template_item_sisi || [];

  const viewsToRender = sisiList.length > 0
    ? [...sisiList]
    : [{ id: 'global', nama_sisi: 'Semua Sisi' }];

  const renderedItems = [];
  viewsToRender.forEach(view => {
    const viewItems = items.filter(item => {
      if (view.id === 'global') return true;
      return item.sisi_id === view.id || !item.sisi_id;
    });
    viewItems.forEach(item => {
      renderedItems.push({ ...item, _viewId: view.id, _key: item.id + '_' + view.id, _viewName: view.nama_sisi });
    });
  });

  const tableBody = renderedItems.map((item, idx) => {
    const val = answers[item._key]?.[waktu];
    const isAngka = item.tipe_field === 'angka';
    let hasilStr = '—';
    let hasilColor = [...GRAY];
    let isOk = false, isNg = false;

    if (isAngka) {
      hasilStr = val !== undefined && val !== '' ? `${val} ${item.satuan || ''}`.trim() : '—';
      isOk = val !== undefined && val !== '';
    } else {
      if (val === 'ok') { hasilStr = '✓ OK'; isOk = true; }
      else if (val === 'ng') { hasilStr = '✗ NG'; isNg = true; }
      else { hasilStr = '— Kosong'; }
    }

    const itemName = item._viewId !== 'global' ? `[${item._viewName}] ${item.nama}` : item.nama;

    return {
      row: [String(idx + 1), itemName, item.standar || '—', hasilStr, item.catatan || ''],
      isOk, isNg,
    };
  });

  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN, right: MARGIN },
    tableWidth: W - MARGIN * 2,
    head: [['No', 'Item Pengecekan', 'Standar', 'Hasil', 'Catatan']],
    body: tableBody.map(r => r.row),
    headStyles: {
      fillColor: BRAND_DARK,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center',
      cellPadding: { top: 3, bottom: 3, left: 2, right: 2 },
    },
    bodyStyles: { fontSize: 8, valign: 'middle', cellPadding: { top: 2.5, bottom: 2.5, left: 2, right: 2 } },
    columnStyles: {
      0: { cellWidth: 8,  halign: 'center', textColor: GRAY },
      1: { cellWidth: 80 },
      2: { cellWidth: 34, halign: 'center', textColor: GRAY, fontSize: 7.5 },
      3: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
      4: { cellWidth: 'auto' },
    },
    alternateRowStyles: { fillColor: LIGHT_GRAY },
    didParseCell(data) {
      if (data.section !== 'body' || data.column.index !== 3) return;
      const { isOk, isNg } = tableBody[data.row.index] || {};
      if (isOk) data.cell.styles.textColor = OK_COLOR;
      if (isNg) { data.cell.styles.textColor = NG_COLOR; data.cell.styles.fontStyle = 'bold'; }
    },
  });

  // ── Summary stats bar ─────────────────────────────────────────
  const finalTableY = doc.lastAutoTable?.finalY || 200;
  const totalItems = items.length;
  const okCount = tableBody.filter(r => r.isOk).length;
  const ngCount = tableBody.filter(r => r.isNg).length;

  let sy = finalTableY + 6;
  if (sy < 240) {
    doc.setFillColor(...LIGHT_GRAY);
    doc.roundedRect(MARGIN, sy, W - MARGIN * 2, 10, 2, 2, 'F');
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...OK_COLOR);
    doc.text(`✓ OK: ${okCount}`, MARGIN + 8, sy + 6.5);
    doc.setTextColor(...NG_COLOR);
    doc.text(`✗ NG: ${ngCount}`, MARGIN + 40, sy + 6.5);
    doc.setTextColor(...GRAY);
    doc.text(`— Kosong: ${totalItems - okCount - ngCount}`, MARGIN + 72, sy + 6.5);
    doc.setTextColor(...BRAND_DARK);
    doc.text(`Total Item: ${totalItems}`, W - MARGIN - 8, sy + 6.5, { align: 'right' });
    sy += 16;
  }

  // ── Tabel Temuan (BNF) ─────────────────────────────────────────
  if (bnfItems && bnfItems.length > 0 && sy < 250) {
    autoTable(doc, {
      startY: sy + 4,
      margin: { left: MARGIN, right: MARGIN },
      head: [['Temuan (BNF)', 'Status']],
      body: bnfItems.map(b => [b.temuan || '—', b.status || '—']),
      headStyles: { fillColor: BRAND_MID, textColor: 255, fontStyle: 'bold', fontSize: 8, cellPadding: 3 },
      bodyStyles: { fontSize: 8, cellPadding: 3 },
      columnStyles: { 0: { cellWidth: 'auto' }, 1: { cellWidth: 30, halign: 'center', fontStyle: 'bold' } },
      didParseCell(data) {
        if (data.section === 'body' && data.column.index === 1) {
          const val = String(data.cell.raw).toLowerCase();
          if (val === 'open') data.cell.styles.textColor = NG_COLOR;
          if (val === 'close') data.cell.styles.textColor = OK_COLOR;
        }
      }
    });
    sy = doc.lastAutoTable.finalY + 6;
  }

  // ── Tanda Tangan ──────────────────────────────────────────────
  if (sy < 260) {
    const signY = Math.max(sy, (doc.lastAutoTable?.finalY || 200) + 14);
    const signCols = [
      { label: 'Operator',              sub: operatorNama || '—',  x: MARGIN + 22 },
      { label: picRole ? `PIC (${picRole})` : 'PIC / Group Leader', sub: pic?.nama || '—', x: W / 2 },
      { label: 'Quality Control / QA',  sub: '',                    x: W - MARGIN - 22 },
    ];

    doc.setDrawColor(200, 200, 200);
    doc.setFontSize(8);

    signCols.forEach(({ label, sub, x }) => {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...GRAY);
      doc.text(label, x, signY, { align: 'center' });

      // No more signature images, just lines and text
      doc.setDrawColor(180, 180, 180);
      doc.line(x - 24, signY + 24, x + 24, signY + 24);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(60, 60, 60);
      if (sub) doc.text(`(${sub})`, x, signY + 30, { align: 'center' });
    });
  }

  // ── Footer ────────────────────────────────────────────────────
  doc.setFontSize(6.5);
  doc.setTextColor(170, 170, 170);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `PT Sugity Creatives · Master Checksheet System · ${template.nama} · Shift ${shift} ${waktuLabel[waktu] || waktu} · ${tglFormatted}`,
    W / 2, 291, { align: 'center' }
  );
  doc.setDrawColor(200, 200, 200);
  doc.line(MARGIN, 288, W - MARGIN, 288);

  const filename = `CS_${judulMesin.replace(/\s+/g, '_')}_Shift${shift}_${waktu}_${tanggal}.pdf`;
  return { blob: doc.output('blob'), filename };
}

/**
 * Generate PDF laporan rekapitulasi (landscape A4)
 * Dipakai dari LaporanPage (export all)
 */
export function generateLaporanPDF(submissions, periodeLabel) {
  if (!submissions || submissions.length === 0) return;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const W = 297;
  const MARGIN = 12;

  const byMesin = {};
  submissions.forEach(sub => {
    const key = sub.mesin_id || sub.template_id;
    if (!byMesin[key]) {
      byMesin[key] = {
        mesinNama: sub.mesin !== '—' ? sub.mesin : sub.template,
        mesinKode: sub.mesin_kode !== '—' ? sub.mesin_kode : '',
        departemen: sub.departemen,
        subs: [],
      };
    }
    byMesin[key].subs.push(sub);
  });

  const WAKTU_ORDER = { awal: 1, tengah: 2, akhir: 3 };
  const waktuLabel  = { awal: 'AWAL', tengah: 'TENGAH', akhir: 'AKHIR' };

  let isFirstPage = true;

  Object.values(byMesin).forEach(({ mesinNama, mesinKode, departemen, subs }) => {
    const byDate = {};
    subs.forEach(s => {
      const tgl = new Date(s.tanggal).toLocaleDateString('id-ID', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      });
      if (!byDate[tgl]) byDate[tgl] = [];
      byDate[tgl].push(s);
    });

    Object.entries(byDate).forEach(([tgl, tglSubs]) => {
      tglSubs.sort((a, b) => (WAKTU_ORDER[a.waktu_cek] || 0) - (WAKTU_ORDER[b.waktu_cek] || 0));

      if (!isFirstPage) doc.addPage();
      isFirstPage = false;

      // ── Banner ──────────────────────────────────────────────
      doc.setFillColor(...BRAND_DARK);
      doc.rect(0, 0, W, 22, 'F');
      doc.setFillColor(...BRAND_MID);
      doc.rect(0, 18, W, 4, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('LAPORAN CHECKSHEET HARIAN — PT SUGITY CREATIVES', MARGIN, 9);

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      const mesinLabel = mesinKode ? `[${mesinKode}] ${mesinNama}` : mesinNama;
      doc.text(`Mesin: ${mesinLabel}`, MARGIN, 15.5);
      doc.text(`Departemen: ${departemen}  ·  Periode: ${periodeLabel}`, W / 2, 15.5, { align: 'center' });
      const now = new Date();
      doc.text(`Dicetak: ${now.toLocaleDateString('id-ID')} ${now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`, W - MARGIN, 15.5, { align: 'right' });

      // ── Tanggal & stat summary ───────────────────────────────
      let y = 28;
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text(tgl, MARGIN, y);

      // Count OK/NG across all items and waktu for this date
      let totalOk = 0, totalNg = 0;
      tglSubs.forEach(sub => {
        (sub.items || []).forEach(it => {
          if (it.hasil === 'ok') totalOk++;
          else if (it.hasil === 'ng') totalNg++;
        });
      });

      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...OK_COLOR);
      doc.text(`OK: ${totalOk}`, W - MARGIN - 60, y);
      doc.setTextColor(...NG_COLOR);
      doc.text(`NG: ${totalNg}`, W - MARGIN - 30, y);
      doc.setTextColor(...GRAY);
      doc.text(`Waktu Cek: ${tglSubs.length}`, W - MARGIN, y, { align: 'right' });
      y += 4;

      // ── Table ────────────────────────────────────────────────
      const allItems = [];
      const itemMap = {};
      tglSubs.forEach(sub => {
        (sub.items || []).forEach(it => {
          const key = it.sisi_id ? `${it.item_id}_${it.sisi_id}` : it.item_id;
          if (!itemMap[key]) {
            const label = it.nama_sisi ? `[${it.nama_sisi}] ${it.nama_item}` : it.nama_item;
            itemMap[key] = { nama: label, standar: it.standar, satuan: it.satuan, item_id: it.item_id, sisi_id: it.sisi_id };
            allItems.push(key);
          }
        });
      });

      const headRow1 = ['No', 'Item Pengecekan', 'Standar'];
      const headRow2 = ['', '', ''];
      tglSubs.forEach(sub => {
        const wLabel = waktuLabel[sub.waktu_cek] || (sub.waktu_cek || '—').toUpperCase();
        headRow1.push(`Shift ${sub.shift} — ${wLabel}`);
        headRow2.push(sub.operator || '—');
      });

      const body = allItems.map((itemId, idx) => {
        const info = itemMap[itemId];
        const row = [String(idx + 1), info.nama, info.standar || '—'];
        tglSubs.forEach(sub => {
          const it = (sub.items || []).find(i => {
            const ikey = i.sisi_id ? `${i.item_id}_${i.sisi_id}` : i.item_id;
            return ikey === itemId;
          });
          if (!it) { row.push('—'); return; }
          if (it.hasil === 'ok') row.push('OK ✓');
          else if (it.hasil === 'ng') row.push('NG ✗');
          else if (it.nilai_angka != null) row.push(`${it.nilai_angka}${it.satuan ? ' ' + it.satuan : ''}`);
          else row.push('—');
        });
        return row;
      });

      const operatorRow = ['', 'Pengisi', ''];
      tglSubs.forEach(sub => operatorRow.push(sub.operator || '—'));
      const statusRow = ['', 'Status', ''];
      tglSubs.forEach(sub => {
        const statusLabel =
          sub.status === 'selesai'  ? '✓ Selesai' :
          sub.status === 'terlambat' ? '⚠ Terlambat' :
          sub.status === 'draft'     ? '⏳ Draft' : '—';
        statusRow.push(statusLabel);
      });
      const waktuIsiRow = ['', 'Waktu Kirim', ''];
      tglSubs.forEach(sub => {
        const jam = sub.selesai_at ? new Date(sub.selesai_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '—';
        waktuIsiRow.push(jam);
      });

      const numWaktuCols = tglSubs.length;
      const fixedW = 8 + 70 + 28;
      const waktuColW = Math.max(22, (W - MARGIN * 2 - fixedW) / Math.max(numWaktuCols, 1));

      autoTable(doc, {
        startY: y + 2,
        margin: { left: MARGIN, right: MARGIN },
        head: [headRow1, headRow2],
        body: [...body, operatorRow, waktuIsiRow, statusRow],
        styles: { fontSize: 7.5, cellPadding: 2, valign: 'middle' },
        headStyles: { fillColor: BRAND_DARK, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7 },
        alternateRowStyles: { fillColor: LIGHT_GRAY },
        columnStyles: {
          0: { cellWidth: 8,  halign: 'center', textColor: GRAY },
          1: { cellWidth: 70 },
          2: { cellWidth: 28, halign: 'center', textColor: GRAY },
          ...Object.fromEntries(tglSubs.map((_, i) => [i + 3, { cellWidth: waktuColW, halign: 'center' }])),
        },
        didParseCell(data) {
          if (data.section === 'head' && data.row.index === 1) {
            data.cell.styles.fillColor = BRAND_MID;
            data.cell.styles.fontSize = 6.5;
          }
          if (data.section === 'body' && data.column.index >= 3) {
            const raw = String(data.cell.raw || '');
            if (raw.startsWith('OK')) { data.cell.styles.textColor = OK_COLOR; data.cell.styles.fontStyle = 'bold'; }
            if (raw.startsWith('NG')) { data.cell.styles.textColor = NG_COLOR; data.cell.styles.fontStyle = 'bold'; }
            if (raw.startsWith('⚠')) { data.cell.styles.textColor = [217, 119, 6]; data.cell.styles.fontStyle = 'bold'; }
            if (raw.startsWith('✓')) { data.cell.styles.textColor = OK_COLOR; }
          }
        },
      });

      // ── Tanda tangan area ────────────────────────────────────
      const signY = (doc.lastAutoTable?.finalY || 160) + 8;
      if (signY < 185) {
        const signCols = [
          { label: 'Operator',           x: MARGIN + 25 },
          { label: 'Group Leader / TL',  x: W / 2 },
          { label: 'Quality Control',    x: W - MARGIN - 25 },
        ];
        doc.setFontSize(7.5);
        signCols.forEach(({ label, x }) => {
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(...GRAY);
          doc.text(label, x, signY, { align: 'center' });
          doc.setDrawColor(180, 180, 180);
          doc.line(x - 26, signY + 18, x + 26, signY + 18);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(160, 160, 160);
          doc.text('(                                    )', x, signY + 23, { align: 'center' });
        });
      }

      // ── Footer ────────────────────────────────────────────────
      doc.setFontSize(6);
      doc.setTextColor(170, 170, 170);
      doc.setFont('helvetica', 'normal');
      doc.text(`PT Sugity Creatives | ${mesinLabel} | ${tgl} | Periode: ${periodeLabel}`, W / 2, 203, { align: 'center' });
      doc.setDrawColor(200, 200, 200);
      doc.line(MARGIN, 200, W - MARGIN, 200);
    });
  });

  doc.save(`Laporan_Checksheet_${periodeLabel.replace(/\s+/g, '_')}.pdf`);
}
