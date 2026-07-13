
const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, '../../data/tipe_jawaban.json');

// Helper to read data
function readData() {
  if (!fs.existsSync(DATA_FILE)) {
    if (!fs.existsSync(path.dirname(DATA_FILE))) {
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify([]));
    return [];
  }
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch(e) {
    return [];
  }
}

// Helper to write data
function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// GET all
router.get('/', (req, res) => {
  res.json(readData());
});

// POST create
router.post('/', (req, res) => {
  const data = readData();
  const newItem = {
    id: Date.now().toString(),
    nama: req.body.nama,
    opsi: req.body.opsi, // array of strings
    kategori: req.body.kategori || 'input_biasa'
  };
  data.push(newItem);
  writeData(data);
  res.status(201).json(newItem);
});

// PUT update
router.put('/:id', (req, res) => {
  const data = readData();
  const index = data.findIndex(item => item.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Not found' });
  
  data[index] = {
    ...data[index],
    nama: req.body.nama,
    opsi: req.body.opsi,
    kategori: req.body.kategori || data[index].kategori
  };
  writeData(data);
  res.json(data[index]);
});

// DELETE
router.delete('/:id', (req, res) => {
  let data = readData();
  data = data.filter(item => item.id !== req.params.id);
  writeData(data);
  res.json({ success: true });
});

module.exports = router;
