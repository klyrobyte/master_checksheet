import React, { useState, useEffect } from 'react';
import { RiAddLine, RiEdit2Line, RiDeleteBin7Line } from 'react-icons/ri';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';

import './TipeJawabanPage.css'; // Optional, can use existing styles if preferred

export default function TipeJawabanPage() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  
  const [form, setForm] = useState({
    nama: '',
    opsi: '',
    kategori: 'input_biasa'
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/tipe-jawaban`);
      const result = await res.json();
      setData(result);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpen = (item = null) => {
    if (item) {
      setEditId(item.id);
      setForm({
        nama: item.nama,
        opsi: (item.opsi || []).join(', '),
        kategori: item.kategori || 'input_biasa'
      });
    } else {
      setEditId(null);
      setForm({ nama: '', opsi: '', kategori: 'input_biasa' });
    }
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      nama: form.nama,
      opsi: form.opsi.split(',').map(s => s.trim()).filter(s => s),
      kategori: form.kategori
    };
    
    try {
      const url = editId ? `/api/tipe-jawaban/${editId}` : `/api/tipe-jawaban`;
      const method = editId ? 'PUT' : 'POST';
      
      await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      setModalOpen(false);
      loadData();
    } catch (e) {
      alert('Gagal menyimpan data');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Yakin ingin menghapus tipe jawaban ini?')) return;
    try {
      await fetch(`/api/tipe-jawaban/${id}`, { method: 'DELETE' });
      loadData();
    } catch (e) {
      alert('Gagal menghapus');
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Manajemen Tipe Jawaban</h1>
          <p className="page-subtitle">Kelola opsi combobox dan kategori input untuk checksheet</p>
        </div>
        <Button icon={<RiAddLine />} onClick={() => handleOpen()}>Tambah Tipe Jawaban</Button>
      </div>

      <div className="card">
        {loading ? (
          <div style={{ padding: 20 }}>Loading...</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Nama Tipe</th>
                <th>Kategori</th>
                <th>Opsi (Combobox)</th>
                <th width="100">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {data.map(item => (
                <tr key={item.id}>
                  <td><strong>{item.nama}</strong></td>
                  <td>
                    {item.kategori === 'perhitungan' ? (
                      <Badge variant="warning">Perhitungan (Tanpa Visual)</Badge>
                    ) : (
                      <Badge variant="success">Input Biasa (Dengan Visual)</Badge>
                    )}
                  </td>
                  <td>
                    {item.opsi && item.opsi.length > 0 ? (
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {item.opsi.map(op => <Badge key={op} variant="primary">{op}</Badge>)}
                      </div>
                    ) : (
                      <span style={{ color: '#999' }}>Tidak ada opsi</span>
                    )}
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button className="btn-icon" onClick={() => handleOpen(item)}><RiEdit2Line /></button>
                      <button className="btn-icon danger" onClick={() => handleDelete(item.id)}><RiDeleteBin7Line /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {data.length === 0 && (
                <tr>
                  <td colSpan="4" style={{ textAlign: 'center', padding: 20 }}>Belum ada data tipe jawaban.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? 'Edit Tipe Jawaban' : 'Tambah Tipe Jawaban'}
      >
        <form onSubmit={handleSave}>
          <div className="form-group">
            <label className="form-label">Nama Tipe Jawaban (Contoh: Suhu Mesin)</label>
            <input
              required
              className="form-control"
              value={form.nama}
              onChange={e => setForm({ ...form, nama: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Kategori</label>
            <select
              className="form-control"
              value={form.kategori}
              onChange={e => setForm({ ...form, kategori: e.target.value })}
            >
              <option value="input_biasa">Input Biasa (NG akan meminta titik Visual)</option>
              <option value="perhitungan">Perhitungan (NG TIDAK meminta titik Visual)</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Opsi Jawaban (Combobox)</label>
            <textarea
              className="form-control"
              rows={3}
              placeholder="Pisahkan dengan koma. Contoh: Terlalu Panas, Normal, Terlalu Dingin"
              value={form.opsi}
              onChange={e => setForm({ ...form, opsi: e.target.value })}
            />
          </div>
          <div className="form-actions" style={{ marginTop: 24, display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit" variant="primary">Simpan</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
