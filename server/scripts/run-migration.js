// run-migration.js
// Jalankan: node scripts/run-migration.js
// Pastikan server/.env sudah benar sebelum menjalankan

const mysql = require('mysql2/promise');
require('dotenv').config();

// Parse DATABASE_URL dari .env
// Format: mysql://user:password@host:port/dbname
const dbUrl = new URL(process.env.DATABASE_URL);

const config = {
  host:     dbUrl.hostname,
  port:     parseInt(dbUrl.port) || 3306,
  user:     dbUrl.username,
  password: dbUrl.password || '',
  database: dbUrl.pathname.replace('/', ''),
};

console.log(`Connecting to MySQL: ${config.user}@${config.host}:${config.port}/${config.database}`);

async function runMigration() {
  const conn = await mysql.createConnection(config);

  const steps = [
    {
      label: '1a. Rename cavity -> shot_number',
      sql: 'ALTER TABLE submission CHANGE cavity shot_number INT DEFAULT NULL',
    },
    {
      label: '1a. Drop toleransi_min/max, add toleransi',
      sql: `ALTER TABLE submission
              DROP COLUMN toleransi_min,
              DROP COLUMN toleransi_max,
              ADD COLUMN toleransi DECIMAL(10,2) DEFAULT NULL AFTER berat_std`,
    },
    {
      label: '1a. Add pic_role, pic_id columns',
      sql: `ALTER TABLE submission
              ADD COLUMN pic_role ENUM('TL','GL','KY') DEFAULT NULL AFTER selesai_at,
              ADD COLUMN pic_id CHAR(36) DEFAULT NULL AFTER pic_role`,
    },
    {
      label: '1a. Drop ttd_operator',
      sql: 'ALTER TABLE submission DROP COLUMN ttd_operator',
    },
    {
      label: '1b. Create table pic',
      sql: `CREATE TABLE IF NOT EXISTS pic (
        id            CHAR(36)             NOT NULL DEFAULT (UUID()),
        nama          VARCHAR(100)         NOT NULL,
        nik           VARCHAR(50)          DEFAULT NULL,
        role          ENUM('TL','GL','KY') NOT NULL,
        sc_id         CHAR(36)             NOT NULL,
        departemen_id CHAR(36)             DEFAULT NULL,
        area_id       CHAR(36)             DEFAULT NULL,
        aktif         TINYINT(1)           NOT NULL DEFAULT 1,
        created_at    DATETIME             NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY fk_pic_sc   (sc_id),
        KEY fk_pic_dept (departemen_id),
        KEY fk_pic_area (area_id),
        CONSTRAINT fk_pic_sc   FOREIGN KEY (sc_id)         REFERENCES sc(id)         ON DELETE RESTRICT,
        CONSTRAINT fk_pic_dept FOREIGN KEY (departemen_id) REFERENCES departemen(id) ON DELETE RESTRICT,
        CONSTRAINT fk_pic_area FOREIGN KEY (area_id)       REFERENCES area(id)       ON DELETE RESTRICT
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    },
    {
      label: '1c. Create table part',
      sql: `CREATE TABLE IF NOT EXISTS part (
        id         CHAR(36)     NOT NULL DEFAULT (UUID()),
        mesin_id   CHAR(36)     NOT NULL,
        nama       VARCHAR(100) NOT NULL,
        kode       VARCHAR(50)  DEFAULT NULL,
        aktif      TINYINT(1)   NOT NULL DEFAULT 1,
        created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY fk_part_mesin (mesin_id),
        CONSTRAINT fk_part_mesin FOREIGN KEY (mesin_id) REFERENCES mesin(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    },
    {
      label: '1d. Create table template_item_sisi',
      sql: `CREATE TABLE IF NOT EXISTS template_item_sisi (
        id          CHAR(36)    NOT NULL DEFAULT (UUID()),
        template_id CHAR(36)    NOT NULL,
        nama_sisi   VARCHAR(50) NOT NULL,
        urutan      INT         NOT NULL DEFAULT 0,
        aktif       TINYINT(1)  NOT NULL DEFAULT 1,
        PRIMARY KEY (id),
        KEY fk_sisi_template (template_id),
        CONSTRAINT fk_sisi_template FOREIGN KEY (template_id) REFERENCES template(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    },
    {
      label: '1e. Add sisi_id to template_item',
      sql: `ALTER TABLE template_item
              ADD COLUMN sisi_id CHAR(36) DEFAULT NULL AFTER template_id,
              ADD CONSTRAINT fk_titem_sisi FOREIGN KEY (sisi_id) REFERENCES template_item_sisi(id) ON DELETE SET NULL`,
    },
    {
      label: '1f. Create table sisi_foto',
      sql: `CREATE TABLE IF NOT EXISTS sisi_foto (
        id                    CHAR(36) NOT NULL DEFAULT (UUID()),
        template_item_sisi_id CHAR(36) NOT NULL,
        mesin_id              CHAR(36) NOT NULL,
        part_id               CHAR(36) DEFAULT NULL,
        foto_url              TEXT     NOT NULL,
        created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY fk_sfoto_sisi  (template_item_sisi_id),
        KEY fk_sfoto_mesin (mesin_id),
        CONSTRAINT fk_sfoto_sisi  FOREIGN KEY (template_item_sisi_id) REFERENCES template_item_sisi(id) ON DELETE CASCADE,
        CONSTRAINT fk_sfoto_mesin FOREIGN KEY (mesin_id)              REFERENCES mesin(id)              ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    },
    {
      label: '1g. Create table bnf_item',
      sql: `CREATE TABLE IF NOT EXISTS bnf_item (
        id               CHAR(36)     NOT NULL DEFAULT (UUID()),
        submission_id    CHAR(36)     NOT NULL,
        sisi_id          CHAR(36)     NOT NULL,
        template_item_id CHAR(36)     DEFAULT NULL,
        jenis_temuan     CHAR(1)      NOT NULL,
        keterangan       TEXT         DEFAULT NULL,
        tap_x            DECIMAL(5,4) DEFAULT NULL,
        tap_y            DECIMAL(5,4) DEFAULT NULL,
        created_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY fk_bnf_sub  (submission_id),
        KEY fk_bnf_sisi (sisi_id),
        CONSTRAINT fk_bnf_sub  FOREIGN KEY (submission_id) REFERENCES submission(id)          ON DELETE CASCADE,
        CONSTRAINT fk_bnf_sisi FOREIGN KEY (sisi_id)       REFERENCES template_item_sisi(id) ON DELETE RESTRICT
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    },
    {
      label: '1h. Add FK submission.pic_id -> pic.id',
      sql: `ALTER TABLE submission
              ADD CONSTRAINT fk_sub_pic FOREIGN KEY (pic_id) REFERENCES pic(id) ON DELETE SET NULL`,
    },
  ];

  let successCount = 0;
  let skipCount = 0;
  let errorCount = 0;

  for (const step of steps) {
    process.stdout.write(`  ${step.label}... `);
    try {
      await conn.execute(step.sql);
      console.log('✓ OK');
      successCount++;
    } catch (err) {
      // Tangani error yang berarti "sudah ada / sudah dilakukan"
      const knownSkips = [
        'Duplicate column name',
        'Duplicate key name',
        'Table',
        "Can't DROP",
        "already exists",
        "Unknown column",
        "Multiple primary key defined",
      ];
      const isSkip = knownSkips.some(k => err.message.includes(k));

      if (isSkip) {
        console.log(`⚠ SKIP (sudah ada: ${err.message.substring(0, 80)})`);
        skipCount++;
      } else {
        console.log(`✗ ERROR: ${err.message}`);
        errorCount++;
      }
    }
  }

  await conn.end();

  console.log('');
  console.log('====================================');
  console.log(`Migration selesai:`);
  console.log(`  ✓ Berhasil : ${successCount}`);
  console.log(`  ⚠ Skip     : ${skipCount}`);
  console.log(`  ✗ Error    : ${errorCount}`);
  console.log('====================================');

  if (errorCount > 0) {
    process.exit(1);
  }
}

runMigration().catch(err => {
  console.error('Fatal error:', err.message);
  process.exit(1);
});
