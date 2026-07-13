require('dotenv').config();
const { PrismaClient } = require('../prisma/generated');
const prisma = new PrismaClient();

async function main() {
  // Find Resin Injection dept
  const resin = await prisma.departemen.findFirst({ where: { nama: { contains: 'Resin' } } });
  if (!resin) { console.error('Departemen Resin Injection not found!'); return; }

  console.log('Found dept:', resin.nama, resin.id);

  // Create areas
  const areas = [
    { nama: 'Factory 2' },
    { nama: 'Factory 3 & 4' },
  ];

  for (const a of areas) {
    const exists = await prisma.area.findFirst({ where: { departemen_id: resin.id, nama: a.nama } });
    if (exists) { console.log('Already exists:', a.nama); continue; }
    const created = await prisma.area.create({ data: { departemen_id: resin.id, nama: a.nama } });
    console.log('Created area:', created.nama, created.id);
  }

  console.log('Done!');
}

main()
  .catch(e => { console.error('Error:', e.message); process.exit(1); })
  .finally(() => prisma.$disconnect());
