USE master_checksheet_v2;

-- 1. Tambah kolom no_part pada tabel template
ALTER TABLE template
  ADD COLUMN no_part VARCHAR(100) DEFAULT NULL AFTER nama_part;

-- 2. Ubah kolom shift pada template dari ENUM menjadi VARCHAR untuk multi-value
ALTER TABLE template
  MODIFY COLUMN shift VARCHAR(10) DEFAULT NULL;
-- Catatan: nilai lama 'A', 'B', 'C' tetap valid. 'C' tidak akan dipakai lagi di UI.
