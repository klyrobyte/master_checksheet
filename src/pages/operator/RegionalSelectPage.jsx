import { useNavigate } from 'react-router-dom';
import './OperatorPages.css';

export default function RegionalSelectPage() {
  const navigate = useNavigate();

  return (
    <div className="op-page regional-page">
      <div className="op-header" style={{ padding: '20px 24px', background: '#fff', borderBottom: '1px solid var(--border)' }}>
        <img src="/logo-sugity.png" alt="Sugity Logo" style={{ maxHeight: 48, width: 'auto' }} />
        <div className="op-logo-text">
          <div className="op-logo-title" style={{ color: 'var(--text)' }}>Master Checksheet</div>
          <div className="op-logo-sub" style={{ color: 'var(--text-secondary)' }}>PT Sugity Creatives</div>
        </div>
      </div>

      <div className="op-body">
        <h1 className="op-title">Pilih Area SC</h1>
        <p className="op-subtitle">Pilih lokasi tempat kamu bekerja</p>

        <div className="regional-grid">
          <button className="regional-card r1" onClick={() => navigate('/operator/sc-1/checksheet')}>
            <div className="regional-num">1</div>
            <div className="regional-label">SC 1 (Cibitung)</div>
            <div className="regional-sub">Welding · Painting</div>
          </button>
          <button className="regional-card r2" onClick={() => navigate('/operator/sc-2/checksheet')}>
            <div className="regional-num">2</div>
            <div className="regional-label">SC 2 (Karawang)</div>
            <div className="regional-sub">Assembly · Inspection</div>
          </button>
        </div>
      </div>
    </div>
  );
}
