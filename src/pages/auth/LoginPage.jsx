import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { RiEyeLine, RiEyeOffLine, RiAlarmWarningLine } from 'react-icons/ri';
import './LoginPage.css';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Rate Limiting States with LocalStorage Persistence
  const [attempts, setAttempts] = useState(() => {
    return Number(localStorage.getItem('login_attempts') || 0);
  });
  const [cooldownTime, setCooldownTime] = useState(() => {
    const saved = localStorage.getItem('login_cooldown_until');
    if (!saved) return 0;
    const timeRemaining = Math.max(0, Math.ceil((Number(saved) - Date.now()) / 1000));
    return timeRemaining;
  });

  // Countdown timer effect
  useEffect(() => {
    if (cooldownTime <= 0) return;
    const timer = setInterval(() => {
      setCooldownTime(prev => {
        if (prev <= 1) {
          localStorage.removeItem('login_cooldown_until');
          localStorage.setItem('login_attempts', '0');
          setAttempts(0);
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownTime]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (cooldownTime > 0) return;

    setError('');
    setLoading(true);
    try {
      const result = await login(form.username, form.password);
      if (!result.success) {
        const newAttempts = attempts + 1;
        setAttempts(newAttempts);
        localStorage.setItem('login_attempts', String(newAttempts));

        if (newAttempts >= 5) {
          const cooldownUntil = Date.now() + 30000; // 30 seconds
          localStorage.setItem('login_cooldown_until', String(cooldownUntil));
          setCooldownTime(30);
          setError('Terlalu banyak percobaan masuk yang salah. Akses diblokir sementara.');
        } else {
          setError(`${result.message || 'Username atau password salah.'} (Sisa percobaan: ${5 - newAttempts}x)`);
        }
        return;
      }

      // Login sukses: reset attempts & cooldown
      localStorage.removeItem('login_attempts');
      localStorage.removeItem('login_cooldown_until');
      setAttempts(0);
      setCooldownTime(0);

      // Redirect berdasarkan role dari DB
      if (result.user.role === 'operator') navigate('/operator');
      else navigate('/dashboard');
    } catch (err) {
      setError('Terjadi kesalahan. Pastikan server backend berjalan.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-layout">
      {/* Left Branding Side */}
      <div className="login-brand">
        <div className="login-branding">
          <div className="brand-logo">
            <img src="/logo-sugity.png" alt="Sugity Logo" style={{ maxHeight: 60, objectFit: 'contain' }} />
          </div>
          <h1 className="brand-title">Master Checksheet System</h1>
          <p className="brand-subtitle">PT Sugity Creatives</p>
          <div className="brand-desc">
            Sistem terintegrasi untuk pengelolaan, pemantauan, dan pelaporan checksheet harian dari seluruh area produksi.
          </div>
        </div>
        
        {/* Abstract shapes for aesthetics */}
        <div className="shape shape-1"></div>
        <div className="shape shape-2"></div>
      </div>

      {/* Right Form Side */}
      <div className="login-form-container">
        <div className="login-form-wrapper">
          <div className="mobile-logo-header">
            <img src="/logo-sugity.png" alt="Sugity Logo" style={{ maxHeight: 44, width: 'auto' }} />
            <div>
              <h1 className="mobile-logo-title">Master Checksheet</h1>
              <p className="mobile-logo-sub">PT Sugity Creatives</p>
            </div>
          </div>

          <h2 className="login-title">Masuk ke Akun Anda</h2>
          <p className="login-desc">Silakan masukkan username dan password yang terdaftar.</p>

          <form onSubmit={handleSubmit} className="login-form">
            
            {/* Cooldown Warning Banner */}
            {cooldownTime > 0 && (
              <div className="login-cooldown-box">
                <RiAlarmWarningLine className="cooldown-icon" />
                <div>
                  <strong>Akses Diblokir Sementara</strong>
                  <div>Silakan tunggu <span>{cooldownTime} detik</span> sebelum mencoba kembali.</div>
                </div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Username</label>
              <input
                className="form-control"
                placeholder="misal: admin"
                value={form.username}
                onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
                required
                disabled={cooldownTime > 0}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <div className="pass-wrap">
                <input
                  className="form-control"
                  type={showPass ? 'text' : 'password'}
                  placeholder="******"
                  value={form.password}
                  onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  required
                  disabled={cooldownTime > 0}
                />
                <button type="button" className="pass-toggle" onClick={() => setShowPass(v => !v)} disabled={cooldownTime > 0}>
                  {showPass ? <RiEyeOffLine /> : <RiEyeLine />}
                </button>
              </div>
            </div>
            
            <div className="form-options">
              <label className="remember-me">
                <input type="checkbox" disabled={cooldownTime > 0} /> Ingat Saya
              </label>
              <a href="#" className="forgot-pass" onClick={(e) => e.preventDefault()}>Lupa Password?</a>
            </div>

            {error && <p className="login-error">{error}</p>}
            
            {!error && attempts > 0 && cooldownTime === 0 && (
              <p className="login-warning">
                Percobaan salah: {attempts}/5. Terlalu banyak kesalahan akan memblokir login selama 30 detik.
              </p>
            )}
            
            <button type="submit" className="login-btn-submit" disabled={loading || cooldownTime > 0}>
              {cooldownTime > 0 ? `Tunggu ${cooldownTime} detik...` : loading ? 'Memproses...' : 'Masuk'}
            </button>
          </form>

        </div>
      </div>
    </div>
  );
}
