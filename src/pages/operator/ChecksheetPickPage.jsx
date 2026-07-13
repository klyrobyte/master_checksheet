import { useNavigate, useParams } from 'react-router-dom';
import { mockChecksheets, mockMesin } from '../../data/mockData';
import { RiArrowLeftLine, RiArrowRightSLine } from 'react-icons/ri';
import Badge from '../../components/ui/Badge';
import './OperatorPages.css';

export default function ChecksheetPickPage() {
  const { regional } = useParams();
  const navigate = useNavigate();
  const regionalName = regional === 'sc-1' ? 'SC 1' : 'SC 2';
  const activeCS = mockChecksheets.filter(cs => cs.regional === regionalName && cs.status === 'Aktif');

  return (
    <div className="op-page">
      <div className="op-topbar">
        <button className="op-back" onClick={() => navigate('/operator')}><RiArrowLeftLine /></button>
        <div>
          <div className="op-topbar-title">Pilih Checksheet</div>
          <div className="op-topbar-sub">{regionalName}</div>
        </div>
      </div>

      <div className="op-body">
        {activeCS.length === 0 ? (
          <div className="op-empty">Tidak ada checksheet aktif untuk regional ini.</div>
        ) : (
          <div className="cs-list">
            {activeCS.map(cs => {
              const mesin = mockMesin.find(m => m.id === cs.mesinId);
              return (
                <button
                  key={cs.id}
                  className="cs-card"
                  onClick={() => navigate(`/operator/${regional}/fill/${cs.id}`)}
                >
                  <div className="cs-card-left">
                    <div className="cs-icon">{cs.dept[0]}</div>
                    <div>
                      <div className="cs-name">{cs.nama}</div>
                      <div className="cs-meta">{mesin?.kode || '—'} · {cs.dept} · {cs.items.length} item</div>
                    </div>
                  </div>
                  <RiArrowRightSLine className="cs-arrow" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
