const express = require('express');
const { prisma } = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(authenticate);

// GET /api/pic?sc_id=&role=&departemen_id=
router.get('/', async (req, res) => {
  try {
    const { sc_id, role, departemen_id } = req.query;
    const user = req.user;
    const where = { aktif: true };

    // Scope berdasarkan role user
    if (user.role !== 'admin') {
      if (user.sc_id) where.sc_id = user.sc_id;
      if (user.departemen_id) where.departemen_id = user.departemen_id;
    } else {
      // Admin bisa filter manual
      if (sc_id) where.sc_id = sc_id;
      if (departemen_id) where.departemen_id = departemen_id;
    }

    if (role) where.role = role;

    const data = await prisma.pic.findMany({
      where,
      include: {
        sc:         { select: { id: true, kode: true, nama: true } },
        departemen: { select: { id: true, nama: true } },
        area:       { select: { id: true, nama: true } },
      },
      orderBy: { nama: 'asc' },
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/pic/by-role/:role — list PIC berdasarkan role (TL/GL/KY)
router.get('/by-role/:role', async (req, res) => {
  try {
    const user = req.user;
    const where = { aktif: true, role: req.params.role };

    // Scope ke SC user agar tidak lintas wilayah
    if (user.sc_id) where.sc_id = user.sc_id;
    if (user.departemen_id) where.departemen_id = user.departemen_id;

    const data = await prisma.pic.findMany({
      where,
      select: {
        id:   true,
        nama: true,
        nik:  true,
        role: true,
        departemen: { select: { id: true, nama: true } },
      },
      orderBy: { nama: 'asc' },
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/pic — create PIC baru (admin only)
router.post('/', authorize('admin'), async (req, res) => {
  try {
    const { nama, nik, role, sc_id, departemen_id, area_id } = req.body;
    const user = req.user;

    if (!nama || !role || !sc_id) {
      return res.status(400).json({ error: 'nama, role, dan sc_id wajib diisi.' });
    }
    if (!['TL', 'GL', 'KY'].includes(role)) {
      return res.status(400).json({ error: 'role harus TL, GL, atau KY.' });
    }

    // Admin Wilayah hanya bisa buat PIC di SC-nya sendiri
    const targetScId = user.sc_id || sc_id;

    const pic = await prisma.pic.create({
      data: {
        nama,
        nik:          nik ?? null,
        role,
        sc_id:        targetScId,
        departemen_id: departemen_id ?? null,
        area_id:      area_id ?? null,
      },
      include: {
        sc:         { select: { id: true, kode: true, nama: true } },
        departemen: { select: { id: true, nama: true } },
        area:       { select: { id: true, nama: true } },
      },
    });
    res.status(201).json(pic);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/pic/:id — update PIC (admin only)
router.put('/:id', authorize('admin'), async (req, res) => {
  try {
    const { nama, nik, role, sc_id, departemen_id, area_id, aktif } = req.body;

    if (role && !['TL', 'GL', 'KY'].includes(role)) {
      return res.status(400).json({ error: 'role harus TL, GL, atau KY.' });
    }

    const pic = await prisma.pic.update({
      where: { id: req.params.id },
      data: {
        ...(nama          !== undefined && { nama }),
        ...(nik           !== undefined && { nik }),
        ...(role          !== undefined && { role }),
        ...(sc_id         !== undefined && { sc_id }),
        ...(departemen_id !== undefined && { departemen_id: departemen_id || null }),
        ...(area_id       !== undefined && { area_id: area_id || null }),
        ...(aktif         !== undefined && { aktif }),
      },
      include: {
        sc:         { select: { id: true, kode: true, nama: true } },
        departemen: { select: { id: true, nama: true } },
        area:       { select: { id: true, nama: true } },
      },
    });
    res.json(pic);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/pic/:id — soft delete (set aktif=false) (admin only)
router.delete('/:id', authorize('admin'), async (req, res) => {
  try {
    await prisma.pic.update({
      where: { id: req.params.id },
      data:  { aktif: false },
    });
    res.json({ message: 'PIC berhasil dinonaktifkan.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
