const express = require('express');
const { prisma } = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(authenticate);

// GET /api/template-sisi?template_id=xxx — list sisi untuk template
router.get('/', async (req, res) => {
  try {
    const { template_id } = req.query;
    if (!template_id) {
      return res.status(400).json({ error: 'template_id wajib disertakan.' });
    }

    const data = await prisma.template_item_sisi.findMany({
      where:   { template_id, aktif: true },
      orderBy: { urutan: 'asc' },
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/template-sisi — tambah sisi baru
router.post('/', authorize('admin', 'gl', 'tl'), async (req, res) => {
  try {
    const { template_id, nama_sisi, urutan } = req.body;
    if (!template_id || !nama_sisi) {
      return res.status(400).json({ error: 'template_id dan nama_sisi wajib diisi.' });
    }

    const sisi = await prisma.template_item_sisi.create({
      data: {
        template_id,
        nama_sisi,
        urutan: urutan ?? 0,
      },
    });
    res.status(201).json(sisi);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/template-sisi/:id — update sisi
router.put('/:id', authorize('admin', 'gl', 'tl'), async (req, res) => {
  try {
    const { nama_sisi, urutan, aktif } = req.body;

    const sisi = await prisma.template_item_sisi.update({
      where: { id: req.params.id },
      data: {
        ...(nama_sisi !== undefined && { nama_sisi }),
        ...(urutan    !== undefined && { urutan }),
        ...(aktif     !== undefined && { aktif }),
      },
    });
    res.json(sisi);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/template-sisi/:id — hapus sisi (hard delete, sisi_foto di-cascade)
router.delete('/:id', authorize('admin', 'gl', 'tl'), async (req, res) => {
  try {
    // Cek apakah masih ada template_item yang memakai sisi ini
    const itemCount = await prisma.template_item.count({
      where: { sisi_id: req.params.id },
    });

    if (itemCount > 0) {
      // Soft delete agar tidak merusak item yang ada
      await prisma.template_item_sisi.update({
        where: { id: req.params.id },
        data:  { aktif: false },
      });
      return res.json({ message: `Sisi dinonaktifkan (masih dipakai oleh ${itemCount} item).` });
    }

    await prisma.template_item_sisi.delete({ where: { id: req.params.id } });
    res.json({ message: 'Sisi berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
