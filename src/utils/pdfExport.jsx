import React from 'react';
import { createRoot } from 'react-dom/client';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import PdfExportTemplate from '../components/pdf/PdfExportTemplate';

export async function exportChecksheetToPDF(data) {
  // Buat container tersembunyi
  const container = document.createElement('div');
  container.style.position = 'absolute';
  container.style.top = '-9999px';
  container.style.left = '-9999px';
  document.body.appendChild(container);

  const root = createRoot(container);
  
  return new Promise((resolve, reject) => {
    // Render template
    root.render(<PdfExportTemplate {...data} />);

    // Tunggu render selesai dan gambar termuat
    setTimeout(async () => {
      try {
        const canvas = await html2canvas(container, {
          scale: 2, // Retained for high quality
          useCORS: true,
          logging: false,
          allowTaint: true,
          windowWidth: 1440,
        });

        const imgData = canvas.toDataURL('image/png');
        
        // Portrait vs Landscape calculation
        const pdf = new jsPDF({
          orientation: 'landscape',
          unit: 'mm',
          format: 'a4'
        });

        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();
        const imgWidth = canvas.width;
        const imgHeight = canvas.height;

        const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
        
        const finalWidth = imgWidth * ratio;
        const finalHeight = imgHeight * ratio;

        pdf.addImage(imgData, 'PNG', 0, 0, finalWidth, finalHeight);

        // Cleanup
        root.unmount();
        document.body.removeChild(container);
        
        const filename = `CS_${(data.mesin?.nama || data.template?.nama || 'Laporan').replace(/\\s+/g, '_')}_${data.tanggal}.pdf`;

        // return blob
        const blob = pdf.output('blob');
        resolve({ blob, filename });
      } catch (e) {
        root.unmount();
        document.body.removeChild(container);
        reject(e);
      }
    }, 1000); // 1 detik delay memastikan gambar/css load
  });
}
