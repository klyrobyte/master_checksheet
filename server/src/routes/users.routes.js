const express = require('express');
const bcrypt = require('bcryptjs');
const { prisma } = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(authenticate);

// GET /api/users?sc_id=xxx&departemen_id=xxx&role=xxx&area_id=xxx
router.get('/', authorize('admin', 'gl', 'tl'), async (req, res) => {
  try {
    const { sc_id, departemen_id, area_id, role } = req.query;
    const user = req.user;

    const where = { aktif: true };
    if (role) where.role = role;
    if (area_id) where.area_id = area_id;
    else if (departemen_id) where.departemen_id = departemen_id;

    // Enforce SC Isolation: if user is locked to an SC, force filter by user.sc_id
    if (user.sc_id) {
      where.sc_id = user.sc_id;
    } else if (sc_id) {
      where.sc_id = sc_id;
    }

    const data = await prisma.users.findMany({
      where,
      select: {
        id: true, nama: true, nik: true, username: true, role: true, shift: true, aktif: true, created_at: true,
        sc: { select: { id: true, kode: true, nama: true } },
        departemen: { select: { id: true, nama: true } },
        area: { select: { id: true, nama: true } },
      },
      orderBy: { nama: 'asc' },
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/users — buat user baru
router.post('/', authorize('admin', 'gl', 'tl'), async (req, res) => {
  try {
    const { nama, nik, username, password, role, shift, sc_id, departemen_id, area_id } = req.body;
    if (!nama || !username || !password) return res.status(400).json({ error: 'nama, username, dan password wajib diisi.' });

    const hash = await bcrypt.hash(password, 10);
    const user = await prisma.users.create({
      data: { nama, nik: nik ?? null, username, password_hash: hash, role: role ?? 'operator', shift: shift ?? null, sc_id: sc_id ?? null, departemen_id: departemen_id ?? null, area_id: area_id ?? null },
      select: { id: true, nama: true, nik: true, username: true, role: true, shift: true, sc_id: true, departemen_id: true, area_id: true },
    });
    res.status(201).json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/users/:id
router.put('/:id', authorize('admin', 'gl', 'tl'), async (req, res) => {
  try {
    const { nama, nik, username, password, role, shift, sc_id, departemen_id, area_id, aktif } = req.body;
    const updateData = { nama, nik, username, role, shift, sc_id, departemen_id, area_id, aktif };
    if (password) updateData.password_hash = await bcrypt.hash(password, 10);

    const user = await prisma.users.update({
      where: { id: req.params.id },
      data: updateData,
      select: { id: true, nama: true, nik: true, username: true, role: true, shift: true, sc_id: true, departemen_id: true, area_id: true, aktif: true },
    });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/users/:id — soft delete (nonaktifkan)
router.delete('/:id', authorize('admin'), async (req, res) => {
  try {
    await prisma.users.update({ where: { id: req.params.id }, data: { aktif: false } });
    res.json({ message: 'User berhasil dinonaktifkan.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
