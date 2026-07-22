/**
 * ChecksheetFillGrid — Halaman pengisian checksheet landscape
 * Route: /operator/fill/:templateId/:mesinId
 * Layout: Grid tabel dengan kolom Awal/Tengah/Akhir
 */
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { templateApi, submissionApi, mesinApi, picApi, templateSisiApi, sisiFotoApi, bnfApi , tipeJawabanApi} from '../../services/api';
import {
  RiArrowLeftLine, RiCheckLine, RiCloseLine, RiSendPlane2Line,
  RiSaveLine, RiRefreshLine, RiTimeLine, RiFilePdfLine,
  RiShieldUserLine, RiMapPin2Line, RiDeleteBinLine,
  RiBuilding4Line, RiArrowDownSLine, RiFileList3Line, RiAlertLine
} from 'react-icons/ri';
import { exportChecksheetToPDF } from '../../utils/pdfExport';
import PdfViewerModal from '../../components/ui/PdfViewerModal';
import './ChecksheetFillGrid.css';

const WAKTU = ['awal', 'tengah', 'akhir'];
const WAKTU_LABEL = { awal: 'Awal', tengah: 'Tengah', akhir: 'Akhir' };

function getShift() {
  const h = new Date().getHours();
  if (h >= 6 && h < 14) return 'A';
  if (h >= 14 && h < 22) return 'B';
  return 'C';
}

export default function ChecksheetFillGrid() {
  const { templateId, mesinId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [template, setTemplate] = useState(null);
  const [mesin, setMesin] = useState(null);
  const [existingSubs, setExistingSubs] = useState({}); // { waktu_cek: submission }
  const [answers, setAnswers] = useState({}); // { templateItemId: { awal: 'ok'|'ng'|null, ... } }
  const [beratAktualMap, setBeratAktualMap] = useState({ awal: '', tengah: '', akhir: '' });
  const [shotNumberMap, setShotNumberMap] = useState({ awal: '', tengah: '', akhir: '' });
  const [loading, setLoading] = useState(true);
  const [activeWaktu, setActiveWaktu] = useState('awal');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const [error, setError] = useState('');
  const [pdfViewerUrl, setPdfViewerUrl] = useState(null);
  const [pdfFileName, setPdfFileName] = useState('');
  const [tabWarningModal, setTabWarningModal] = useState(null); // { message: string }
  const [alertModal, setAlertModal] = useState(null);           // { title, message, icon? }
  const [confirmSubmitModal, setConfirmSubmitModal] = useState(false); // konfirmasi sebelum kirim
  const [deleteConfirmModal, setDeleteConfirmModal] = useState(null); // { message, onConfirm }

  // ── PIC Selection ─────────────────────────────────────────────────────
  const [picRole,       setPicRole]       = useState('TL');
  const [picList,       setPicList]       = useState([]);
  const [picLoading,    setPicLoading]    = useState(false);
  const [selectedPicId, setSelectedPicId] = useState('');

  // ── Sisi & Foto ───────────────────────────────────────────────────────
  const [sisiList, setSisiList] = useState([]);
  const [tipeJawabanList, setTipeJawabanList] = useState([]);   // template_item_sisi[]
  const [sisiFotos, setSisiFotos] = useState({}); // { sisi_id: foto_url }
  const [activeSideId, setActiveSideId] = useState(null);

  function handleSisiInteraction(sisiId) {
    if (activeSideId && activeSideId !== sisiId) {
      setBeratAktualMap(prev => ({ ...prev, [activeWaktu]: '' }));
    }
    setActiveSideId(sisiId);
  }

  // ── BNF State ─────────────────────────────────────────────────────────
  const [bnfModal, setBnfModal]       = useState(null);   // { sisi } | null
  const [bnfMarkers, setBnfMarkers]   = useState([]);     // [{tap_x,tap_y,jenis_temuan,keterangan}]
  const [bnfPending, setBnfPending]   = useState(null);   // pending tap position
  const [bnfKet, setBnfKet]           = useState('');
  const [bnfByWaktu, setBnfByWaktu]   = useState({});    // { waktu: BnfItem[] }
  const [savingBnf, setSavingBnf]     = useState(false);
  const [pendingNgItem, setPendingNgItem] = useState(null); // { item, itemNumber }
  const fotoImgRef = useRef(null);

  const today = new Date().toISOString().slice(0, 10);
  const shift = getShift();

  const BNF_COLORS = { A: '#EF4444', B: '#F59E0B', C: '#3B82F6', D: '#10B981', E: '#8B5CF6' };
  const BNF_JENIS  = Object.keys(BNF_COLORS);

  // ── Daftar View & Item yang di-render ────────────────────────────────
  const viewsToRender = React.useMemo(() => {
    return sisiList.length > 0
      ? [...sisiList]
      : [{ id: 'global', nama_sisi: 'Semua Sisi' }];
  }, [sisiList]);

  const renderedItems = React.useMemo(() => {
    if (!template?.template_item) return [];
    const arr = [];
    viewsToRender.forEach(view => {
      const viewItems = template.template_item.filter(item => {
        if (view.id === 'global') return true;
        return item.sisi_id === view.id || !item.sisi_id;
      });
      viewItems.forEach(item => {
        arr.push({ ...item, _viewId: view.id, _key: item.id + '_' + view.id });
      });
    });
    return arr;
  }, [template, viewsToRender]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [tmpl, subs, sisiData, tipeJawabanData] = await Promise.all([
          templateApi.detail(templateId),
          submissionApi.list({ tanggal: today, show_all: 'true' }),
          templateSisiApi.list(templateId).catch(() => []),
          tipeJawabanApi.list().catch(() => []),
        ]);
        setTemplate(tmpl);
        setSisiList(Array.isArray(sisiData) ? sisiData : []);
        setTipeJawabanList(Array.isArray(tipeJawabanData) ? tipeJawabanData : []);

        // Load foto for each sisi
        if (Array.isArray(sisiData) && sisiData.length > 0) {
          const fotoMap = {};
          await Promise.all(sisiData.map(async (s) => {
            try {
              const fotos = await sisiFotoApi.list(s.id, mesinId);
              if (fotos && fotos.length > 0) fotoMap[s.id] = fotos[0].foto_url;
            } catch (_) {}
          }));
          setSisiFotos(fotoMap);
        }

        if (mesinId && mesinId !== 'no-mesin') {
          const m = await mesinApi.list().then(list => list.find(x => x.id === mesinId));
          setMesin(m || null);
        }

        // Map existing submissions by waktu_cek
        const subMap = {};
        const filtered = (Array.isArray(subs) ? subs : []).filter(
          s => s.template_id === templateId && s.mesin_id === (mesinId !== 'no-mesin' ? mesinId : null)
        );
        for (const s of filtered) subMap[s.waktu_cek] = s;
        setExistingSubs(subMap);

        // Load existing answers + BNF from submissions
        const ansMap = {};
        const bnfMap = {};
        const newBeratMap = { awal: '', tengah: '', akhir: '' };
        const newShotMap = { awal: '', tengah: '', akhir: '' };
        for (const [waktu, sub] of Object.entries(subMap)) {
          const [detail, bnfItems] = await Promise.all([
            submissionApi.detail(sub.id),
            bnfApi.list(sub.id).catch(() => []),
          ]);
          if (detail?.submission_item) {
            detail.submission_item.forEach(item => {
              const key = item.template_item_id + '_' + (item.sisi_id || 'global');
              if (!ansMap[key]) ansMap[key] = {};
              let val = null;
              if (item.nilai_angka !== null && item.nilai_angka !== undefined) {
                val = item.nilai_angka.toString();
              } else if (item.nilai_teks !== null && item.nilai_teks !== undefined && item.nilai_teks !== '') {
                val = item.nilai_teks;
              } else {
                val = item.hasil === 'kosong' ? null : item.hasil;
              }
              ansMap[key][waktu] = val;
            });
          }
          if (detail?.berat_aktual) newBeratMap[waktu] = detail.berat_aktual.toString();
          if (detail?.shot_number) newShotMap[waktu] = detail.shot_number.toString();
          if (Array.isArray(bnfItems)) bnfMap[waktu] = bnfItems;
        }
        setAnswers(ansMap);
        setBnfByWaktu(bnfMap);
        setBeratAktualMap(newBeratMap);
        setShotNumberMap(newShotMap);

        // Set active waktu to first unfilled
        const next = WAKTU.find(w => subMap[w]?.status !== 'selesai') || 'akhir';
        setActiveWaktu(next);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [templateId, mesinId, today]);

  // Load PIC list saat picRole berubah
  useEffect(() => {
    setPicLoading(true);
    setSelectedPicId('');
    picApi.listByRole(picRole)
      .then(list => setPicList(Array.isArray(list) ? list : []))
      .catch(() => setPicList([]))
      .finally(() => setPicLoading(false));
  }, [picRole]);

  // Sync beratAktual dengan jawaban pertanyaan Perhitungan pertama
  useEffect(() => {
    const perhitunganItem = renderedItems?.find(i => {
      if (i.tipe_field !== 'angka') return false;
      try { return JSON.parse(i.opsi || '{}').kategori === 'perhitungan'; } catch(e) { return false; }
    });
    if (perhitunganItem) {
      const val = answers[perhitunganItem._key]?.[activeWaktu];
      if (val !== undefined && val !== null) {
        setBeratAktualMap(prev => ({ ...prev, [activeWaktu]: val.toString() }));
      } else {
        setBeratAktualMap(prev => ({ ...prev, [activeWaktu]: '' }));
      }
    }
  }, [answers, activeWaktu, renderedItems]);
  function handleDropdown(item, waktu, value) {
    if (waktu !== activeWaktu) return;
    if (existingSubs[waktu]?.status === 'selesai') return;
    setAnswers(prev => ({ ...prev, [item._key]: { ...prev[item._key], [waktu]: value } }));
  }

  function handleAnswerChange(item, waktu, val, itemNumber, view) {
    if (waktu !== activeWaktu) return;
    if (existingSubs[waktu]?.status === 'selesai') return;

    let isPerhitungan = false;
    try {
      if (item.opsi) {
        const parsed = JSON.parse(item.opsi);
        if (parsed.kategori === 'perhitungan') isPerhitungan = true;
      }
    } catch(e) {}

    setAnswers(prev => {
      const cur = prev[item._key]?.[waktu];
      if (cur === val) return prev; // No change
      const next = val;

      if (next === 'ng') {
        if (!isPerhitungan) {
          // PENGISIAN BIASA: Buka modal foto BNF untuk penandaan manual
          setTimeout(() => {
            const targetSisi = (view && view.id !== 'global') ? view : (sisiList[0] || { id: 'global', nama_sisi: 'Semua Sisi' });
            setBnfModal(targetSisi);
            setPendingNgItem({ ...item, itemNumber });
            setBnfKet(`Temuan NG pada No. ${itemNumber} - ${item.nama}`);
          }, 50);
        } else {
          // PERHITUNGAN: Catat BNF otomatis (tanpa foto)
          setTimeout(() => {
            const subId = existingSubs[waktu]?.id;
            if (subId) {
              const targetSisi = (view && view.id !== 'global') ? view.id : (sisiList[0]?.id || null);
              const existingBnf = (bnfByWaktu[waktu] || []).find(b => b.template_item_id === item.id && b.sisi_id === targetSisi);
              if (!existingBnf) {
                bnfApi.create({
                  submission_id: subId,
                  sisi_id: targetSisi,
                  template_item_id: item.id,
                  jenis_temuan: 'A',
                  keterangan: `Temuan NG (Perhitungan) pada No. ${itemNumber} - ${item.nama}`,
                  tap_x: null,
                  tap_y: null
                }).then(async () => {
                  const updated = await bnfApi.list(subId);
                  setBnfByWaktu(prevBnf => ({ ...prevBnf, [waktu]: updated }));
                }).catch(console.error);
              }
            }
          }, 100);
        }
      } else if ((next === null || next === 'ok') && cur === 'ng') {
        // Jika dari ng balik ke null atau ok, hapus BNF (otomatis hapus yang otomatis)
        setTimeout(() => {
          const subId = existingSubs[waktu]?.id;
          if (subId) {
            const targetSisi = (view && view.id !== 'global') ? view.id : (sisiList[0]?.id || null);
            const existingBnfs = (bnfByWaktu[waktu] || []).filter(b => b.template_item_id === item.id && b.sisi_id === targetSisi);
            if (existingBnfs.length > 0) {
              Promise.all(existingBnfs.map(b => bnfApi.remove(b.id))).then(async () => {
                const updated = await bnfApi.list(subId);
                setBnfByWaktu(prevBnf => ({ ...prevBnf, [waktu]: updated }));
              }).catch(console.error);
            }
          }
        }, 100);
      }
      
      return { ...prev, [item._key]: { ...prev[item._key], [waktu]: next } };
    });
  }

  /**
   * Cek apakah nilai angka melebihi toleransi untuk item kategori 'Perhitungan'.
   * Urutan logika:
   * 1. Parse standar item (contoh: "15.0-16.5", "20±2", ">10", "<5")
   * 2. Fallback: jika tidak ada standar, gunakan berat_std ± toleransi dari template
   */
  function checkIsAngkaNg(val, item, tmpl) {
    if (val === undefined || val === null || val === '') return false;
    const numVal = parseFloat(val);
    if (isNaN(numVal)) return false;

    // Coba parse dari standar item
    if (item.standar && item.standar !== 'TIDAK ADA' && item.standar.trim() !== '') {
      const std = item.standar.replace(/\s/g, '').replace(',', '.');
      
      // Format range: "15.0-16.5"
      const rangeMatch = std.match(/^([\d.]+)-([\d.]+)$/);
      if (rangeMatch) return numVal < parseFloat(rangeMatch[1]) || numVal > parseFloat(rangeMatch[2]);
      
      // Format plus-minus: "20±2" atau "20+/-2"
      const pmMatch = std.match(/^([\d.]+)(?:[±]|\+\/-)([\d.]+)$/);
      if (pmMatch) {
        const base = parseFloat(pmMatch[1]);
        const tol  = parseFloat(pmMatch[2]);
        return numVal < (base - tol) || numVal > (base + tol);
      }

      // Format min: ">10"
      const gtMatch = std.match(/^>([\d.]+)$/);
      if (gtMatch) return numVal <= parseFloat(gtMatch[1]);
      
      // Format max: "<10"
      const ltMatch = std.match(/^<([\d.]+)$/);
      if (ltMatch) return numVal >= parseFloat(ltMatch[1]);

      // Format angka tunggal: "20" → cocok jika tepat sama (ketat)
      const singleMatch = std.match(/^([\d.]+)$/);
      if (singleMatch) return numVal !== parseFloat(singleMatch[1]);
    }

    // Fallback: gunakan berat_std ± toleransi dari template
    if (tmpl?.berat_std != null && tmpl?.toleransi != null) {
      const bawah = parseFloat(tmpl.berat_std) - parseFloat(tmpl.toleransi);
      const atas  = parseFloat(tmpl.berat_std) + parseFloat(tmpl.toleransi);
      return numVal < bawah || numVal > atas;
    }

    return false;
  }

  /**
   * Dipanggil saat nilai angka berubah (onBlur) pada item kategori Perhitungan.
   * Jika nilai melebihi toleransi → auto buat BNF (merah).
   * Jika nilai kembali normal → hapus BNF yang sudah ada.
   * Jika submission belum ada, auto buat draft dulu.
   */
  async function checkPerhitunganBNF(item, waktu, value, view) {
    if (waktu !== activeWaktu) return;
    if (existingSubs[waktu]?.status === 'selesai') return;

    let isPerhitungan = false;
    try { isPerhitungan = JSON.parse(item.opsi || '{}').kategori === 'perhitungan'; } catch(e){}
    if (!isPerhitungan) return;

    const isNg = checkIsAngkaNg(value, item, template);

    // Pastikan ada submission draft sebelum menyimpan BNF
    let subId = existingSubs[waktu]?.id;
    if (!subId) {
      // Jangan buat submission jika tidak ada nilai sama sekali
      if (!value && value !== 0) return;
      try {
        const newSub = await submissionApi.create({
          template_id: templateId,
          mesin_id: mesinId !== 'no-mesin' ? mesinId : null,
          shift,
          waktu_cek: waktu,
          berat_std: template?.berat_std ?? null,
          toleransi: template?.toleransi ?? null,
          nama_part: template?.nama_part ?? null,
          model: template?.model ?? null,
          shot_number: shotNumberMap[waktu] ? Number(shotNumberMap[waktu]) : (template?.shot_number ?? null),
        });
        subId = newSub.id;
        setExistingSubs(prev => ({ ...prev, [waktu]: newSub }));
      } catch(e) {
        console.error('Gagal auto-create submission draft:', e);
        return;
      }
    }

    const targetSisi = (view && view.id !== 'global') ? view.id : (sisiList[0]?.id || null);
    if (isNg) {
      const existingBnf = (bnfByWaktu[waktu] || []).find(b => b.template_item_id === item.id && b.sisi_id === targetSisi);
      if (!existingBnf) {
        try {
          await bnfApi.create({
            submission_id: subId,
            sisi_id: targetSisi,
            template_item_id: item.id,
            jenis_temuan: 'A',
            keterangan: `NG Perhitungan: ${item.nama} (${value}${item.satuan ? ' ' + item.satuan : ''}) — tidak sesuai standar`,
            tap_x: null,
            tap_y: null,
          });
          const updated = await bnfApi.list(subId);
          setBnfByWaktu(prev => ({ ...prev, [waktu]: updated }));
        } catch(e) {
          console.error('Gagal simpan BNF perhitungan:', e);
        }
      }
    } else {
      // Nilai kembali normal → hapus BNF yang ada
      const targetSisi = (view && view.id !== 'global') ? view.id : (sisiList[0]?.id || null);
      const existingBnf = (bnfByWaktu[waktu] || []).find(
        b => b.template_item_id === item.id && b.sisi_id === targetSisi
      );
      if (existingBnf) {
        try {
          await bnfApi.remove(existingBnf.id);
          const updated = await bnfApi.list(subId);
          setBnfByWaktu(prev => ({ ...prev, [waktu]: updated }));
        } catch(e) {
          console.error('Gagal hapus BNF perhitungan:', e);
        }
      }
    }
  }

  async function handleCetakPDF(waktu) {
    if (!template) return;
    const sub = existingSubs[waktu];
    // Gunakan PIC tersimpan di submission, atau PIC yang sedang dipilih
    const savedPic = sub?.pic || null;
    const selectedPicObj = picList.find(p => p.id === selectedPicId) || null;
    const picForPdf = savedPic || selectedPicObj;
    try {
      const { blob, filename } = await exportChecksheetToPDF({
        template,
        mesin,
        submissions: existingSubs,
        answers,
        beratAktualMap,
        shotNumberMap,
        bnfByWaktu,
        sisiList,
        sisiFotos,
        shift,
        tanggal: today,
        departemenNama: template.departemen?.nama || user?.departemen?.nama || null,
        scNama: user?.sc?.nama || null,
      });
      const url = URL.createObjectURL(blob);
      setPdfViewerUrl(url);
      setPdfFileName(filename);
    } catch (e) {
      console.error('Gagal membuat PDF:', e);
    }
  }


  function countFilled(waktu) {
    if (!renderedItems.length) return 0;
    return renderedItems.filter(item => {
      const val = answers[item._key]?.[waktu];
      return val !== null && val !== undefined && val !== '';
    }).length;
  }

  function totalItems() {
    return renderedItems.length;
  }

  function pctFilled() {
    const total = totalItems() * WAKTU.length;
    if (!total) return 0;
    let filled = 0;
    renderedItems.forEach(item => {
      WAKTU.forEach(w => {
        const val = answers[item._key]?.[w];
        if (val !== null && val !== undefined && val !== '') filled++;
      });
    });
    return Math.round((filled / total) * 100);
  }

  // ── Judge Ring Logic ──────────────────────────────────────────────────
  function judgeStats(waktu) {
    const items = renderedItems;

    let ok = 0, ng = 0, total = items.length;
    let beratNg = false;

    items.forEach(item => {
      const val = answers[item._key]?.[waktu];

      // Baca kategori item dari opsi
      let kategori = 'input_biasa';
      try { kategori = JSON.parse(item.opsi || '{}').kategori || 'input_biasa'; } catch(e){}

      const isPerhitungan = kategori === 'perhitungan';

      if (item.tipe_field === 'angka') {
        if (isPerhitungan) {
          // Kategori PERHITUNGAN: cek apakah nilai melebihi toleransi
          const isNg = checkIsAngkaNg(val, item, template);
          if (isNg) {
            ng++;
            beratNg = true; // trigger warning ⚠️
          } else if (val != null && val !== '') {
            ok++;
          }
        } else {
          // Kategori PENGISIAN BIASA: angka hanya dihitung ok/kosong, tidak pernah NG
          if (val != null && val !== '') ok++;
        }
      } else if (item.tipe_field === 'dropdown') {
        if (val != null && val !== '') ok++;
      } else {
        // ok_ng, ada_tidak, teks, dll
        if (val === 'ok') ok++;
        else if (val === 'ng') ng++;
      }
    });

    const hasBnf = (bnfByWaktu[waktu]?.length > 0) || ng > 0;
    return { ok, ng, total, hasBnf, beratNg };
  }


  // ── BNF Handlers ─────────────────────────────────────────────────────
  function openBnfModal(sisi) {
    setBnfModal(sisi);
    setBnfMarkers([]);
    setBnfKet('');
    setBnfPending(null);
  }

  function handleImageClick(e) {
    if (!fotoImgRef.current) return;
    const rect = fotoImgRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setBnfPending({ tap_x: x, tap_y: y });
  }

  function confirmMarker() {
    setBnfMarkers(prev => [...prev, { 
      tap_x: bnfPending?.tap_x ?? null,
      tap_y: bnfPending?.tap_y ?? null,
      jenis_temuan: 'A', 
      keterangan: bnfKet,
      template_item_id: pendingNgItem?.id
    }]);
    setBnfKet('');
    setBnfPending(null);
  }

  async function saveBnf() {
    if (!bnfModal) return;
    
    let markersToSave = [...bnfMarkers];
    // If there is still unsaved text or a pending tap, automatically add it
    if (bnfKet.trim() || bnfPending) {
      markersToSave.push({
        tap_x: bnfPending?.tap_x ?? null,
        tap_y: bnfPending?.tap_y ?? null,
        jenis_temuan: 'A',
        keterangan: bnfKet,
        template_item_id: pendingNgItem?.id
      });
      setBnfKet('');
      setBnfPending(null);
    }

    if (markersToSave.length === 0) { 
      setBnfModal(null); 
      setPendingNgItem(null);
      setBnfMarkers([]);
      return; 
    }

    setSavingBnf(true);
    try {
      let subId = existingSubs[activeWaktu]?.id;
      if (!subId) {
        const newSub = await submissionApi.create({
          template_id: templateId,
          mesin_id: mesinId !== 'no-mesin' ? mesinId : null,
          shift,
          waktu_cek: activeWaktu,
          berat_aktual: beratAktualMap[activeWaktu] ? parseFloat(beratAktualMap[activeWaktu]) : null,
          berat_std: template.berat_std ?? null,
          toleransi: template.toleransi ?? null,
          nama_part: template.nama_part ?? null,
          model: template.model ?? null,
          shot_number: shotNumberMap[activeWaktu] ? Number(shotNumberMap[activeWaktu]) : (template.shot_number ?? null),
        });
        subId = newSub.id;
        setExistingSubs(prev => ({ ...prev, [activeWaktu]: newSub }));
      }

      await Promise.all(markersToSave.map(m =>
        bnfApi.create({
          submission_id: subId,
          sisi_id: bnfModal.id === 'global' ? null : bnfModal.id,
          template_item_id: m.template_item_id || null,
          jenis_temuan: m.jenis_temuan,
          keterangan: m.keterangan || null,
          tap_x: m.tap_x,
          tap_y: m.tap_y,
        })
      ));
      
      // Reload BNF list
      const updated = await bnfApi.list(subId);
      setBnfByWaktu(prev => ({ ...prev, [activeWaktu]: updated }));
      
      setBnfModal(null);
      setPendingNgItem(null);
      setBnfMarkers([]);
    } catch (e) {
      alert(e.message);
    } finally {
      setSavingBnf(false);
    }
  }

  const handleDeleteSavedBnf = async (bnfId) => {
    setDeleteConfirmModal({
      message: 'Hapus titik temuan ini?',
      onConfirm: async () => {
        setDeleteConfirmModal(null);
        try {
          await bnfApi.remove(bnfId);
          const subId = existingSubs[activeWaktu]?.id;
          if (subId) {
            const updated = await bnfApi.list(subId);
            setBnfByWaktu(prev => ({ ...prev, [activeWaktu]: updated }));
          }
        } catch (e) {
          setAlertModal({ title: 'Gagal', message: 'Gagal menghapus temuan: ' + e.message });
        }
      },
    });
  };

  async function deleteBnfItem(id) {
    setDeleteConfirmModal({
      message: 'Hapus temuan ini?',
      onConfirm: async () => {
        setDeleteConfirmModal(null);
        const subId = existingSubs[activeWaktu]?.id;
        try {
          await bnfApi.remove(id);
          if (subId) {
            const updated = await bnfApi.list(subId);
            setBnfByWaktu(prev => ({ ...prev, [activeWaktu]: updated }));
          }
        } catch (e) {
          setAlertModal({ title: 'Gagal', message: 'Gagal hapus temuan: ' + e.message });
        }
      },
    });
  }

  // ── doSave: eksekusi simpan/kirim setelah validasi & konfirmasi ────────
  async function doSave(kirim = false) {
    if (!template) return;
    setSaving(true);
    setError('');
    try {
      let subId = existingSubs[activeWaktu]?.id;
      if (!subId) {
        const newSub = await submissionApi.create({
          template_id: templateId,
          mesin_id: mesinId !== 'no-mesin' ? mesinId : null,
          shift,
          waktu_cek: activeWaktu,
          berat_aktual: beratAktualMap[activeWaktu] ? parseFloat(beratAktualMap[activeWaktu]) : null,
          berat_std: template.berat_std ?? null,
          toleransi: template.toleransi ?? null,
          nama_part: template.nama_part ?? null,
          model: template.model ?? null,
          shot_number: shotNumberMap[activeWaktu] ? Number(shotNumberMap[activeWaktu]) : (template.shot_number ?? null),
        });
        subId = newSub.id;
        setExistingSubs(prev => ({ ...prev, [activeWaktu]: newSub }));
      }

      const itemsToSave = renderedItems.map(item => {
        const val = answers[item._key]?.[activeWaktu];
        const isAngka   = item.tipe_field === 'angka';
        const isDropdown = item.tipe_field === 'dropdown' || (item.tipe_field && item.tipe_field.startsWith('custom_'));
        const isTeks    = item.tipe_field === 'teks' || item.tipe_field === 'ok_ng_catatan';
        const base = { template_item_id: item.id, sisi_id: item._viewId !== 'global' ? item._viewId : null };
        if (isAngka) {
          const angka = val !== undefined && val !== '' ? parseFloat(val) : null;
          return { ...base, hasil: angka !== null ? 'ok' : 'kosong', nilai_angka: angka };
        } else if (isDropdown || isTeks) {
          return { ...base, hasil: val ? 'ok' : 'kosong', nilai_teks: val || null };
        } else {
          const validHasil = ['ok', 'ng', 'kosong'];
          return { ...base, hasil: validHasil.includes(val) ? val : 'kosong' };
        }
      });
      await submissionApi.saveItems(subId, itemsToSave, beratAktualMap[activeWaktu] ? parseFloat(beratAktualMap[activeWaktu]) : null);

      if (kirim) {
        await submissionApi.selesai(subId, { pic_id: selectedPicId || undefined, pic_role: picRole });
        setExistingSubs(prev => ({ ...prev, [activeWaktu]: { ...prev[activeWaktu], status: 'selesai' } }));
        const next = WAKTU.find(w => w !== activeWaktu && existingSubs[w]?.status !== 'selesai');
        if (next) {
          setAlertModal({
            title: 'Berhasil Terkirim! ✅',
            icon: 'success',
            message: `Checksheet ${WAKTU_LABEL[activeWaktu]} berhasil terkirim!\nMelanjutkan ke pengisian ${WAKTU_LABEL[next]}...`,
            onClose: () => { setAlertModal(null); setActiveWaktu(next); setSelectedPicId(''); },
          });
        } else {
          setSaved(true);
          const dest = ['gl', 'tl'].includes(user?.role) ? '/supervisor' : '/operator';
          setTimeout(() => navigate(dest), 1800);
        }
      } else {
        setDraftSaved(true);
        setTimeout(() => setDraftSaved(false), 2000);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  // ── handleSave: validasi → tampilkan modal konfirmasi (kirim) atau langsung draft
  function handleSave(kirim = false) {
    if (!template) return;
    if (!kirim) { doSave(false); return; }

    const filled = countFilled(activeWaktu);
    if (filled < totalItems()) {
      setAlertModal({ title: 'Pengisian Belum Lengkap', icon: 'warning', message: `Mohon lengkapi semua isian sebelum kirim.\nBaru ${filled} dari ${totalItems()} item terisi.` });
      return;
    }
    const stats = judgeStats(activeWaktu);
    if (stats.ng > 0 && (bnfByWaktu[activeWaktu]?.length || 0) === 0) {
      setAlertModal({ title: 'BNF Wajib Dilengkapi', icon: 'warning', message: 'Terdapat isian NG. Anda wajib menandai temuan BNF pada foto sisi part terlebih dahulu sebelum kirim.' });
      return;
    }
    if (!selectedPicId) {
      setAlertModal({ title: 'PIC Belum Dipilih', icon: 'warning', message: 'Silakan pilih PIC yang bertugas sebelum kirim.' });
      return;
    }
    setConfirmSubmitModal(true);
  }


  if (saved) {
    return (
      <div className="cs-fill-success">
        <div className="success-anim">
          <RiCheckLine />
        </div>
        <div className="success-label">Checksheet Terkirim!</div>
        <div className="success-sub">Kembali ke beranda...</div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="cs-fill-loading">
        <RiRefreshLine style={{ animation: 'spin 1s linear infinite', fontSize: 28 }} />
        <span>Memuat template...</span>
      </div>
    );
  }

  if (!template) {
    return (
      <div className="cs-fill-loading">
        <p>Template tidak ditemukan.</p>
        <button onClick={() => navigate(-1)}>Kembali</button>
      </div>
    );
  }

  const items = template.template_item || [];
  const pct = pctFilled();

  // Group items by kelompok (jika ada)
  const groups = items.reduce((acc, item) => {
    const grp = item.kelompok || 'PEMERIKSAAN';
    if (!acc[grp]) acc[grp] = [];
    acc[grp].push(item);
    return acc;
  }, {});

  function handleTabChange(targetWaktu) {
    if (targetWaktu === 'tengah') {
      if (existingSubs['awal']?.status !== 'selesai') {
        setTabWarningModal({ message: 'Anda harus menyelesaikan dan mengirim data pengisian "Awal" terlebih dahulu sebelum pindah ke pengisian "Tengah".' });
        return;
      }
    } else if (targetWaktu === 'akhir') {
      if (existingSubs['awal']?.status !== 'selesai' || existingSubs['tengah']?.status !== 'selesai') {
        setTabWarningModal({ message: 'Anda harus menyelesaikan pengisian "Awal" dan "Tengah" terlebih dahulu sebelum pindah ke pengisian "Akhir".' });
        return;
      }
    }
    setActiveWaktu(targetWaktu);
  }

  return (
    <div className="cs-fill-grid-page">

      {/* ── Sticky Top Area ─────────────────────────────────────────── */}
      <div className="csfg-sticky-top" style={{ padding: '8px 16px', background: '#fff', borderBottom: '1px solid #E5E7EB', display: 'flex', flexDirection: 'column', gap: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.03)', zIndex: 99 }}>
        
        {/* Top Zone: Title & Waktu Tabs */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
          {/* Left: Back + Title */}
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <button 
              className="csfg-back" 
              onClick={() => ['gl', 'tl'].includes(user?.role) ? navigate('/supervisor') : navigate('/operator')}
              style={{ width: 36, height: 36, borderRadius: 8, border: '1px solid #E5E7EB', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#6B7280', transition: 'all 0.2s', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}
              onMouseOver={e => { e.currentTarget.style.color = '#111827'; e.currentTarget.style.borderColor = '#D1D5DB'; }}
              onMouseOut={e => { e.currentTarget.style.color = '#6B7280'; e.currentTarget.style.borderColor = '#E5E7EB'; }}
            >
              <RiArrowLeftLine size={22} />
            </button>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#111827', textTransform: 'uppercase', letterSpacing: '-0.5px' }}>
                {mesin ? `${template.nama}` : template.nama}
              </div>
              <div style={{ fontSize: 13, color: '#6B7280', marginTop: 6, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontWeight: 500 }}>
                {template.departemen?.nama && <span>{template.departemen.nama}</span>}
                {template.departemen?.nama && <span style={{ color: '#D1D5DB' }}>•</span>}
                {mesin && <span>Mesin {mesin.nama}</span>}
                {mesin && <span style={{ color: '#D1D5DB' }}>•</span>}
                <span style={{ background: '#EFF6FF', color: '#1D4ED8', padding: '2px 8px', borderRadius: 12, fontWeight: 700, fontSize: 11, border: '1px solid #BFDBFE' }}>Shift {shift}</span>
                <span>{new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              </div>
            </div>
          </div>

          {/* Right: Tabs */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
            <div style={{ fontSize: 10, fontWeight: 800, color: '#9CA3AF', letterSpacing: 0.5, textTransform: 'uppercase' }}>SEDANG MENGISI</div>
            <div style={{ display: 'flex', background: '#F3F4F6', padding: 4, borderRadius: 10, border: '1px solid #E5E7EB' }}>
              {WAKTU.map(w => {
                const sub = existingSubs[w];
                const isDone = sub?.status === 'selesai';
                const isActive = w === activeWaktu;
                return (
                  <button
                    key={w}
                    onClick={() => handleTabChange(w)}
                    style={{
                      padding: '6px 14px', border: 'none', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                      background: isActive ? '#3B82F6' : 'transparent',
                      color: isActive ? '#fff' : (isDone ? '#059669' : '#6B7280'),
                      display: 'flex', alignItems: 'center', gap: 6, transition: 'all 0.2s',
                      boxShadow: isActive ? '0 2px 4px rgba(59, 130, 246, 0.3)' : 'none'
                    }}
                  >
                    {isDone && !isActive && <RiCheckLine size={16} />}
                    {WAKTU_LABEL[w]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Zone: Cards for Part Info & ACT */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'stretch', flexWrap: 'wrap' }}>
          
          {/* Left Card: Part Info */}
          {(() => {
            const sub = existingSubs[activeWaktu] || {};
            const dpNamaPart = sub.nama_part ?? template.nama_part;
            const dpModel = sub.model ?? template.model;
            const dpBeratStd = sub.berat_std ?? template.berat_std;
            const dpToleransi = sub.toleransi ?? template.toleransi;
            const dpNoPart = sub.no_part ?? template.no_part;

            const minOk = dpBeratStd && dpToleransi ? (parseFloat(dpBeratStd) - parseFloat(dpToleransi)) : null;
            const maxOk = dpBeratStd && dpToleransi ? (parseFloat(dpBeratStd) + parseFloat(dpToleransi)) : null;

            return (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'row', gap: 24, alignItems: 'center', background: '#F9FAFB', padding: '8px 16px', borderRadius: 10, border: '1px solid #E5E7EB' }}>
                <div style={{ flexShrink: 0 }}>
                  <div style={{ fontSize: 9, fontWeight: 800, color: '#9CA3AF', letterSpacing: 0.5, marginBottom: 2 }}>IDENTITAS PART</div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#111827', textTransform: 'uppercase' }}>{dpNamaPart || '—'}</div>
                  <div style={{ fontSize: 11, color: '#6B7280', marginTop: 2, fontWeight: 500 }}>
                    {dpModel || '—'} <span style={{ color: '#D1D5DB', margin: '0 6px' }}>•</span> No. {dpNoPart || '—'}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap', borderLeft: '1px solid #E5E7EB', paddingLeft: 24 }}>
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
                    <div style={{ fontSize: 13, fontWeight: 800, color: '#059669' }}>
                      {minOk && maxOk ? `${minOk} – ${maxOk} gr` : '—'}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Right Card: ACT Input & Judge Ring */}
          <div style={{ display: 'flex', gap: 16, alignItems: 'center', background: '#F0F9FF', padding: '8px 16px', borderRadius: 10, border: '1px solid #BAE6FD' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ fontSize: 9, fontWeight: 800, color: '#0284C7', letterSpacing: 0.5, textTransform: 'uppercase' }}>
                ACTUAL — {WAKTU_LABEL[activeWaktu]}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="number"
                  style={{
                    width: 70, height: 32, borderRadius: 6, border: `2px solid ${judgeStats(activeWaktu).beratNg ? '#EF4444' : '#38BDF8'}`,
                    background: '#fff', color: '#0F172A', fontSize: 16, fontWeight: 800, textAlign: 'center', outline: 'none', transition: 'all 0.2s', boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                  }}
                  onFocus={e => !judgeStats(activeWaktu).beratNg && (e.target.style.borderColor = '#0284C7')}
                  onBlur={e => !judgeStats(activeWaktu).beratNg && (e.target.style.borderColor = '#38BDF8')}
                  value={beratAktualMap[activeWaktu] ?? ''}
                  onChange={e => {
                    const val = e.target.value;
                    setBeratAktualMap(prev => ({ ...prev, [activeWaktu]: val }));
                    const perhitunganItem = template?.template_item?.find(i => {
                      if (i.tipe_field !== 'angka') return false;
                      try { return JSON.parse(i.opsi || '{}').kategori === 'perhitungan'; } catch(e) { return false; }
                    });
                    if (perhitunganItem) {
                      setAnswers(prev => ({
                        ...prev,
                        [perhitunganItem.id]: { ...prev[perhitunganItem.id], [activeWaktu]: val }
                      }));
                    }
                  }}
                  placeholder="0"
                  disabled={existingSubs[activeWaktu]?.status === 'selesai'}
                />
                <span style={{ fontSize: 12, fontWeight: 700, color: '#64748B' }}>gr</span>
              </div>
              
              {/* Pesan status toleransi */}
              {(() => {
                const sub = existingSubs[activeWaktu] || {};
                const dpBeratStd = sub.berat_std ?? template.berat_std;
                const dpToleransi = sub.toleransi ?? template.toleransi;
                const val = beratAktualMap[activeWaktu];
                
                if (!val) return <div style={{ fontSize: 12, fontWeight: 700, color: '#94A3B8', textAlign: 'center' }}>Belum diisi</div>;
                
                const act = parseFloat(val);
                if (dpBeratStd && dpToleransi) {
                  const min = parseFloat(dpBeratStd) - parseFloat(dpToleransi);
                  const max = parseFloat(dpBeratStd) + parseFloat(dpToleransi);
                  if (act < min || act > max) {
                    return <div style={{ fontSize: 12, fontWeight: 800, color: '#EF4444', textAlign: 'center' }}>Di luar batas!</div>;
                  }
                  return <div style={{ fontSize: 12, fontWeight: 800, color: '#059669', textAlign: 'center' }}>Dalam toleransi</div>;
                }
                return null;
              })()}
            </div>

            {/* Judge Ring */}
            <div style={{ position: 'relative', width: 44, height: 44 }}>
              {(() => {
                const { ok, total, ng, hasBnf, beratNg } = judgeStats(activeWaktu);
                const filled = ok + ng;
                const radius = 18;
                const circum = 2 * Math.PI * radius;
                const okPct = total === 0 ? 0 : (ok / total) * circum;
                const ngPct = total === 0 ? 0 : (ng / total) * circum;
                
                const isNg = ng > 0 || hasBnf || beratNg;
                const isAllOk = filled === total && !isNg && total > 0;

                return (
                  <svg width="44" height="44" viewBox="0 0 44 44">
                    <g transform="rotate(-90 22 22)">
                      <circle cx="22" cy="22" r="18" fill="none" stroke="#E0F2FE" strokeWidth="4" />
                      {ngPct > 0 && (
                        <circle cx="22" cy="22" r="18" fill="none" stroke="#EF4444" strokeWidth="4"
                          strokeDasharray={`${ngPct} ${circum}`} strokeDashoffset={0} style={{ transition: 'stroke-dasharray 0.3s', strokeLinecap: 'round' }} />
                      )}
                      {okPct > 0 && (
                        <circle cx="22" cy="22" r="18" fill="none" stroke="#22C55E" strokeWidth="4"
                          strokeDasharray={`${okPct} ${circum}`} strokeDashoffset={-ngPct} style={{ transition: 'stroke-dasharray 0.3s', strokeLinecap: 'round' }} />
                      )}
                    </g>
                    <foreignObject x="0" y="0" width="44" height="44">
                      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', background: '#fff', borderRadius: '50%', border: '2px solid transparent' }}>
                        {isAllOk ? (
                          <>
                            <span style={{ fontSize: 11, fontWeight: 900, color: '#16A34A', lineHeight: 1 }}>OK</span>
                          </>
                        ) : (
                          <>
                            <span style={{ fontSize: 11, fontWeight: 900, color: isNg ? '#EF4444' : '#0F172A', lineHeight: 1 }}>{isNg ? 'NG' : 'OK'}</span>
                          </>
                        )}
                      </div>
                    </foreignObject>
                  </svg>
                );
              })()}
            </div>
          </div>
        </div>
        
        {/* Progress Bar & Shot Number */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 0, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: '#6B7280' }}>Progress</span>
            <div style={{ flex: 1, height: 6, background: '#E5E7EB', borderRadius: 3, overflow: 'hidden' }}>
              <div style={{ width: `${pct}%`, height: '100%', background: '#3B82F6', transition: 'width 0.4s ease-out', borderRadius: 3 }} />
            </div>
            <span style={{ fontSize: 11, fontWeight: 800, color: '#111827' }}>{pct}%</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#F9FAFB', padding: '4px 12px', borderRadius: 8, border: '1px solid #E5E7EB' }}>
            <span style={{ fontSize: 10, fontWeight: 800, color: '#9CA3AF' }}>SHOT NO:</span>
            <input
              type="number"
              style={{ width: 60, border: 'none', background: 'transparent', outline: 'none', fontWeight: 800, color: '#111827', fontSize: 12 }}
              placeholder="0"
              disabled={existingSubs[activeWaktu]?.status === 'selesai'}
              value={shotNumberMap[activeWaktu] ?? ''}
              onChange={e => setShotNumberMap(prev => ({ ...prev, [activeWaktu]: e.target.value }))}
            />
          </div>

          {/* PDF Button - tampil jika semua (awal, tengah, akhir) sudah selesai */}
          <div style={{ display: 'flex', gap: 6 }}>
            {(() => {
              const allDone = WAKTU.every(w => existingSubs[w]?.status === 'selesai');
              if (!allDone) return null;
              return (
                <button onClick={() => handleCetakPDF('akhir')} style={{ padding: '4px 10px', borderRadius: 6, background: '#fff', border: '1px solid #D1D5DB', fontSize: 11, fontWeight: 700, color: '#374151', display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer', transition: 'all 0.2s', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }} onMouseOver={e => { e.currentTarget.style.background = '#F9FAFB'; e.currentTarget.style.borderColor = '#9CA3AF'; }} onMouseOut={e => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#D1D5DB'; }}>
                  <RiFilePdfLine size={14} color="#EF4444" /> Cetak PDF
                </button>
              );
            })()}
          </div>
        </div>
      </div>

      {/* ── Grid Tabel per Sisi ──────────────────────────────────────── */}
      <div className="csfg-sisi-grid" style={{ zoom: 0.85, display: 'grid', gridTemplateColumns: (sisiList.length === 0 || sisiList.length === 1) ? 'minmax(500px, 1200px)' : 'repeat(auto-fit, minmax(500px, 1fr))', justifyContent: (sisiList.length === 0 || sisiList.length === 1) ? 'center' : 'stretch', gap: 20, marginTop: 4 }}>
        
        {(() => {
          const viewsToRender = sisiList.length > 0
            ? [...sisiList]
            : [{ id: 'global', nama_sisi: 'Semua Sisi' }];

          return viewsToRender.map(view => {
            const viewItems = items.filter(item => {
              if (view.id === 'global') return true; // tidak ada sisi → tampilkan semua
              // Ada sisiList: tampilkan item sisi ini + item "semua sisi" (NULL)
              return item.sisi_id === view.id || !item.sisi_id;
            }).map(item => ({ ...item, _viewId: view.id, _key: item.id + '_' + view.id }));
            if (viewItems.length === 0) return null; // safety

          const viewGroups = viewItems.reduce((acc, item) => {
            const grp = item.kelompok || 'PEMERIKSAAN';
            if (!acc[grp]) acc[grp] = [];
            acc[grp].push(item);
            return acc;
          }, {});

          return (
            <div key={view.id} className="csfg-sisi-card" onFocusCapture={() => handleSisiInteraction(view.id)} onClickCapture={() => handleSisiInteraction(view.id)} style={{ background: 'var(--surface)', borderRadius: 12, border: '1px solid var(--border)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <div style={{ padding: '12px 16px', background: 'var(--surface-2)', borderBottom: '1px solid var(--border)', fontWeight: 600, color: 'var(--text-secondary)' }}>
                {view.nama_sisi}
              </div>
              
              {/* Foto Part per Sisi */}
              {sisiFotos[view.id] && (
                <div style={{ position: 'relative', width: '100%', height: 240, background: '#111827', overflow: 'hidden' }}>
                  <img src={sisiFotos[view.id]} alt={view.nama_sisi} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  {/* Tampilkan marker temuan yang sudah disimpan */}
                  {(bnfByWaktu[activeWaktu] || []).filter(b => b.sisi_id === view.id).map(b => (
                    <div key={b.id} style={{ position: 'absolute', left: `${b.tap_x * 100}%`, top: `${b.tap_y * 100}%`, transform: 'translate(-50%, -50%)', padding: '4px 8px', borderRadius: 12, whiteSpace: 'nowrap', background: '#EF4444', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 'bold', border: '2px solid #fff', boxShadow: '0 2px 4px rgba(0,0,0,0.3)' }}>
                      {b.template_item_id ? `${(template?.template_item?.findIndex(i => i.id === b.template_item_id) ?? -1) + 1}. ${activeWaktu.charAt(0).toUpperCase() + activeWaktu.slice(1)}` : 'NG'}
                    </div>
                  ))}
                </div>
              )}

              <div className="csfg-table-wrap" style={{ border: 'none', borderRadius: 0, flex: 1 }}>
                <table className="csfg-table">
                  <thead>
                    <tr>
                      <th className="col-num" style={{ textAlign: 'center' }}>No.</th>
                      <th className="col-item">Item NG</th>
                      <th className="col-std">Standar</th>
                      {WAKTU.map(w => (
                        <th key={w} className={`col-waktu ${w === activeWaktu ? 'col-active' : ''}`}>
                          {WAKTU_LABEL[w]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Object.keys(viewGroups).length === 0 ? (
                      <tr><td colSpan={3 + WAKTU.length} style={{ textAlign: 'center', padding: 20, color: 'var(--text-muted)' }}>Tidak ada item pemeriksaan di sisi ini.</td></tr>
                    ) : (
                      Object.entries(viewGroups).map(([grpName, grpItems]) => (
                        <React.Fragment key={grpName}>
                          {Object.keys(viewGroups).length > 1 && (
                            <tr className="csfg-group-row">
                              <td colSpan={3 + WAKTU.length} className="csfg-group-label">{grpName}</td>
                            </tr>
                          )}
                          {grpItems.map((item, idx) => {
                            const isNumber = item.tipe_field === 'angka';
                            // Parse kategori per item
                            let isPerhitunganItem = false;
                            try { isPerhitunganItem = JSON.parse(item.opsi || '{}').kategori === 'perhitungan'; } catch(e){}
                            return (
                              <tr key={item._key} className="csfg-data-row">
                                <td className="col-num">{idx + 1}</td>
                                <td className="col-item">{item.nama}</td>
                                <td className="col-std">{item.standar || '—'}</td>
                                {WAKTU.map(w => {
                                  const val = answers[item._key]?.[w];
                                  const isCurrentCol = w === activeWaktu;
                                  const locked = existingSubs[w]?.status === 'selesai';

                                  // Nilai angka di luar toleransi? (Gunakan helper checkIsAngkaNg)
                                  let isAngkaNg = false;
                                  if (isNumber && isPerhitunganItem && val) {
                                    isAngkaNg = checkIsAngkaNg(val, item, template);
                                  }

                                  // ok_ng + kategori perhitungan + NG → merah
                                  const isOkNgPerhitunganNg = !isNumber && isPerhitunganItem && val === 'ng';

                                  return (
                                    <td
                                      key={w}
                                      className={`col-waktu ${isCurrentCol ? 'col-active' : 'col-inactive'}`}
                                      style={(isAngkaNg || isOkNgPerhitunganNg) ? { background: '#FEF2F2' } : {}}
                                    >
                                      {isNumber ? (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                          <input
                                            type="number"
                                            className="csfg-num-input"
                                            style={isAngkaNg ? { color: '#EF4444', borderColor: '#FCA5A5', backgroundColor: '#FEF2F2', fontWeight: 700 } : {}}
                                            disabled={!isCurrentCol || locked}
                                            value={val ?? ''}
                                            onChange={e => {
                                              if (!isCurrentCol || locked) return;
                                              setAnswers(prev => ({
                                                ...prev,
                                                [item._key]: { ...prev[item._key], [w]: e.target.value },
                                              }));
                                            }}
                                            onBlur={e => {
                                              if (isPerhitunganItem) {
                                                checkPerhitunganBNF(item, w, e.target.value, view);
                                              }
                                            }}
                                            placeholder="—"
                                          />
                                          {isPerhitunganItem && val !== undefined && val !== '' && (
                                            <div
                                              className={`csfg-check-btn ${isAngkaNg ? 'btn-ng' : 'btn-ok'} btn-readonly`}
                                              style={{ width: 28, height: 28, padding: 0, flexShrink: 0 }}
                                            >
                                              {isAngkaNg ? <RiCloseLine /> : <RiCheckLine />}
                                            </div>
                                          )}
                                        </div>
                                      ) : item.tipe_field === 'dropdown' ? (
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
                                              let opts = parsed.options || [];
                                              if (opts.length === 0 && parsed.custom_id) {
                                                const tj = tipeJawabanList.find(t => t.id === parsed.custom_id);
                                                if (tj && Array.isArray(tj.opsi)) opts = tj.opsi;
                                              }
                                              return opts.map(opt => (
                                                <option key={opt} value={opt}>{opt}</option>
                                              ));
                                            } catch(e) { return null; }
                                          })()}
                                        </select>
                                      ) : (
                                        <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
                                          <button
                                            className={`okng-btn ok-btn ${val === 'ok' ? 'selected' : ''}`}
                                            onClick={() => handleAnswerChange(item, w, val === 'ok' ? null : 'ok', idx + 1, view)}
                                            disabled={!isCurrentCol || locked}
                                            title="OK"
                                          >
                                            <RiCheckLine />
                                          </button>
                                          <button
                                            className={`okng-btn ng-btn ${val === 'ng' ? 'selected' : ''}`}
                                            onClick={() => handleAnswerChange(item, w, val === 'ng' ? null : 'ng', idx + 1, view)}
                                            disabled={!isCurrentCol || locked}
                                            title="NG"
                                          >
                                            <RiCloseLine />
                                          </button>
                                        </div>
                                      )}
                                    </td>
                                  );
                                })}
                              </tr>
                            );
                          })}
                        </React.Fragment>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* BNF Button Footer — hanya tampil untuk sisi non-global jika Pengisian Biasa ada item NG */}
              {view.id !== 'global' && existingSubs[activeWaktu]?.status !== 'selesai' && (

                <div style={{ padding: '12px 16px', borderTop: '1px solid var(--border)', background: 'var(--surface-2)', display: 'flex', justifyContent: 'flex-end' }}>
                  <button onClick={() => openBnfModal(view)} style={{ background: '#FEF2F2', color: '#EF4444', border: '1px solid #FCA5A5', padding: '6px 14px', borderRadius: 8, fontWeight: 600, display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer', transition: 'background 0.2s' }}>
                    <RiMapPin2Line /> [BNF] Tandai Temuan {view.nama_sisi}
                  </button>
                </div>
              )}
            </div>
          );
          });
        })()}
      </div>

      {/* ── Section Ringkasan Temuan NG (dibawah pengisian item & diatas PIC) ──────── */}
      <div style={{ margin: '16px 20px', padding: '16px', background: '#FFF5F5', border: '1px solid #FECACA', borderRadius: 12 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: '#DC2626', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
          <RiAlertLine size={18} /> Ringkasan Temuan NG (Awal, Tengah, Akhir)
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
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
              <div key={w} style={{ padding: 12, borderRadius: 8, background: hasNg ? '#FEF2F2' : '#F9FAFB', border: `1px solid ${hasNg ? '#FCA5A5' : '#E5E7EB'}` }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: hasNg ? '#DC2626' : '#6B7280', marginBottom: 8, textTransform: 'uppercase', display: 'flex', justifyContent: 'space-between' }}>
                  <span>Pengisian — {WAKTU_LABEL[w]}</span>
                  {hasNg && <span style={{ background: '#DC2626', color: '#fff', padding: '1px 6px', borderRadius: 10, fontSize: 10, fontWeight: 800 }}>NG</span>}
                </div>

                {!hasNg ? (
                  <div style={{ fontSize: 12, color: '#16A34A', fontWeight: 600 }}>✓ Tidak ada temuan NG</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
                    {/* Item NG from Checksheet Table */}
                    {itemNgList.length > 0 && (
                      <div>
                        <div style={{ fontWeight: 700, color: '#991B1B', fontSize: 11, marginBottom: 2 }}>[Item Checksheet NG]:</div>
                        {itemNgList.map((ing, iIdx) => (
                          <div key={iIdx} style={{ background: '#fff', padding: '6px 8px', borderRadius: 6, border: '1px solid #FECACA', marginBottom: 4 }}>
                            <span style={{ fontWeight: 700, color: '#DC2626' }}>No. {ing.itemNum} ({ing.viewName}):</span> {ing.itemName}
                            <div style={{ color: '#4B5563', fontSize: 11, marginTop: 2 }}>Nilai: <strong>{ing.value} {ing.satuan}</strong> (Std: {ing.standar || '—'})</div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Image BNF NG Findings */}
                    {bnfList.length > 0 && (
                      <div>
                        <div style={{ fontWeight: 700, color: '#991B1B', fontSize: 11, marginBottom: 2 }}>[Temuan Foto Gambar]:</div>
                        {bnfList.map((b, bIdx) => {
                          const sNama = sisiList.find(s => s.id === b.sisi_id)?.nama_sisi || 'Semua Sisi';
                          const linkedItem = items.find(i => i.id === b.template_item_id);
                          return (
                            <div key={bIdx} style={{ background: '#fff', padding: '6px 8px', borderRadius: 6, border: '1px solid #FECACA', marginBottom: 4 }}>
                              <span style={{ fontWeight: 700, color: '#DC2626' }}>[{sNama}]</span> {linkedItem ? `No. ${(items.findIndex(i => i.id === linkedItem.id) + 1)} - ${linkedItem.nama}` : ''}
                              <div style={{ color: '#1F2937', fontWeight: 600, marginTop: 2 }}>{b.keterangan || 'Penandaan NG pada gambar'}</div>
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

      {/* ── Footer Section (Meta & PIC) ──────────────── */}
      <div style={{ padding: '24px', background: '#fff', borderTop: '1px solid #E5E7EB', display: 'flex', flexDirection: 'column', gap: 24 }}>
        
        {/* Meta Info */}
        {(() => {
          // Tampilkan PIC dari submission yg sudah selesai, atau dari pilihan saat ini
          const doneSub = existingSubs[activeWaktu];
          const savedPic = doneSub?.pic; // { nama, nik } dari submission selesai
          const selectedPicObj = picList.find(p => p.id === selectedPicId);
          const picToShow = savedPic || selectedPicObj || null;

          return (
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#F3F4F6', padding: '8px 16px', borderRadius: 8 }}>
                <RiTimeLine style={{ color: '#6B7280' }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: '#374151' }}>
                  {new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                background: picToShow ? '#F0FDF4' : '#FFF7ED',
                border: `1px solid ${picToShow ? '#BBF7D0' : '#FED7AA'}`,
                padding: '8px 16px', borderRadius: 8
              }}>
                <RiShieldUserLine style={{ color: picToShow ? '#16A34A' : '#EA580C', fontSize: 15 }} />
                <span style={{ fontSize: 13, fontWeight: 500, color: picToShow ? '#15803D' : '#C2410C' }}>PIC:</span>
                {picToShow ? (
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>
                    {picToShow.nama || '—'}{picToShow.nik ? ` (${picToShow.nik})` : ''}
                    {doneSub?.pic_role && <span style={{ marginLeft: 6, fontSize: 11, background: '#DCFCE7', color: '#16A34A', padding: '1px 8px', borderRadius: 12, fontWeight: 700 }}>{doneSub.pic_role}</span>}
                    {!doneSub && picRole && <span style={{ marginLeft: 6, fontSize: 11, background: '#DBEAFE', color: '#1D4ED8', padding: '1px 8px', borderRadius: 12, fontWeight: 700 }}>{picRole}</span>}
                  </span>
                ) : (
                  <span style={{ fontSize: 13, fontWeight: 600, color: '#EA580C', fontStyle: 'italic' }}>Belum dipilih</span>
                )}
              </div>

              {template.departemen?.nama && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#F3F4F6', padding: '8px 16px', borderRadius: 8 }}>
                  <RiBuilding4Line style={{ color: '#6B7280' }} />
                  <span style={{ fontSize: 13, fontWeight: 500, color: '#6B7280' }}>Dept:</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>{template.departemen.nama}</span>
                </div>
              )}
            </div>
          );
        })()}

        {/* PIC Selector */}
        <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 12, padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ background: '#E0F2FE', padding: 6, borderRadius: 6 }}>
              <RiShieldUserLine size={18} color="#0284C7" />
            </div>
            <span style={{ fontWeight: 800, fontSize: 14, color: '#0F172A' }}>Person In Charge (PIC)</span>
            <span style={{ fontSize: 12, color: '#64748B', fontWeight: 500 }}>(Opsional)</span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'center' }}>
            {/* Role Tabs */}
            <div style={{ display: 'flex', background: '#fff', padding: 4, borderRadius: 10, border: '1px solid #E2E8F0', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
              {[{v:'TL',l:'Team Leader'},{v:'GL',l:'Group Leader'},{v:'KY',l:'Koordinator'}].map(r => {
                const isActive = picRole === r.v;
                return (
                  <button
                    key={r.v}
                    onClick={() => setPicRole(r.v)}
                    style={{
                      padding: '8px 20px', border: 'none', borderRadius: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, cursor: 'pointer', transition: 'all 0.2s',
                      background: isActive ? '#0F172A' : 'transparent',
                      color: isActive ? '#fff' : '#64748B'
                    }}
                  >
                    <span style={{ fontSize: 14, fontWeight: 800 }}>{r.v}</span>
                    <span style={{ fontSize: 10, fontWeight: isActive ? 600 : 500, opacity: isActive ? 0.9 : 0.7 }}>{r.l}</span>
                  </button>
                );
              })}
            </div>

            {/* Dropdown / Select */}
            <div style={{ flex: 1, minWidth: 250, display: 'flex', alignItems: 'center', gap: 12 }}>
              {picLoading ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#64748B', fontWeight: 500 }}>
                  <RiRefreshLine style={{ animation: 'spin 1s linear infinite' }} /> Memuat daftar PIC...
                </div>
              ) : (
                <div style={{ position: 'relative', flex: 1 }}>
                  <select
                    style={{
                      width: '100%', appearance: 'none', background: '#fff', border: '1px solid #CBD5E1', borderRadius: 10, padding: '12px 16px', paddingRight: 40, fontSize: 14, fontWeight: 600, color: '#1E293B', outline: 'none', cursor: 'pointer', boxShadow: '0 1px 2px rgba(0,0,0,0.05)', transition: 'border-color 0.2s'
                    }}
                    onFocus={e => e.target.style.borderColor = '#94A3B8'}
                    onBlur={e => e.target.style.borderColor = '#CBD5E1'}
                    value={selectedPicId}
                    onChange={e => setSelectedPicId(e.target.value)}
                  >
                    <option value="">-- Pilih {picRole} --</option>
                    {picList.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.nama}{p.nik ? ` (${p.nik})` : ''}
                        {p.departemen ? ` — ${p.departemen.nama}` : ''}
                      </option>
                    ))}
                  </select>
                  <RiArrowDownSLine size={20} color="#94A3B8" style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                </div>
              )}

              {selectedPicId && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#DCFCE7', color: '#16A34A', padding: '8px 16px', borderRadius: 8, fontWeight: 700, fontSize: 12, border: '1px solid #BBF7D0' }}>
                  <RiCheckLine size={16} /> PIC Terpilih
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {error && <div className="csfg-error-bar"><RiAlertLine style={{ verticalAlign: 'middle', marginRight: 4 }} /> {error}</div>}
      {draftSaved && (
        <div 
          className="csfg-success-bar" 
          style={{ 
            background: '#10B981', 
            color: '#fff', 
            padding: '12px 20px', 
            textAlign: 'center', 
            fontWeight: '600', 
            borderRadius: '8px', 
            margin: '10px 16px 0',
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            fontSize: '14px'
          }}
        >
          <RiCheckLine style={{ fontSize: '18px' }} /> Draft berhasil disimpan!
        </div>
      )}

      {/* ── Action Bar ──────────────────────────────────────────────── */}
      <div style={{ padding: '16px 24px', background: '#fff', borderTop: '1px solid #E5E7EB', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 -4px 12px rgba(0,0,0,0.03)' }}>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#F3F4F6', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6B7280' }}>
            <RiFileList3Line size={20} />
          </div>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#6B7280', marginBottom: 2 }}>Waktu <strong style={{ color: '#111827' }}>{WAKTU_LABEL[activeWaktu]}</strong></div>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#111827' }}>
              {countFilled(activeWaktu)} / {totalItems()} <span style={{ fontWeight: 500, color: '#6B7280' }}>Item Diisi</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            onClick={() => handleSave(false)}
            disabled={saving || existingSubs[activeWaktu]?.status === 'selesai'}
            style={{ padding: '12px 24px', borderRadius: 10, background: '#fff', border: '1px solid #D1D5DB', color: '#374151', fontSize: 14, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8, cursor: (saving || existingSubs[activeWaktu]?.status === 'selesai') ? 'not-allowed' : 'pointer', opacity: (saving || existingSubs[activeWaktu]?.status === 'selesai') ? 0.5 : 1, transition: 'all 0.2s', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}
            onMouseOver={e => !e.currentTarget.disabled && (e.currentTarget.style.background = '#F9FAFB')}
            onMouseOut={e => !e.currentTarget.disabled && (e.currentTarget.style.background = '#fff')}
          >
            {saving ? <RiRefreshLine style={{ animation: 'spin 1s linear infinite' }} /> : <RiSaveLine size={18} />}
            Simpan Draft
          </button>
          
          <button
            onClick={() => handleSave(true)}
            disabled={saving || existingSubs[activeWaktu]?.status === 'selesai'}
            style={{ padding: '12px 28px', borderRadius: 10, background: '#2563EB', border: '1px solid #1D4ED8', color: '#fff', fontSize: 14, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8, cursor: (saving || existingSubs[activeWaktu]?.status === 'selesai') ? 'not-allowed' : 'pointer', opacity: (saving || existingSubs[activeWaktu]?.status === 'selesai') ? 0.5 : 1, transition: 'all 0.2s', boxShadow: '0 2px 4px rgba(37,99,235,0.2)' }}
            onMouseOver={e => !e.currentTarget.disabled && (e.currentTarget.style.background = '#1D4ED8')}
            onMouseOut={e => !e.currentTarget.disabled && (e.currentTarget.style.background = '#2563EB')}
          >
            {saving ? <RiRefreshLine style={{ animation: 'spin 1s linear infinite' }} /> : <RiSendPlane2Line size={18} />}
            Kirim {WAKTU_LABEL[activeWaktu]}
          </button>
        </div>
      </div>

      {/* ── BNF Modal ──────────────────────────────────────────────── */}
      {bnfModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#fff', width: '100%', maxWidth: 700, borderRadius: 12, display: 'flex', flexDirection: 'column', maxHeight: '90vh', overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #E5E7EB', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 16, color: '#111827' }}>Tandai Temuan - {bnfModal.nama_sisi}</h3>
              <button onClick={() => setBnfModal(null)} style={{ background: 'none', border: 'none', fontSize: 24, cursor: 'pointer', color: '#6B7280' }}>&times;</button>
            </div>
            <div style={{ padding: 20, overflowY: 'auto' }}>
              {sisiFotos[bnfModal.id] ? (
                <div style={{ position: 'relative', width: '100%', background: '#111827', borderRadius: 8, overflow: 'hidden' }} onClick={handleImageClick}>
                  <img ref={fotoImgRef} src={sisiFotos[bnfModal.id]} alt="Part" style={{ width: '100%', display: 'block', cursor: 'crosshair' }} />
                  
                  {/* Pending Marker */}
                  {bnfPending && (
                    <div style={{ position: 'absolute', left: `${bnfPending.tap_x * 100}%`, top: `${bnfPending.tap_y * 100}%`, transform: 'translate(-50%, -50%)', padding: '4px 8px', borderRadius: 12, whiteSpace: 'nowrap', background: '#3B82F6', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 'bold', border: '2px solid #fff', boxShadow: '0 2px 4px rgba(0,0,0,0.5)', zIndex: 10 }}>
                      Baru
                    </div>
                  )}

                  {/* Pending Markers in List (not yet saved) */}
                  {bnfMarkers.filter(m => m.tap_x !== null).map((m, idx) => (
                    <div key={`new-${idx}`} style={{ position: 'absolute', left: `${m.tap_x * 100}%`, top: `${m.tap_y * 100}%`, transform: 'translate(-50%, -50%)', padding: '4px 8px', borderRadius: 12, whiteSpace: 'nowrap', background: '#F59E0B', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 'bold', border: '2px solid #fff', boxShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>
                      {m.template_item_id ? `${(template?.template_item?.findIndex(it => it.id === m.template_item_id) ?? -1) + 1}. ${activeWaktu.charAt(0).toUpperCase() + activeWaktu.slice(1)}` : 'NG'}
                    </div>
                  ))}
                  
                  {/* Existing Markers (Saved in DB) */}
                  {(bnfByWaktu[activeWaktu] || []).filter(b => b.sisi_id === (bnfModal.id === 'global' ? null : bnfModal.id) && b.tap_x !== null).map(m => (
                    <div key={m.id} style={{ position: 'absolute', left: `${m.tap_x * 100}%`, top: `${m.tap_y * 100}%`, transform: 'translate(-50%, -50%)', padding: '4px 8px', borderRadius: 12, whiteSpace: 'nowrap', background: '#DC2626', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 'bold', border: '2px solid #fff', boxShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>
                      {m.template_item_id ? `${(template?.template_item?.findIndex(it => it.id === m.template_item_id) ?? -1) + 1}. ${activeWaktu.charAt(0).toUpperCase() + activeWaktu.slice(1)}` : 'NG'}
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ padding: 40, textAlign: 'center', background: '#F3F4F6', borderRadius: 8, color: '#6B7280' }}>
                  Tidak ada foto referensi untuk sisi ini.
                </div>
              )}

              {/* Form Input BNF */}
              <div style={{ marginTop: 20, padding: 16, background: '#F9FAFB', borderRadius: 8, border: '1px solid #E5E7EB' }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: '#374151' }}>Tambah Catatan Temuan</div>
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#4B5563', marginBottom: 6 }}>Keterangan (opsional)</label>
                  <textarea className="form-control" rows={2} value={bnfKet} onChange={e => setBnfKet(e.target.value)} placeholder="Misal: Goresan panjang di gate..." style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid #D1D5DB' }} />
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button onClick={() => { setBnfKet(''); setPendingNgItem(null); }} style={{ padding: '6px 16px', borderRadius: 6, border: '1px solid #D1D5DB', background: '#fff', color: '#4B5563', fontWeight: 600, cursor: 'pointer' }}>Batal</button>
                  <button onClick={confirmMarker} style={{ padding: '6px 16px', borderRadius: 6, border: 'none', background: '#3B82F6', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>+ Tambahkan ke List</button>
                </div>
              </div>

              {/* List Markers in Modal */}
              <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
                {bnfMarkers.length > 0 && (
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: '#374151' }}>Titik yang akan disimpan:</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {bnfMarkers.map((m, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 12px', background: '#F3F4F6', borderRadius: 6 }}>
                          <div style={{ padding: '4px 8px', borderRadius: 12, whiteSpace: 'nowrap', background: '#EF4444', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 'bold' }}>
                            {m.template_item_id ? `${(template?.template_item?.findIndex(it => it.id === m.template_item_id) ?? -1) + 1}. ${activeWaktu.charAt(0).toUpperCase() + activeWaktu.slice(1)}` : 'NG'}
                          </div>
                          <div style={{ flex: 1, fontSize: 13, color: '#111827' }}>
                            {m.keterangan || <span style={{ color: '#9CA3AF', fontStyle: 'italic' }}>Tanpa keterangan</span>}
                          </div>
                          <button onClick={() => setBnfMarkers(prev => prev.filter((_, idx) => idx !== i))} style={{ background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer', fontSize: 16 }}><RiDeleteBinLine /></button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Saved BNF Markers */}
                {(bnfByWaktu[activeWaktu] || []).filter(b => b.sisi_id === (bnfModal.id === 'global' ? null : bnfModal.id)).length > 0 && (
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: '#374151' }}>Titik yang sudah disimpan:</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {(bnfByWaktu[activeWaktu] || []).filter(b => b.sisi_id === (bnfModal.id === 'global' ? null : bnfModal.id)).map((m) => (
                        <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 12px', background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: 6 }}>
                          <div style={{ padding: '4px 8px', borderRadius: 12, whiteSpace: 'nowrap', background: '#DC2626', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 'bold' }}>
                            {m.template_item_id ? `${(template?.template_item?.findIndex(it => it.id === m.template_item_id) ?? -1) + 1}. ${activeWaktu.charAt(0).toUpperCase() + activeWaktu.slice(1)}` : 'NG'}
                          </div>
                          <div style={{ flex: 1, fontSize: 13, color: '#111827' }}>
                            {m.keterangan || <span style={{ color: '#9CA3AF', fontStyle: 'italic' }}>Tanpa keterangan</span>}
                          </div>
                          <button onClick={() => deleteBnfItem(m.id)} style={{ background: 'none', border: 'none', color: '#DC2626', cursor: 'pointer', fontSize: 16 }} title="Hapus Temuan">
                            <RiDeleteBinLine />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div style={{ padding: '16px 20px', borderTop: '1px solid #E5E7EB', display: 'flex', justifyContent: 'flex-end', gap: 12, background: '#F9FAFB' }}>
              <button type="button" onClick={() => { setBnfModal(null); setPendingNgItem(null); }} style={{ padding: '8px 16px', borderRadius: 6, border: '1px solid #D1D5DB', background: '#fff', color: '#4B5563', fontWeight: 600, cursor: 'pointer' }}>Tutup</button>
              {bnfMarkers.length > 0 && (
                <button 
                  onClick={saveBnf} 
                  disabled={savingBnf} 
                  style={{ 
                    padding: '8px 16px', 
                    borderRadius: 6, 
                    border: 'none', 
                    background: '#10B981', 
                    color: '#fff', 
                    fontWeight: 600, 
                    cursor: 'pointer', 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: 6 
                  }}
                >
                  {savingBnf ? <RiRefreshLine style={{ animation: 'spin 1s linear infinite' }} /> : <RiSaveLine />}
                  Simpan {bnfMarkers.length + (bnfKet.trim() ? 1 : 0)} Temuan Baru
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {/* ── PDF Viewer Modal ── */}
      {pdfViewerUrl && (
        <PdfViewerModal
          pdfUrl={pdfViewerUrl}
          fileName={pdfFileName}
          onClose={() => {
            URL.revokeObjectURL(pdfViewerUrl);
            setPdfViewerUrl(null);
          }}
        />
      )}

      {/* ── Tab Warning Modal ── */}
      {tabWarningModal && (
        <div className="logout-modal-overlay" onClick={() => setTabWarningModal(null)}>
          <div className="logout-modal" onClick={e => e.stopPropagation()}>
            <div style={{ textAlign: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 36 }}>⚠️</span>
            </div>
            <h3>Pengisian Belum Selesai</h3>
            <p>{tabWarningModal.message}</p>
            <div className="logout-modal-actions">
              <button className="btn-confirm-logout" onClick={() => setTabWarningModal(null)}>Mengerti</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Alert Modal (pengganti alert()) ── */}
      {alertModal && (
        <div className="logout-modal-overlay" onClick={() => { alertModal.onClose?.(); setAlertModal(null); }}>
          <div className="logout-modal" onClick={e => e.stopPropagation()}>
            <div style={{ textAlign: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 36 }}>
                {alertModal.icon === 'success' ? '✅' : alertModal.icon === 'warning' ? '⚠️' : 'ℹ️'}
              </span>
            </div>
            <h3 style={{ margin: '0 0 8px', color: '#111827', textAlign: 'center' }}>{alertModal.title}</h3>
            <p style={{ color: '#6B7280', textAlign: 'center', whiteSpace: 'pre-line', marginBottom: 20 }}>{alertModal.message}</p>
            <div className="logout-modal-actions">
              <button className="btn-confirm-logout" onClick={() => { alertModal.onClose?.(); setAlertModal(null); }}>Mengerti</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Konfirmasi Submit Checksheet ── */}
      {confirmSubmitModal && (
        <div className="logout-modal-overlay" onClick={() => setConfirmSubmitModal(false)}>
          <div className="logout-modal" onClick={e => e.stopPropagation()}>
            <div style={{ textAlign: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 36 }}>📤</span>
            </div>
            <h3 style={{ margin: '0 0 8px', color: '#111827', textAlign: 'center' }}>Kirim Checksheet {WAKTU_LABEL[activeWaktu]}?</h3>
            <p style={{ color: '#6B7280', textAlign: 'center', marginBottom: 20 }}>
              Data yang sudah dikirim tidak dapat diubah lagi.<br />Pastikan semua isian sudah benar sebelum melanjutkan.
            </p>
            <div className="logout-modal-actions">
              <button
                className="btn-cancel-logout"
                onClick={() => setConfirmSubmitModal(false)}
              >
                Batal
              </button>
              <button
                className="btn-confirm-logout"
                onClick={() => {
                  setConfirmSubmitModal(false);
                  // Jalankan save sebenarnya (tanpa validasi ulang)
                  doSave(true);
                }}
              >
                Ya, Kirim
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Confirm Modal (pengganti window.confirm()) ── */}
      {deleteConfirmModal && (
        <div className="logout-modal-overlay" onClick={() => setDeleteConfirmModal(null)}>
          <div className="logout-modal" onClick={e => e.stopPropagation()}>
            <div style={{ textAlign: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 36 }}>🗑️</span>
            </div>
            <h3 style={{ margin: '0 0 8px', color: '#111827', textAlign: 'center' }}>Konfirmasi Hapus</h3>
            <p style={{ color: '#6B7280', textAlign: 'center', marginBottom: 20 }}>{deleteConfirmModal.message}</p>
            <div className="logout-modal-actions">
              <button className="btn-cancel-logout" onClick={() => setDeleteConfirmModal(null)}>Batal</button>
              <button className="btn-confirm-logout" style={{ background: '#EF4444', borderColor: '#DC2626' }} onClick={deleteConfirmModal.onConfirm}>Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
