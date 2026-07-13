require('dotenv').config();
const { PrismaClient } = require('../prisma/generated');
const prisma = new PrismaClient();

async function main() {
  // Find SC1 and Resin dept
  const sc1 = await prisma.sc.findFirst({ where: { kode: 'SC1' } });
  const resin = await prisma.departemen.findFirst({ where: { nama: { contains: 'Resin' } } });
  const factory2 = await prisma.area.findFirst({ where: { nama: 'Factory 2' } });

  if (!sc1 || !resin) { console.error('SC1 or Resin not found'); return; }

  // Update operator1 → proper operator with Shift A, Factory 2
  await prisma.users.update({
    where: { username: 'operator1' },
    data: {
      role: 'operator',
      shift: 'A',
      sc_id: sc1.id,
      departemen_id: resin.id,
      area_id: factory2?.id ?? null,
    }
  });
  console.log('✅ operator1 updated: role=operator, shift=A, dept=Resin Injection, area=Factory 2');

  // Update gl_resin → GL with no specific shift (all shifts)
  await prisma.users.update({
    where: { username: 'gl_resin' },
    data: {
      role: 'gl',
      sc_id: sc1.id,
      departemen_id: resin.id,
    }
  });
  console.log('✅ gl_resin updated: role=gl, dept=Resin Injection');

  console.log('Done!');
}

main()
  .catch(e => { console.error('Error:', e.message); process.exit(1); })
  .finally(() => prisma.$disconnect());
