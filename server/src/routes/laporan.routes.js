const express = require('express');
const { prisma } = require('../lib/prisma');
const { authenticate } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(authenticate);

/**
 * GET /api/laporan?tanggal_dari=YYYY-MM-DD&tanggal_sampai=YYYY-MM-DD&departemen_id=xxx&shift=A&status=selesai
 *
 * Mengembalikan laporan DETAIL yang berisi:
 * - Info submission (mesin, template, operator, shift, waktu, status)
 * - Semua jawaban item yang diisi operator (nama item, standar, hasil, nilai, catatan)
 */
router.get('/', async (req, res) => {
  try {
    const { tanggal_dari, tanggal_sampai, departemen_id, shift, status, mesin_id, sc_id } = req.query;
    const user = req.user;

    const today = new Date().toISOString().slice(0, 10);
    const dari = new Date(tanggal_dari ?? today);
    const sampai = new Date(tanggal_sampai ?? today);
    sampai.setDate(sampai.getDate() + 1); // inclusive

    const where = { tanggal: { gte: dari, lt: sampai } };
    if (shift) where.shift = shift;
    if (status) where.status = status;
    if (mesin_id) where.mesin_id = mesin_id;

    // Scope Filters
    const mesinFilter = {};
    const templateFilter = {};
    
    if (user.sc_id) {
      // Enforce SC Isolation (Admin Wilayah & other restricted roles)
      if (user.role === 'operator') {
        where.user_id = user.id;
      }
      if (user.area_id) mesinFilter.area_id = user.area_id;
      
      if (user.departemen_id) {
        mesinFilter.departemen_id = user.departemen_id;
        templateFilter.departemen_id = user.departemen_id;
      } else {
        mesinFilter.departemen = { sc_id: user.sc_id };
        templateFilter.departemen = { sc_id: user.sc_id };
      }
    } else {
      // Super Admin
      if (departemen_id) {
        mesinFilter.departemen_id = departemen_id;
        templateFilter.departemen_id = departemen_id;
      } else if (sc_id) {
        mesinFilter.departemen = { sc_id };
        templateFilter.departemen = { sc_id };
      }
    }
    
    // Scope: filter berdasarkan mesin.departemen_id ATAU template.departemen_id
    if (Object.keys(mesinFilter).length > 0 || Object.keys(templateFilter).length > 0) {
      where.OR = [
        Object.keys(mesinFilter).length > 0 ? { mesin: mesinFilter } : null,
        Object.keys(templateFilter).length > 0 ? { template: templateFilter } : null,
      ].filter(Boolean);
    }

    const submissions = await prisma.submission.findMany({
      where,
      include: {
        template: { select: { id: true, nama: true } },
        mesin: {
          select: {
            id: true, nama: true, kode: true,
            departemen: {
              select: { id: true, nama: true, sc: { select: { kode: true, nama: true } } },
            },
          },
        },
        users: { select: { id: true, nama: true, nik: true } },
        submission_item: {
          include: {
            template_item: {
              select: { id: true, nama: true, standar: true, tipe_field: true, satuan: true, urutan: true },
            },
            template_item_sisi: {
              select: { nama_sisi: true },
            },
          },
          orderBy: { template_item: { urutan: 'asc' } },
        },
      },
      orderBy: [{ tanggal: 'asc' }, { mulai_at: 'asc' }],
    });

    // Format response: data yang mudah dikonsumsi UI & export Excel
    const data = submissions.map((s) => ({
      id: s.id,
      tanggal: s.tanggal,
      shift: s.shift,
      waktu_cek: s.waktu_cek,
      status: s.status,
      mulai_at: s.mulai_at,
      selesai_at: s.selesai_at,
      nama_part: s.nama_part,
      model: s.model,
      sc: s.mesin?.departemen?.sc?.kode ?? '—',
      sc_nama: s.mesin?.departemen?.sc?.nama ?? '—',
      departemen: s.mesin?.departemen?.nama ?? '—',
      departemen_id: s.mesin?.departemen?.id ?? null,
      mesin: s.mesin?.nama ?? '—',
      mesin_kode: s.mesin?.kode ?? '—',
      mesin_id: s.mesin?.id ?? null,
      template: s.template.nama,
      template_id: s.template.id,
      operator: s.users.nama,
      operator_nik: s.users.nik,
      items: s.submission_item.map((si) => ({
        item_id: si.template_item.id,
        sisi_id: si.sisi_id,
        nama_sisi: si.template_item_sisi?.nama_sisi || null,
        nama_item: si.template_item.nama,
        standar: si.template_item.standar,
        tipe_field: si.template_item.tipe_field,
        satuan: si.template_item.satuan,
        hasil: si.hasil,           // ok | ng | kosong
        nilai_angka: si.nilai_angka,
        nilai_teks: si.nilai_teks,
        catatan: si.catatan,
      })),
    }));

    // Summary
    const total = data.length;
    const selesai = data.filter((d) => d.status === 'selesai').length;
    const draft = data.filter((d) => d.status === 'draft').length;
    const terlambat = data.filter((d) => d.status === 'terlambat').length;

    res.json({
      summary: { total, selesai, draft, terlambat },
      data,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
