const fs = require('fs');
const { prisma } = require('./src/lib/prisma');

async function run() {
  const templateId = "053434b2-5a30-11f1-a52e-0a0027000011";
  
  // existing items
  const existingItems = await prisma.template_item.findMany({ where: { template_id: templateId } });
  
  const itemsPayload = existingItems.map(item => ({
    id: item.id,
    nama: item.nama + ' MODIFIED',
    standar: item.standar,
    tipe_field: item.tipe_field,
    satuan: item.satuan,
    opsi: item.opsi,
    sisi_id: item.sisi_id
  }));

  console.log("Simulating payload items:", itemsPayload[0].nama);

  await prisma.$transaction(async (tx) => {
    for (let idx = 0; idx < itemsPayload.length; idx++) {
      const item = itemsPayload[idx];
      
      const itemData = {
        nama: item.nama,
        standar: item.standar ?? 'TIDAK ADA',
        tipe_field: item.tipe_field ?? 'ok_ng',
        satuan: item.satuan ?? null,
        opsi: item.opsi ?? null,
        urutan: idx,
        sisi_id: item.sisi_id ?? null,
      };

      await tx.template_item.update({
        where: { id: item.id },
        data: itemData
      });
    }
  });

  const verified = await prisma.template_item.findMany({ where: { template_id: templateId } });
  console.log("Verified:", verified[0].nama);
}
run();
