/**
 * setup.js — Jalankan sekali untuk install deps + generate Prisma client
 * 
 * Cara: node scripts/setup.js
 */
const { execSync } = require('child_process');
const path = require('path');

const serverDir = path.join(__dirname, '..');

console.log('📦 Installing multer...');
try {
  execSync('npm install multer@1.4.5-lts.2 --save', {
    cwd: serverDir,
    stdio: 'inherit',
  });
  console.log('✓ multer installed\n');
} catch (e) {
  console.error('✗ Failed to install multer:', e.message);
}

console.log('⚙️  Generating Prisma client...');
try {
  execSync('npx prisma generate --schema=prisma/schema.prisma', {
    cwd: serverDir,
    stdio: 'inherit',
  });
  console.log('✓ Prisma client generated\n');
} catch (e) {
  console.error('✗ Failed to generate Prisma client:', e.message);
}

console.log('✅ Setup complete! Restart the server if it is running.');
