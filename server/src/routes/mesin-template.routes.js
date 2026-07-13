const express = require('express');
const { prisma } = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(authenticate);

// ──────────────────────────────────────────────────────────────────────────────
// GET /api/mesin-template?departemen_id=xxx  OR  ?sc_id=xxx
//   Returns all mesin_template records (with mesin + template data) for the
//   caller's scope. Used by OperatorHome & SupervisorPage to build the
//   "category → machines" view.
// ──────────────────────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { departemen_id, sc_id } = req.query;
    const user = req.user;

    // Build mesin filter based on role
    const mesinWhere = { aktif: true };

    if (user.role !== 'admin') {
      if (user.departemen_id) mesinWhere.departemen_id = user.departemen_id;
      else if (user.sc_id)    mesinWhere.departemen = { sc_id: user.sc_id };
    } else if (user.sc_id) {
      mesinWhere.departemen = { sc_id: user.sc_id };
      if (departemen_id) mesinWhere.departemen_id = departemen_id;
    } else {
      if (departemen_id)      mesinWhere.departemen_id = departemen_id;
      else if (sc_id)         mesinWhere.departemen = { sc_id };
    }

    const data = await prisma.mesin_template.findMany({
      where: { 
        mesin: mesinWhere,
        template: { aktif: true }
      },
      include: {
        mesin: {
          include: {
            departemen: { select: { id: true, nama: true, sc: { select: { id: true, kode: true, nama: true } } } },
            area: { select: { id: true, nama: true } },
          },
        },
        template: {
          select: {
            id: true, nama: true, deskripsi: true, shift: true, aktif: true, tipe_pengisian: true,
            nama_part: true, no_part: true, model: true,
            departemen: { select: { id: true, nama: true } },
            _count: { select: { template_item: true } },
          },
        },
      },
      orderBy: [{ template: { nama: 'asc' } }, { mesin: { kode: 'asc' } }],
    });

    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────────
// GET /api/mesin-template/mesin/:mesinId
//   List all templates assigned to a specific machine.
// ──────────────────────────────────────────────────────────────────────────────
router.get('/mesin/:mesinId', async (req, res) => {
  try {
    const data = await prisma.mesin_template.findMany({
      where: { mesin_id: req.params.mesinId },
      include: {
        template: {
          select: {
            id: true, nama: true, deskripsi: true, shift: true, aktif: true, tipe_pengisian: true,
            nama_part: true, no_part: true, model: true,
            departemen: { select: { id: true, nama: true } },
            _count: { select: { template_item: true } },
          },
        },
      },
      orderBy: { template: { nama: 'asc' } },
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────────
// GET /api/mesin-template/template/:templateId
//   List all machines assigned to a specific template.
// ──────────────────────────────────────────────────────────────────────────────
router.get('/template/:templateId', async (req, res) => {
  try {
    const data = await prisma.mesin_template.findMany({
      where: { template_id: req.params.templateId },
      include: {
        mesin: {
          include: {
            departemen: { select: { id: true, nama: true } },
            area: { select: { id: true, nama: true } },
          },
        },
      },
      orderBy: { mesin: { kode: 'asc' } },
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────────
// POST /api/mesin-template
//   Assign a template to a machine. Body: { mesin_id, template_id }
// ──────────────────────────────────────────────────────────────────────────────
router.post('/', authorize('admin', 'gl', 'tl'), async (req, res) => {
  try {
    const { mesin_id, template_id } = req.body;
    if (!mesin_id || !template_id) {
      return res.status(400).json({ error: 'mesin_id dan template_id wajib diisi.' });
    }

    // Check duplicates gracefully
    const existing = await prisma.mesin_template.findUnique({
      where: { mesin_id_template_id: { mesin_id, template_id } },
    });
    if (existing) return res.json(existing); // already assigned, idempotent

    const record = await prisma.mesin_template.create({
      data: { mesin_id, template_id },
      include: {
        template: { select: { id: true, nama: true } },
        mesin:    { select: { id: true, nama: true } },
      },
    });
    res.status(201).json(record);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────────
// POST /api/mesin-template/bulk-assign
//   Sync machines for a template. Body: { template_id, mesin_ids: [] }
// ──────────────────────────────────────────────────────────────────────────────
router.post('/bulk-assign', authorize('admin', 'gl', 'tl'), async (req, res) => {
  try {
    const { template_id, mesin_ids } = req.body;
    if (!template_id || !Array.isArray(mesin_ids)) {
      return res.status(400).json({ error: 'template_id dan mesin_ids (array) wajib diisi.' });
    }

    await prisma.$transaction(async (tx) => {
      // Hapus semua penugasan mesin yang sudah ada untuk template ini
      await tx.mesin_template.deleteMany({
        where: { template_id },
      });

      // Tambahkan penugasan baru jika ada
      if (mesin_ids.length > 0) {
        await tx.mesin_template.createMany({
          data: mesin_ids.map(mesin_id => ({
            template_id,
            mesin_id,
          })),
          skipDuplicates: true,
        });
      }
    });

    res.json({ message: 'Penugasan mesin berhasil diperbarui.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ──────────────────────────────────────────────────────────────────────────────
// DELETE /api/mesin-template/:id
//   Unassign a template from a machine.
// ──────────────────────────────────────────────────────────────────────────────
router.delete('/:id', authorize('admin', 'gl', 'tl'), async (req, res) => {
  try {
    await prisma.mesin_template.delete({ where: { id: req.params.id } });
    res.json({ message: 'Penugasan checksheet berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
