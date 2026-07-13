const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { prisma } = require('../lib/prisma');
const { authenticate } = require('../middleware/auth.middleware');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'mc-sugity-secret';
const JWT_EXPIRES = '7d';

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username dan password wajib diisi.' });
    }

    const user = await prisma.users.findUnique({
      where: { username },
      include: {
        sc: { select: { id: true, kode: true, nama: true } },
        departemen: { select: { id: true, nama: true } },
        area: { select: { id: true, nama: true } },
      },
    });

    if (!user || !user.aktif) {
      return res.status(401).json({ error: 'Username atau password salah.' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Username atau password salah.' });
    }

    const payload = {
      id: user.id,
      nama: user.nama,
      nik: user.nik,
      username: user.username,
      role: user.role,
      sc_id: user.sc_id,
      departemen_id: user.departemen_id,
      area_id: user.area_id,
      sc: user.sc,
      departemen: user.departemen,
      area: user.area,
      shift: user.shift,
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES });

    res.json({ token, user: payload });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/auth/me  — ambil profil user dari token/db terbaru
router.get('/me', authenticate, async (req, res) => {
  try {
    const user = await prisma.users.findUnique({
      where: { id: req.user.id },
      include: {
        sc: { select: { id: true, kode: true, nama: true } },
        departemen: { select: { id: true, nama: true } },
        area: { select: { id: true, nama: true } },
      },
    });
    if (!user) return res.status(404).json({ error: 'User tidak ditemukan' });
    
    // Jangan kirim password hash
    delete user.password_hash;
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
