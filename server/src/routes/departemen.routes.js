const express = require('express');
const { prisma } = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(authenticate);

// GET /api/departemen?sc_id=xxx
// Jika admin → bisa minta semua SC, jika gl/tl → hanya SC mereka
router.get('/', async (req, res) => {
  try {
    const { sc_id } = req.query;
    const user = req.user;

    // Scope: Super Admin (sc_id is null) can see all or filter by sc_id.
    // Anyone else with an assigned sc_id is strictly locked to their own SC.
    let scFilter = sc_id ? { sc_id } : {};
    if (user.sc_id) {
      scFilter = { sc_id: user.sc_id };
    }

    const data = await prisma.departemen.findMany({
      where: { ...scFilter, aktif: true },
      include: {
        sc: { select: { id: true, kode: true, nama: true } },
        area: { where: { aktif: true } },
        template: { where: { aktif: true }, select: { tipe_pengisian: true } },
        _count: { select: { mesin: true, template: true, users: true } },
      },
      orderBy: [{ sc: { kode: 'asc' } }, { kode: 'asc' }],
    });

    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/departemen/:id — detail satu departemen
router.get('/:id', async (req, res) => {
  try {
    const data = await prisma.departemen.findUnique({
      where: { id: req.params.id },
      include: {
        sc: { select: { id: true, kode: true, nama: true } },
        area: { where: { aktif: true } },
        mesin: { where: { aktif: true }, orderBy: { kode: 'asc' } },
        template: {
          where: { aktif: true },
          select: { id: true, nama: true, shift: true, _count: { select: { submission: true, template_item: true } } },
          orderBy: { nama: 'asc' },
        },
        _count: { select: { mesin: true, template: true, users: true } },
      },
    });
    if (!data) return res.status(404).json({ error: 'Departemen tidak ditemukan.' });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/departemen
router.post('/', authorize('admin', 'gl'), async (req, res) => {
  try {
    const { sc_id, kode, nama } = req.body;
    if (!sc_id || !kode || !nama) return res.status(400).json({ error: 'sc_id, kode, dan nama wajib diisi.' });

    const dept = await prisma.departemen.create({ data: { sc_id, kode, nama } });
    res.status(201).json(dept);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/departemen/:id
router.put('/:id', authorize('admin', 'gl'), async (req, res) => {
  try {
    const { kode, nama, aktif } = req.body;
    const dept = await prisma.departemen.update({
      where: { id: req.params.id },
      data: { kode, nama, aktif },
    });
    if (req.body.areas && Array.isArray(req.body.areas)) {
      await prisma.area.deleteMany({ where: { departemen_id: req.params.id } });
      const areaData = req.body.areas.map(a => ({ departemen_id: dept.id, nama: a.trim() })).filter(a => a.nama);
      if (areaData.length > 0) {
        await prisma.area.createMany({ data: areaData });
      }
    }
    const fullDept = await prisma.departemen.findUnique({ where: { id: dept.id }, include: { area: true, _count: { select: { mesin: true, template: true, users: true } } } });
    res.json(fullDept);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/departemen/:id
router.delete('/:id', authorize('admin'), async (req, res) => {
  try {
    await prisma.departemen.delete({ where: { id: req.params.id } });
    res.json({ message: 'Departemen berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
