import { jsPDF } from 'jspdf';
import type { Invoice } from '../types';
import { computeTotals } from './tax';

export function buildInvoicePdf(inv: Invoice): jsPDF {
  const doc = new jsPDF();
  const t = computeTotals(inv.lineItems, inv.taxRate);
  // Built-in PDF fonts lack many currency glyphs (e.g. the rupee sign), so use ISO code formatting.
  const money = (n: number) => `${inv.currency} ${(n / 100).toFixed(2)}`;
  let y = 20;
  doc.setFontSize(20);
  doc.text('INVOICE', 20, y);
  doc.setFontSize(10);
  y += 8;
  doc.text(`Invoice #: ${inv.id}`, 20, y);
  y += 5;
  doc.text(`Date: ${inv.createdAt.slice(0, 10)}`, 20, y);
  y += 5;
  doc.text(`Bill to: ${inv.clientName || '-'}`, 20, y);
  y += 5;
  doc.text(`Status: ${inv.status}`, 20, y);
  y += 12;
  doc.setFont('helvetica', 'bold');
  doc.text('Description', 20, y);
  doc.text('Qty', 110, y, { align: 'right' });
  doc.text('Unit price', 145, y, { align: 'right' });
  doc.text('Amount', 190, y, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  y += 3;
  doc.line(20, y, 190, y);
  inv.lineItems.forEach((li, i) => {
    y += 7;
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
    doc.text(li.description.slice(0, 50) || '-', 20, y);
    doc.text(String(li.quantity), 110, y, { align: 'right' });
    doc.text(money(Math.round(li.unitPrice * 100)), 145, y, { align: 'right' });
    doc.text(money(t.lineAmounts[i]), 190, y, { align: 'right' });
  });
  y += 5;
  doc.line(20, y, 190, y);
  y += 8;
  doc.text('Subtotal', 145, y, { align: 'right' });
  doc.text(money(t.subtotal), 190, y, { align: 'right' });
  y += 6;
  doc.text(`Tax (${inv.taxRate}%)`, 145, y, { align: 'right' });
  doc.text(money(t.tax), 190, y, { align: 'right' });
  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.text('Total', 145, y, { align: 'right' });
  doc.text(money(t.total), 190, y, { align: 'right' });
  return doc;
}

export function downloadInvoicePdf(inv: Invoice): void {
  buildInvoicePdf(inv).save(`invoice-${inv.id}.pdf`);
}

