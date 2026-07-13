const express = require('express');
const { prisma } = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(authenticate);

// GET /api/sc — daftar semua SC
router.get('/', async (req, res) => {
  try {
    const data = await prisma.sc.findMany({
      orderBy: { kode: 'asc' },
      include: {
        _count: { select: { departemen: true, users: true } },
      },
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/sc — tambah SC baru (admin only)
router.post('/', authorize('admin'), async (req, res) => {
  try {
    const { kode, nama, lokasi } = req.body;
    if (!kode || !nama) return res.status(400).json({ error: 'Kode dan nama wajib diisi.' });

    const sc = await prisma.sc.create({ data: { kode, nama, lokasi: lokasi ?? '' } });
    res.status(201).json(sc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/sc/:id
router.put('/:id', authorize('admin'), async (req, res) => {
  try {
    const { kode, nama, lokasi, aktif } = req.body;
    const sc = await prisma.sc.update({
      where: { id: req.params.id },
      data: { kode, nama, lokasi, aktif },
    });
    res.json(sc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/sc/:id
router.delete('/:id', authorize('admin'), async (req, res) => {
  try {
    await prisma.sc.delete({ where: { id: req.params.id } });
    res.json({ message: 'SC berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
