const express = require('express');
const { prisma } = require('../lib/prisma');
const { authenticate } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(authenticate);

// GET /api/dashboard?tanggal=YYYY-MM-DD&shift=A&departemen_id=xxx
router.get('/', async (req, res) => {
  try {
    const { tanggal, shift, departemen_id, sc_id } = req.query;
    const today = new Date().toISOString().slice(0, 10);
    const dateStr = tanggal ?? today;
    const dateStart = new Date(dateStr);
    const dateEnd = new Date(dateStr);
    dateEnd.setDate(dateEnd.getDate() + 1);

    const user = req.user;
    const where = { tanggal: { gte: dateStart, lt: dateEnd } };
    if (shift) where.shift = shift;

    // Enforce SC Scoping for Admin Wilayah & Other Restricted Roles
    if (user.sc_id) {
      if (user.departemen_id) {
        where.mesin = { departemen_id: user.departemen_id };
      } else {
        where.mesin = { departemen: { sc_id: user.sc_id } };
      }
    } else {
      // Super Admin Scoping
      if (departemen_id) {
        where.mesin = { departemen_id };
      } else if (sc_id) {
        where.mesin = { departemen: { sc_id } };
      }
    }

    const submissions = await prisma.submission.findMany({
      where,
      select: {
        id: true,
        tanggal: true,
        shift: true,
        waktu_cek: true,
        status: true,
        mulai_at: true,
        selesai_at: true,
        nama_part: true,
        template: { select: { id: true, nama: true } },
        mesin: {
          select: {
            id: true, nama: true, kode: true,
            departemen: { select: { id: true, nama: true, sc: { select: { kode: true, nama: true } } } },
          },
        },
        users: { select: { id: true, nama: true } },
        _count: { select: { submission_item: true } },
      },
      orderBy: [{ tanggal: 'desc' }, { mulai_at: 'desc' }],
    });

    // ── Metrics ──────────────────────────────────────────────────────
    const total = submissions.length;
    const selesai = submissions.filter((s) => s.status === 'selesai').length;
    const draft = submissions.filter((s) => s.status === 'draft').length;
    const terlambat = submissions.filter((s) => s.status === 'terlambat').length;

    // ── Group by Departemen ──────────────────────────────────────────
    const byDeptMap = {};
    for (const s of submissions) {
      const key = s.mesin.departemen.id;
      if (!byDeptMap[key]) {
        byDeptMap[key] = {
          departemen_id: key,
          departemen: s.mesin.departemen.nama,
          sc: s.mesin.departemen.sc?.kode ?? '',
          total: 0, selesai: 0, draft: 0, terlambat: 0,
        };
      }
      byDeptMap[key].total++;
      byDeptMap[key][s.status]++;
    }

    // ── Group by Mesin (status area) ─────────────────────────────────
    const byMesinMap = {};
    for (const s of submissions) {
      const key = s.mesin.id;
      if (!byMesinMap[key]) {
        byMesinMap[key] = {
          mesin_id: key,
          mesin: s.mesin.nama,
          kode: s.mesin.kode,
          total: 0, selesai: 0, draft: 0, terlambat: 0,
        };
      }
      byMesinMap[key].total++;
      byMesinMap[key][s.status]++;
    }

    res.json({
      metrics: { total, selesai, draft, terlambat },
      byDepartemen: Object.values(byDeptMap),
      byMesin: Object.values(byMesinMap),
      submissions: submissions.map((s) => ({
        id: s.id,
        tanggal: s.tanggal,
        shift: s.shift,
        waktu_cek: s.waktu_cek,
        status: s.status,
        mulai_at: s.mulai_at,
        selesai_at: s.selesai_at,
        nama_part: s.nama_part,
        template: s.template.nama,
        template_id: s.template.id,
        mesin: s.mesin.nama,
        mesin_id: s.mesin.id,
        departemen: s.mesin.departemen.nama,
        departemen_id: s.mesin.departemen.id,
        sc: s.mesin.departemen.sc?.kode,
        operator: s.users.nama,
        jumlah_item: s._count.submission_item,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/dashboard/tren?departemen_id=xxx — 7 hari terakhir
router.get('/tren', async (req, res) => {
  try {
    const { departemen_id, sc_id } = req.query;
    const user = req.user;
    const result = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const dateStart = new Date(dateStr);
      const dateEnd = new Date(dateStr);
      dateEnd.setDate(dateEnd.getDate() + 1);

      const where = { tanggal: { gte: dateStart, lt: dateEnd } };

      // Enforce SC Scoping for Admin Wilayah & Other Restricted Roles
      if (user.sc_id) {
        if (user.departemen_id) {
          where.mesin = { departemen_id: user.departemen_id };
        } else {
          where.mesin = { departemen: { sc_id: user.sc_id } };
        }
      } else {
        // Super Admin Scoping
        if (departemen_id) {
          where.mesin = { departemen_id };
        } else if (sc_id) {
          where.mesin = { departemen: { sc_id } };
        }
      }

      const [total, selesai] = await prisma.$transaction([
        prisma.submission.count({ where }),
        prisma.submission.count({ where: { ...where, status: 'selesai' } }),
      ]);

      result.push({
        tanggal: dateStr,
        hari: ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][d.getDay()],
        total,
        selesai,
        persen: total > 0 ? Math.round((selesai / total) * 100) : 0,
      });
    }

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
