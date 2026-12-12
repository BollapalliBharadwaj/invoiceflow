import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import { money, day } from './format';
let font;
async function fontData() {
  if (font) return font;
  const response = await fetch('/fonts/NotoSans-Regular.ttf');
  if (!response.ok) throw new Error('Could not load the invoice font.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 16384)
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 16384));
  font = btoa(binary);
  return font;
}
export async function downloadInvoice(invoice) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
  doc.addFileToVFS('NotoSans.ttf', await fontData());
  doc.addFont('NotoSans.ttf', 'Noto', 'normal');
  doc.setFont('Noto');
  const b = invoice.business_snapshot,
    c = invoice.client_snapshot,
    fmt = (n) => money(n, invoice.currency);
  doc.setProperties({ title: invoice.invoice_number + ' · ' + b.name });
  doc.setTextColor(46, 42, 87);
  doc.setFontSize(25);
  doc.text('Invoice', 17, 23);
  doc.setFontSize(11);
  doc.text(invoice.invoice_number, 193, 20, { align: 'right' });
  doc.setFontSize(9);
  doc.text(invoice.display_status.toUpperCase(), 193, 27, { align: 'right' });
  const styles = {
    font: 'Noto',
    fontStyle: 'normal',
    fontSize: 9,
    cellPadding: 3,
    overflow: 'linebreak',
    textColor: [39, 44, 63],
  };
  const common = {
    margin: { left: 17, right: 17, top: 16, bottom: 19 },
    styles,
    headStyles: { fillColor: [83, 68, 165], textColor: [255, 255, 255], font: 'Noto', fontStyle: 'normal' },
    rowPageBreak: 'avoid',
  };
  autoTable(doc, {
    ...common,
    startY: 35,
    theme: 'plain',
    head: [['From', 'Bill to']],
    body: [
      [
        [b.name, b.email, b.address, b.phone, b.tax_number && 'Tax ID ' + b.tax_number]
          .filter(Boolean)
          .join('\n'),
        [
          c.name,
          c.company_name,
          c.email,
          c.billing_address,
          c.phone,
          c.tax_number && 'Tax ID ' + c.tax_number,
        ]
          .filter(Boolean)
          .join('\n'),
      ],
    ],
    columnStyles: { 0: { cellWidth: 88 }, 1: { cellWidth: 88 } },
  });
  autoTable(doc, {
    ...common,
    startY: doc.lastAutoTable.finalY + 4,
    theme: 'plain',
    body: [['Issued ' + day(invoice.issue_date), 'Due ' + day(invoice.due_date), invoice.currency]],
  });
  autoTable(doc, {
    ...common,
    startY: doc.lastAutoTable.finalY + 3,
    head: [['Description', 'Qty', 'Unit price', 'Amount']],
    body: invoice.items.map((i) => [i.description, String(i.quantity), fmt(i.unit_price), fmt(i.amount)]),
    columnStyles: {
      0: { cellWidth: 69 },
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
    },
  });
  autoTable(doc, {
    ...common,
    startY: doc.lastAutoTable.finalY + 3,
    theme: 'plain',
    body: [
      ['Subtotal', fmt(invoice.subtotal)],
      ['Discount', fmt(invoice.discount)],
      ['Tax (' + invoice.tax_rate + '%)', fmt(invoice.tax_amount)],
      ['Total', fmt(invoice.total)],
      ['Received', fmt(invoice.received)],
      ['Balance due', fmt(invoice.balance)],
    ],
    columnStyles: { 0: { halign: 'right', cellWidth: 118 }, 1: { halign: 'right', cellWidth: 58 } },
  });
  if (invoice.notes)
    autoTable(doc, {
      ...common,
      startY: doc.lastAutoTable.finalY + 4,
      theme: 'plain',
      head: [['Notes']],
      body: [[invoice.notes]],
    });
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFont('Noto');
    doc.setFontSize(8);
    doc.setTextColor(96, 99, 114);
    doc.text(invoice.invoice_number, 17, 287);
    doc.text(page + ' / ' + pages, 193, 287, { align: 'right' });
  }
  doc.save(invoice.invoice_number + '.pdf');
}
