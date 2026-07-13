require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const authRouter       = require('./routes/auth.routes');
const scRouter         = require('./routes/sc.routes');
const departemenRouter = require('./routes/departemen.routes');
const mesinRouter      = require('./routes/mesin.routes');
const templateRouter   = require('./routes/template.routes');
const submissionRouter = require('./routes/submission.routes');
const dashboardRouter  = require('./routes/dashboard.routes');
const laporanRouter    = require('./routes/laporan.routes');
const usersRouter      = require('./routes/users.routes');
const areaRouter       = require('./routes/area.routes');
// ── New routes (Priority 2) ───────────────────────────────────────────────
const picRouter          = require('./routes/pic.routes');
const partRouter         = require('./routes/part.routes');
const templateSisiRouter = require('./routes/template-sisi.routes');
const sisiFotoRouter     = require('./routes/sisi-foto.routes');
const bnfRouter              = require('./routes/bnf.routes');
const mesinTemplateRouter    = require('./routes/mesin-template.routes');
const tipeJawabanRouter  = require('./routes/tipe_jawaban.routes');

const app = express();
const PORT = process.env.PORT || 3001;

// ── Middleware ────────────────────────────────────────────────────────
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174'],
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Static files (uploads) ────────────────────────────────────────────
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// ── Routes ────────────────────────────────────────────────────────────
app.use('/api/auth', authRouter);
app.use('/api/sc', scRouter);
app.use('/api/departemen', departemenRouter);
app.use('/api/mesin', mesinRouter);
app.use('/api/template', templateRouter);
app.use('/api/submission', submissionRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/laporan', laporanRouter);
app.use('/api/users', usersRouter);
app.use('/api/area', areaRouter);
// ── New routes (Priority 2) ───────────────────────────────────────────
app.use('/api/pic', picRouter);
app.use('/api/part', partRouter);
app.use('/api/template-sisi', templateSisiRouter);
app.use('/api/sisi-foto', sisiFotoRouter);
app.use('/api/bnf', bnfRouter);
app.use('/api/mesin-template', mesinTemplateRouter);
app.use('/api/tipe-jawaban', tipeJawabanRouter);

// ── Health check ──────────────────────────────────────────────────────
app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }));

// ── 404 handler ───────────────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: 'Route tidak ditemukan' }));

// ── Error handler ─────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('❌ Server Error:', err.message);
  res.status(500).json({ error: err.message || 'Internal Server Error' });
});

app.listen(PORT, () => {
  console.log(`✅ Server Master Checksheet berjalan di http://localhost:${PORT}`);
});
