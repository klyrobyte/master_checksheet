/**
 * cleanup.js — Hapus departemen duplikat & sisakan hanya data yang bersih
 * Jalankan: node scripts/cleanup.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { PrismaClient } = require('../prisma/generated');
const prisma = new PrismaClient();

async function main() {
  console.log('🧹 Membersihkan data duplikat departemen...\n');

  // Hapus semua departemen yang dibuat oleh seed lama (kode lama: ASM, PNT, QC, RSN)
  // dan sisakan hanya 1 departemen Resin per SC1
  const sc1 = await prisma.sc.findUnique({ where: { kode: 'SC1' } });
  const sc2 = await prisma.sc.findUnique({ where: { kode: 'SC2' } });

  if (!sc1 || !sc2) {
    console.error('SC tidak ditemukan!');
    return;
  }

  // Lepas kaitan user dari departemen dulu (foreign key)
  await prisma.users.updateMany({
    where: { sc_id: { in: [sc1.id, sc2.id] } },
    data: { departemen_id: null },
  });
  console.log('✅ User departemen references cleared');

  // Hapus semua dept SC1 dulu
  const deletedSC1 = await prisma.departemen.deleteMany({
    where: { sc_id: sc1.id },
  });
  console.log(`✅ Dihapus ${deletedSC1.count} departemen SC1 lama`);

  // Hapus semua dept SC2
  const deletedSC2 = await prisma.departemen.deleteMany({
    where: { sc_id: sc2.id },
  });
  console.log(`✅ Dihapus ${deletedSC2.count} departemen SC2 lama`);

  // Buat ulang hanya Resin Injection di SC1
  const resin = await prisma.departemen.create({
    data: { sc_id: sc1.id, kode: 'RESIN', nama: 'Resin Injection', aktif: true },
  });
  console.log(`✅ Dibuat: ${resin.nama} (${resin.kode}) di SC1`);

  console.log('\n🎉 Database bersih! Hanya ada 1 departemen: Resin Injection (SC1)');
  console.log('   Tambahkan departemen lain melalui menu Departement Management.');
}

main()
  .catch(e => { console.error('❌ Error:', e.message); process.exit(1); })
  .finally(() => prisma.$disconnect());
