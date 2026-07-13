const { PrismaClient } = require('./prisma/generated');
const prisma = new PrismaClient();

async function main() {
  try {
    const req = {
      body: {
        nama: 'tes2',
        items: [{ nama: 'test item 123', urutan: 1 }]
      },
      params: { id: '8f5b266e-6483-11f1-8357-0a0027000010' }
    };
    const { nama, items } = req.body;
    
    const template = await prisma.$transaction(async (tx) => {
      const updated = await tx.template.update({
        where: { id: req.params.id },
        data: { nama, updated_at: new Date() }
      });
      
      if (items !== undefined) {
        const existingItems = await tx.template_item.findMany({ where: { template_id: req.params.id } });
        const existingIds = existingItems.map(i => i.id);
        
        const incomingIds = items.map(i => i.id).filter(Boolean);
        const idsToDelete = existingIds.filter(id => !incomingIds.includes(id));
        
        if (idsToDelete.length > 0) {
          await tx.template_item.deleteMany({
            where: { id: { in: idsToDelete } }
          });
        }
        
        for (let idx = 0; idx < items.length; idx++) {
          const item = items[idx];
          const isExisting = existingIds.includes(item.id);
          
          const itemData = {
            nama: item.nama,
            standar: item.standar ?? 'TIDAK ADA',
            tipe_field: item.tipe_field ?? 'ok_ng',
            satuan: item.satuan ?? null,
            opsi: item.opsi ?? null,
            urutan: idx,
            sisi_id: item.sisi_id ?? null
          };
          
          if (isExisting) {
            await tx.template_item.update({
              where: { id: item.id },
              data: itemData
            });
          } else {
            await tx.template_item.create({
              data: {
                id: item.id || undefined,
                template_id: req.params.id,
                ...itemData
              }
            });
          }
        }
      }
      return updated;
    });
    
    console.log('success');
  } catch(e) {
    console.error('ERROR:', e.message);
  } finally {
    await prisma.$disconnect();
  }
}

main();
