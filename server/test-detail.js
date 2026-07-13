const { prisma } = require('./src/lib/prisma'); 
async function main() { 
  require('dotenv').config(); 
  const data = await prisma.template.findUnique({where: {id: '053434b2-5a30-11f1-a52e-0a0027000011'}, include: {template_item: {where: {aktif: true}}}}); 
  console.log(data); 
} 
main().catch(console.error).finally(()=>prisma.$disconnect());
