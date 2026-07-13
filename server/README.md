# Master Checksheet — Cara Menjalankan

## Arsitektur
```
react-app/  → Frontend React (Vite) — port 5173
server/     → Backend Express + Prisma — port 3001
```

## Cara Menjalankan (setiap sesi kerja)

### 1. Jalankan Backend (Terminal 1)
```bash
cd server
npm run dev
# → Berjalan di http://localhost:3001
```

### 2. Jalankan Frontend (Terminal 2)
```bash
cd react-app
npm run dev
# → Berjalan di http://localhost:5173
```

## Akun Login (untuk testing)
| Username   | Password  | Role     |
|------------|-----------|----------|
| admin      | admin123  | Admin    |
| gl_resin   | gl123     | GL       |
| operator1  | op123     | Pengawas |

> **Catatan:** Jika ada user lama dari database sebelumnya, gunakan password lama.  
> Untuk buat ulang data awal: `node scripts/seed.js`

## API Endpoints
- `POST /api/auth/login` — Login, return JWT token
- `GET  /api/sc` — Daftar SC
- `GET  /api/departemen?sc_id=xxx` — Departemen per SC
- `GET  /api/dashboard?tanggal=YYYY-MM-DD&departemen_id=xxx` — Data dashboard
- `GET  /api/dashboard/tren?departemen_id=xxx` — Tren 7 hari
- `GET  /api/laporan?tanggal_dari=...&tanggal_sampai=...` — Laporan detail
- `GET  /api/submission/:id` — Detail submission beserta semua item operator
