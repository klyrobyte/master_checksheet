const express = require('express');
const { prisma } = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(authenticate);

// GET /api/area?departemen_id=xxx
router.get('/', async (req, res) => {
  try {
    const { departemen_id } = req.query;
    const user = req.user;
    const where = { aktif: true };

    if (user.role !== 'admin') {
      if (user.departemen_id) {
        where.departemen_id = user.departemen_id;
      } else if (user.sc_id) {
        where.departemen = { sc_id: user.sc_id };
      }
    } else if (user.sc_id) {
      where.departemen = { sc_id: user.sc_id };
      if (departemen_id) {
        where.departemen_id = departemen_id;
      }
    } else {
      if (departemen_id) {
        where.departemen_id = departemen_id;
      }
    }
    const data = await prisma.area.findMany({
      where,
      include: {
        departemen: { select: { id: true, nama: true } },
        _count: { select: { mesin: true, users: true } },
      },
      orderBy: { nama: 'asc' },
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/area/:id
router.get('/:id', async (req, res) => {
  try {
    const data = await prisma.area.findUnique({
      where: { id: req.params.id },
      include: { departemen: true },
    });
    if (!data) return res.status(404).json({ error: 'Area tidak ditemukan.' });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/area
router.post('/', authorize('admin', 'gl'), async (req, res) => {
  try {
    const { departemen_id, nama } = req.body;
    if (!departemen_id || !nama) return res.status(400).json({ error: 'departemen_id dan nama wajib diisi.' });
    const area = await prisma.area.create({ data: { departemen_id, nama } });
    res.status(201).json(area);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/area/:id
router.put('/:id', authorize('admin', 'gl'), async (req, res) => {
  try {
    const { nama, aktif } = req.body;
    const area = await prisma.area.update({ where: { id: req.params.id }, data: { nama, aktif } });
    res.json(area);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/area/:id (soft delete)
router.delete('/:id', authorize('admin'), async (req, res) => {
  try {
    await prisma.area.update({ where: { id: req.params.id }, data: { aktif: false } });
    res.json({ message: 'Area berhasil dinonaktifkan.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
