require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { PrismaClient } = require('../prisma/generated');
const prisma = new PrismaClient();

prisma.sc.count()
  .then(c => {
    console.log('✅ DB terhubung! Jumlah SC:', c);
    return prisma.$disconnect();
  })
  .catch(e => {
    console.error('❌ DB Error:', e.message);
    return prisma.$disconnect();
  });
