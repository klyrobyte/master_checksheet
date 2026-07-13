require('dotenv').config();
const mysql = require('mysql2/promise');

async function main() {
  const url = process.env.DATABASE_URL;
  // Parse mysql://user:pass@host:port/db (pass can be empty)
  const match = url.match(/mysql:\/\/([^:@]+):?([^@]*)@([^:]+):(\d+)\/(.+)/);
  if (!match) { console.error('Cannot parse DATABASE_URL:', url); process.exit(1); }
  const [, user, password, host, port, database] = match;

  const conn = await mysql.createConnection({ host, port: +port, user, password: password || '', database });

  // Step 1: Change enum column to VARCHAR temporarily
  await conn.execute("ALTER TABLE users MODIFY COLUMN role VARCHAR(20) NOT NULL DEFAULT 'operator'");
  console.log('✅ Changed role to VARCHAR');

  // Step 2: Migrate values
  await conn.execute("UPDATE users SET role = 'operator' WHERE role = 'pengawas'");
  console.log('✅ Migrated pengawas → operator');

  await conn.end();
}

main().catch(e => { console.error('Error:', e.message); process.exit(1); });
