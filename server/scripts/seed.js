/**
 * seed.js — Buat data awal: 1 SC, beberapa Departemen, 1 Admin User
 * Jalankan: node scripts/seed.js
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('../prisma/generated');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Mulai seeding database...\n');

  // ── 1. SC ──────────────────────────────────────────────────────────────
  const sc1 = await prisma.sc.upsert({
    where: { kode: 'SC1' },
    update: {},
    create: { kode: 'SC1', nama: 'SC Cibitung', lokasi: 'Cibitung, Bekasi' },
  });
  const sc2 = await prisma.sc.upsert({
    where: { kode: 'SC2' },
    update: {},
    create: { kode: 'SC2', nama: 'SC Karawang', lokasi: 'Karawang, Jawa Barat' },
  });
  console.log(`✅ SC: ${sc1.nama}, ${sc2.nama}`);

  // ── 2. Departemen SC1 ──────────────────────────────────────────────────
  const deptResin = await prisma.departemen.upsert({
    where: { sc_id_kode: { sc_id: sc1.id, kode: 'RESIN' } },
    update: {},
    create: { sc_id: sc1.id, kode: 'RESIN', nama: 'Resin Injection' },
  });
  const deptPaint = await prisma.departemen.upsert({
    where: { sc_id_kode: { sc_id: sc1.id, kode: 'PAINT' } },
    update: {},
    create: { sc_id: sc1.id, kode: 'PAINT', nama: 'Painting' },
  });
  const deptAssy = await prisma.departemen.upsert({
    where: { sc_id_kode: { sc_id: sc1.id, kode: 'ASSY' } },
    update: {},
    create: { sc_id: sc1.id, kode: 'ASSY', nama: 'Assembly' },
  });
  console.log(`✅ Departemen SC1: ${deptResin.nama}, ${deptPaint.nama}, ${deptAssy.nama}`);

  // ── 3. Departemen SC2 ──────────────────────────────────────────────────
  const deptWeld = await prisma.departemen.upsert({
    where: { sc_id_kode: { sc_id: sc2.id, kode: 'WELD' } },
    update: {},
    create: { sc_id: sc2.id, kode: 'WELD', nama: 'Welding' },
  });
  const deptQC = await prisma.departemen.upsert({
    where: { sc_id_kode: { sc_id: sc2.id, kode: 'QC' } },
    update: {},
    create: { sc_id: sc2.id, kode: 'QC', nama: 'Quality Control' },
  });
  console.log(`✅ Departemen SC2: ${deptWeld.nama}, ${deptQC.nama}`);

  // ── 4. Mesin contoh ────────────────────────────────────────────────────
  await prisma.mesin.upsert({
    where: { id: 'mesin-a1-resin-dummy-01234567890' },
    update: {},
    create: { id: 'mesin-a1-resin-dummy-01234567890', departemen_id: deptResin.id, kode: 'A1', nama: 'Mesin Inject A1', tipe: 'mesin', ton: 200 },
  }).catch(() => {});
  await prisma.mesin.create({
    data: { departemen_id: deptResin.id, kode: 'B2', nama: 'Mesin Inject B2', tipe: 'mesin', ton: 350 },
  }).catch(() => {}); // ignore duplicate

  // ── 5. Users ───────────────────────────────────────────────────────────
  const adminHash = await bcrypt.hash('admin123', 10);
  const glHash = await bcrypt.hash('gl123', 10);
  const opHash = await bcrypt.hash('op123', 10);

  const admin = await prisma.users.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      nama: 'Administrator',
      nik: '000001',
      username: 'admin',
      password_hash: adminHash,
      role: 'admin',
      aktif: true,
    },
  });

  const gl = await prisma.users.upsert({
    where: { username: 'gl_resin' },
    update: {},
    create: {
      nama: 'Budi Santoso (GL)',
      nik: '001001',
      username: 'gl_resin',
      password_hash: glHash,
      role: 'gl',
      sc_id: sc1.id,
      departemen_id: deptResin.id,
      aktif: true,
    },
  });

  const op = await prisma.users.upsert({
    where: { username: 'operator1' },
    update: {},
    create: {
      nama: 'Pak Agus',
      nik: '002001',
      username: 'operator1',
      password_hash: opHash,
      role: 'pengawas',
      sc_id: sc1.id,
      departemen_id: deptResin.id,
      aktif: true,
    },
  });

  console.log('\n✅ Users berhasil dibuat:');
  console.log('   👤 Admin   → username: admin      | password: admin123');
  console.log('   👤 GL      → username: gl_resin   | password: gl123');
  console.log('   👤 Operator→ username: operator1  | password: op123');

  console.log('\n🎉 Seeding selesai! Silakan login ke aplikasi.');
}

main()
  .catch(e => { console.error('❌ Error:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
