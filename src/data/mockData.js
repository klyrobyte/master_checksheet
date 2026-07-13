export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  GL_TL: 'gl_tl',
  OPERATOR: 'operator',
};

export const REGIONALS = ['SC 1', 'SC 2'];

export const mockSC = [
  { id: 1, kode: 'SC1', nama: 'SC 1 - Cibitung', lokasi: 'Cibitung, Bekasi', status: 'Aktif', jumlahDept: 4, jumlahMesin: 23 },
  { id: 2, kode: 'SC2', nama: 'SC 2 - Karawang', lokasi: 'Karawang, Jawa Barat', status: 'Aktif', jumlahDept: 3, jumlahMesin: 26 },
];


export const mockUsers = [
  { id: 1, name: 'Admin Utama', username: 'admin', password: 'admin123', role: ROLES.SUPER_ADMIN, regional: null, dept: null, avatar: 'AU' },
  { id: 2, name: 'Budi Santoso', username: 'budi', password: 'budi123', role: ROLES.GL_TL, regional: 'SC 1', dept: 'Welding', avatar: 'BS' },
  { id: 3, name: 'Siti Rahayu', username: 'siti', password: 'siti123', role: ROLES.GL_TL, regional: 'SC 2', dept: 'Assembly', avatar: 'SR' },
  { id: 4, name: 'Andi Operator', username: 'andi', password: 'andi123', role: ROLES.OPERATOR, regional: 'SC 1', dept: 'Welding', avatar: 'AO' },
  { id: 5, name: 'Dewi Operator', username: 'dewi', password: 'dewi123', role: ROLES.OPERATOR, regional: 'SC 2', dept: 'Assembly', avatar: 'DO' },
];

export const mockDepartemen = [
  { id: 1, nama: 'Injection', regional: 'SC 1', kode: 'INJ', jumlahMesin: 12 },
  { id: 2, nama: 'Assembly', regional: 'SC 1', kode: 'ASM-1', jumlahMesin: 8 },
  { id: 3, nama: 'Painting', regional: 'SC 2', kode: 'PNT', jumlahMesin: 5 },
  { id: 4, nama: 'Resin', regional: 'SC 1', kode: 'RSN', jumlahMesin: 3 },
  { id: 5, nama: 'Assembly Karawang', regional: 'SC 2', kode: 'ASM-2', jumlahMesin: 15 },
  { id: 6, nama: 'Welding Karawang', regional: 'SC 2', kode: 'WLD-2', jumlahMesin: 6 },
];

export const mockMesin = [
  { id: 1, kode: 'INJ-M01', nama: 'Mesin Injeksi WP-1', dept: 'Injection', regional: 'SC 1', status: 'Aktif', foto: null },
  { id: 2, kode: 'INJ-M02', nama: 'Mesin Injeksi WP-2', dept: 'Injection', regional: 'SC 1', status: 'Aktif', foto: null },
  { id: 3, kode: 'ASM-001', nama: 'Conveyor Assy Bumper', dept: 'Assembly', regional: 'SC 1', status: 'Aktif', foto: null },
  { id: 4, kode: 'ASM-002', nama: 'Conveyor Assy Instrument', dept: 'Assembly Karawang', regional: 'SC 2', status: 'Maintenance', foto: null },
  { id: 5, kode: 'PNT-001', nama: 'Spray Booth Utama', dept: 'Painting', regional: 'SC 2', status: 'Aktif', foto: null },
  { id: 6, kode: 'WLD-K01', nama: 'Mesin Las Robotik K1', dept: 'Welding Karawang', regional: 'SC 2', status: 'Aktif', foto: null },
  { id: 7, kode: 'RSN-001', nama: 'Mixer Resin A', dept: 'Resin', regional: 'SC 1', status: 'Aktif', foto: null },
];

export const mockChecksheets = [
  {
    id: 1,
    nama: 'Checksheet Injeksi - Plastik Part Bumper',
    dept: 'Injection',
    regional: 'SC 1',
    mesinId: 1,
    status: 'Aktif',
    createdBy: 'Budi Santoso',
    createdAt: '2025-04-01',
    items: [
      { id: 1, urutan: 1, label: 'SHORT-SHOT', type: 'ok_ng', standar: 'Tidak terjadi' },
      { id: 2, urutan: 2, label: 'WELDLINE', type: 'ok_ng', standar: 'Batas toleransi' },
      { id: 3, urutan: 3, label: 'BUBBLE', type: 'ok_ng', standar: 'Tidak ada gelembung' },
      { id: 4, urutan: 4, label: 'SILVER', type: 'ok_ng', standar: 'Permukaan mulus' },
      { id: 5, urutan: 5, label: 'BLACKDOT / KOTORAN', type: 'ok_ng_catatan', standar: 'Tidak ada bintik hitam' },
      { id: 6, urutan: 6, label: 'PINMARK', type: 'ok_ng', standar: 'Sesuai standar' },
      { id: 7, urutan: 7, label: 'SINKMARK', type: 'ok_ng', standar: 'Tidak ada cekungan' },
      { id: 8, urutan: 8, label: 'GORESAN', type: 'ok_ng_catatan', standar: 'Tidak baret' },
    ],
  },
  {
    id: 2,
    nama: 'Check Parameter Injeksi WP-2',
    dept: 'Injection',
    regional: 'SC 1',
    mesinId: 2,
    status: 'Aktif',
    createdBy: 'Siti Rahayu',
    createdAt: '2025-04-05',
    items: [
      { id: 1, urutan: 1, label: 'Suhu Nozzle C1', type: 'angka', standar: '220°C', satuan: '°C', min: 215, max: 225 },
      { id: 2, urutan: 2, label: 'Suhu Hopper', type: 'angka', standar: '40°C', satuan: '°C', min: 35, max: 45 },
      { id: 3, urutan: 3, label: 'Cooling Water Sensor', type: 'ok_ng', standar: 'Mengalir normal' },
    ],
  },
  {
    id: 3,
    nama: 'Checksheet Painting Spray Booth',
    dept: 'Painting',
    regional: 'SC 2',
    mesinId: 5,
    status: 'Aktif',
    createdBy: 'Siti Rahayu',
    createdAt: '2025-03-15',
    items: [
      { id: 1, urutan: 1, label: 'Daya Hisap Exhaust', type: 'ok_ng', standar: 'Hisapan kuat' },
      { id: 2, urutan: 2, label: 'Suhu Ruangan (°C)', type: 'angka', standar: '24°C ±2', satuan: '°C', min: 22, max: 26 },
      { id: 3, urutan: 3, label: 'Debu Filter', type: 'ok_ng_catatan', standar: 'Bersih/Diganti' },
      { id: 4, urutan: 4, label: 'Tekanan Udara Kompresor', type: 'angka', standar: '5 Bar', satuan: 'Bar', min: 4, max: 6 },
    ],
  },
  {
    id: 4,
    nama: 'Checksheet Welding Robotik K1',
    dept: 'Welding Karawang',
    regional: 'SC 2',
    mesinId: 6,
    status: 'Aktif',
    createdBy: 'Siti Rahayu',
    createdAt: '2025-05-02',
    items: [
      { id: 1, urutan: 1, label: 'Spatter pada Jig', type: 'ok_ng_catatan', standar: 'Bersih dari spatter' },
      { id: 2, urutan: 2, label: 'Kondisi Torch / Tip', type: 'ok_ng', standar: 'Tip terpasang kuat, tidak tersumbat' },
      { id: 3, urutan: 3, label: 'Tegangan Pendingin', type: 'angka', standar: 'Normal area hijau', satuan: 'Psi', min: 40, max: 60 },
      { id: 4, urutan: 4, label: 'Kabel Grounding', type: 'ok_ng', standar: 'Tidak Putus' },
      { id: 5, urutan: 5, label: 'MISSING WELD', type: 'ok_ng_catatan', standar: 'Pengecekan part sampel OK' },
    ],
  },
];

const today = new Date().toISOString().split('T')[0];
const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

export const mockLaporan = [
  { id: 1, tanggal: today, checksheet: 'Checksheet Injeksi - Plastik Part Bumper', mesin: 'INJ-M01', dept: 'Injection', regional: 'SC 1', operator: 'Andi Operator', shift: 'Pagi', status: 'Selesai', ngCount: 0, okCount: 8 },
  { id: 2, tanggal: today, checksheet: 'Check Parameter Injeksi WP-2', mesin: 'INJ-M02', dept: 'Injection', regional: 'SC 1', operator: 'Budi Santoso', shift: 'Pagi', status: 'Selesai', ngCount: 1, okCount: 2 },
  { id: 3, tanggal: yesterday, checksheet: 'Checksheet Injeksi - Plastik Part Bumper', mesin: 'INJ-M01', dept: 'Injection', regional: 'SC 1', operator: 'Andi Operator', shift: 'Siang', status: 'Selesai', ngCount: 0, okCount: 8 },
  { id: 4, tanggal: yesterday, checksheet: 'Checksheet Painting Spray Booth', mesin: 'PNT-001', dept: 'Painting', regional: 'SC 2', operator: 'Dewi Operator', shift: 'Siang', status: 'Selesai', ngCount: 0, okCount: 4 },
  { id: 5, tanggal: today, checksheet: 'Checksheet Welding Robotik K1', mesin: 'WLD-K01', dept: 'Welding Karawang', regional: 'SC 2', operator: 'Dewi Operator', shift: 'Pagi', status: 'Selesai', ngCount: 1, okCount: 4 },
  { id: 6, tanggal: yesterday, checksheet: 'Checksheet Welding Robotik K1', mesin: 'WLD-K01', dept: 'Welding Karawang', regional: 'SC 2', operator: 'Dewi Operator', shift: 'Malam', status: 'Selesai', ngCount: 0, okCount: 5 },
];

export const mockDashboardStats = {
  totalChecksheet: mockChecksheets.length,
  aktif: mockChecksheets.filter(c => c.status === 'Aktif').length,
  totalMesin: mockMesin.length,
  totalUser: mockUsers.length,
  submitHariIni: mockLaporan.filter(l => l.tanggal === today).length,
  ngHariIni: mockLaporan.filter(l => l.tanggal === today).reduce((a, b) => a + b.ngCount, 0),
  chartData: [
    { hari: 'Sen', ok: 12, ng: 1 },
    { hari: 'Sel', ok: 15, ng: 2 },
    { hari: 'Rab', ok: 10, ng: 0 },
    { hari: 'Kam', ok: 14, ng: 3 },
    { hari: 'Jum', ok: 11, ng: 1 },
    { hari: 'Sab', ok: 8, ng: 0 },
    { hari: 'Min', ok: 6, ng: 0 },
  ],
};
