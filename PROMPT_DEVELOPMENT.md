# PROMPT PENGEMBANGAN MASTER CHECKSHEET
## Untuk AI Code Assistant — Kerjakan Berurutan Sesuai Prioritas

---

## KONTEKS PROYEK

Kamu sedang mengerjakan aplikasi **Master Checksheet** berbasis React (Vite) + Express.js + MySQL.

**Stack:**
- Frontend: React (Vite), React Router, react-icons/ri, CSS modules
- Backend: Express.js (Node.js), endpoint di `/api/*`
- Database: MySQL 8.4, nama DB `master_checksheet_v2`
- Auth: JWT, disimpan di localStorage key `mc_token`
- PDF: library html2canvas + custom `pdfUtils.js`
- Deployment: Docker Compose (Dockerfile.client + Dockerfile.server)

**Struktur file utama:**
```
src/
  services/api.js          ← semua API call terpusat
  routes/AppRouter.jsx     ← routing + role guard
  context/AuthContext.jsx  ← auth state
  pages/
    auth/LoginPage.jsx
    dashboard/DashboardPage.jsx
    master-checksheet/
      ChecksheetListPage.jsx
      TemplateBuilderPage.jsx
    mesin/MesinPage.jsx
    operator/
      ChecksheetFillGrid.jsx   ← halaman isi checksheet utama
      OperatorHome.jsx
    laporan/LaporanPage.jsx
    riwayat/RiwayatPage.jsx
    supervisor/SupervisorPage.jsx
    users/UserManagementPage.jsx
    sc-management/SCManagementPage.jsx
    departemen/DepartemenPage.jsx
  utils/pdfUtils.js
```

**Role sistem saat ini:** `admin | gl | tl | operator`

---

## SCHEMA DATABASE SAAT INI (Ringkasan)

```sql
-- Tabel utama yang relevan:

users (id, nama, nik, username, password_hash, role ENUM('admin','gl','tl','operator'), sc_id, departemen_id, area_id, shift, aktif)

mesin (id, departemen_id, area_id, kode, nama, tipe ENUM('mesin','line','area'), ton, aktif)

template (id, departemen_id, nama, deskripsi, shift, aktif, created_by)

template_item (id, template_id, nama, standar, tipe_field ENUM('ok_ng','ok_ng_catatan','angka','dropdown','teks'), satuan, opsi, urutan, aktif)

submission (id, template_id, mesin_id, user_id, tanggal, shift, waktu_cek ENUM('awal','tengah','akhir'),
  nama_part, model,
  cavity INT,              ← AKAN DIUBAH
  berat_std, toleransi_min, toleransi_max,   ← AKAN DIUBAH
  berat_aktual,
  status ENUM('draft','selesai','terlambat'),
  catatan, mulai_at, selesai_at,
  ttd_operator MEDIUMTEXT  ← AKAN DIUBAH
)

submission_item (id, submission_id, template_item_id, hasil ENUM('ok','ng','kosong'), nilai_angka, nilai_teks, catatan)

sc (id, kode, nama, lokasi, aktif)
departemen (id, sc_id, kode, nama, aktif)
area (id, departemen_id, nama, aktif)
```

---

## SEMUA PERUBAHAN YANG HARUS DILAKUKAN (DIURUTKAN PRIORITY)

---

### ═══════════════════════════════════════
### PRIORITY 1 — DATABASE MIGRATION (KERJAKAN PERTAMA)
### ═══════════════════════════════════════

Buat file SQL migration: `migrations/001_master_update.sql`

**1a. Tabel `submission` — perubahan kolom:**
```sql
-- Rename cavity → shot_number
ALTER TABLE submission CHANGE cavity shot_number INT DEFAULT NULL;

-- Hapus toleransi_min dan toleransi_max, ganti dengan satu kolom toleransi
ALTER TABLE submission 
  DROP COLUMN toleransi_min,
  DROP COLUMN toleransi_max,
  ADD COLUMN toleransi DECIMAL(10,2) DEFAULT NULL AFTER berat_std;

-- Rename ttd_operator → pic_id (ganti simpan base64 dengan FK ke PIC)
-- Tapi karena data lama masih ada, kita tambah dulu kolom baru, drop yang lama setelah aman
ALTER TABLE submission 
  ADD COLUMN pic_role ENUM('TL','GL','KY') DEFAULT NULL AFTER selesai_at,
  ADD COLUMN pic_id CHAR(36) DEFAULT NULL AFTER pic_role;

-- Hapus kolom ttd_operator (pastikan sudah tidak dipakai)
ALTER TABLE submission DROP COLUMN ttd_operator;
```

**1b. Tabel baru `pic` — PIC Management:**
```sql
CREATE TABLE pic (
  id CHAR(36) NOT NULL DEFAULT (UUID()),
  nama VARCHAR(100) NOT NULL,
  nik VARCHAR(50) DEFAULT NULL,
  role ENUM('TL','GL','KY') NOT NULL,
  sc_id CHAR(36) NOT NULL,
  departemen_id CHAR(36) DEFAULT NULL,
  area_id CHAR(36) DEFAULT NULL,
  aktif TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY fk_pic_sc (sc_id),
  KEY fk_pic_dept (departemen_id),
  KEY fk_pic_area (area_id),
  CONSTRAINT fk_pic_sc FOREIGN KEY (sc_id) REFERENCES sc(id) ON DELETE RESTRICT,
  CONSTRAINT fk_pic_dept FOREIGN KEY (departemen_id) REFERENCES departemen(id) ON DELETE RESTRICT,
  CONSTRAINT fk_pic_area FOREIGN KEY (area_id) REFERENCES area(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**1c. Tabel baru `part` — Part per Mesin:**
```sql
CREATE TABLE part (
  id CHAR(36) NOT NULL DEFAULT (UUID()),
  mesin_id CHAR(36) NOT NULL,
  nama VARCHAR(100) NOT NULL,
  kode VARCHAR(50) DEFAULT NULL,
  aktif TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY fk_part_mesin (mesin_id),
  CONSTRAINT fk_part_mesin FOREIGN KEY (mesin_id) REFERENCES mesin(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**1d. Tabel baru `template_item_sisi` — RH/LH per Template Item:**
```sql
-- Setiap template_item bisa punya satu atau dua sisi (RH, LH, atau nama bebas)
-- Foto part diupload di sini (per sisi, per mesin)
CREATE TABLE template_item_sisi (
  id CHAR(36) NOT NULL DEFAULT (UUID()),
  template_id CHAR(36) NOT NULL,
  nama_sisi VARCHAR(50) NOT NULL,   -- contoh: 'FR View', 'RR View', 'RH', 'LH'
  urutan INT NOT NULL DEFAULT 0,
  aktif TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  KEY fk_sisi_template (template_id),
  CONSTRAINT fk_sisi_template FOREIGN KEY (template_id) REFERENCES template(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**1e. Kolom `sisi_id` di `template_item`:**
```sql
-- Hubungkan setiap template_item ke sisi tertentu (NULL = berlaku untuk semua sisi)
ALTER TABLE template_item 
  ADD COLUMN sisi_id CHAR(36) DEFAULT NULL AFTER template_id,
  ADD CONSTRAINT fk_titem_sisi FOREIGN KEY (sisi_id) REFERENCES template_item_sisi(id) ON DELETE SET NULL;
```

**1f. Tabel baru `sisi_foto` — Foto per Sisi per Mesin:**
```sql
-- Foto part fix yang diupload, per sisi template + mesin tertentu
CREATE TABLE sisi_foto (
  id CHAR(36) NOT NULL DEFAULT (UUID()),
  template_item_sisi_id CHAR(36) NOT NULL,
  mesin_id CHAR(36) NOT NULL,
  part_id CHAR(36) DEFAULT NULL,
  foto_url TEXT NOT NULL,           -- path/URL gambar yang diupload
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY fk_sfoto_sisi (template_item_sisi_id),
  KEY fk_sfoto_mesin (mesin_id),
  CONSTRAINT fk_sfoto_sisi FOREIGN KEY (template_item_sisi_id) REFERENCES template_item_sisi(id) ON DELETE CASCADE,
  CONSTRAINT fk_sfoto_mesin FOREIGN KEY (mesin_id) REFERENCES mesin(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**1g. Tabel baru `bnf_item` — Temuan BNF per Submission:**
```sql
CREATE TABLE bnf_item (
  id CHAR(36) NOT NULL DEFAULT (UUID()),
  submission_id CHAR(36) NOT NULL,
  sisi_id CHAR(36) NOT NULL,           -- sisi mana yang ada temuan
  template_item_id CHAR(36) DEFAULT NULL,  -- item checklist yang bermasalah (NULL = berat)
  jenis_temuan CHAR(1) NOT NULL,       -- 'A', 'B', 'C', dst.
  keterangan TEXT DEFAULT NULL,
  tap_x DECIMAL(5,4) DEFAULT NULL,     -- posisi tap pada foto (0.0 - 1.0 relatif width)
  tap_y DECIMAL(5,4) DEFAULT NULL,     -- posisi tap pada foto (0.0 - 1.0 relatif height)
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY fk_bnf_sub (submission_id),
  KEY fk_bnf_sisi (sisi_id),
  CONSTRAINT fk_bnf_sub FOREIGN KEY (submission_id) REFERENCES submission(id) ON DELETE CASCADE,
  CONSTRAINT fk_bnf_sisi FOREIGN KEY (sisi_id) REFERENCES template_item_sisi(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**1h. Tambah FK submission.pic_id:**
```sql
ALTER TABLE submission 
  ADD CONSTRAINT fk_sub_pic FOREIGN KEY (pic_id) REFERENCES pic(id) ON DELETE SET NULL;
```

---

### ═══════════════════════════════════════
### PRIORITY 2 — BACKEND API BARU
### ═══════════════════════════════════════

Tambahkan endpoint-endpoint baru di Express.js backend:

**2a. `/api/pic` — CRUD PIC Management:**
```
GET    /api/pic              → list semua PIC (filter: ?sc_id=&role=&departemen_id=)
POST   /api/pic              → create PIC baru
PUT    /api/pic/:id          → update PIC
DELETE /api/pic/:id          → soft delete (set aktif=0)
GET    /api/pic/by-role/:role → list PIC berdasarkan role (TL/GL/KY)
```

**2b. `/api/part` — CRUD Part per Mesin:**
```
GET    /api/part?mesin_id=   → list part berdasarkan mesin
POST   /api/part             → create part
PUT    /api/part/:id         → update part
DELETE /api/part/:id         → soft delete
```

**2c. `/api/template-sisi` — Manajemen Sisi Template:**
```
GET    /api/template-sisi?template_id=   → list sisi untuk template
POST   /api/template-sisi                → tambah sisi
PUT    /api/template-sisi/:id            → update sisi
DELETE /api/template-sisi/:id            → hapus sisi
```

**2d. `/api/sisi-foto` — Upload Foto Sisi:**
```
GET    /api/sisi-foto?template_item_sisi_id=&mesin_id=  → get foto
POST   /api/sisi-foto                                   → upload foto (multipart/form-data)
DELETE /api/sisi-foto/:id                               → hapus foto
```

**2e. `/api/bnf` — BNF Item:**
```
GET    /api/bnf?submission_id=   → list BNF untuk submission
POST   /api/bnf                  → create BNF item (temuan baru)
DELETE /api/bnf/:id              → hapus BNF item
```

**2f. Update endpoint submission:**
- `POST /api/submission` — body tambah `mesin_id` (sekarang wajib dari user input)
- `PUT /api/submission/:id/selesai` — body tambah `pic_id`, `pic_role`
- Response `GET /api/submission` dan `GET /api/submission/:id` — JOIN ke tabel `mesin`, `pic` untuk tampilkan nama mesin dan nama PIC

---

### ═══════════════════════════════════════
### PRIORITY 3 — RENAME GLOBAL (CAVITY → SHOT NUMBER & LAPORAN → HASIL CHECKSHEET)
### ═══════════════════════════════════════

Ini perubahan label/teks di frontend, lakukan di **seluruh file** yang menyebutkan kata-kata ini:

**3a. Cavity → Shot Number:**
- Semua label `"Cavity"` di UI → `"Shot Number"`
- Semua variable/state `cavity` di form → `shot_number`
- Semua API call yang kirim `cavity` → `shot_number`
- File yang terpengaruh: `TemplateBuilderPage.jsx`, `ChecksheetFillGrid.jsx`, `LaporanPage.jsx`, `RiwayatPage.jsx`, `pdfUtils.js`, `api.js`

**3b. Laporan → Hasil Checksheet:**
- Semua teks `"Laporan"` di menu sidebar, heading halaman, judul PDF → `"Hasil Checksheet"`
- Nama file boleh tetap `LaporanPage.jsx` tapi judul di dalam halaman harus berubah
- Di `Sidebar.jsx`: menu item "Laporan" → "Hasil Checksheet"
- Di `LaporanPage.jsx`: semua heading, title, breadcrumb → "Hasil Checksheet"
- Di `pdfUtils.js`: judul dokumen PDF yang di-generate → "Hasil Checksheet"
- Route `/laporan` boleh tetap sama (tidak perlu ubah URL)

---

### ═══════════════════════════════════════
### PRIORITY 4 — HALAMAN PIC MANAGEMENT (HALAMAN BARU)
### ═══════════════════════════════════════

Buat file baru: `src/pages/pic/PICManagementPage.jsx` dan `PICManagementPage.css`

**Tampilan:**
- Mirip dengan `UserManagementPage.jsx` sebagai referensi UI style
- Tabel list PIC dengan kolom: Nama, NIK/ID, Role (badge TL/GL/KY), SC, Departemen, Area, Status Aktif, Aksi
- Filter/search: by role, by SC, by departemen
- Form tambah/edit PIC (modal): Nama*, Role (dropdown TL/GL/KY)*, SC*, Departemen, Area, NIK, Status Aktif

**Logic:**
- Hanya `admin` yang bisa akses halaman ini
- Data PIC **berbeda** dari tabel `users` — ini data identitas PIC untuk keperluan pengisian checksheet, bukan akun login
- PIC tidak perlu bisa login; mereka menggunakan akun bersama (operator/gl/tl)

**Tambahkan ke routing di `AppRouter.jsx`:**
```jsx
// Di dalam ADMIN_ONLY routes:
<Route path="/pic-management" element={<PICManagementPage />} />
```

**Tambahkan ke `Sidebar.jsx`** (menu admin):
- Item menu "PIC Management" dengan icon yang sesuai, di bawah "User Management"

**Tambahkan ke `api.js`:**
```js
export const picApi = {
  list: (params = {}) => { ... },
  listByRole: (role) => get(`/pic/by-role/${role}`),
  create: (body) => post('/pic', body),
  update: (id, body) => put(`/pic/${id}`, body),
  remove: (id) => del(`/pic/${id}`),
};
```

---

### ═══════════════════════════════════════
### PRIORITY 5 — UBAH TTD → DROPDOWN PIC di ChecksheetFillGrid
### ═══════════════════════════════════════

File: `src/pages/operator/ChecksheetFillGrid.jsx`

**Kondisi saat ini:**
- Ada kanvas tanda tangan (base64 image) yang disimpan sebagai `ttd_operator`

**Yang harus diubah:**
- Hapus seluruh kanvas tanda tangan
- Ganti dengan dua dropdown berurutan:

```
Dropdown 1: Pilih Role PIC
  Options: TL | GL | KY

Dropdown 2: Pilih Nama PIC (muncul setelah pilih role)
  Options: [nama-nama PIC sesuai role yang dipilih di dropdown 1]
  Data diambil dari: picApi.listByRole(role)
```

**Logic:**
- Ketika user pilih Role di dropdown 1 → dropdown 2 auto-fetch data PIC sesuai role tersebut
- Dropdown 2 disabled dan placeholder "Pilih role terlebih dahulu" selama dropdown 1 belum dipilih
- Nilai yang disimpan ke DB: `pic_id` (UUID dari tabel pic) dan `pic_role`

**Update API call selesai submission:**
```js
// sebelumnya:
submissionApi.selesai(id, { ttd_operator: base64string })

// menjadi:
submissionApi.selesai(id, { pic_id: selectedPicId, pic_role: selectedRole })
```

**Di `api.js`** update fungsi `selesai`:
```js
selesai: (id, body = {}) => put(`/submission/${id}/selesai`, body),
// body bisa berisi { pic_id, pic_role }
```

---

### ═══════════════════════════════════════
### PRIORITY 6 — RH/LH DI TEMPLATE BUILDER
### ═══════════════════════════════════════

File: `src/pages/master-checksheet/TemplateBuilderPage.jsx`

**Yang harus ditambahkan:**

**6a. Manajemen Sisi (RH/LH) di form template:**

Tambahkan section baru "Konfigurasi Sisi" di step builder:
- User bisa tambah sisi (nama bebas, contoh: "FR View", "RR View", "RH", "LH")
- Minimal 1 sisi, maksimal bebas
- Urutan sisi bisa diatur (drag atau tombol naik/turun)
- Setiap sisi punya nama yang bisa diedit

Tampilan: daftar sisi dengan tombol tambah, hapus, rename. Mirip cara menambah item checklist.

**6b. Setiap Template Item punya pilihan Sisi:**

Di form tambah/edit item checklist, tambahkan dropdown:
```
Sisi: [Semua Sisi | FR View | RR View | ...]
```
- Jika pilih "Semua Sisi" → `sisi_id = NULL` (item ini muncul di semua sisi)
- Jika pilih sisi tertentu → `sisi_id` diisi sesuai pilihan

**6c. Preview template builder:**

Tampilkan preview layout dua kolom (atau lebih) sesuai jumlah sisi yang dikonfigurasi, mirip screenshot yang diberikan (FR View di kiri, RR View di kanan).

**6d. Update state form:**
```js
// Tambah ke form state:
{
  ...formLama,
  sisi: [
    { _uid: 'xxx', nama: 'FR View', urutan: 0 },
    { _uid: 'yyy', nama: 'RR View', urutan: 1 },
  ]
}
```

**6e. Update API save template:**
- Saat save template, POST sisi ke `/api/template-sisi`
- Saat load template untuk edit, GET sisi dari `/api/template-sisi?template_id=`

**6f. Tambahkan ke `api.js`:**
```js
export const templateSisiApi = {
  list: (template_id) => get(`/template-sisi?template_id=${template_id}`),
  create: (body) => post('/template-sisi', body),
  update: (id, body) => put(`/template-sisi/${id}`, body),
  remove: (id) => del(`/template-sisi/${id}`),
};
```

---

### ═══════════════════════════════════════
### PRIORITY 7 — PART MANAGEMENT DI HALAMAN MESIN
### ═══════════════════════════════════════

File: `src/pages/mesin/MesinPage.jsx`

**Yang harus ditambahkan:**

Di setiap row mesin, tambahkan tombol/section "Kelola Part" yang membuka panel/modal:

**Panel Part Management per Mesin:**
- Tabel list part: Kode Part, Nama Part, Status, Aksi (Edit, Hapus)
- Tombol "Tambah Part"
- Form tambah/edit part: Kode Part, Nama Part

**Logic:**
- Part terikat ke mesin tertentu (`mesin_id`)
- Part ini akan digunakan sebagai referensi saat upload foto sisi di template builder

**Tambahkan ke `api.js`:**
```js
export const partApi = {
  list: (mesin_id) => get(`/part?mesin_id=${mesin_id}`),
  create: (body) => post('/part', body),
  update: (id, body) => put(`/part/${id}`, body),
  remove: (id) => del(`/part/${id}`),
};
```

---

### ═══════════════════════════════════════
### PRIORITY 8 — BNF LOGIC + JUDGE RING DI CHECKSHEETFILLGRID
### ═══════════════════════════════════════

File: `src/pages/operator/ChecksheetFillGrid.jsx`

**8a. Layout RH/LH (Sisi):**

Ubah layout `ChecksheetFillGrid` untuk mendukung multi-sisi:
- Load sisi dari API: `GET /api/template-sisi?template_id=`
- Render layout dua kolom (atau lebih) sesuai jumlah sisi
- Setiap kolom = satu sisi (FR View, RR View, dst.)
- Di atas setiap kolom ada header nama sisi (contoh: "FR View") + foto part (jika ada)
- Di bawah header foto, tampilkan checklist item yang terkait sisi tersebut (sisi_id match) + item "Semua Sisi" (sisi_id NULL)

**8b. Foto Part per Sisi:**
- Load foto sisi dari: `GET /api/sisi-foto?template_item_sisi_id=X&mesin_id=Y`
- Tampilkan foto di atas checklist setiap kolom
- Foto harus bisa diklik untuk view fullscreen (lightbox sederhana)

**8c. Tombol BNF per Sisi:**

Di bawah checklist setiap sisi, tambahkan tombol merah **[BNF]**:
- Tombol ini untuk menandai temuan pada foto part
- Saat diklik → buka modal "Tandai Temuan"

**Modal Tandai Temuan:**
```
┌─────────────────────────────────────┐
│  Tandai Temuan - [Nama Sisi]        │
│                                     │
│  [Foto Part tampil di sini]         │
│  (user tap/klik di atas foto        │
│   untuk menandai lokasi temuan)     │
│                                     │
│  Jenis Temuan: [A] [B] [C] [D]...  │
│  (setiap huruf = warna berbeda)     │
│                                     │
│  Keterangan: [textarea]             │
│                                     │
│  [Batal]           [Simpan Temuan] │
└─────────────────────────────────────┘
```

**Logic tap foto:**
- User klik/tap di atas foto → muncul marker (lingkaran kecil + huruf jenis temuan) di posisi tersebut
- Posisi disimpan sebagai persentase (tap_x = klik_x / foto_width, tap_y = klik_y / foto_height)
- Satu klik = satu temuan; bisa multi-temuan per sisi
- Warna marker berbeda per jenis temuan:
  - A = Merah (#EF4444)
  - B = Kuning (#F59E0B)
  - C = Biru (#3B82F6)
  - D = Hijau (#10B981)
  - (tambahkan lebih sesuai kebutuhan)

**Simpan BNF ke API:** `POST /api/bnf` dengan body:
```json
{
  "submission_id": "xxx",
  "sisi_id": "yyy",
  "template_item_id": null,  // null jika temuan dari klik foto manual
  "jenis_temuan": "A",
  "keterangan": "Ada goresan di bagian gate",
  "tap_x": 0.3456,
  "tap_y": 0.6789
}
```

**8d. Auto-detect BNF dari berat:**

Di `ChecksheetFillGrid.jsx`, tambahkan logic:
```js
// Saat user input berat_aktual:
const batas_bawah = berat_std - toleransi;
const batas_atas  = berat_std + toleransi;

const isBNFBerat = berat_aktual < batas_bawah || berat_aktual > batas_atas;

// Jika isBNFBerat === true → otomatis tampilkan warning dan set status BNF
// Tampilkan: "⚠️ Berat aktual di luar batas toleransi! [batas_bawah] - [batas_atas] gr"
```

**Informasi dasar yang sudah ada di submission:**
- `berat_std` (dari template/submission)
- `toleransi` (satu nilai, batas ± dari std)
- `berat_aktual` (diinput user saat pengisian)

**8e. Judge Ring (Progress Indicator):**

Di pojok kanan atas `ChecksheetFillGrid`, tambahkan komponen ring progress:

```jsx
// Komponen JudgeRing:
// - Ring SVG circular progress
// - Hitung: total item checksheet (semua sisi), berapa yang sudah OK
// - Bagian OK = hijau (#22C55E)
// - Bagian NG/BNF = merah (#EF4444)
// - Bagian belum diisi = abu-abu (#D1D5DB)
// - Di tengah ring: tampilkan "OK: X/Y" atau icon ceklis jika semua OK

const total = allItems.length;
const okCount = allItems.filter(i => i.hasil === 'ok').length;
const ngCount = allItems.filter(i => i.hasil === 'ng').length;
// Sisa = kosong

// SVG circle dengan stroke-dasharray untuk progress
```

**Label "Judge" di atas ring** (sesuai screenshot) — tampilkan:
- ✅ "OK" jika semua item OK dan berat dalam batas
- ❌ "BNF" jika ada item NG atau berat di luar toleransi

---

### ═══════════════════════════════════════
### PRIORITY 9 — UPDATE LAPORAN/PDF (Hasil Checksheet)
### ═══════════════════════════════════════

File: `src/utils/pdfUtils.js` dan `src/pages/laporan/LaporanPage.jsx`

**9a. Tampilkan data BNF di laporan:**
- Di tabel submission laporan, tambahkan kolom "Status" yang menampilkan badge:
  - 🟢 OK — jika semua item OK dan berat dalam toleransi
  - 🔴 BNF — jika ada temuan atau berat di luar toleransi

**9b. Update PDF yang di-generate:**
- Judul PDF: "HASIL CHECKSHEET" (bukan "LAPORAN")
- Tambahkan info: Shot Number (bukan Cavity)
- Tambahkan info: Berat Std ± Toleransi (format: "1135 gr ± 50 gr")
- Tambahkan info: Berat Aktual + status OK/BNF
- Tambahkan section BNF jika ada temuan:
  ```
  === TEMUAN BNF ===
  Sisi: FR View
  Temuan A - Gate Cut - "Ada goresan di bagian gate"
  Temuan B - Weldline - "Weldline tidak sesuai limit sample"
  ```

**9c. Tambahkan nama PIC di PDF:**
- "Diisi oleh: [Nama PIC] ([Role PIC])" — menggantikan kolom tanda tangan

**9d. Update query di `LaporanPage.jsx`:**
- Gunakan `submissionApi.list()` dengan JOIN mesin yang sudah diupdate di backend
- Tampilkan kolom Mesin di tabel laporan (ambil dari data JOIN)

---

### ═══════════════════════════════════════
### PRIORITY 10 — UPLOAD FOTO SISI DI TEMPLATE BUILDER
### ═══════════════════════════════════════

File: `src/pages/master-checksheet/TemplateBuilderPage.jsx`

Tambahkan section "Upload Foto Part" setelah konfigurasi sisi:

**Form Upload Foto per Sisi:**
```
Untuk setiap sisi yang dikonfigurasi:
  ┌─ FR View ─────────────────────────────────────────┐
  │  Pilih Mesin: [dropdown mesin]                    │
  │  Pilih Part:  [dropdown part sesuai mesin dipilih]│
  │  Foto:        [Upload / Drag & Drop]              │
  │               [Preview thumbnail foto]            │
  └────────────────────────────────────────────────────┘
```

**Logic:**
- Pilih mesin → dropdown part otomatis load: `partApi.list(mesin_id)`
- Upload foto → `POST /api/sisi-foto` dengan multipart/form-data
- Backend simpan foto ke folder `uploads/` di server
- Tampilkan thumbnail preview setelah upload berhasil
- Bisa upload foto berbeda untuk mesin berbeda pada sisi yang sama

**Di backend Express.js:**
- Gunakan `multer` untuk handle file upload
- Simpan ke folder `uploads/sisi-foto/`
- Kembalikan URL file yang bisa diakses

---

## CATATAN PENTING UNTUK AI CODE ASSISTANT

1. **Jangan ubah file yang tidak perlu** — hanya ubah file yang disebutkan di setiap priority

2. **Pertahankan pattern coding yang sudah ada:**
   - Gunakan `async/await` bukan `.then()`
   - State management pakai `useState` + `useEffect`
   - API call melalui `api.js` (jangan fetch langsung)
   - Error handling pakai `try/catch` dengan setState error
   - Loading state selalu ada saat fetch data

3. **CSS:** Pertahankan style yang sudah ada, tambahkan class baru di file CSS yang sudah ada atau buat CSS file baru yang naming-nya konsisten

4. **Backward compatibility:** Data submission lama yang `mesin_id` sudah ada tetap valid; yang berubah adalah frontend kini harus memilih mesin saat create submission baru

5. **Kerjakan satu priority selesai dulu sebelum pindah ke priority berikutnya**

6. **Setiap selesai satu priority, test dulu** — pastikan tidak ada error sebelum lanjut ke priority berikutnya

7. **File migration SQL** — jalankan di database sebelum menjalankan backend yang sudah diupdate

---

## URUTAN EKSEKUSI YANG DISARANKAN

```
1. Jalankan migrations/001_master_update.sql di MySQL
2. Update backend API (Express.js) — tambah endpoint baru
3. Update api.js di frontend — tambah function baru
4. Rename cavity→shot_number dan laporan→hasil checksheet (global find-replace)
5. Buat PICManagementPage.jsx + register di router + sidebar
6. Update ChecksheetFillGrid.jsx — ganti TTD dengan dropdown PIC
7. Update TemplateBuilderPage.jsx — tambah konfigurasi sisi RH/LH
8. Update MesinPage.jsx — tambah Part Management
9. Update ChecksheetFillGrid.jsx — tambah layout sisi + foto + BNF + Judge Ring
10. Update LaporanPage.jsx + pdfUtils.js — tampilkan data baru
11. Upload foto sisi di TemplateBuilderPage.jsx
```
