# PROMPT REVISI MASTER CHECKSHEET
> Kerjakan secara bertahap sesuai urutan Tahap. Setiap tahap adalah satu sesi kerja mandiri.
> Stack: React + Vite, React Router, CSS Variables, Node.js backend, MySQL

---

## TAHAP 1 — Database & API: Kolom Baru (no_part, act per waktu, shot_number per waktu, shift multi-select)

### Konteks
Program ini adalah aplikasi Master Checksheet untuk PT Sugity Creatives. Backend menggunakan Node.js dengan MySQL. File SQL schema ada di `migrations/`. Frontend di `src/`.

Pada tabel `submission` di database, `shot_number` dan `berat_aktual` (yang dipakai sebagai nilai ACT) sudah ada tetapi hanya satu nilai per submission. Setiap submission sudah unik per `waktu_cek` (awal/tengah/akhir), jadi nilai ACT dan Shot Number yang berbeda per waktu sudah ter-handle secara natural karena masing-masing waktu memiliki row submission sendiri. **Tidak ada perubahan schema submission.**

Yang perlu ditambahkan:
1. Kolom `no_part` pada tabel `template` (VARCHAR 100, nullable)
2. Kolom `shift` pada tabel `template` diubah dari `ENUM('A','B','C')` menjadi `VARCHAR(10)` agar bisa menyimpan multi-value seperti `'A,B'` atau `'A'` atau `'B'`

### Yang harus dikerjakan

**A. Buat migration file baru: `migrations/002_no_part_shift_multiselect.sql`**

```sql
USE master_checksheet_v2;

-- 1. Tambah kolom no_part pada tabel template
ALTER TABLE template
  ADD COLUMN no_part VARCHAR(100) DEFAULT NULL AFTER nama_part;

-- 2. Ubah kolom shift pada template dari ENUM menjadi VARCHAR untuk multi-value
ALTER TABLE template
  MODIFY COLUMN shift VARCHAR(10) DEFAULT NULL;
-- Catatan: nilai lama 'A', 'B', 'C' tetap valid. 'C' tidak akan dipakai lagi di UI.
```

**B. Update backend API handler untuk template**

Cari file backend yang menangani `GET /template/:id` dan `POST/PUT /template`. Pastikan:
- `no_part` ikut di-return pada GET detail dan list
- `no_part` bisa di-save pada POST/PUT
- `shift` bisa menerima dan menyimpan string multi-value seperti `'A,B'`

Cari file-file backend di `server/` atau `api/` atau folder yang berisi route handler Express/Fastify. Periksa dulu strukturnya sebelum edit.

**C. Update `src/services/api.js`**

Tidak perlu perubahan khusus karena `templateApi.create` dan `templateApi.update` sudah pass object form secara generic. Pastikan `no_part` tidak di-strip di client-side.

---

## TAHAP 2 — Template Builder: Informasi Dasar & Konfigurasi Sisi

### File yang diedit: `src/pages/master-checksheet/TemplateBuilderPage.jsx`

### Perubahan yang harus dilakukan:

**A. Tambah field `no_part` di Informasi Dasar**

Di section form Informasi Dasar (step 2), setelah field `nama_part`, tambahkan:
```jsx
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
```
Juga tambahkan `no_part: ''` di initial state `form` dan isi saat edit mode dari `tmpl.no_part || ''`.

**B. Ubah field "Berlaku Shift" dari single select menjadi multi-checkbox**

Ganti `<select>` untuk shift dengan dua checkbox Shift A dan Shift B:

```jsx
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
```

**C. Ubah Konfigurasi Sisi: wajib, default 2 sisi, hilangkan "Opsional"**

1. Ubah label `'KONFIGURASI SISI (Opsional)'` → `'KONFIGURASI SISI'`
2. Ubah initial state `sisiList` dari `[]` menjadi default 2 sisi saat mode **tambah baru** (bukan edit):

```javascript
// Di useEffect atau initial state, jika bukan edit mode (tidak ada id param):
const [sisiList, setSisiList] = useState(id ? [] : [
  { _uid: 'default_kiri', nama_sisi: 'Kiri', urutan: 0 },
  { _uid: 'default_kanan', nama_sisi: 'Kanan', urutan: 1 },
]);
```

3. Hilangkan block kondisi yang menyembunyikan input sisi ketika `sisiList.length === 0` — selalu tampilkan input sisi.
4. Di blok `{sisiList.length === 0 && (...)}` yang mungkin menampilkan teks "Belum ada sisi" atau semacamnya — hapus kondisi ini.

**D. Sertakan `no_part` saat save (handleSave)**

Di fungsi `handleSave`, pastikan object yang dikirim ke `templateApi.create/update` menyertakan `no_part: form.no_part || null`.

---

## TAHAP 3 — Template Builder: Tabel Item Checksheet

### File yang diedit: `src/pages/master-checksheet/TemplateBuilderPage.jsx`

### Perubahan:

**A. Urutan kolom tabel item menjadi: Nama Item → Tipe Jawaban → Kategori → Standar → Satuan → Sisi**

Cari bagian render tabel item (biasanya ada `<th>` atau header row untuk item list). Urutkan kolomnya sesuai urutan di atas.

Cari juga bagian render setiap row item dan sesuaikan urutan `<td>` agar match dengan header baru.

**B. Auto-set Kategori berdasarkan Tipe Jawaban**

Saat user mengubah `tipe_field` sebuah item, tambahkan auto-set kategori:

```javascript
function handleItemTipeChange(uid, newTipe) {
  setItems(prev => prev.map(item => {
    if (item._uid !== uid) return item;
    const autoKategori = newTipe === 'angka' ? 'perhitungan' : 'input_biasa';
    return { ...item, tipe_field: newTipe, kategori: autoKategori };
  }));
}
```

Gunakan fungsi ini di `onChange` untuk dropdown/select tipe_field pada item, menggantikan handler lama yang hanya set `tipe_field`.

Jika ada field `kategori` yang ditampilkan sebagai dropdown atau select pada row item, pastikan nilainya ikut terupdate secara visual (controlled component dengan `value={item.kategori}`).

---

## TAHAP 4 — ChecksheetFillGrid: Header Redesign & ACT/Shot Number per Waktu

### File yang diedit: `src/pages/operator/ChecksheetFillGrid.jsx` dan `src/pages/operator/ChecksheetFillGrid.css`

### Perubahan:

**A. ACT (berat_aktual) sudah per-waktu secara natural**

Saat ini `beratAktual` adalah satu state tunggal. Perlu diubah menjadi object per waktu:

```javascript
// Ganti:
const [beratAktual, setBeratAktual] = useState('');

// Dengan:
const [beratAktualMap, setBeratAktualMap] = useState({ awal: '', tengah: '', akhir: '' });
```

Setiap kali `activeWaktu` berubah atau data submission di-load, set nilai ACT dari submission yang bersangkutan:

```javascript
// Di dalam useEffect load data, setelah set existingSubs:
const newMap = { awal: '', tengah: '', akhir: '' };
Object.entries(loadedSubs).forEach(([w, sub]) => {
  if (sub?.berat_aktual) newMap[w] = sub.berat_aktual.toString();
});
setBeratAktualMap(newMap);
```

Ganti semua referensi `beratAktual` dengan `beratAktualMap[activeWaktu]` dan `setBeratAktual(val)` dengan `setBeratAktualMap(prev => ({ ...prev, [activeWaktu]: val }))`.

**B. Shot Number dipindahkan dari header info ke area pengisian utama**

Shot number saat ini ditampilkan sebagai info statis di header. Ubah menjadi input yang bisa diisi per waktu, ditempatkan di atas grid sisi (sebelum Sisi Kiri/Kanan), bukan di header.

1. Tambahkan state:
```javascript
const [shotNumberMap, setShotNumberMap] = useState({ awal: '', tengah: '', akhir: '' });
```

2. Saat load data, isi dari submission:
```javascript
Object.entries(loadedSubs).forEach(([w, sub]) => {
  if (sub?.shot_number) newShotMap[w] = sub.shot_number.toString();
});
setShotNumberMap(newShotMap);
```

3. Di header info (`csfg-berat-info`), **hapus** block yang menampilkan `SHOT NUM`.

4. Tambahkan di antara progress bar dan waktu tabs, atau tepat di atas `.csfg-sisi-grid`, sebuah area Shot Number input:

```jsx
{/* Shot Number Input — per waktu */}
<div style={{
  padding: '10px 16px',
  background: 'var(--surface-2)',
  borderBottom: '1px solid var(--border)',
  display: 'flex',
  alignItems: 'center',
  gap: 16,
}}>
  <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
    SHOT NUMBER
  </label>
  <input
    type="number"
    min="1"
    style={{
      width: 100,
      height: 32,
      border: '1px solid var(--border)',
      borderRadius: 6,
      padding: '0 8px',
      fontSize: 14,
      fontWeight: 600,
      color: 'var(--text)',
      background: 'var(--surface)',
    }}
    value={shotNumberMap[activeWaktu] || ''}
    onChange={e => setShotNumberMap(prev => ({ ...prev, [activeWaktu]: e.target.value }))}
    placeholder="—"
  />
  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
    (Pengisian {activeWaktu.charAt(0).toUpperCase() + activeWaktu.slice(1)})
  </span>
</div>
```

5. Saat save/kirim submission, gunakan `shotNumberMap[activeWaktu]` sebagai `shot_number`.

**C. Redesign header menjadi lebih modern dan rapi**

Header saat ini (`.csfg-header`) menampilkan info dalam satu baris panjang yang overflow di mobile. Lakukan redesign dengan layout dua baris yang lebih terstruktur:

Di `ChecksheetFillGrid.jsx`, ubah struktur JSX header menjadi:

```jsx
<div className="csfg-header">
  {/* Baris 1: Back button + Judul */}
  <div className="csfg-header-row1">
    <button className="csfg-back" onClick={...}>
      <RiArrowLeftLine />
    </button>
    <div className="csfg-header-title-block">
      <div className="csfg-title">{template.nama}</div>
      <div className="csfg-sub">
        {template.departemen?.nama} · Mesin: {mesin?.nama} · Shift {shift} · {tanggalFormatted}
      </div>
    </div>
  </div>

  {/* Baris 2: Info chips Part/Model/Berat + ACT input */}
  <div className="csfg-header-row2">
    {dpNamaPart && (
      <div className="csfg-info-chip">
        <span className="chip-label">PART</span>
        <span className="chip-val">{dpNamaPart}</span>
        {dpModel && <span className="chip-sub">{dpModel}</span>}
        {template.no_part && <span className="chip-sub">No: {template.no_part}</span>}
      </div>
    )}
    {dpBeratStd && (
      <div className="csfg-info-chip">
        <span className="chip-label">BERAT STD</span>
        <span className="chip-val">{dpBeratStd} gr</span>
        {dpToleransi && <span className="chip-sub">±{dpToleransi} gr</span>}
      </div>
    )}
    {/* ACT input */}
    <div className="csfg-info-chip csfg-act-chip">
      <span className="chip-label">ACT ({activeWaktu.toUpperCase()})</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <input
          type="number"
          className="csfg-act-input"
          style={{ borderColor: judgeStats(activeWaktu).beratNg ? '#EF4444' : 'var(--border)' }}
          value={beratAktualMap[activeWaktu]}
          onChange={e => { /* handler */ }}
          placeholder="0"
        />
        <span className="csfg-act-unit">gr</span>
      </div>
    </div>
    {/* Judge Ring */}
    <div className="csfg-judge-ring-wrap">
      {judgeStats(activeWaktu).beratNg && (
        <div className="csfg-berat-warning">
          ⚠️ Berat aktual di luar batas toleransi!
        </div>
      )}
      {/* ... existing SVG ring ... */}
    </div>
  </div>
</div>
```

Di `ChecksheetFillGrid.css`, tambahkan/update:

```css
.csfg-header {
  background: var(--surface-2);
  border-bottom: 1px solid var(--border);
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.csfg-header-row1 {
  display: flex;
  align-items: center;
  gap: 10px;
}

.csfg-header-row2 {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding-left: 36px; /* indented past back button width */
}

.csfg-info-chip {
  display: flex;
  flex-direction: column;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 6px 12px;
  min-width: 80px;
}

.chip-label {
  font-size: 9px;
  font-weight: 700;
  color: var(--text-muted);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.chip-val {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
  line-height: 1.3;
}

.chip-sub {
  font-size: 11px;
  color: var(--text-muted);
}

.csfg-act-chip {
  background: var(--accent-light);
  border-color: var(--accent);
}

/* Warning text — fixed, tidak responsive/wrapping */
.csfg-berat-warning {
  color: #EF4444;
  font-size: 12px;
  font-weight: 600;
  background: #FEF2F2;
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid #FCA5A5;
  white-space: nowrap;  /* ← FIX: tidak boleh wrap ke baris baru */
  flex-shrink: 0;
}
```

**D. Fix warning text "Berat aktual di luar batas toleransi" — jangan wrap**

Pada elemen warning yang saat ini menggunakan inline style, tambahkan `whiteSpace: 'nowrap'` dan `flexShrink: 0`:

```jsx
<div style={{
  color: '#EF4444', fontSize: 12, fontWeight: 600,
  background: '#FEF2F2', padding: '6px 12px',
  borderRadius: 8, border: '1px solid #FCA5A5',
  whiteSpace: 'nowrap',   // ← TAMBAHKAN INI
  flexShrink: 0,           // ← TAMBAHKAN INI
}}>
  ⚠️ Berat aktual di luar batas toleransi!
</div>
```

---

## TAHAP 5 — ChecksheetFillGrid: Tab Awal/Tengah/Akhir & OK/NG

### File: `src/pages/operator/ChecksheetFillGrid.jsx` & `ChecksheetFillGrid.css`

**A. Fix tab Awal/Tengah/Akhir — layout 3 kolom merata, PDF button terpisah**

Saat ini tab dan PDF button ada dalam satu container flex yang menyebabkan button PDF "terselip" di antara tab. Pisahkan:

```jsx
{/* ── Waktu Tabs ── */}
<div className="csfg-waktu-tabs-wrap">
  <div className="csfg-waktu-tabs">
    {WAKTU.map(w => {
      const sub = existingSubs[w];
      const isDone = sub?.status === 'selesai';
      const isActive = w === activeWaktu;
      const filled = countFilled(w);
      return (
        <button
          key={w}
          className={`csfg-waktu-tab ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}`}
          onClick={() => handleTabChange(w)}
        >
          {isDone && <RiCheckLine style={{ color: '#16A34A', flexShrink: 0 }} />}
          {WAKTU_LABEL[w]}
          {filled > 0 && !isDone && <span className="tab-count">{filled}/{totalItems()}</span>}
        </button>
      );
    })}
  </div>
  {/* PDF buttons terpisah di kanan */}
  <div className="csfg-pdf-actions">
    {WAKTU.map(w => {
      const isDone = existingSubs[w]?.status === 'selesai';
      if (!isDone) return null;
      return (
        <button
          key={w}
          onClick={() => handleCetakPDF(w)}
          className="csfg-pdf-btn"
          title={`Cetak PDF ${WAKTU_LABEL[w]}`}
        >
          <RiFilePdfLine />
          PDF {WAKTU_LABEL[w]}
        </button>
      );
    })}
  </div>
</div>
```

CSS untuk layout baru tab:
```css
.csfg-waktu-tabs-wrap {
  display: flex;
  align-items: stretch;
  background: #fff;
  border-bottom: 1px solid #E5E7EB;
  flex-shrink: 0;
}

.csfg-waktu-tabs {
  display: flex;
  flex: 1;
  border-bottom: none; /* remove old border, parent handles it */
}

.csfg-waktu-tab {
  flex: 1;         /* ← Setiap tab mengambil 1/3 lebar — Awal di kiri, Tengah di tengah, Akhir di kanan */
  height: 44px;
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  font-size: 14px;
  font-weight: 600;
  color: #9CA3AF;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.csfg-pdf-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 12px;
  border-left: 1px solid #E5E7EB;
}

.csfg-pdf-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid #FCA5A5;
  background: #FEF2F2;
  color: #DC2626;
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
```

**B. OK/NG diubah dari double-click menjadi dua tombol checkbox (centang & silang)**

Cari bagian render cell OK/NG di dalam tabel grid. Saat ini kemungkinan menggunakan double-click atau single toggle. Ganti dengan dua tombol eksplisit:

```jsx
{/* Di dalam render cell untuk tipe_field 'ok_ng' atau 'ada_tidak' */}
{item.tipe_field === 'ok_ng' && (
  <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
    <button
      className={`okng-btn ok-btn ${cellVal === 'ok' ? 'selected' : ''}`}
      onClick={() => handleAnswerChange(item._key, w, cellVal === 'ok' ? null : 'ok')}
      title="OK"
    >
      <RiCheckLine />
    </button>
    <button
      className={`okng-btn ng-btn ${cellVal === 'ng' ? 'selected' : ''}`}
      onClick={() => handleAnswerChange(item._key, w, cellVal === 'ng' ? null : 'ng')}
      title="NG"
    >
      <RiCloseLine />
    </button>
  </div>
)}
```

CSS:
```css
.okng-btn {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  border: 1.5px solid var(--border);
  background: var(--surface);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  transition: all 0.15s;
  color: var(--text-muted);
}

.ok-btn.selected {
  background: #D1FAE5;
  border-color: #10B981;
  color: #059669;
}

.ng-btn.selected {
  background: #FEE2E2;
  border-color: #EF4444;
  color: #DC2626;
}

.okng-btn:hover:not(.selected) {
  border-color: var(--text-muted);
  background: var(--surface-2);
}
```

Hapus semua event handler `onDoubleClick` atau `onClick` lama yang toggle OK/NG dengan single click/double click pada cell.

---

## TAHAP 6 — BNF Modal: Hapus Field Tipe Temuan

### File: `src/pages/operator/ChecksheetFillGrid.jsx`

Cari modal BNF (modal untuk "Tandai Temuan"). Di dalam modal ini ada field untuk memilih "Tipe" temuan (biasanya `bnfJenis` state dengan pilihan A/B/C/D/E dan `BNF_JENIS` array).

**Yang harus dihapus:**
1. Field input/select untuk `bnfJenis` di dalam modal BNF
2. State `bnfJenis` dan `setBnfJenis` — ganti dengan nilai default tetap jika masih diperlukan backend, atau hapus sepenuhnya
3. Konstanta `BNF_JENIS` dan `BNF_COLORS` jika tidak digunakan lagi di tempat lain
4. Pada render marker BNF di gambar (titik-titik pada foto), jika warna marker menggunakan `BNF_COLORS[jenis]`, ganti dengan satu warna default misal `'#EF4444'`

Jika backend mengharuskan `jenis_temuan` ada saat save BNF, kirim nilai default `'A'` tanpa menampilkan pilihan ke user.

---

## TAHAP 7 — Dashboard Admin & Supervisor: Hapus Info Keterlambatan

### File A: `src/pages/dashboard/DashboardPage.jsx`

**Yang dihapus:**
1. Stat card "Terlambat" — di `statCards` array, hapus entry `{ label: 'Terlambat', ... }`
2. Di section "Aktivitas Hari Ini" (`.daily-stats`), hapus block:
   ```jsx
   <div className="daily-item">
     <div className="daily-val ng">{metrics.terlambat}</div>
     <div className="daily-lbl">Terlambat</div>
   </div>
   ```
3. Di tabel "Rekap per Departemen", hapus kolom `<th>Terlambat</th>` dan `<td>{d.terlambat...}</td>` yang bersesuaian
4. Di "Submission Terbaru", ganti badge `variant='danger'` untuk status `'terlambat'` menjadi `variant='warning'` dan text menjadi `'Draft'` (karena status terlambat dihapus dari tampilan)
5. Di initial state: `setMetrics({ total: 0, selesai: 0, draft: 0 })` — hapus `terlambat: 0`

**Date picker jadi display only:**
Di section "Aktivitas Hari Ini", ganti `<input type="date" ... onChange={...} />` dengan tampilan date statis:
```jsx
<span style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 500 }}>
  {new Date(tanggal).toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
</span>
```
Hapus state `tanggal` dan `setTanggal` jika hanya digunakan untuk filter date yang sekarang dihapus, atau biarkan tapi gunakan `tanggal` untuk fetch data tanpa mengizinkan user mengubahnya.

### File B: `src/pages/supervisor/SupervisorPage.jsx`

**Yang dihapus:**
1. Fungsi `isLate(sub)` — hapus seluruh fungsi
2. Konstanta `BATAS_JAM` — hapus
3. State `terlambatCount` dan kalkulasinya — hapus
4. Block JSX yang menampilkan `{terlambatCount > 0 && (...)}` dengan teks "Terlambat" — hapus
5. Di setiap cell waktu pada tabel/card, hapus logika `late` dan tampilan badge/text "Terlambat"/"⚠ Terlambat"
6. Di status badge cell, ganti: `sub.status === 'selesai' ? (late ? '⚠ Terlambat' : '✓ Selesai') : '⏳ Draft'` dengan `sub.status === 'selesai' ? '✓ Selesai' : '⏳ Draft'`

### File C: `src/pages/operator/OperatorHome.jsx`

Cari bagian yang menampilkan info keterlambatan pada tiap card/row waktu (Awal/Tengah/Akhir). Hapus badge atau text "Terlambat" jika ada. Status "Draft" tetap ditampilkan.

---

## TAHAP 8 — Dashboard GL/Supervisor: Tabel Baru dengan Kolom Part & Location

### File: `src/pages/supervisor/SupervisorPage.jsx`

Tabel monitoring yang menampilkan "Mesin/Template", "Waktu Awal", "Waktu Tengah", "Waktu Akhir", "Status", "Aksi" perlu diubah strukturnya.

**Kolom baru:**
- Hapus kolom "Mesin/Template" (atau rename)
- Tambah kolom **"Part"**: menampilkan `Nama Part` (dari `template.nama_part`), di bawahnya `Model` (dari `template.model`) dan `No. Part` (dari `template.no_part`) — ketiganya dalam satu cell dengan layout stacked
- Tambah kolom **"Location"**: auto-generate dari data yang ada dengan format `F.{N} / MC #{kode}-{ton}T`
  - `F.{N}` diambil dari `area.nama` mesin (contoh: "Factory 2" → "F.2")
  - `MC #{kode}-{ton}T` diambil dari `mesin.kode` dan `mesin.ton` (contoh: kode "A1", ton 200 → "MC #A1-200T")
  - Jika data tidak lengkap, tampilkan yang tersedia saja

**Logic generate Location:**
```javascript
function generateLocation(mesin) {
  if (!mesin) return '—';
  const parts = [];
  // Factory part dari area.nama
  if (mesin.area?.nama) {
    const match = mesin.area.nama.match(/(\d+)/);
    if (match) parts.push(`F.${match[1]}`);
    else parts.push(mesin.area.nama);
  }
  // Machine part dari kode dan ton
  const mcPart = mesin.kode ? `MC #${mesin.kode}${mesin.ton ? `-${mesin.ton}T` : ''}` : null;
  if (mcPart) parts.push(mcPart);
  return parts.join(' / ') || '—';
}
```

**Struktur cell "Part":**
```jsx
<td>
  <div style={{ fontWeight: 600, fontSize: 13 }}>{card.template?.nama_part || '—'}</div>
  {card.template?.model && (
    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{card.template.model}</div>
  )}
  {card.template?.no_part && (
    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>No: {card.template.no_part}</div>
  )}
</td>
```

**Struktur cell "Location":**
```jsx
<td>
  <div style={{ fontWeight: 500, fontSize: 13 }}>{generateLocation(card.mesin)}</div>
  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{card.mesin?.nama}</div>
</td>
```

Periksa struktur data `cards` atau `pairs` yang digunakan di render tabel — pastikan `mesin.area` sudah ikut di-fetch dari API. Jika belum, cek `mesinTemplateApi.list()` di backend dan tambahkan join ke tabel `area` jika belum ada.

---

## TAHAP 9 — Sidebar: Restrukturisasi Navigasi

### File: `src/components/layout/Sidebar.jsx` dan `src/components/layout/Sidebar.css`

**Struktur sidebar baru:**

```
[Logo + Master Checksheet + PT Sugity Creatives]  [Toggle Button]

[SC Switcher / SC Info Badge]

━━━ CHECKSHEET ━━━━━━━━━━━━━━━
  📋 Checksheet A/T/AK
  👥 Checksheet Man Power  
  ⚙️  Checksheet Machine

━━━ LAPORAN ━━━━━━━━━━━━━━━━━━
  📄 Hasil Checksheet

━━━ RIWAYAT ━━━━━━━━━━━━━━━━━━
  🕐 Riwayat

━━━ MANAJEMEN (Admin/SPV) ━━━━
  [existing management links]
```

**Implementasi di Sidebar.jsx:**

1. Ganti section nav yang saat ini berisi Beranda/Hasil Checksheet/Riwayat dengan struktur baru:

```jsx
{/* Section: Checksheet */}
<div className="nav-section">
  <div className="section-header">
    <span className="section-title">Checksheet</span>
  </div>
  <nav className="nav-group">
    <NavLink 
      to={isAdmin ? '/dashboard' : isSupervisor ? '/supervisor' : '/operator'} 
      className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
    >
      <RiFileList3Line className="nav-icon" />
      <span>Checksheet A/T/AK</span>
    </NavLink>
    <NavLink to="/checksheet-manpower" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
      <RiTeamLine className="nav-icon" />
      <span>Checksheet Man Power</span>
    </NavLink>
    <NavLink to="/checksheet-machine" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
      <RiToolsLine className="nav-icon" />
      <span>Checksheet Machine</span>
    </NavLink>
  </nav>
</div>

{/* Section: Laporan */}
<div className="nav-section">
  <div className="section-header">
    <span className="section-title">Laporan</span>
  </div>
  <nav className="nav-group">
    <NavLink to="/laporan" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
      <RiFileList3Line className="nav-icon" />
      <span>Hasil Checksheet</span>
    </NavLink>
  </nav>
</div>

{/* Section: Riwayat */}
<div className="nav-section">
  <div className="section-header">
    <span className="section-title">Riwayat</span>
  </div>
  <nav className="nav-group">
    <NavLink to="/riwayat" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
      <RiHistoryLine className="nav-icon" />
      <span>Riwayat</span>
    </NavLink>
  </nav>
</div>
```

2. Untuk route `/checksheet-manpower` dan `/checksheet-machine` yang belum ada, tambahkan placeholder page sederhana (Coming Soon) agar link tidak error. Buat file `src/pages/placeholder/ComingSoonPage.jsx` sederhana, lalu daftarkan di `src/routes/AppRouter.jsx`.

**Catatan:** Route utama (Beranda/Operator/Supervisor) tetap sama, hanya label di sidebar yang berubah menjadi "Checksheet A/T/AK".

---

## TAHAP 10 — Sidebar: Hide/Show Button Logic & Responsive Fix

### File: `src/components/layout/Sidebar.jsx`, `src/components/layout/TopBar.jsx`, CSS keduanya

**Masalah saat ini (dari screenshot Image 1 vs Image 2):**
- Saat sidebar COLLAPSED: hanya icon kecil tampil di sidebar, topbar menampilkan hamburger menu di kiri
- Saat sidebar EXPANDED: toggle button ada di sidebar header di sebelah logo
- Ada duplikasi tombol — button di topbar dan di sidebar sekaligus aktif saat expanded
- Banyak icon sidebar yang tampil tanpa label saat collapsed tapi tampilannya berantakan

**Behavior yang diinginkan:**
- Saat sidebar **SHOW (expanded)**: toggle button ada HANYA di sidebar header (di sebelah logo), gunakan icon hamburger `≡`
- Saat sidebar **HIDDEN (collapsed)**: toggle button muncul di TopBar (di sebelah kiri judul halaman), juga hamburger `≡` — BUKAN icon silang ✕
- Jangan tampilkan kedua tombol secara bersamaan

**Implementasi di `TopBar.jsx`:**
```jsx
{/* Tampilkan hamburger di topbar HANYA saat sidebar collapsed */}
{collapsed && (
  <button className="topbar-menu-btn" onClick={onMenuToggle}>
    <RiMenuLine />
  </button>
)}
```

**Implementasi di `Sidebar.jsx`:**
```jsx
{/* Toggle button di header sidebar — SELALU ada di sini saat sidebar visible */}
<div className="sidebar-header">
  <div className="sh-brand">
    <img src="/logo-sugity.png" alt="Sugity Logo" className="sh-logo" />
    <div className="sh-text">
      <div className="sh-title">Master Checksheet</div>
      <div className="sh-sub">PT Sugity Creatives</div>
    </div>
  </div>
  {/* Button ini visible saat sidebar expanded, icon selalu hamburger */}
  <button className="sidebar-toggle-btn" onClick={onToggle}>
    <RiMenuLine />
  </button>
</div>
```

**CSS untuk hide topbar button saat sidebar expanded:**
Di `TopBar.css`, pastikan `.topbar-menu-btn` hanya tampil ketika sidebar collapsed. Ini dikontrol lewat conditional render di JSX (bukan CSS), sesuai implementasi di atas.

**Responsive Mobile — Card atas/bawah:**

Di `src/pages/operator/OperatorHome.css`, tambahkan:
```css
@media (max-width: 640px) {
  .op-cs-grid {
    grid-template-columns: 1fr !important;  /* Stack cards atas-bawah di mobile */
  }
  
  .op-cs-card {
    width: 100%;
  }
}
```

Cari juga komponen card lain yang menggunakan grid 2 kolom atau lebih di halaman operator/supervisor dan tambahkan media query serupa.

Di `src/pages/dashboard/DashboardPage.css`, tambahkan:
```css
@media (max-width: 640px) {
  .stat-grid-4 {
    grid-template-columns: repeat(2, 1fr) !important;
  }
  
  .stat-grid-4 .stat-card:nth-child(n+3) {
    /* Jika 2 card tersisa (setelah hapus Terlambat jadi 3 card), layout tetap rapi */
  }
}
```

Cek semua komponen yang menggunakan `display: grid` atau `display: flex; flex-wrap: nowrap` dan tambahkan breakpoint mobile yang sesuai.

---

## TAHAP 11 — PDF Mobile: Viewer dengan Zoom

### Konteks
Masalah: File PDF yang di-generate dan di-download tidak bisa dibuka dengan fleksibel di mobile device. Di PC bisa langsung dibuka di browser, tapi di mobile/tablet perlu viewer dengan fitur zoom.

**Solusi: Buat PDF Viewer Modal yang support zoom**

Alih-alih langsung trigger download, tampilkan PDF dalam modal dengan fitur:
- Zoom by pinch (touch gesture)
- Zoom by button (+/-)  
- Scroll
- Tombol download tetap ada

**Buat file baru: `src/components/ui/PdfViewerModal.jsx`**

```jsx
import React, { useState, useRef, useEffect } from 'react';
import { RiCloseLine, RiZoomInLine, RiZoomOutLine, RiDownloadLine, RiFullscreenLine } from 'react-icons/ri';

export default function PdfViewerModal({ pdfUrl, fileName, onClose }) {
  const [scale, setScale] = useState(1);
  const containerRef = useRef(null);
  
  // Pinch-to-zoom via touch events
  const lastDist = useRef(null);
  
  function handleTouchMove(e) {
    if (e.touches.length !== 2) return;
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (lastDist.current !== null) {
      const delta = dist - lastDist.current;
      setScale(prev => Math.min(Math.max(prev + delta * 0.005, 0.5), 4));
    }
    lastDist.current = dist;
  }
  
  function handleTouchEnd() { lastDist.current = null; }
  
  // Click-to-zoom (tap to zoom in, double tap to reset)
  const tapTimer = useRef(null);
  function handleClick() {
    if (tapTimer.current) {
      clearTimeout(tapTimer.current);
      tapTimer.current = null;
      setScale(1); // double tap = reset
    } else {
      tapTimer.current = setTimeout(() => {
        tapTimer.current = null;
        setScale(prev => prev < 2 ? prev + 0.25 : 1); // single tap = zoom in cycle
      }, 250);
    }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'rgba(0,0,0,0.85)',
      display: 'flex', flexDirection: 'column',
    }}>
      {/* Toolbar */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 16px', background: '#1F2937', color: '#fff', flexShrink: 0,
      }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>{fileName || 'Dokumen PDF'}</span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button onClick={() => setScale(s => Math.max(s - 0.25, 0.5))} style={btnStyle} title="Zoom Out">
            <RiZoomOutLine />
          </button>
          <span style={{ fontSize: 12, minWidth: 40, textAlign: 'center' }}>{Math.round(scale * 100)}%</span>
          <button onClick={() => setScale(s => Math.min(s + 0.25, 4))} style={btnStyle} title="Zoom In">
            <RiZoomInLine />
          </button>
          <a href={pdfUrl} download={fileName} style={{ ...btnStyle, textDecoration: 'none' }} title="Download">
            <RiDownloadLine />
          </a>
          <button onClick={onClose} style={btnStyle} title="Tutup">
            <RiCloseLine />
          </button>
        </div>
      </div>
      
      {/* PDF Container */}
      <div
        ref={containerRef}
        style={{ flex: 1, overflow: 'auto', display: 'flex', justifyContent: 'center', padding: 16 }}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={handleClick}
      >
        <iframe
          src={pdfUrl}
          style={{
            width: `${Math.max(600, 600 * scale)}px`,
            height: `${Math.max(800, 800 * scale)}px`,
            border: 'none',
            borderRadius: 4,
            transformOrigin: 'top center',
            transition: 'width 0.1s, height 0.1s',
          }}
          title="PDF Viewer"
        />
      </div>
    </div>
  );
}

const btnStyle = {
  background: 'rgba(255,255,255,0.1)',
  border: 'none',
  borderRadius: 6,
  color: '#fff',
  cursor: 'pointer',
  padding: '6px 8px',
  fontSize: 16,
  display: 'flex',
  alignItems: 'center',
};
```

**Integrasi di ChecksheetFillGrid.jsx:**

1. Import komponen: `import PdfViewerModal from '../../components/ui/PdfViewerModal';`
2. Tambahkan state: `const [pdfViewerUrl, setPdfViewerUrl] = useState(null);`
3. Ubah fungsi `handleCetakPDF` untuk menggunakan viewer:
   - Saat ini fungsi mungkin langsung trigger download atau buka window baru
   - Ganti dengan: generate PDF blob URL → set `setPdfViewerUrl(blobUrl)`
4. Render modal: `{pdfViewerUrl && <PdfViewerModal pdfUrl={pdfViewerUrl} fileName="checksheet.pdf" onClose={() => setPdfViewerUrl(null)} />}`

Jika `generateChecksheetPDF` dari `../../utils/pdfUtils` saat ini mengembalikan blob atau membuka window baru, modifikasi agar bisa mengembalikan URL object:
```javascript
// Di pdfUtils.js atau di handleCetakPDF:
const blob = await generateChecksheetPDFBlob({ ... }); // versi yang return blob
const url = URL.createObjectURL(blob);
setPdfViewerUrl(url);
// Cleanup saat modal ditutup: URL.revokeObjectURL(url)
```

Periksa implementasi `generateChecksheetPDF` di `src/utils/pdfUtils.js` dan sesuaikan.

---

## CATATAN UMUM UNTUK AI CODE ASSISTANT

1. **Selalu baca file terlebih dahulu** sebelum mengedit menggunakan read/view tool
2. **Perubahan bertahap** — kerjakan satu tahap per sesi, jangan campurkan
3. **Jangan ubah logika bisnis** yang tidak disebutkan — hanya UI/UX changes
4. **Backend API** — jika ada perubahan data yang perlu backend update, sebutkan dan lakukan perubahan di file route/handler yang relevan
5. **Test setelah setiap tahap** dengan `npm run dev` untuk memastikan tidak ada error
6. **CSS Variables** yang digunakan: `--accent`, `--accent-light`, `--border`, `--surface`, `--surface-2`, `--text`, `--text-muted`, `--ok-dark`, `--ok-light`, `--radius-md`, `--shadow-sm`, `--shadow-md`
7. Jika ada import yang belum ada, tambahkan di bagian import file yang bersangkutan
