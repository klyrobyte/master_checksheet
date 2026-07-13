const express = require('express');
const { prisma } = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(authenticate);

// GET /api/part?mesin_id=xxx — list part berdasarkan mesin
router.get('/', async (req, res) => {
  try {
    const { mesin_id } = req.query;
    if (!mesin_id) {
      return res.status(400).json({ error: 'mesin_id wajib disertakan.' });
    }

    const data = await prisma.part.findMany({
      where:   { mesin_id, aktif: true },
      orderBy: { nama: 'asc' },
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/part — create part baru
router.post('/', authorize('admin', 'gl', 'tl'), async (req, res) => {
  try {
    const { mesin_id, nama, kode } = req.body;
    if (!mesin_id || !nama) {
      return res.status(400).json({ error: 'mesin_id dan nama wajib diisi.' });
    }

    const part = await prisma.part.create({
      data: {
        mesin_id,
        nama,
        kode: kode ?? null,
      },
    });
    res.status(201).json(part);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/part/:id — update part
router.put('/:id', authorize('admin', 'gl', 'tl'), async (req, res) => {
  try {
    const { nama, kode, aktif } = req.body;

    const part = await prisma.part.update({
      where: { id: req.params.id },
      data: {
        ...(nama  !== undefined && { nama }),
        ...(kode  !== undefined && { kode: kode || null }),
        ...(aktif !== undefined && { aktif }),
      },
    });
    res.json(part);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/part/:id — soft delete
router.delete('/:id', authorize('admin', 'gl', 'tl'), async (req, res) => {
  try {
    await prisma.part.update({
      where: { id: req.params.id },
      data:  { aktif: false },
    });
    res.json({ message: 'Part berhasil dinonaktifkan.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
