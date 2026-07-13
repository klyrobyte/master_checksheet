import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { mockChecksheets } from '../../data/mockData';
import { RiArrowLeftLine, RiCameraLine, RiCheckLine, RiCloseLine } from 'react-icons/ri';
import './OperatorPages.css';

export default function ChecksheetFillPage() {
  const { regional, id } = useParams();
  const navigate = useNavigate();
  const cs = mockChecksheets.find(c => c.id === Number(id));
  const regionalName = regional === 'regional-1' ? 'Regional 1' : 'Regional 2';

  const [answers, setAnswers] = useState({});
  const [saved, setSaved] = useState(false);

  if (!cs) return <div className="op-page"><div className="op-empty">Checksheet tidak ditemukan.</div></div>;

  function setAnswer(itemId, field, value) {
    setAnswers(prev => ({ ...prev, [itemId]: { ...prev[itemId], [field]: value } }));
  }

  function handleSave() {
    setSaved(true);
    setTimeout(() => navigate(`/operator/${regional}/checksheet`), 1500);
  }

  if (saved) {
    return (
      <div className="op-page save-success">
        <div className="success-icon"><RiCheckLine /></div>
        <div className="success-text">Tersimpan!</div>
        <div className="success-sub">Kembali ke daftar checksheet...</div>
      </div>
    );
  }

  return (
    <div className="op-page fill-page">
      {/* Header */}
      <div className="op-topbar">
        <button className="op-back" onClick={() => navigate(`/operator/${regional}/checksheet`)}><RiArrowLeftLine /></button>
        <div>
          <div className="op-topbar-title">{cs.nama}</div>
          <div className="op-topbar-sub">{cs.dept} · {regionalName}</div>
        </div>
      </div>

      {/* Items */}
      <div className="fill-items">
        {cs.items.map((item) => {
          const ans = answers[item.id] || {};
          return (
            <div key={item.id} className="fill-item">
              <div className="fill-item-header">
                <span className="fill-item-num">{item.urutan}</span>
                <div>
                  <div className="fill-item-label">{item.label}</div>
                  {item.standar && <div className="fill-item-standar">Standar: {item.standar}</div>}
                </div>
              </div>

              {(item.type === 'ok_ng' || item.type === 'ok_ng_catatan') && (
                <div className="fill-ok-ng">
                  <button
                    className={`ok-btn ${ans.status === 'OK' ? 'ok-active' : ''}`}
                    onClick={() => setAnswer(item.id, 'status', 'OK')}
                  >
                    <RiCheckLine /> OK
                  </button>
                  <button
                    className={`ng-btn ${ans.status === 'NG' ? 'ng-active' : ''}`}
                    onClick={() => setAnswer(item.id, 'status', 'NG')}
                  >
                    <RiCloseLine /> NG
                  </button>
                  <button className="cam-btn"><RiCameraLine /></button>
                </div>
              )}

              {item.type === 'ok_ng_catatan' && (
                <textarea
                  className="fill-textarea"
                  placeholder="Tulis catatan (opsional)..."
                  rows={2}
                  value={ans.catatan || ''}
                  onChange={e => setAnswer(item.id, 'catatan', e.target.value)}
                />
              )}

              {item.type === 'angka' && (
                <div className="fill-number">
                  <input
                    type="number"
                    className="fill-number-input"
                    placeholder="0"
                    value={ans.value || ''}
                    onChange={e => setAnswer(item.id, 'value', e.target.value)}
                  />
                  {item.satuan && <span className="fill-satuan">{item.satuan}</span>}
                  {item.min && item.max && (
                    <span className="fill-range">({item.min} — {item.max})</span>
                  )}
                </div>
              )}

              {item.type === 'teks' && (
                <textarea
                  className="fill-textarea"
                  placeholder="Tulis catatan..."
                  rows={2}
                  value={ans.value || ''}
                  onChange={e => setAnswer(item.id, 'value', e.target.value)}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Sticky Footer */}
      <div className="fill-footer">
        <button className="fill-cancel" onClick={() => navigate(`/operator/${regional}/checksheet`)}>Batal</button>
        <button className="fill-save" onClick={handleSave}>Simpan</button>
      </div>
    </div>
  );
}
