-- ============================================================
-- Migration: 001_master_update.sql
-- Project: Master Checksheet v2
-- Deskripsi: Database schema update sesuai PROMPT_DEVELOPMENT.md
-- Jalankan SEBELUM mengupdate backend API
-- ============================================================

USE master_checksheet_v2;

-- ============================================================
-- 1a. ALTER TABLE submission — perubahan kolom
-- ============================================================

-- Rename cavity → shot_number
ALTER TABLE submission CHANGE cavity shot_number INT DEFAULT NULL;

-- Hapus toleransi_min dan toleransi_max, ganti dengan satu kolom toleransi
ALTER TABLE submission
  DROP COLUMN toleransi_min,
  DROP COLUMN toleransi_max,
  ADD COLUMN toleransi DECIMAL(10,2) DEFAULT NULL AFTER berat_std;

-- Tambah kolom pic_role dan pic_id (FK ke tabel pic yang akan dibuat)
-- ttd_operator akan di-drop setelah tabel pic siap
ALTER TABLE submission
  ADD COLUMN pic_role ENUM('TL','GL','KY') DEFAULT NULL AFTER selesai_at,
  ADD COLUMN pic_id CHAR(36) DEFAULT NULL AFTER pic_role;

-- Drop kolom ttd_operator (base64 tanda tangan lama)
ALTER TABLE submission DROP COLUMN ttd_operator;

-- ============================================================
-- 1b. Tabel baru: pic — PIC Management
-- ============================================================

CREATE TABLE IF NOT EXISTS pic (
  id            CHAR(36)     NOT NULL DEFAULT (UUID()),
  nama          VARCHAR(100) NOT NULL,
  nik           VARCHAR(50)  DEFAULT NULL,
  role          ENUM('TL','GL','KY') NOT NULL,
  sc_id         CHAR(36)     NOT NULL,
  departemen_id CHAR(36)     DEFAULT NULL,
  area_id       CHAR(36)     DEFAULT NULL,
  aktif         TINYINT(1)   NOT NULL DEFAULT 1,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY fk_pic_sc         (sc_id),
  KEY fk_pic_dept       (departemen_id),
  KEY fk_pic_area       (area_id),
  CONSTRAINT fk_pic_sc   FOREIGN KEY (sc_id)         REFERENCES sc(id)         ON DELETE RESTRICT,
  CONSTRAINT fk_pic_dept FOREIGN KEY (departemen_id) REFERENCES departemen(id) ON DELETE RESTRICT,
  CONSTRAINT fk_pic_area FOREIGN KEY (area_id)       REFERENCES area(id)       ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 1c. Tabel baru: part — Part per Mesin
-- ============================================================

CREATE TABLE IF NOT EXISTS part (
  id         CHAR(36)     NOT NULL DEFAULT (UUID()),
  mesin_id   CHAR(36)     NOT NULL,
  nama       VARCHAR(100) NOT NULL,
  kode       VARCHAR(50)  DEFAULT NULL,
  aktif      TINYINT(1)   NOT NULL DEFAULT 1,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY fk_part_mesin (mesin_id),
  CONSTRAINT fk_part_mesin FOREIGN KEY (mesin_id) REFERENCES mesin(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 1d. Tabel baru: template_item_sisi — RH/LH per Template Item
-- ============================================================

CREATE TABLE IF NOT EXISTS template_item_sisi (
  id          CHAR(36)    NOT NULL DEFAULT (UUID()),
  template_id CHAR(36)    NOT NULL,
  nama_sisi   VARCHAR(50) NOT NULL,   -- contoh: 'FR View', 'RR View', 'RH', 'LH'
  urutan      INT         NOT NULL DEFAULT 0,
  aktif       TINYINT(1)  NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  KEY fk_sisi_template (template_id),
  CONSTRAINT fk_sisi_template FOREIGN KEY (template_id) REFERENCES template(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 1e. Tambah kolom sisi_id di template_item
-- ============================================================

ALTER TABLE template_item
  ADD COLUMN sisi_id CHAR(36) DEFAULT NULL AFTER template_id,
  ADD CONSTRAINT fk_titem_sisi FOREIGN KEY (sisi_id) REFERENCES template_item_sisi(id) ON DELETE SET NULL;

-- ============================================================
-- 1f. Tabel baru: sisi_foto — Foto per Sisi per Mesin
-- ============================================================

CREATE TABLE IF NOT EXISTS sisi_foto (
  id                   CHAR(36) NOT NULL DEFAULT (UUID()),
  template_item_sisi_id CHAR(36) NOT NULL,
  mesin_id             CHAR(36) NOT NULL,
  part_id              CHAR(36) DEFAULT NULL,
  foto_url             TEXT     NOT NULL,           -- path/URL gambar yang diupload
  created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY fk_sfoto_sisi  (template_item_sisi_id),
  KEY fk_sfoto_mesin (mesin_id),
  CONSTRAINT fk_sfoto_sisi  FOREIGN KEY (template_item_sisi_id) REFERENCES template_item_sisi(id) ON DELETE CASCADE,
  CONSTRAINT fk_sfoto_mesin FOREIGN KEY (mesin_id)             REFERENCES mesin(id)              ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 1g. Tabel baru: bnf_item — Temuan BNF per Submission
-- ============================================================

CREATE TABLE IF NOT EXISTS bnf_item (
  id               CHAR(36)       NOT NULL DEFAULT (UUID()),
  submission_id    CHAR(36)       NOT NULL,
  sisi_id          CHAR(36)       NOT NULL,           -- sisi mana yang ada temuan
  template_item_id CHAR(36)       DEFAULT NULL,       -- item checklist bermasalah (NULL = temuan foto manual)
  jenis_temuan     CHAR(1)        NOT NULL,            -- 'A', 'B', 'C', dst.
  keterangan       TEXT           DEFAULT NULL,
  tap_x            DECIMAL(5,4)   DEFAULT NULL,        -- posisi tap pada foto (0.0 - 1.0 relatif width)
  tap_y            DECIMAL(5,4)   DEFAULT NULL,        -- posisi tap pada foto (0.0 - 1.0 relatif height)
  created_at       DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY fk_bnf_sub  (submission_id),
  KEY fk_bnf_sisi (sisi_id),
  CONSTRAINT fk_bnf_sub  FOREIGN KEY (submission_id) REFERENCES submission(id)          ON DELETE CASCADE,
  CONSTRAINT fk_bnf_sisi FOREIGN KEY (sisi_id)       REFERENCES template_item_sisi(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 1h. Tambah Foreign Key submission.pic_id → pic.id
-- ============================================================

ALTER TABLE submission
  ADD CONSTRAINT fk_sub_pic FOREIGN KEY (pic_id) REFERENCES pic(id) ON DELETE SET NULL;

-- ============================================================
-- Selesai — Migration 001_master_update.sql
-- ============================================================
