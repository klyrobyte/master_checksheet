/**
 * TemplateBuilderPage — Buat / Edit template checksheet
 *
 * Mendukung tipe pengisian:
 *  - awal_tengah_akhir  → grid tabel, kolom Awal | Tengah | Akhir (Resin, dsb.)
 *  - harian             → satu kolom per hari
 *  - shift_ab           → dua kolom Shift A | Shift B
 *  - custom             → kolom custom bebas
 */
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { usePageActions } from '../../context/PageActionsContext';
import { useAuth } from '../../context/AuthContext';
import { templateApi, departemenApi, templateSisiApi, mesinApi, mesinTemplateApi, sisiFotoApi, tipeJawabanApi, areaApi } from '../../services/api';
import {
  RiDraggable, RiCloseLine, RiAddLine, RiCheckLine,
  RiSettings3Line, RiRefreshLine, RiArrowUpSLine, RiArrowDownSLine,
  RiInformationLine, RiToolsLine, RiTimeLine, RiFileList3Line, RiRepeatLine, RiArrowRightLine
} from 'react-icons/ri';
import { getAllKategori, renderCustomIcon } from '../../utils/kategoriUtils';
import './TemplateBuilderPage.css';
import masterPartsRaw from '../../assets/json/master_parts.json';

const partsTableData = masterPartsRaw.find(d => d.type === 'table');
const MASTER_PARTS = partsTableData ? partsTableData.data : [];



// ── Kategori / Tipe Checksheet akan menggunakan getAllKategori() dari utilitas


// ── Tipe Field per Baris Item ───────────────────────────────────────────
const TIPE_FIELD = [
  { id: 'ok_ng',    label: 'OK / NG',         desc: 'Pilih OK atau NG',        color: '#3B82F6' },
  { id: 'angka',    label: 'Angka',            desc: 'Input nilai numerik',     color: '#8B5CF6' },
  { id: 'teks',     label: 'Teks',             desc: 'Input teks/catatan bebas', color: '#F59E0B' },
  { id: 'ada_tidak',label: 'Ada / Tidak Ada',  desc: 'Pilih Ada atau Tidak Ada', color: '#10B981' },
];

function newItem(kelompok = '') {
  return {
    _uid: 'tmp_' + Date.now() + '_' + Math.random().toString(36).slice(2),
    nama: '',
    standar: 'TIDAK ADA',
    tipe_field: 'ok_ng',
    satuan: '',
    kelompok,
    sisi_uid: '',
    aktif: true,
    kategori: 'input_biasa',
  };
}

export default function TemplateBuilderPage() {
  const { id } = useParams(); // edit mode jika ada id
  const navigate = useNavigate();
  const { registerActions, clearActions } = usePageActions();
  const { user } = useAuth();
  const handleSaveRef = useRef(null); // always points to latest handleSave
  const createdTmplIdRef = useRef(null); // track newly created ID to prevent double save

  // ── State ──────────────────────────────────────────────────────────────
  const [step, setStep] = useState(id ? 2 : 1); // 1=pilih tipe, 2=builder
  const [depts, setDepts] = useState([]);
  const [areaList, setAreaList] = useState([]);       // area berdasarkan departemen
  const [selectedAreaId, setSelectedAreaId] = useState('');
  const [mesinList, setMesinList] = useState([]);      // mesin sesuai departemen
  const [selectedMesinIds, setSelectedMesinIds] = useState(new Set()); // id mesin yg diassign
  const [loadingMesin, setLoadingMesin] = useState(false);
  const [isMesinDropdownOpen, setIsMesinDropdownOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!!id);
  const [sisiList, setSisiList] = useState(id ? [] : [
    { _uid: 'default_kiri', nama_sisi: 'Sisi Kiri', urutan: 0 },
    { _uid: 'default_kanan', nama_sisi: 'Sisi Kanan', urutan: 1 },
  ]); // Array of { _uid, id?, nama_sisi, urutan }

  const [form, setForm] = useState({
    departemen_id: '',
    tipe_pengisian: 'produksi',
    shift: '',
    deskripsi: '',
    nama_part: '',
    no_part: '',
    model: '',
    shot_number: '',
    berat_std: '',
    toleransi: '',
    // untuk tipe custom:
    custom_kolom: ['Awal', 'Tengah', 'Akhir'],
  });

  const [items, setItems] = useState([]);  // template_item[]
  const [draggedGlobalIdx, setDraggedGlobalIdx] = useState(null);
  const [kelompokList, setKelompokList] = useState(['PEMERIKSAAN UTAMA']);
  const [tipeJawabanList, setTipeJawabanList] = useState([]); // grup section
  const [deletedItemIds, setDeletedItemIds] = useState([]);
  const [deletedSisiIds, setDeletedSisiIds] = useState([]);

  // ── Load data ──────────────────────────────────────────────────────────
  useEffect(() => {
    const scFilter = user?.role !== 'admin' ? user?.sc_id : undefined;
    departemenApi.list(scFilter)
      .then(d => {
        const list = Array.isArray(d) ? d : [];
        setDepts(list);
        if (!id && user?.role !== 'admin' && user?.departemen_id) {
          setForm(f => ({ ...f, departemen_id: user.departemen_id }));
        }
      })
      .catch(() => {});
    tipeJawabanApi.list()
      .then(d => setTipeJawabanList(Array.isArray(d) ? d : []))
      .catch(() => {});

    if (id) {
      Promise.all([
        templateApi.detail(id),
        templateSisiApi.list(id),
        mesinTemplateApi.listByTemplate(id),   // ← load existing mesin assignments
      ])
        .then(async ([tmpl, sisiRes, mtRes]) => {
          setForm(f => ({
            ...f,
            departemen_id: tmpl.departemen_id || '',
            tipe_pengisian: getAllKategori().find(k => k.isBuiltin ? (k.tipe_db_arr || []).includes(tmpl.tipe_pengisian) : k.id === tmpl.tipe_pengisian)?.id || tmpl.tipe_pengisian || 'produksi',
            shift: tmpl.shift || '',
            deskripsi: tmpl.deskripsi || '',
            nama_part: tmpl.nama_part || '',
            no_part: tmpl.no_part || '',
            model: tmpl.model || '',
            shot_number: tmpl.shot_number || '',
            berat_std: tmpl.berat_std || '',
            toleransi: tmpl.toleransi || '',
            custom_kolom: tmpl.custom_kolom || ['Awal', 'Tengah', 'Akhir'],
          }));

          // Set existing machine assignments
          const existingIds = (Array.isArray(mtRes) ? mtRes : []).map(r => r.mesin_id);
          setSelectedMesinIds(new Set(existingIds));

          // Load existing photos
          const fotoMap = {};
          if (existingIds.length > 0) {
            const sampleMesinId = existingIds[0];
            await Promise.all(sisiRes.map(async (s) => {
              try {
                const fotos = await sisiFotoApi.list(s.id, sampleMesinId);
                if (fotos && fotos.length > 0) fotoMap[s.id] = fotos[0].foto_url;
              } catch (_) {}
            }));
          }

          setSisiList(sisiRes.map(s => ({ 
            ...s, 
            _uid: s.id, 
            existing_foto_url: fotoMap[s.id] || null 
          })));

          const loadedItems = (tmpl.template_item || []).map(it => {
            let parsedOpsi = {};
            try { parsedOpsi = JSON.parse(it.opsi || '{}'); } catch(e) {}
            // Restore tipe_field: ada_tidak stays as-is, real custom gets 'custom_<id>'
            let restoredTipe = it.tipe_field;
            if (parsedOpsi.custom_id && parsedOpsi.custom_id !== 'ada_tidak') {
              restoredTipe = `custom_${parsedOpsi.custom_id}`;
            } else if (parsedOpsi.custom_id === 'ada_tidak') {
              restoredTipe = 'ada_tidak';
            }
            return {
              ...it,
              _uid: it.id,
              sisi_uid: it.sisi_id || '',
              kategori: parsedOpsi.kategori || 'input_biasa',
              kelompok: parsedOpsi.kelompok || 'PEMERIKSAAN UTAMA',
              tipe_field: restoredTipe,
            };
          });
          setItems(loadedItems);
          // Extract kelompok dari items
          const groups = [...new Set(loadedItems.map(i => i.kelompok || 'PEMERIKSAAN UTAMA'))];
          if (groups.length) setKelompokList(groups);
        })
        .catch(e => setError(e.message))
        .finally(() => setLoading(false));
    }
  }, [id]);

  // ── Load mesin when departemen_id changes ────────────────────────────
  useEffect(() => {
    if (!form.departemen_id) { setMesinList([]); return; }
    setLoadingMesin(true);
    const params = { departemen_id: form.departemen_id };
    if (selectedAreaId) params.area_id = selectedAreaId;
    
    mesinApi.list(params)
      .then(d => setMesinList(Array.isArray(d) ? d : []))
      .catch(() => setMesinList([]))
      .finally(() => setLoadingMesin(false));
  }, [form.departemen_id, selectedAreaId]);

  // ── Toggle machine selection ─────────────────────────────────────────
  function toggleMesin(mesinId) {
    setSelectedMesinIds(prev => {
      const next = new Set(prev);
      if (next.has(mesinId)) next.delete(mesinId);
      else next.add(mesinId);
      return next;
    });
  }

  // ── Load Area berdasarkan Departemen yang dipilih ──────────────────────
  useEffect(() => {
    if (!form.departemen_id) { setAreaList([]); setSelectedAreaId(''); return; }
    areaApi.list(form.departemen_id)
      .then(d => setAreaList(Array.isArray(d) ? d : []))
      .catch(() => setAreaList([]));
  }, [form.departemen_id]);

  // ── Auto-detect Area untuk Edit Template ───────────────────────────────
  useEffect(() => {
    if (id && selectedAreaId === '' && mesinList.length > 0 && selectedMesinIds.size > 0) {
      const assigned = mesinList.filter(m => selectedMesinIds.has(m.id));
      if (assigned.length > 0) {
        const firstArea = assigned[0].area_id;
        const allSameArea = assigned.every(m => m.area_id === firstArea);
        if (allSameArea && firstArea) {
          setSelectedAreaId(firstArea);
        }
      }
    }
  }, [id, mesinList, selectedMesinIds, selectedAreaId]);

  // ── Register topbar actions ────────────────────────────────────────────
  useEffect(() => {
    if (step < 2) { clearActions(); return; }
    registerActions(
      <>
        <button className="btn-preview-action" onClick={() => alert('Preview: tampilan operator akan muncul disini')}>
          Preview
        </button>
        <button className="btn-save-action" onClick={() => handleSaveRef.current?.()} disabled={saving}>
          {saving
            ? <><RiRefreshLine style={{ animation: 'spin 1s linear infinite' }} /> Menyimpan...</>
            : <><RiCheckLine /> Simpan Template</>}
        </button>
      </>
    );
    return () => clearActions();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, saving]);

  // ── Item CRUD ──────────────────────────────────────────────────────────
  function addItem(kelompok) {
    setItems(prev => [...prev, newItem(kelompok)]);
  }

  function updateItem(uid, field, val) {
    setItems(prev => prev.map(it => it._uid === uid ? { ...it, [field]: val } : it));
  }

  function handleItemTipeChange(uid, newTipe) {
    setItems(prev => prev.map(item => {
      if (item._uid !== uid) return item;
      const autoKategori = newTipe === 'angka' ? 'perhitungan' : 'input_biasa';
      return { ...item, tipe_field: newTipe, kategori: autoKategori };
    }));
  }

  function removeItem(uid) {
    const item = items.find(it => it._uid === uid);
    if (item && item.id) setDeletedItemIds(prev => [...prev, item.id]);
    setItems(prev => prev.filter(it => it._uid !== uid));
  }

  // ── Sisi CRUD ────────────────────────────────────────────────────────
  function addSisi() {
    setSisiList(prev => [...prev, { _uid: 'sisi_' + Date.now() + Math.random().toString(36).substring(7), nama_sisi: '', urutan: prev.length }]);
  }
  function updateSisi(uid, val) {
    setSisiList(prev => prev.map(s => s._uid === uid ? { ...s, nama_sisi: val } : s));
  }
  function updateSisiFoto(uid, file) {
    setSisiList(prev => prev.map(s => s._uid === uid ? { ...s, foto_file: file } : s));
  }
  function removeSisi(uid) {
    const sisi = sisiList.find(s => s._uid === uid);
    if (sisi && sisi.id) setDeletedSisiIds(prev => [...prev, sisi.id]);
    setSisiList(prev => prev.filter(s => s._uid !== uid));
    // also update items to null if they used this sisi
    setItems(prev => prev.map(it => it.sisi_uid === uid ? { ...it, sisi_uid: '' } : it));
  }

  const handleDragStart = (e, globalIdx) => {
    setDraggedGlobalIdx(globalIdx);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', globalIdx);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e, targetGlobalIdx, targetKelompok) => {
    e.preventDefault();
    if (draggedGlobalIdx === null) return;
    const newItems = [...items];
    const draggedItem = newItems[draggedGlobalIdx];
    
    // update kelompok if dragged into different group
    draggedItem.kelompok = targetKelompok;

    newItems.splice(draggedGlobalIdx, 1);
    newItems.splice(targetGlobalIdx, 0, draggedItem);
    
    setItems(newItems);
    setDraggedGlobalIdx(null);
  };

  function addKelompok() {
    const name = prompt('Nama kelompok/section:');
    if (!name?.trim()) return;
    setKelompokList(prev => [...prev, name.trim().toUpperCase()]);
    addItem(name.trim().toUpperCase());
  }

  function loadSampleATA() {
    setKelompokList(['VISUAL CHECK', 'DIMENSI']);
    setItems([
      { ...newItem('VISUAL CHECK'), nama: 'SHORT SHOT', tipe_field: 'ok_ng' },
      { ...newItem('VISUAL CHECK'), nama: 'FLASHING / BURRY', tipe_field: 'ok_ng' },
      { ...newItem('VISUAL CHECK'), nama: 'SILVER', tipe_field: 'ok_ng' },
      { ...newItem('VISUAL CHECK'), nama: 'GORES / SCRATCH', tipe_field: 'ok_ng' },
      { ...newItem('DIMENSI'), nama: 'BERAT AKTUAL', tipe_field: 'angka', satuan: 'gr', standar: 'Sesuai Toleransi' },
    ]);
    setForm(f => ({ ...f, tipe_pengisian: 'produksi' }));
  }

  function showError(msg) {
    setError(msg);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ── Save ───────────────────────────────────────────────────────────────
  useEffect(() => {
    handleSaveRef.current = handleSave;
  });

  async function handleSave() {
    const selectedKatLabel = getAllKategori().find(k => k.id === form.tipe_pengisian)?.label || 'Template';
    if (!form.departemen_id) return showError('Pilih departemen terlebih dahulu');
    if (items.length === 0) return showError('Tambahkan minimal 1 item');
    setError('');
    setSaving(true);

    const metadata = {
      departemen_id: form.departemen_id,
      nama: selectedKatLabel,
      deskripsi: form.deskripsi || null,
      shift: form.shift || null,
      tipe_pengisian: form.tipe_pengisian,
      nama_part: form.nama_part || null,
      no_part: form.no_part || null,
      model: form.model || null,
      shot_number: form.shot_number ? Number(form.shot_number) : null,
      berat_std: form.berat_std ? Number(form.berat_std) : null,
      toleransi: form.toleransi ? Number(form.toleransi) : null,
      custom_kolom: form.custom_kolom, // Selalu kirim custom_kolom saja, jika backend butuh.
    };

    try {
      // ── 1. Create or get template ID ───────────────────────────────────
      let tmplId = id || createdTmplIdRef.current;
      if (!tmplId) {
        const tRes = await templateApi.create({ ...metadata, items: [] });
        tmplId = tRes.id;
        createdTmplIdRef.current = tmplId;
      }

      // ── 2. Bulk-assign mesin (non-blocking, tidak menghentikan save) ────
      try {
        await mesinTemplateApi.bulkAssign(tmplId, Array.from(selectedMesinIds));
      } catch (mesinErr) {
        console.warn('[handleSave] bulk-assign mesin gagal (diabaikan):', mesinErr.message);
      }

      // ── 3. Sync sisi (kiri/kanan dll) ─────────────────────────────────
      const sisiMapping = {}; // _uid → real DB id
      for (const s of sisiList) {
        if (s.id && s.nama_sisi) {
          await templateSisiApi.update(s.id, { nama_sisi: s.nama_sisi });
          sisiMapping[s._uid] = s.id;
        } else if (!s.id && s.nama_sisi) {
          const sRes = await templateSisiApi.create({ template_id: tmplId, nama_sisi: s.nama_sisi });
          sisiMapping[s._uid] = sRes.id;
        }
      }
      for (const sId of deletedSisiIds) {
        try { await templateSisiApi.remove(sId); } catch(_) {}
      }

      // ── Upload foto per sisi jika ada foto_file ────────────────────────
      const assignedMesinArr = Array.from(selectedMesinIds);
      const targetMesinIds = assignedMesinArr.length > 0
        ? assignedMesinArr
        : (mesinList.length > 0 ? [mesinList[0].id] : []);

      for (const s of sisiList) {
        const realSisiId = sisiMapping[s._uid];
        if (s.foto_file && realSisiId) {
          try {
            if (targetMesinIds.length > 0) {
              for (const mId of targetMesinIds) {
                const formData = new FormData();
                formData.append('foto', s.foto_file);
                formData.append('template_item_sisi_id', realSisiId);
                formData.append('mesin_id', mId);
                await sisiFotoApi.upload(formData);
              }
            } else {
              const formData = new FormData();
              formData.append('foto', s.foto_file);
              formData.append('template_item_sisi_id', realSisiId);
              await sisiFotoApi.upload(formData);
            }
          } catch (uploadErr) {
            console.error('[handleSave] Gagal upload foto sisi:', uploadErr);
          }
        }
      }

      // ── 4. Build items payload ─────────────────────────────────────────
      const itemsToSave = items.map((it, idx) => {
        let realSisiId = null;
        if (it.sisi_uid) {
          realSisiId = sisiMapping[it.sisi_uid] ?? it.sisi_uid ?? null;
        }

        const isCustomDropdown = it.tipe_field && it.tipe_field.startsWith('custom_') && it.tipe_field !== 'custom_ada_tidak';
        const isAdaTidak = it.tipe_field === 'ada_tidak' || it.tipe_field === 'custom_ada_tidak';
        const resolvedTipeField = isCustomDropdown || isAdaTidak ? 'dropdown' : (it.tipe_field || 'ok_ng');

        let dropdownOpsi = [];
        if (isCustomDropdown) {
          const tjId = it.tipe_field.replace('custom_', '');
          const tj = tipeJawabanList.find(t => t.id === tjId);
          dropdownOpsi = tj && Array.isArray(tj.opsi) ? tj.opsi : [];
        } else if (isAdaTidak) {
          dropdownOpsi = ['Ada', 'Tidak Ada'];
        }

        const opsiJson = JSON.stringify({
          kategori: it.kategori || 'input_biasa',
          kelompok: it.kelompok || 'PEMERIKSAAN UTAMA',
          ...(isCustomDropdown || isAdaTidak ? {
            custom_id: isAdaTidak ? 'ada_tidak' : it.tipe_field.replace('custom_', ''),
            opsi: dropdownOpsi,
          } : {}),
        });

        return {
          id: it.id || undefined,
          nama: it.nama,
          tipe_field: resolvedTipeField,
          standar: it.standar || 'TIDAK ADA',
          satuan: it.satuan || null,
          sisi_id: realSisiId,
          opsi: opsiJson,
          urutan: idx + 1,
        };
      });

      // ── 5. Satu PUT: update metadata + items sekaligus ─────────────────
      console.log('[handleSave] Mengirim items ke backend:', itemsToSave.length, itemsToSave);
      await templateApi.update(tmplId, { ...metadata, items: itemsToSave });
      console.log('[handleSave] Berhasil! Navigating...');

      // Langsung keluar dari halaman tanpa alert
      navigate('/master-checksheet');

    } catch (err) {
      console.error('[handleSave] error:', err);
      setError(err.message || 'Gagal menyimpan template.');
    } finally {
      setSaving(false);
    }
  };


  // ── RENDER ──────────────────────────────────────────────────────────────


  // ── Step 1: Pilih Kategori Checksheet ──────────────────────────────────
  if (step === 1) {
    return (
      <div className="page-wrap tb-page">
        <h2 className="page-title">Pilih Kategori Checksheet</h2>
        <p className="page-subtitle" style={{ marginBottom: 24 }}>
          Pilih jenis/kategori checksheet yang sesuai dengan kebutuhan operasional.
        </p>

        <div className="tb-tipe-grid">
          {getAllKategori().map(t => (
            <div
              key={t.id}
              className={`tb-tipe-card ${form.tipe_pengisian === t.id ? 'selected' : ''}`}
              style={form.tipe_pengisian === t.id ? { borderColor: t.color, background: t.bg } : {}}
              onClick={() => setForm(f => ({ ...f, tipe_pengisian: t.id }))}
            >
              <div className="tb-tipe-icon" style={{ color: t.color, background: t.bg }}>{renderCustomIcon(t.iconStr, t.icon)}</div>
              <div className="tb-tipe-content">
                <div className="tb-tipe-label" style={form.tipe_pengisian === t.id ? { color: t.color } : {}}>{t.label}</div>
                <div className="tb-tipe-desc">{t.desc}</div>
              </div>
              <div className="tb-tipe-check" style={{ background: t.color, opacity: form.tipe_pengisian === t.id ? 1 : 0 }}>
                <RiCheckLine />
              </div>
            </div>
          ))}
        </div>



        <div className="tb-step-actions">
          <button className="tb-btn-cancel-premium" onClick={() => navigate('/master-checksheet')}>Batalkan</button>
          <button className="tb-btn-next-premium" onClick={() => setStep(2)}>
            Lanjut ke Builder <RiArrowRightLine style={{ fontSize: 18 }} />
          </button>
        </div>
      </div>
    );
  }


  // ── Step 2: Builder ─────────────────────────────────────────────────────
  if (loading) {
    return <div className="page-wrap">Memuat data...</div>;
  }

  const selectedKat = getAllKategori().find(k => k.id === form.tipe_pengisian) || getAllKategori()[0];
  const tipeDb = selectedKat.tipe_db;

  let previewKolom = [];
  if (tipeDb === 'awal_tengah_akhir') previewKolom = ['Awal', 'Tengah', 'Akhir'];
  else if (tipeDb === 'harian') previewKolom = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  else if (tipeDb === 'shift_ab') previewKolom = ['Shift A', 'Shift B'];
  else previewKolom = form.custom_kolom || [];

  return (
    <div className="page-wrap tb-page">
      {error && <div className="error-box">{error}</div>}

      <div className="tb-section">
        <div className="tb-section-header">
          <div className="tb-section-title">INFORMASI DASAR</div>
          {!id && (
            <button className="tb-change-tipe" onClick={() => setStep(1)}>
              <RiSettings3Line /> Ganti Tipe: {getAllKategori().find(t => t.id === form.tipe_pengisian)?.label}
            </button>
          )}
        </div>

        <div className="tb-info-grid">
          <div className="form-group">
            <label className="form-label">NAMA TEMPLATE</label>
            <div className="form-control" style={{ background: 'var(--surface-2)', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', fontWeight: 600 }}>
              {getAllKategori().find(t => t.id === form.tipe_pengisian)?.label || 'Template'}
            </div>
          </div>

          {/* Departemen */}
          <div className="form-group">
            <label className="form-label">DEPARTEMEN <span style={{ color: 'red' }}>*</span></label>
            <select
              className="form-control"
              value={form.departemen_id}
              onChange={e => {
                setForm(f => ({ ...f, departemen_id: e.target.value }));
                setSelectedAreaId(''); // reset area when dept changes
              }}
              disabled={user?.role !== 'admin'}
            >
              <option value="">-- Pilih Departemen --</option>
              {depts.map(d => (
                <option key={d.id} value={d.id}>{d.nama} ({d.sc?.kode})</option>
              ))}
            </select>
          </div>

          {/* Area / Factory — muncul dinamis setelah Departemen dipilih */}
          {form.departemen_id && (
            <div className="form-group">
              <label className="form-label">FACTORY / AREA</label>
              <select
                className="form-control"
                value={selectedAreaId}
                onChange={e => setSelectedAreaId(e.target.value)}
                disabled={areaList.length === 0}
              >
                <option value="">-- Semua Area --</option>
                {areaList.map(a => (
                  <option key={a.id} value={a.id}>{a.nama}</option>
                ))}
              </select>
              {areaList.length === 0 && (
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                  Tidak ada factory/area di departemen ini.
                </div>
              )}
            </div>
          )}

          {/* Shift */}
          <div className="form-group">
            <label className="form-label">BERLAKU SHIFT <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 'normal' }}>(Bisa pilih lebih dari 1)</span></label>
            <div style={{ display: 'flex', gap: 16, marginTop: 6 }}>
              {['A', 'B'].map(s => {
                const currentShifts = (form.shift || '').split(',').map(x => x.trim()).filter(Boolean);
                const isChecked = currentShifts.includes(s);
                return (
                  <label key={s} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 14, fontWeight: 500 }}>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={e => {
                        let arr = (form.shift || '').split(',').map(x => x.trim()).filter(Boolean);
                        if (e.target.checked) { if (!arr.includes(s)) arr.push(s); }
                        else { arr = arr.filter(x => x !== s); }
                        setForm(f => ({ ...f, shift: arr.sort().join(',') }));
                      }}
                      style={{ width: 16, height: 16, accentColor: 'var(--accent)' }}
                    />
                    Shift {s}
                  </label>
                );
              })}
            </div>
            {!form.shift && (
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Jika tidak dipilih, template berlaku untuk semua shift.</div>
            )}
          </div>

          {/* Mesin Dropdown (Multi-select) */}
          <div className="form-group tb-col-span2" style={{ position: 'relative' }}>
            <label className="form-label">MESIN <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 'normal' }}>(Bisa pilih lebih dari 1)</span></label>
            <div 
              className="form-control" 
              style={{ minHeight: 38, display: 'flex', flexWrap: 'wrap', gap: 6, padding: '4px 8px', cursor: 'pointer', alignItems: 'center' }}
              onClick={() => {
                if (!form.departemen_id) alert('Pilih departemen terlebih dahulu');
                else if (!loadingMesin) setIsMesinDropdownOpen(!isMesinDropdownOpen);
              }}
            >
              {!form.departemen_id ? (
                <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>-- Pilih Departemen Dulu --</span>
              ) : loadingMesin ? (
                <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Memuat mesin...</span>
              ) : selectedMesinIds.size === 0 ? (
                <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>-- Pilih Mesin --</span>
              ) : (
                mesinList.filter(m => selectedMesinIds.has(m.id)).map(m => (
                  <span key={m.id} style={{ background: 'var(--accent-light)', color: 'var(--accent)', padding: '2px 8px', borderRadius: 12, fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                    {m.nama}
                    <RiCloseLine onClick={(e) => { e.stopPropagation(); toggleMesin(m.id); }} style={{ cursor: 'pointer', fontSize: 14 }}/>
                  </span>
                ))
              )}
            </div>
            
            {/* Dropdown Menu */}
            {isMesinDropdownOpen && (
              <>
                <div style={{ position: 'fixed', inset: 0, zIndex: 9 }} onClick={() => setIsMesinDropdownOpen(false)} />
                <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, boxShadow: 'var(--shadow-md)', zIndex: 10, maxHeight: 220, overflowY: 'auto', marginTop: 4 }}>
                  {mesinList.length === 0 ? (
                    <div style={{ padding: 12, fontSize: 13, color: 'var(--text-muted)', textAlign: 'center' }}>Tidak ada mesin terdaftar di departemen ini</div>
                  ) : (
                    mesinList.map(m => (
                      <label key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', cursor: 'pointer', borderBottom: '1px solid var(--surface-2)', transition: 'background 0.1s', background: selectedMesinIds.has(m.id) ? 'var(--surface-2)' : 'transparent' }}>
                        <input type="checkbox" checked={selectedMesinIds.has(m.id)} onChange={() => toggleMesin(m.id)} style={{ width: 16, height: 16, accentColor: 'var(--accent)' }} />
                        <span style={{ fontSize: 13, fontWeight: selectedMesinIds.has(m.id) ? 600 : 400 }}>
                          {m.nama} <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>({m.kode})</span>
                        </span>
                      </label>
                    ))
                  )}
                </div>
              </>
            )}
          </div>

          {/* Deskripsi */}
          <div className="form-group tb-col-span2">
            <label className="form-label">DESKRIPSI (opsional)</label>
            <input
              className="form-control"
              placeholder="Keterangan singkat tentang template ini"
              value={form.deskripsi}
              onChange={e => setForm(f => ({ ...f, deskripsi: e.target.value }))}
            />
          </div>
        </div>

        {/* ── Info Mesin / Part (khusus tipe Resin/ATA) ──────────── */}
        {(tipeDb === 'awal_tengah_akhir' || tipeDb === 'shift_ab' || tipeDb === 'shift_ab / custom') && (
          <>
            <div className="tb-subsection-label">
              <RiInformationLine /> Data Mesin & Part (ditampilkan di header form operator)
            </div>
            <div className="tb-info-grid">
              <div className="form-group">
                <label className="form-label">NAMA PART</label>
                <select 
                  className="form-control"
                  value={form.nama_part}
                  onChange={e => {
                    const selectedName = e.target.value;
                    const selectedPart = MASTER_PARTS.find(p => p.part_name === selectedName);
                    setForm(f => ({ 
                      ...f, 
                      nama_part: selectedName,
                      model: selectedPart ? (selectedPart.model || '') : ''
                    }));
                  }}
                >
                  <option value="">-- Pilih Part --</option>
                  {MASTER_PARTS.map(p => (
                    <option key={p.id} value={p.part_name}>{p.part_name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">NO. PART</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Contoh: 84131-K0Z-T01"
                  value={form.no_part || ''}
                  onChange={e => setForm(f => ({ ...f, no_part: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">TOLERANSI ± (gr)</label>
                <input className="form-control" type="number" placeholder="140"
                  value={form.toleransi}
                  onChange={e => setForm(f => ({ ...f, toleransi: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">SHOT NUMBER</label>
                <input className="form-control" type="number" placeholder="1"
                  value={form.shot_number}
                  onChange={e => setForm(f => ({ ...f, shot_number: e.target.value }))} />
              </div>
              <div className="form-group tb-col-span2">
                <label className="form-label">MODEL</label>
                <input className="form-control" placeholder="Akan terisi otomatis"
                  value={form.model}
                  disabled
                  onChange={e => setForm(f => ({ ...f, model: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">BERAT STD (gr)</label>
                <input className="form-control" type="number" placeholder="Contoh: 1400"
                  value={form.berat_std}
                  onChange={e => setForm(f => ({ ...f, berat_std: e.target.value }))} />
              </div>
            </div>
          </>
        )}
      </div>

      {/* ── KONFIGURASI SISI ────────────────────────────────────────── */}
      <div className="tb-section">
        <div className="tb-section-header">
          <div className="tb-section-title">KONFIGURASI SISI</div>
          <button className="tb-btn-add-section" onClick={addSisi}>
            <RiAddLine /> Tambah Sisi
          </button>
        </div>
        {sisiList.length > 0 && (
          <div className="tb-sisi-list" style={{ marginTop: 12, padding: '0 20px 20px' }}>
            {sisiList.map((s, idx) => (
              <div key={s._uid} className="tb-sisi-row" style={{ display: 'flex', gap: 16, marginBottom: 12, alignItems: 'center', padding: '12px 16px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8 }}>
                <div style={{ width: 28, height: 28, flexShrink: 0, borderRadius: '50%', background: 'var(--surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', fontWeight: 700, fontSize: 13, border: '1px solid var(--border)' }}>{idx + 1}</div>
                <select
                  className="form-control"
                  style={{ flex: 1, maxWidth: 300 }}
                  value={s.nama_sisi}
                  onChange={e => updateSisi(s._uid, e.target.value)}
                >
                  <option value="">-- Pilih Sisi --</option>
                  <option value="Semua Sisi">Semua Sisi</option>
                  <option value="Sisi Kanan">Sisi Kanan</option>
                  <option value="Sisi Kiri">Sisi Kiri</option>
                  <option value="Satu Sisi">Satu Sisi</option>
                </select>
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Foto Part (opsional):</span>
                  {s.existing_foto_url && !s.foto_file ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--surface-2)', padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border)', flex: 1 }}>
                      <img src={s.existing_foto_url} alt="Sisi" style={{ height: 32, width: 32, borderRadius: 4, objectFit: 'cover' }} />
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>Tersimpan</span>
                      <label style={{ cursor: 'pointer', fontSize: 11, color: 'var(--primary)', textDecoration: 'underline', marginLeft: 8 }}>
                        Ganti Foto
                        <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => updateSisiFoto(s._uid, e.target.files[0])} />
                      </label>
                    </div>
                  ) : (
                    <input
                      type="file"
                      accept="image/*"
                      style={{ fontSize: 12, width: '100%', cursor: 'pointer' }}
                      onChange={e => updateSisiFoto(s._uid, e.target.files[0])}
                    />
                  )}
                </div>
                <button className="tb-btn-delete" onClick={() => removeSisi(s._uid)} title="Hapus" style={{ color: 'var(--text-danger)', border: 'none', background: 'transparent', cursor: 'pointer', padding: 8 }}>
                  <RiCloseLine size={20} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── ITEM CHECKSHEET ─────────────────────────────────────────── */}
      <div className="tb-section">
        <div className="tb-section-header">
          <div className="tb-section-title">
            ITEM CHECKSHEET
            <span className="tb-count-badge">{items.length} item</span>
          </div>
          <button className="tb-btn-add-section" onClick={addKelompok}>
            <RiAddLine /> Tambah Section
          </button>
        </div>

        {/* Kolom headers preview */}
        <div className="tb-kolom-preview">
          <span className="tb-kolom-preview-label">Kolom pengisian:</span>
          {previewKolom.map(k => (
            <span key={k} className="tb-kolom-pill-sm">{k}</span>
          ))}
        </div>

        {/* Items grouped by kelompok */}
        {kelompokList.map(grp => {
          const grpItems = items.filter(it => (it.kelompok || 'PEMERIKSAAN UTAMA') === grp);
          return (
            <div key={grp} className="tb-group">
              <div className="tb-group-header">
                <span className="tb-group-label">{grp}</span>
                <span className="tb-group-count">{grpItems.length} item</span>
                <button className="tb-btn-add-item" onClick={() => addItem(grp)}>
                  <RiAddLine /> Tambah Item
                </button>
              </div>

              {grpItems.length === 0 && (
                <div className="tb-empty-group">
                  Belum ada item di section ini. Klik "Tambah Item".
                </div>
              )}

              {/* Table header for items */}
              {grpItems.length > 0 && (
                <div className="tb-items-table">
                  <div className="tb-items-thead">
                    <div className="tb-th-drag" />
                    <div className="tb-th-no" style={{ textAlign: 'center' }}>No.</div>
                    <div className="tb-th-nama">Nama Item</div>
                    <div className="tb-th-tipe">Tipe Jawaban</div>
                    <div className="tb-th-kategori">Kategori</div>
                    <div className="tb-th-standar">Standar</div>
                    <div className="tb-th-sisi">Sisi</div>
                    <div className="tb-th-del" />
                  </div>

                  {grpItems.map((item, grpIdx) => {
                    const globalIdx = items.findIndex(i => i._uid === item._uid);
                    return (
                      <div 
                        key={item._uid} 
                        className={`tb-item-row ${draggedGlobalIdx === globalIdx ? 'dragging' : ''}`}
                        draggable
                        onDragStart={(e) => handleDragStart(e, globalIdx)}
                        onDragOver={handleDragOver}
                        onDrop={(e) => handleDrop(e, globalIdx, grp)}
                      >
                        <div className="tb-td-drag" style={{ cursor: 'grab', color: 'var(--text-muted)', fontSize: 18, display: 'flex', alignItems: 'center' }}><RiDraggable /></div>
                        <div className="tb-td-no">{grpIdx + 1}</div>
                        <div className="tb-td-nama">
                          <input
                            className="form-control"
                            placeholder="Nama item (misal: SHORT-SHOT)"
                            value={item.nama}
                            style={{ textTransform: 'uppercase' }}
                            onChange={e => updateItem(item._uid, 'nama', e.target.value.toUpperCase())}
                          />
                        </div>
                        <div className="tb-td-tipe">
                          <select
                            className="form-control"
                            value={item.tipe_field}
                            onChange={e => handleItemTipeChange(item._uid, e.target.value)}
                          >
                            {TIPE_FIELD.map(tf => (
                              <option key={tf.id} value={tf.id}>{tf.label}</option>
                            ))}
                            {tipeJawabanList.length > 0 && <optgroup label="Tipe Dropdown Custom">
                              {tipeJawabanList.map(tj => (
                                <option key={tj.id} value={`custom_${tj.id}`}>{tj.nama} (Custom)</option>
                              ))}
                            </optgroup>}
                          </select>
                        </div>
                        <div className="tb-td-kategori">
                          <select
                            className="form-control"
                            value={item.kategori || 'input_biasa'}
                            onChange={e => updateItem(item._uid, 'kategori', e.target.value)}
                          >
                            <option value="input_biasa">Pengisian Biasa</option>
                            <option value="perhitungan">Perhitungan</option>
                          </select>
                        </div>
                        <div className="tb-td-standar">
                          <input
                            className="form-control"
                            placeholder="TIDAK ADA"
                            value={item.standar}
                            style={{ textTransform: 'uppercase' }}
                            onChange={e => updateItem(item._uid, 'standar', e.target.value.toUpperCase())}
                          />
                        </div>
                        <div className="tb-td-sisi">
                          <select
                            className="form-control"
                            value={item.sisi_uid || ''}
                            onChange={e => updateItem(item._uid, 'sisi_uid', e.target.value)}
                          >
                            <option value="">-- Semua Sisi --</option>
                            {sisiList.map(s => (
                              <option key={s._uid} value={s._uid}>{s.nama_sisi || '(Tanpa Nama)'}</option>
                            ))}
                          </select>
                        </div>
                        <div className="tb-td-del">
                          <button className="tb-remove-btn" onClick={() => removeItem(item._uid)} title="Hapus Item">
                            <RiCloseLine />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {/* Quick add jika belum ada kelompok */}
        {items.length === 0 && kelompokList.length === 0 && (
          <div className="tb-empty" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
            <p>Klik <strong>Tambah Section</strong> untuk mulai menambahkan item.</p>
            {tipeDb === 'awal_tengah_akhir' && (
              <button 
                className="btn-next" 
                onClick={loadSampleATA}
                style={{ background: '#10B981', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 600 }}
              >
                Muat Contoh Awal-Tengah-Akhir
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── LIVE PREVIEW ─────────────────────────────────────────────── */}
      <div className="tb-section">
        <div className="tb-section-header">
          <div className="tb-section-title">PREVIEW TAMPILAN OPERATOR</div>
        </div>
        <div className="tb-preview-info">
          Begini tampilan yang akan dilihat operator saat mengisi checksheet:
        </div>

        <div className="tb-preview-table-wrap">
          {/* Header Part Info */}
          {form.nama_part && (
            <div className="tb-prev-part-header">
              <div className="tb-prev-part-title">{form.nama_part}</div>
              <div className="tb-prev-part-sub">
                {form.model && `Model: ${form.model}`}
                {form.shot_number && ` · Shot Number: ${form.shot_number}`}
                {form.toleransi && ` · Toleransi: ±${form.toleransi} gr`}
              </div>
            </div>
          )}
          {(() => {
            const viewSisi = sisiList.length > 0
              ? sisiList
              : [{ _uid: 'global', nama_sisi: 'Semua Sisi' }];

            return viewSisi.map(view => {
              const isGlobal = view._uid === 'global';
              const sisiItems = isGlobal
                ? items // tidak ada sisi → tampilkan semua
                : items.filter(it => it.sisi_uid === view._uid || !it.sisi_uid);
              // item dengan sisi_uid = '' atau kosong dianggap "semua sisi" → muncul di setiap sisi
              
              if (sisiItems.length === 0) return null; // Hide empty sisi in preview

              // Group by kelompok
              const viewGroups = sisiItems.reduce((acc, item) => {
                const grp = item.kelompok || 'PEMERIKSAAN UTAMA';
                if (!acc[grp]) acc[grp] = [];
                acc[grp].push(item);
                return acc;
              }, {});

              return (
                <div key={view._uid} style={{ marginBottom: 24, border: '1px solid #E5E7EB', borderRadius: 8, overflow: 'hidden', background: '#fff' }}>
                  <div style={{ padding: '10px 16px', background: '#F9FAFB', borderBottom: '1px solid #E5E7EB', fontWeight: 600, color: '#374151', display: 'flex', justifyContent: 'space-between' }}>
                    <span>{view.nama_sisi}</span>
                  </div>
                  <table className="tb-preview-table" style={{ border: 'none', margin: 0 }}>
                    <thead>
                      <tr>
                        <th className="tb-th-no-prev" style={{ borderTop: 'none' }}>NO.</th>
                        <th className="tb-th-item-prev" style={{ borderTop: 'none' }}>Item NG</th>
                        <th className="tb-th-std-prev" style={{ borderTop: 'none' }}>Standar</th>
                        {previewKolom.map(k => (
                          <th key={k} className="tb-th-waktu-prev" style={{ borderTop: 'none' }}>{k}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {Object.keys(viewGroups).length === 0 ? (
                        <tr>
                          <td colSpan={3 + previewKolom.length} style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>
                            Tambahkan item untuk melihat preview
                          </td>
                        </tr>
                      ) : (
                        Object.entries(viewGroups).map(([grpName, grpItems]) => (
                          <React.Fragment key={grpName}>
                            {Object.keys(viewGroups).length > 1 && (
                              <tr style={{ background: '#F9FAFB' }}>
                                <td colSpan={3 + previewKolom.length} style={{ padding: '8px 16px', fontSize: 11, fontWeight: 800, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                  {grpName}
                                </td>
                              </tr>
                            )}
                            {grpItems.map((item, idx) => {
                              // Check kategori for red text hint
                              let isPerhitungan = false;
                              try { if (item.kategori === 'perhitungan') isPerhitungan = true; } catch(e){}
                              
                              return (
                                <tr key={item._uid}>
                                  <td className="tb-td-no-prev">{idx + 1}</td>
                                  <td className="tb-td-item-prev">
                                    {item.nama || `Item ${idx + 1}`}
                                    {isPerhitungan && item.tipe_field === 'ok_ng' && (
                                      <span style={{ display: 'inline-block', marginLeft: 8, fontSize: 10, background: '#FEF2F2', color: '#EF4444', padding: '2px 6px', borderRadius: 4 }}>Perhitungan</span>
                                    )}
                                  </td>
                                  <td className="tb-td-std-prev">{item.standar || '—'}</td>
                                  {previewKolom.map((k, colIdx) => {
                                    const isCurrentCol = colIdx === 0; // Simulate first column as active
                                    return (
                                      <td key={k} className={`tb-td-cell-prev ${isCurrentCol ? 'col-active-sim' : 'col-inactive-sim'}`} style={{ textAlign: 'center', background: isCurrentCol ? '#EFF6FF' : '#FAFAFA', padding: '8px', border: '1px solid #E5E7EB' }}>
                                        {item.tipe_field === 'ok_ng' && (
                                          <button
                                            style={{
                                              width: 34, height: 34, margin: '0 auto', borderRadius: 8,
                                              border: isCurrentCol ? (isPerhitungan ? '2px solid #F87171' : '2px solid #E5E7EB') : '2px solid #E5E7EB',
                                              background: isCurrentCol ? (isPerhitungan ? '#FEF2F2' : '#fff') : '#fff',
                                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                                              color: isCurrentCol && isPerhitungan ? '#DC2626' : '#9CA3AF',
                                              opacity: isCurrentCol ? 1 : 0.5,
                                              cursor: isCurrentCol ? 'pointer' : 'not-allowed'
                                            }}
                                            title={isPerhitungan ? 'Perhitungan: Otomatis Merah' : 'Biasa: Buka Modal BNF'}
                                          >
                                            {isCurrentCol && isPerhitungan ? <RiCloseLine style={{fontSize: 18}} /> : <RiCheckLine style={{fontSize: 18, opacity: 0.3}} />}
                                          </button>
                                        )}
                                        {item.tipe_field === 'ada_tidak' && (
                                          <button
                                            style={{
                                              width: 34, height: 34, margin: '0 auto', borderRadius: 8,
                                              border: '2px solid #E5E7EB', background: '#fff',
                                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                                              opacity: isCurrentCol ? 1 : 0.5
                                            }}
                                          >
                                            <RiCheckLine style={{fontSize: 18, opacity: 0.3}} />
                                          </button>
                                        )}
                                        {item.tipe_field === 'angka' && (
                                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                                            <input
                                              style={{
                                                width: 60, height: 30, textAlign: 'center', border: '1.5px solid #E5E7EB',
                                                borderRadius: 6, fontSize: 12, fontWeight: 600, background: isCurrentCol ? '#fff' : '#F9FAFB',
                                                opacity: isCurrentCol ? 1 : 0.5
                                              }}
                                              placeholder="—"
                                              disabled={!isCurrentCol}
                                            />
                                            {item.satuan && <span style={{fontSize: 11, color: '#6B7280'}}>{item.satuan}</span>}
                                          </div>
                                        )}
                                        {item.tipe_field?.startsWith('custom_') && (
                                          <select style={{ width: '80%', padding: '4px', fontSize: 11, opacity: isCurrentCol ? 1 : 0.5 }} disabled={!isCurrentCol}>
                                            <option>-- Pilih --</option>
                                          </select>
                                        )}
                                        {item.tipe_field === 'teks' && (
                                          <div className="prev-teks-box" style={{ opacity: isCurrentCol ? 1 : 0.5 }}>...</div>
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
              );
            });
          })()}
        </div>
      </div>

      {/* ── Bottom Footer ─────────────────────────────────────────────── */}
      <div className="tb-footer-actions">
        <button className="btn-cancel" onClick={() => navigate('/master-checksheet')}>Batal</button>
        {!id && (
          <button className="btn-back" onClick={() => setStep(1)}>
            ← Kembali
          </button>
        )}
        <button className="btn-save" onClick={() => handleSaveRef.current?.()} disabled={saving}>
          {saving
            ? <><RiRefreshLine style={{ animation: 'spin 1s linear infinite' }} /> Menyimpan...</>
            : <><RiCheckLine /> {id ? 'Update Template' : 'Simpan Template'}</>}
        </button>
      </div>
    </div>
  );
}
