const express = require('express');
const { prisma } = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(authenticate);

// GET /api/template?departemen_id=xxx&shift=A&sc_id=xxx
router.get('/', async (req, res) => {
  try {
    const { departemen_id, shift, sc_id } = req.query;
    const user = req.user;
    const where = { aktif: true };

    // ── Role-based scoping ──────────────────────────────────────────────
    if (user.role !== 'admin') {
      // GL, TL, Operator: locked to their own departemen (and implicitly their SC)
      if (user.departemen_id) {
        where.departemen_id = user.departemen_id;
      } else if (user.sc_id) {
        where.departemen = { sc_id: user.sc_id };
      }
    } else if (user.sc_id) {
      // Admin Wilayah: locked to their SC, but can filter by dept within it
      if (departemen_id) {
        where.departemen_id = departemen_id;
      } else {
        where.departemen = { sc_id: user.sc_id };
      }
    } else {
      // Super Admin: full access, filter by query params
      if (departemen_id) {
        where.departemen_id = departemen_id;
      } else if (sc_id) {
        where.departemen = { sc_id };
      }
    }

    if (shift) where.shift = shift;

    const data = await prisma.template.findMany({
      where,
      include: {
        departemen: { select: { id: true, nama: true, sc: { select: { id: true, kode: true } } } },
        _count: { select: { template_item: true, submission: true } },
      },
      orderBy: { nama: 'asc' },
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/template/:id — detail + semua item
router.get('/:id', async (req, res) => {
  try {
    const user = req.user;
    const data = await prisma.template.findUnique({
      where: { id: req.params.id },
      include: {
        departemen: { select: { id: true, nama: true, sc_id: true, sc: { select: { kode: true } } } },
        template_item: {
          where: { aktif: true },
          orderBy: { urutan: 'asc' },
        },
      },
    });
    if (!data) return res.status(404).json({ error: 'Template tidak ditemukan.' });

    // Verify access scope
    if (user.role !== 'admin') {
      if (user.departemen_id && data.departemen_id !== user.departemen_id) {
        return res.status(403).json({ error: 'Anda tidak memiliki akses ke template ini.' });
      }
      if (user.sc_id && data.departemen?.sc_id !== user.sc_id) {
        return res.status(403).json({ error: 'Anda tidak memiliki akses ke template ini.' });
      }
    } else if (user.sc_id) {
      if (data.departemen?.sc_id !== user.sc_id) {
        return res.status(403).json({ error: 'Anda tidak memiliki akses ke template di wilayah SC lain.' });
      }
    }

    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/template
router.post('/', authorize('admin', 'gl'), async (req, res) => {
  try {
    const {
      departemen_id, nama, deskripsi, shift, items,
      tipe_pengisian, nama_part, no_part, model, shot_number,
      berat_std, toleransi, custom_kolom
    } = req.body;
    const user = req.user;

    let targetDeptId = departemen_id;

    if (user.role !== 'admin') {
      // GL: enforce their own departemen_id
      if (!user.departemen_id) {
        return res.status(403).json({ error: 'User tidak memiliki departemen yang valid.' });
      }
      targetDeptId = user.departemen_id;
    } else if (user.sc_id) {
      // Admin Wilayah: verify department belongs to their SC
      const dept = await prisma.departemen.findFirst({
        where: { id: departemen_id, sc_id: user.sc_id }
      });
      if (!dept) {
        return res.status(403).json({ error: 'Departemen tidak sesuai dengan wilayah SC Anda.' });
      }
    }

    if (!targetDeptId || !nama) {
      return res.status(400).json({ error: 'departemen_id dan nama wajib diisi.' });
    }

    const template = await prisma.template.create({
      data: {
        departemen_id: targetDeptId,
        nama,
        deskripsi: deskripsi ?? null,
        shift: shift ?? null,
        tipe_pengisian: tipe_pengisian ?? 'awal_tengah_akhir',
        nama_part: nama_part ?? null,
        no_part: no_part ?? null,
        model: model ?? null,
        shot_number: shot_number ? Number(shot_number) : null,
        berat_std: berat_std ? Number(berat_std) : null,
        toleransi: toleransi ? Number(toleransi) : null,
        custom_kolom: custom_kolom ?? null,
        created_by: req.user.id,
        template_item: {
          create: (items ?? []).map((item, idx) => ({
            nama: item.nama,
            standar: item.standar ?? 'TIDAK ADA',
            tipe_field: item.tipe_field ?? 'ok_ng',
            satuan: item.satuan ?? null,
            opsi: item.opsi ?? null,
            urutan: idx,
            sisi_id: item.sisi_id ?? null,
          })),
        },
      },
      include: { template_item: true },
    });
    res.status(201).json(template);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/template/:id
router.put('/:id', authorize('admin', 'gl'), async (req, res) => {
  try {
    const {
      nama, deskripsi, shift, aktif, items,
      tipe_pengisian, nama_part, no_part, model, shot_number,
      berat_std, toleransi, custom_kolom
    } = req.body;
    const user = req.user;

    // Verify ownership/scope before editing
    const existing = await prisma.template.findUnique({
      where: { id: req.params.id },
      include: { departemen: true },
    });
    if (!existing) return res.status(404).json({ error: 'Template tidak ditemukan.' });

    if (user.role !== 'admin') {
      if (user.departemen_id && existing.departemen_id !== user.departemen_id) {
        return res.status(403).json({ error: 'Anda tidak memiliki hak untuk mengedit template departemen lain.' });
      }
    } else if (user.sc_id) {
      if (existing.departemen?.sc_id !== user.sc_id) {
        return res.status(403).json({ error: 'Anda tidak memiliki hak untuk mengedit template di wilayah SC lain.' });
      }
    }

    // Update metadata and replace items if provided
    const template = await prisma.$transaction(async (tx) => {
      const updated = await tx.template.update({
        where: { id: req.params.id },
        data: {
          nama, deskripsi, shift, aktif, updated_at: new Date(),
          tipe_pengisian: tipe_pengisian ?? 'awal_tengah_akhir',
          nama_part: nama_part ?? null,
          no_part: no_part ?? null,
          model: model ?? null,
          shot_number: shot_number ? Number(shot_number) : null,
          berat_std: berat_std ? Number(berat_std) : null,
          toleransi: toleransi ? Number(toleransi) : null,
          custom_kolom: custom_kolom ?? null,
        },
      });

      if (items !== undefined) {
        console.log(`[PUT /template/${req.params.id}] saving ${items.length} items`);

        const existingItems = await tx.template_item.findMany({ where: { template_id: req.params.id } });
        const existingIds = existingItems.map(i => i.id);
        const incomingIds = items.map(i => i.id).filter(Boolean);
        const idsToDelete = existingIds.filter(id => !incomingIds.includes(id));

        if (idsToDelete.length > 0) {
          try {
            await tx.template_item.deleteMany({ where: { id: { in: idsToDelete } } });
          } catch (e) {
            throw new Error('Tidak dapat menghapus beberapa item karena sudah memiliki riwayat pengisian.');
          }
        }

        // Get valid sisi IDs for FK validation
        const validSisiIds = new Set(
          (await tx.template_item_sisi.findMany({ where: { template_id: req.params.id }, select: { id: true } }))
            .map(s => s.id)
        );

        for (let idx = 0; idx < items.length; idx++) {
          const item = items[idx];
          const isExisting = existingIds.includes(item.id);

          // Only use sisi_id if it's a known DB record, else null
          const safeSisiId = item.sisi_id && validSisiIds.has(item.sisi_id) ? item.sisi_id : null;

          // Sanitize tipe_field — only allow valid enum values
          const VALID_TIPE = ['ok_ng', 'ok_ng_catatan', 'angka', 'dropdown', 'teks'];
          const safeTipe = VALID_TIPE.includes(item.tipe_field) ? item.tipe_field : 'ok_ng';

          const itemData = {
            nama: item.nama,
            standar: item.standar ?? 'TIDAK ADA',
            tipe_field: safeTipe,
            satuan: item.satuan ?? null,
            opsi: item.opsi ?? null,
            urutan: idx,
            sisi_id: safeSisiId,
          };

          if (isExisting) {
            await tx.template_item.update({ where: { id: item.id }, data: itemData });
          } else {
            await tx.template_item.create({
              data: { id: item.id || undefined, template_id: req.params.id, ...itemData }
            });
          }
        }
        console.log(`[PUT /template/${req.params.id}] items saved OK`);
      }
      return updated;
    });

    res.json(template);
  } catch (err) {
    console.error(`[PUT /template/${req.params.id}] ERROR:`, err.message);
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/template/:id (soft delete)
router.delete('/:id', authorize('admin', 'gl'), async (req, res) => {
  try {
    const user = req.user;

    const existing = await prisma.template.findUnique({
      where: { id: req.params.id },
      include: { departemen: true },
    });
    if (!existing) return res.status(404).json({ error: 'Template tidak ditemukan.' });

    if (user.role !== 'admin') {
      if (user.departemen_id && existing.departemen_id !== user.departemen_id) {
        return res.status(403).json({ error: 'Anda tidak memiliki hak untuk menonaktifkan template departemen lain.' });
      }
    } else if (user.sc_id) {
      if (existing.departemen?.sc_id !== user.sc_id) {
        return res.status(403).json({ error: 'Anda tidak memiliki hak untuk menonaktifkan template di wilayah SC lain.' });
      }
    }

    // Soft delete
    await prisma.template.update({
      where: { id: req.params.id },
      data: { aktif: false },
    });
    res.json({ message: 'Template berhasil dinonaktifkan.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
