const PDFDocument = require('pdfkit');

// build an itemized A5 PDF receipt using PDFKit
function generatePDF(order, payment = null, brand = null) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A5', margin: 32 });
      const chunks = [];

      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const cafeName = brand?.cafe_name || 'SmartQR Dine';
      const address = brand?.address || 'Kathmandu, Nepal';
      const phone = brand?.phone || '';
      const panVat = brand?.pan_vat || '';
      const currency = brand?.currency || 'NPR';
      const subLine = [address, phone, panVat].filter(Boolean).join(' | ');

      // Header
      doc
        .fontSize(18)
        .fillColor(brand?.primary_color || '#1B365D')
        .text(cafeName, { align: 'center' });
      doc
        .fontSize(8.5)
        .fillColor('#475569')
        .text(subLine, { align: 'center' });
      doc.moveDown(0.6);

      doc
        .moveTo(32, doc.y)
        .lineTo(doc.page.width - 32, doc.y)
        .strokeColor('#CBD5E1')
        .stroke();
      doc.moveDown(0.6);

      // Order metadata
      const tableNum =
        order.table_id && typeof order.table_id === 'object'
          ? order.table_id.table_number
          : order.table_number || '-';

      doc.fontSize(10).fillColor('#0F172A');
      doc.text(`Order Code: ${order.order_code}`);
      doc.text(`Table: #${tableNum}`);
      doc.text(`Date: ${new Date(order.created_at || Date.now()).toLocaleString()}`);
      doc.text(`Status: ${order.status}`);
      if (payment) {
        doc.text(`Payment Method: ${payment.method} (${payment.status})`);
        if (payment.transaction_ref) {
          doc.text(`Transaction Ref: ${payment.transaction_ref}`);
        }
      }
      doc.moveDown(0.6);

      doc
        .moveTo(32, doc.y)
        .lineTo(doc.page.width - 32, doc.y)
        .strokeColor('#CBD5E1')
        .stroke();
      doc.moveDown(0.5);

      // Table header
      doc.fontSize(9).fillColor('#1B365D');
      const startY = doc.y;
      doc.text('Item', 32, startY, { width: 170 });
      doc.text('Qty', 205, startY, { width: 35, align: 'right' });
      doc.text('Rate', 245, startY, { width: 55, align: 'right' });
      doc.text('Total', 305, startY, { width: 75, align: 'right' });
      doc.moveDown(0.5);

      // Items
      doc.fontSize(9).fillColor('#1E293B');
      for (const item of order.items || []) {
        const y = doc.y;
        const label =
          item.variant && item.variant !== 'Standard'
            ? `${item.name} (${item.variant})`
            : item.name;
        const lineTotal = item.qty * item.unit_price;

        doc.text(label, 32, y, { width: 170 });
        doc.text(String(item.qty), 205, y, { width: 35, align: 'right' });
        doc.text(`${currency} ${item.unit_price}`, 245, y, { width: 55, align: 'right' });
        doc.text(`${currency} ${lineTotal}`, 305, y, { width: 75, align: 'right' });
        doc.moveDown(0.4);
      }

      doc.moveDown(0.4);
      doc
        .moveTo(32, doc.y)
        .lineTo(doc.page.width - 32, doc.y)
        .strokeColor('#CBD5E1')
        .stroke();
      doc.moveDown(0.6);

      // Total
      doc
        .fontSize(12)
        .fillColor(brand?.primary_color || '#1B365D')
        .text(`Grand Total: ${currency} ${order.total_amount}`, { align: 'right' });

      doc.moveDown(1.2);
      doc
        .fontSize(8)
        .fillColor('#64748B')
        .text(`Thank you for visiting ${cafeName}, Bhaktapur! Visit us again.`, {
          align: 'center',
        });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { generatePDF };
