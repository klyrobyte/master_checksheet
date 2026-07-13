const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'mc-sugity-secret';

/**
 * Middleware: verifikasi JWT token dari Authorization header
 */
function authenticate(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token tidak ditemukan. Silakan login.' });
  }

  const token = auth.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded; // { id, nama, username, role, sc_id, departemen_id }
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token tidak valid atau sudah kedaluwarsa.' });
  }
}

/**
 * Middleware: batasi akses hanya untuk role tertentu
 * @param  {...string} roles - e.g. authorize('admin', 'gl')
 */
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Akses ditolak. Role Anda tidak memiliki izin.' });
    }
    next();
  };
}

module.exports = { authenticate, authorize };
