const express = require('express');
const { prisma } = require('../lib/prisma');
const { authenticate } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(authenticate);

// GET /api/bnf?submission_id=xxx — list BNF untuk submission
router.get('/', async (req, res) => {
  try {
    const { submission_id } = req.query;
    if (!submission_id) {
      return res.status(400).json({ error: 'submission_id wajib disertakan.' });
    }

    const data = await prisma.bnf_item.findMany({
      where: { submission_id },
      include: {
        template_item_sisi: { select: { id: true, nama_sisi: true } },
        template_item:      { select: { id: true, nama: true } },
      },
      orderBy: { created_at: 'asc' },
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/bnf — create BNF item (temuan baru)
router.post('/', async (req, res) => {
  try {
    const {
      submission_id,
      sisi_id,
      template_item_id,
      jenis_temuan,
      keterangan,
      tap_x,
      tap_y,
    } = req.body;

    if (!submission_id || !sisi_id || !jenis_temuan) {
      return res.status(400).json({ error: 'submission_id, sisi_id, dan jenis_temuan wajib diisi.' });
    }

    // Validasi jenis_temuan = satu karakter huruf besar
    if (!/^[A-Z]$/.test(jenis_temuan)) {
      return res.status(400).json({ error: 'jenis_temuan harus berupa satu huruf kapital (A-Z).' });
    }

    const bnf = await prisma.bnf_item.create({
      data: {
        submission_id,
        sisi_id,
        template_item_id: template_item_id ?? null,
        jenis_temuan,
        keterangan:       keterangan ?? null,
        tap_x:            tap_x != null ? parseFloat(tap_x) : null,
        tap_y:            tap_y != null ? parseFloat(tap_y) : null,
      },
      include: {
        template_item_sisi: { select: { id: true, nama_sisi: true } },
        template_item:      { select: { id: true, nama: true } },
      },
    });
    res.status(201).json(bnf);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/bnf/:id — hapus BNF item
router.delete('/:id', async (req, res) => {
  try {
    const bnf = await prisma.bnf_item.findUnique({ where: { id: req.params.id } });
    if (!bnf) return res.status(404).json({ error: 'BNF item tidak ditemukan.' });

    await prisma.bnf_item.delete({ where: { id: req.params.id } });
    res.json({ message: 'BNF item berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
