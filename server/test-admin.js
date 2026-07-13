const jwt = require('jsonwebtoken'); 
const { prisma } = require('./src/lib/prisma'); 
async function main() { 
  require('dotenv').config(); 
  const user = await prisma.users.findFirst({where: {role: 'admin'}}); 
  const token = jwt.sign({ id: user.id, username: user.username, role: user.role, sc_id: user.sc_id, departemen_id: user.departemen_id }, process.env.JWT_SECRET || 'secret'); 
  const res = await fetch('http://localhost:3001/api/mesin-template', {headers: {Authorization: 'Bearer '+token}}); 
  const text = await res.text(); 
  console.log(text.substring(0, 500)); 
} 
main().catch(console.error).finally(()=>prisma.$disconnect());
