const express = require('express');
const { prisma } = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(authenticate);

// GET /api/mesin?departemen_id=xxx&area_id=xxx&sc_id=xxx
router.get('/', async (req, res) => {
  try {
    const { departemen_id, area_id, sc_id } = req.query;
    const user = req.user;
    const where = { aktif: true };
    
    // 1. Role-based SC & Departemen scoping
    if (user.role !== 'admin') {
      // Operator, GL, TL: lock to their own departemen and SC
      if (user.departemen_id) {
        where.departemen_id = user.departemen_id;
      }
      if (user.sc_id) {
        where.departemen = { sc_id: user.sc_id };
      }
    } else if (user.sc_id) {
      // Admin Wilayah: lock to their own SC
      where.departemen = { sc_id: user.sc_id };
      if (departemen_id) {
        where.departemen_id = departemen_id;
      }
    } else {
      // Super Admin (admin without sc_id): can filter freely
      if (departemen_id) {
        where.departemen_id = departemen_id;
      } else if (sc_id) {
        where.departemen = { sc_id };
      }
    }

    // Apply area_id filter if requested
    if (area_id) {
      where.area_id = area_id;
    }

    const data = await prisma.mesin.findMany({
      where,
      include: {
        departemen: { select: { id: true, nama: true, sc: { select: { id: true, kode: true, nama: true } } } },
        area: { select: { id: true, nama: true } },
        _count: { select: { submission: true } },
      },
      orderBy: { kode: 'asc' },
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/mesin
router.post('/', authorize('admin', 'gl', 'tl'), async (req, res) => {
  try {
    const { departemen_id, area_id, kode, nama, tipe, ton } = req.body;
    const user = req.user;

    let targetDeptId = departemen_id;

    // Enforce departemen_id for non-admin
    if (user.role !== 'admin') {
      if (!user.departemen_id) {
        return res.status(403).json({ error: 'User Anda tidak memiliki departemen yang valid.' });
      }
      targetDeptId = user.departemen_id;
    } else if (user.sc_id) {
      // Admin Wilayah: must verify that target department belongs to their SC
      const dept = await prisma.departemen.findFirst({
        where: { id: departemen_id, sc_id: user.sc_id }
      });
      if (!dept) {
        return res.status(403).json({ error: 'Departemen tidak sesuai dengan wilayah SC Anda.' });
      }
    }

    if (!targetDeptId || !kode || !nama) {
      return res.status(400).json({ error: 'departemen_id, kode, dan nama wajib diisi.' });
    }

    const mesin = await prisma.mesin.create({
      data: { 
        departemen_id: targetDeptId, 
        area_id: area_id ?? null, 
        kode, 
        nama, 
        tipe: tipe ?? 'mesin', 
        ton: ton ?? null 
      },
      include: { area: { select: { id: true, nama: true } }, departemen: { select: { id: true, nama: true } } },
    });
    res.status(201).json(mesin);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/mesin/:id
router.put('/:id', authorize('admin', 'gl', 'tl'), async (req, res) => {
  try {
    const { kode, nama, tipe, ton, area_id, aktif } = req.body;
    const user = req.user;

    // Verify machine ownership/scope
    const existingMesin = await prisma.mesin.findUnique({
      where: { id: req.params.id },
      include: { departemen: true }
    });

    if (!existingMesin) {
      return res.status(404).json({ error: 'Mesin tidak ditemukan.' });
    }

    if (user.role !== 'admin') {
      if (existingMesin.departemen_id !== user.departemen_id) {
        return res.status(403).json({ error: 'Anda tidak memiliki hak untuk mengedit mesin di departemen lain.' });
      }
    } else if (user.sc_id) {
      if (existingMesin.departemen?.sc_id !== user.sc_id) {
        return res.status(403).json({ error: 'Anda tidak memiliki hak untuk mengedit mesin di wilayah SC lain.' });
      }
    }

    const mesin = await prisma.mesin.update({
      where: { id: req.params.id },
      data: { kode, nama, tipe, ton, area_id: area_id ?? undefined, aktif },
    });
    res.json(mesin);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/mesin/:id
router.delete('/:id', authorize('admin'), async (req, res) => {
  try {
    const user = req.user;

    if (user.sc_id) {
      // Admin Wilayah: must check if the machine belongs to their SC
      const existingMesin = await prisma.mesin.findUnique({
        where: { id: req.params.id },
        include: { departemen: true }
      });
      if (!existingMesin) {
        return res.status(404).json({ error: 'Mesin tidak ditemukan.' });
      }
      if (existingMesin.departemen?.sc_id !== user.sc_id) {
        return res.status(403).json({ error: 'Anda tidak memiliki hak untuk menghapus mesin di wilayah SC lain.' });
      }
    }

    await prisma.mesin.delete({ where: { id: req.params.id } });
    res.json({ message: 'Mesin berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
