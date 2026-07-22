const express = require('express');
const path = require('path');
const fs = require('fs');
const { prisma } = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(authenticate);

// Pastikan direktori uploads ada
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads', 'sisi-foto');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Setup multer untuk file upload
let multer;
try {
  multer = require('multer');
} catch {
  multer = null;
}

let upload = null;
if (multer) {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname);
      const name = `sisi_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`;
      cb(null, name);
    },
  });
  upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
    fileFilter: (_req, file, cb) => {
      const allowed = ['image/jpeg', 'image/png', 'image/webp'];
      cb(null, allowed.includes(file.mimetype));
    },
  });
}

// GET /api/sisi-foto?template_item_sisi_id=xxx&mesin_id=yyy
router.get('/', async (req, res) => {
  try {
    const { template_item_sisi_id, mesin_id } = req.query;
    if (!template_item_sisi_id) {
      return res.status(400).json({ error: 'template_item_sisi_id wajib disertakan.' });
    }

    const whereClause = { template_item_sisi_id };
    if (mesin_id && mesin_id !== 'no-mesin') {
      whereClause.mesin_id = mesin_id;
    }

    let data = await prisma.sisi_foto.findMany({
      where: whereClause,
      include: {
        part: { select: { id: true, nama: true, kode: true } },
      },
      orderBy: { created_at: 'desc' },
    });

    // Fallback: Jika tidak ada foto spesifik untuk mesin_id ini, cari foto berdasarkan template_item_sisi_id
    if (data.length === 0 && mesin_id && mesin_id !== 'no-mesin') {
      data = await prisma.sisi_foto.findMany({
        where: { template_item_sisi_id },
        include: {
          part: { select: { id: true, nama: true, kode: true } },
        },
        orderBy: { created_at: 'desc' },
      });
    }

    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/sisi-foto — upload foto (multipart/form-data)
router.post(
  '/',
  authorize('admin', 'gl', 'tl'),
  (req, res, next) => {
    if (!upload) {
      return res.status(500).json({ error: 'Multer tidak tersedia. Jalankan: npm install multer' });
    }
    upload.single('foto')(req, res, next);
  },
  async (req, res) => {
    try {
      const { template_item_sisi_id, mesin_id, part_id } = req.body;
      if (!template_item_sisi_id) {
        return res.status(400).json({ error: 'template_item_sisi_id wajib diisi.' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'File foto wajib disertakan.' });
      }

      let finalMesinId = mesin_id;
      if (!finalMesinId || finalMesinId === 'no-mesin') {
        const firstMesin = await prisma.mesin.findFirst({ select: { id: true } });
        if (firstMesin) finalMesinId = firstMesin.id;
      }

      if (!finalMesinId) {
        return res.status(400).json({ error: 'mesin_id wajib diisi (tidak ada mesin di database).' });
      }

      // URL publik foto
      const foto_url = `/uploads/sisi-foto/${req.file.filename}`;

      const foto = await prisma.sisi_foto.create({
        data: {
          template_item_sisi_id,
          mesin_id: finalMesinId,
          part_id: part_id ?? null,
          foto_url,
        },
        include: {
          part: { select: { id: true, nama: true, kode: true } },
        },
      });
      res.status(201).json(foto);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// DELETE /api/sisi-foto/:id — hapus foto (admin/gl/tl)
router.delete('/:id', authorize('admin', 'gl', 'tl'), async (req, res) => {
  try {
    const foto = await prisma.sisi_foto.findUnique({ where: { id: req.params.id } });
    if (!foto) return res.status(404).json({ error: 'Foto tidak ditemukan.' });

    // Hapus file fisik jika ada
    if (foto.foto_url) {
      const filePath = path.join(__dirname, '..', '..', foto.foto_url);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await prisma.sisi_foto.delete({ where: { id: req.params.id } });
    res.json({ message: 'Foto berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
