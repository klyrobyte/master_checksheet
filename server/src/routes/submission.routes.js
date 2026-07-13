const express = require('express');
const { prisma } = require('../lib/prisma');
const { authenticate } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(authenticate);

// ── Helpers ───────────────────────────────────────────────────────────
function buildDateRange(tanggal) {
  const dateStart = new Date(tanggal);
  const dateEnd = new Date(tanggal);
  dateEnd.setDate(dateEnd.getDate() + 1);
  return { dateStart, dateEnd };
}

// GET /api/submission?tanggal=YYYY-MM-DD&shift=A&departemen_id=xxx&mesin_id=xxx&status=selesai&all_dates=true
router.get('/', async (req, res) => {
  try {
    const { tanggal, shift, departemen_id, mesin_id, status, all_dates, month, year } = req.query;

    const user = req.user;
    const where = {};

    // Filter tanggal / bulan / tahun
    if (month && year) {
      const start = new Date(`${year}-${String(month).padStart(2, '0')}-01T00:00:00.000Z`);
      const end = new Date(start);
      end.setUTCMonth(end.getUTCMonth() + 1);
      where.tanggal = { gte: start, lt: end };
    } else if (year) {
      const start = new Date(`${year}-01-01T00:00:00.000Z`);
      const end = new Date(`${Number(year) + 1}-01-01T00:00:00.000Z`);
      where.tanggal = { gte: start, lt: end };
    } else if (month) {
      const currentYear = new Date().getFullYear();
      const start = new Date(`${currentYear}-${String(month).padStart(2, '0')}-01T00:00:00.000Z`);
      const end = new Date(start);
      end.setUTCMonth(end.getUTCMonth() + 1);
      where.tanggal = { gte: start, lt: end };
    } else if (all_dates !== 'true') {
      const today = new Date().toISOString().slice(0, 10);
      const { dateStart, dateEnd } = buildDateRange(tanggal ?? today);
      where.tanggal = { gte: dateStart, lt: dateEnd };
    } else if (tanggal) {
      // all_dates=true tapi tanggal spesifik tetap bisa dipakai
      const { dateStart, dateEnd } = buildDateRange(tanggal);
      where.tanggal = { gte: dateStart, lt: dateEnd };
    }

    if (shift) where.shift = shift;
    if (mesin_id) where.mesin_id = mesin_id;
    if (status) where.status = status; // filter status: 'selesai' | 'draft'

    // Scope by role and assigned SC
    if (user.sc_id) {
      // Locked SC (Admin Wilayah & other restricted roles)
      // show_all=true: skip user_id filter so operator can see GL's submissions (for fill-check)
      if (user.role === 'operator' && req.query.show_all !== 'true') {
        where.user_id = user.id;
      }
      
      if (user.area_id && req.query.show_all !== 'true') {
        where.mesin = { area_id: user.area_id, departemen_id: user.departemen_id };
      } else if (user.departemen_id) {
        where.mesin = { departemen_id: user.departemen_id };
      } else {
        where.mesin = { departemen: { sc_id: user.sc_id } };
      }
    } else {
      // Super Admin Scoping
      if (departemen_id) {
        where.mesin = { departemen_id };
      } else if (req.query.sc_id) {
        where.mesin = { departemen: { sc_id: req.query.sc_id } };
      }
    }

    const data = await prisma.submission.findMany({
      where,
      include: {
        template: { select: { id: true, nama: true } },
        mesin: {
          select: {
            id: true, nama: true, kode: true,
            departemen: { select: { id: true, nama: true, sc: { select: { kode: true } } } },
          },
        },
        users: { select: { id: true, nama: true } },
        pic:   { select: { id: true, nama: true, role: true } },
        _count: { select: { submission_item: true, bnf_item: true } },
      },
      orderBy: [{ tanggal: 'desc' }, { mulai_at: 'desc' }],
    });

    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/submission/:id — detail + semua item jawaban operator
router.get('/:id', async (req, res) => {
  try {
    const data = await prisma.submission.findUnique({
      where: { id: req.params.id },
      include: {
        template: {
          select: {
            id: true, nama: true,
            template_item: { where: { aktif: true }, orderBy: { urutan: 'asc' } },
          },
        },
        mesin: {
          select: {
            id: true, nama: true, kode: true,
            departemen: { select: { id: true, nama: true, sc: { select: { kode: true, nama: true } } } },
          },
        },
        users:           { select: { id: true, nama: true, nik: true } },
        pic:             { select: { id: true, nama: true, nik: true, role: true } },
        submission_item: {
          include: { template_item: true },
          orderBy: { template_item: { urutan: 'asc' } },
        },
        bnf_item: {
          include: {
            template_item_sisi: { select: { id: true, nama_sisi: true } },
            template_item:      { select: { id: true, nama: true } },
          },
          orderBy: { created_at: 'asc' },
        },
      },
    });
    if (!data) return res.status(404).json({ error: 'Submission tidak ditemukan.' });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/submission — operator mulai pengisian
router.post('/', async (req, res) => {
  try {
    const {
      template_id, mesin_id, shift, waktu_cek,
      nama_part, model, shot_number,
      berat_std, toleransi, berat_aktual,
    } = req.body;

    if (!template_id || !mesin_id || !shift || !waktu_cek) {
      return res.status(400).json({ error: 'template_id, mesin_id, shift, dan waktu_cek wajib diisi.' });
    }

    const submission = await prisma.submission.create({
      data: {
        template_id,
        mesin_id,
        user_id:     req.user.id,
        shift,
        waktu_cek,
        nama_part:   nama_part   ?? null,
        model:       model       ?? null,
        shot_number: shot_number ?? null,
        berat_std:   berat_std   ?? null,
        toleransi:   toleransi   ?? null,
        berat_aktual: berat_aktual ?? null,
        status: 'draft',
      },
    });
    res.status(201).json(submission);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/submission/:id/items — simpan/update jawaban item
router.put('/:id/items', async (req, res) => {
  try {
    const { items, berat_aktual } = req.body; // [{ template_item_id, hasil, nilai_angka, nilai_teks, catatan }]
    if (!Array.isArray(items)) return res.status(400).json({ error: 'items harus berupa array.' });

    // Upsert setiap item (menggunakan findFirst + update/create untuk handle sisi_id null)
    const ops = [];
    for (const item of items) {
      const condition = {
        submission_id: req.params.id,
        template_item_id: item.template_item_id,
        sisi_id: item.sisi_id || null
      };

      const existing = await prisma.submission_item.findFirst({
        where: condition
      });

      if (existing) {
        ops.push(
          prisma.submission_item.update({
            where: { id: existing.id },
            data: {
              hasil: item.hasil ?? 'kosong',
              nilai_angka: item.nilai_angka ?? null,
              nilai_teks: item.nilai_teks ?? null,
              catatan: item.catatan ?? null,
            }
          })
        );
      } else {
        ops.push(
          prisma.submission_item.create({
            data: {
              ...condition,
              hasil: item.hasil ?? 'kosong',
              nilai_angka: item.nilai_angka ?? null,
              nilai_teks: item.nilai_teks ?? null,
              catatan: item.catatan ?? null,
            }
          })
        );
      }
    }
    const upserts = ops;

    if (berat_aktual !== undefined) {
      const val = berat_aktual !== null && berat_aktual !== '' ? parseFloat(berat_aktual) : null;
      await prisma.submission.update({
        where: { id: req.params.id },
        data: { berat_aktual: val },
      });
    }

    await prisma.$transaction(upserts);
    res.json({ message: 'Item berhasil disimpan.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/submission/:id/selesai — tandai selesai
router.put('/:id/selesai', async (req, res) => {
  try {
    const { pic_id, pic_role } = req.body;
    const sub = await prisma.submission.update({
      where: { id: req.params.id },
      data: {
        status:     'selesai',
        selesai_at: new Date(),
        ...(pic_id   ? { pic_id }   : {}),
        ...(pic_role ? { pic_role } : {}),
      },
      include: {
        pic: { select: { id: true, nama: true, role: true } },
      },
    });
    res.json(sub);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// POST /api/submission/evaluate-tolerance
router.post('/evaluate-tolerance', async (req, res) => {
  try {
    const { template_id, template_item_id, nilai } = req.body;
    
    const template = await prisma.template.findUnique({ where: { id: template_id }, include: { template_item: true }});
    if (!template) return res.status(404).json({ error: 'Template not found' });
    
    const item = template.template_item.find(i => i.id === template_item_id);
    if (!item) return res.status(404).json({ error: 'Item not found' });
    
    let isBnf = false;

    if (item.tipe_field === 'dropdown' && (item.kategori === 'perhitungan' || (item.opsi && item.opsi.includes('perhitungan')))) {
      if (item.standar && nilai.toString().toLowerCase() !== item.standar.toString().toLowerCase()) {
        isBnf = true;
      }
    } else if (item.tipe_field === 'angka') {
      if (item.nama.toUpperCase().includes('BERAT')) {
        if (template.berat_std && template.toleransi) {
           const val = parseFloat(nilai);
           const b = template.berat_std - template.toleransi;
           const a = template.berat_std + template.toleransi;
           if (val < b || val > a) isBnf = true;
        }
      } else if (item.kategori === 'perhitungan' && item.standar) {
        // Try to parse range like "20-30" or exact match
        const val = parseFloat(nilai);
        const std = item.standar.trim();
        if (std.includes('-')) {
          const parts = std.split('-');
          if (parts.length === 2) {
             const min = parseFloat(parts[0]);
             const max = parseFloat(parts[1]);
             if (!isNaN(min) && !isNaN(max)) {
               if (val < min || val > max) isBnf = true;
             }
          }
        } else {
          const stdVal = parseFloat(std);
          if (!isNaN(stdVal) && val !== stdVal) {
             isBnf = true;
          }
        }
      }
    }
    
    res.json({ is_out_of_tolerance: isBnf, status: isBnf ? 'BNF' : 'OK' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
