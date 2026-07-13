const fs = require('fs');

// 1. Update Backend
const routeFile = 'server/src/routes/departemen.routes.js';
let route = fs.readFileSync(routeFile, 'utf8');

// Add areas to GET list
route = route.replace(
`    const data = await prisma.departemen.findMany({
      where: sc_id ? { sc_id } : undefined,
      orderBy: { kode: 'asc' },
      include: {
        sc: { select: { kode: true, nama: true } },
        _count: { select: { mesin: true, template: true, users: true } },
      },
    });`,
`    const data = await prisma.departemen.findMany({
      where: sc_id ? { sc_id } : undefined,
      orderBy: { kode: 'asc' },
      include: {
        sc: { select: { kode: true, nama: true } },
        area: { select: { id: true, nama: true } },
        _count: { select: { mesin: true, template: true, users: true } },
      },
    });`
);

// Add areas to POST
route = route.replace(
`    const dept = await prisma.departemen.create({
      data: { sc_id, kode, nama, aktif: aktif !== false },
    });
    res.status(201).json(dept);`,
`    const dept = await prisma.departemen.create({
      data: { sc_id, kode, nama, aktif: aktif !== false },
    });
    if (req.body.areas && Array.isArray(req.body.areas)) {
      const areaData = req.body.areas.map(a => ({ departemen_id: dept.id, nama: a.trim() })).filter(a => a.nama);
      if (areaData.length > 0) {
        await prisma.area.createMany({ data: areaData });
      }
    }
    const fullDept = await prisma.departemen.findUnique({ where: { id: dept.id }, include: { area: true, _count: { select: { mesin: true, template: true, users: true } } } });
    res.status(201).json(fullDept);`
);

// Add areas to PUT
route = route.replace(
`    const dept = await prisma.departemen.update({
      where: { id: req.params.id },
      data: { kode, nama, aktif },
    });
    res.json(dept);`,
`    const dept = await prisma.departemen.update({
      where: { id: req.params.id },
      data: { kode, nama, aktif },
    });
    if (req.body.areas && Array.isArray(req.body.areas)) {
      await prisma.area.deleteMany({ where: { departemen_id: req.params.id } });
      const areaData = req.body.areas.map(a => ({ departemen_id: dept.id, nama: a.trim() })).filter(a => a.nama);
      if (areaData.length > 0) {
        await prisma.area.createMany({ data: areaData });
      }
    }
    const fullDept = await prisma.departemen.findUnique({ where: { id: dept.id }, include: { area: true, _count: { select: { mesin: true, template: true, users: true } } } });
    res.json(fullDept);`
);
fs.writeFileSync(routeFile, route);

// 2. Update Frontend
const jsxFile = 'src/pages/departemen/DepartemenPage.jsx';
let jsx = fs.readFileSync(jsxFile, 'utf8');

// Add area to form state
jsx = jsx.replace(
`const [form, setForm] = useState({ sc_id: '', kode: '', nama: '' });`,
`const [form, setForm] = useState({ sc_id: '', kode: '', nama: '', areas: '' });`
);

// Reset area in Add
jsx = jsx.replace(
`      setForm({ sc_id: activeSC || scList[0]?.id || '', kode: '', nama: '' });`,
`      setForm({ sc_id: activeSC || scList[0]?.id || '', kode: '', nama: '', areas: '' });`
);

// Add area to Edit
jsx = jsx.replace(
`      setForm({ sc_id: dept.sc_id, kode: dept.kode, nama: dept.nama });`,
`      setForm({ sc_id: dept.sc_id, kode: dept.kode, nama: dept.nama, areas: dept.area ? dept.area.map(a => a.nama).join(', ') : '' });`
);

// Add to handleSave body mapping
jsx = jsx.replace(
`      if (editTarget) {
        await departemenApi.update(editTarget.id, form);`,
`      const payload = { ...form, areas: form.areas.split(',').map(s => s.trim()).filter(s => s) };
      if (editTarget) {
        await departemenApi.update(editTarget.id, payload);`
);
jsx = jsx.replace(
`      } else {
        await departemenApi.create(form);`,
`      } else {
        await departemenApi.create(payload);`
);

// Update table header
jsx = jsx.replace(
`              <th>Nama Departemen</th>
              <th>Mesin</th>`,
`              <th>Nama Departemen</th>
              <th>Area</th>
              <th>Mesin</th>`
);

// Update table rows
jsx = jsx.replace(
`                  <td>{d._count?.mesin || 0}</td>`,
`                  <td>{d.area ? d.area.map(a => a.nama).join(', ') : '-'}</td>
                  <td>{d._count?.mesin || 0}</td>`
);

// Add input to form (Add)
jsx = jsx.replace(
`                <div className="form-group">
                  <label className="form-label">Nama Lengkap Departemen <span style={{ color: 'red' }}>*</span></label>
                  <input
                    required
                    className="form-control"
                    placeholder="Contoh: Assembly Line 1"
                    value={form.nama}
                    onChange={e => setForm(f => ({ ...f, nama: e.target.value }))}
                  />
                </div>
                {formError && <div className="dept-form-error">s,? {formError}</div>}`,
`                <div className="form-group">
                  <label className="form-label">Nama Lengkap Departemen <span style={{ color: 'red' }}>*</span></label>
                  <input
                    required
                    className="form-control"
                    placeholder="Contoh: Assembly Line 1"
                    value={form.nama}
                    onChange={e => setForm(f => ({ ...f, nama: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Daftar Area (Opsional)</label>
                  <input
                    className="form-control"
                    placeholder="Pisahkan dengan koma (contoh: Area 1, Area 2)"
                    value={form.areas}
                    onChange={e => setForm(f => ({ ...f, areas: e.target.value }))}
                  />
                </div>
                {formError && <div className="dept-form-error">s,? {formError}</div>}`
);

// Add input to form (Edit)
jsx = jsx.replace(
`                <div className="form-group">
                  <label className="form-label">Nama Lengkap <span style={{ color: 'red' }}>*</span></label>
                  <input
                    required
                    className="form-control"
                    value={form.nama}
                    onChange={e => setForm(f => ({ ...f, nama: e.target.value }))}
                  />
                </div>
                {formError && <div className="dept-form-error">s,? {formError}</div>}`,
`                <div className="form-group">
                  <label className="form-label">Nama Lengkap <span style={{ color: 'red' }}>*</span></label>
                  <input
                    required
                    className="form-control"
                    value={form.nama}
                    onChange={e => setForm(f => ({ ...f, nama: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Daftar Area (Opsional)</label>
                  <input
                    className="form-control"
                    placeholder="Pisahkan dengan koma (contoh: Area 1, Area 2)"
                    value={form.areas}
                    onChange={e => setForm(f => ({ ...f, areas: e.target.value }))}
                  />
                </div>
                {formError && <div className="dept-form-error">s,? {formError}</div>}`
);

fs.writeFileSync(jsxFile, jsx);
console.log('Fixed Departemen Area');
