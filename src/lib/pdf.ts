import { jsPDF } from 'jspdf';
import type { Invoice, Payee } from '../types';
import { amountDue, bankDetails } from './payment';
import { computeSplit } from './tax';

/**
 * jsPDF's built-in fonts only cover Latin-1 (WinAnsi). Glyphs such as the naira and rupee signs are
 * missing and would render as garbage, so money uses ISO codes and free text is made safe here.
 */
export function pdfSafe(text: string): string {
  return text
    .replace(/₦/g, 'NGN ')
    .replace(/₹/g, 'Rs. ')
    .replace(/€/g, 'EUR ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[^\x09\x0a\x20-\x7e\u00a1-\u00ff]/g, '?');
}

const imageFormat = (dataUrl: string): 'PNG' | 'JPEG' | null =>
  /^data:image\/png/i.test(dataUrl) ? 'PNG' : /^data:image\/jpe?g/i.test(dataUrl) ? 'JPEG' : null;

export function buildInvoicePdf(inv: Invoice, payee?: Payee): jsPDF {
  const doc = new jsPDF();
  const s = computeSplit(inv.lineItems, inv.taxRate, inv.depositPercent);
  const money = (n: number) => `${inv.currency} ${(n / 100).toFixed(2)}`;
  const text = (t: string, x: number, y: number, o?: { align?: 'right' }) => doc.text(pdfSafe(t), x, y, o);
  let y = 20;

  const fmt = payee?.logoDataUrl ? imageFormat(payee.logoDataUrl) : null;
  if (payee && fmt) {
    try {
      doc.addImage(payee.logoDataUrl, fmt, 150, 12, 40, 20);
    } catch {
      /* a bad image must not block the download */
    }
  }

  doc.setFontSize(20);
  text('INVOICE', 20, y);
  doc.setFontSize(10);
  y += 8;
  if (payee?.name.trim()) {
    text(`From: ${payee.name.trim()}`, 20, y);
    y += 5;
  }
  text(`Invoice #: ${inv.id}`, 20, y);
  y += 5;
  text(`Date: ${inv.createdAt.slice(0, 10)}`, 20, y);
  y += 5;
  if (inv.dueDate) {
    text(`Due: ${inv.dueDate}`, 20, y);
    y += 5;
  }
  text(`Bill to: ${inv.clientName || '-'}`, 20, y);
  y += 5;
  text(`Status: ${inv.status}`, 20, y);
  y += 12;
  doc.setFont('helvetica', 'bold');
  text('Description', 20, y);
  text('Qty', 110, y, { align: 'right' });
  text('Unit price', 145, y, { align: 'right' });
  text('Amount', 190, y, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  y += 3;
  doc.line(20, y, 190, y);
  const ensure = (need = 7) => {
    if (y + need > 280) {
      doc.addPage();
      y = 20;
    }
  };
  inv.lineItems.forEach((li, i) => {
    y += 7;
    ensure();
    text(li.description.slice(0, 50) || '-', 20, y);
    text(String(li.quantity), 110, y, { align: 'right' });
    text(money(Math.round(li.unitPrice * 100)), 145, y, { align: 'right' });
    text(money(s.lineAmounts[i]), 190, y, { align: 'right' });
  });
  y += 5;
  doc.line(20, y, 190, y);
  const row = (label: string, value: string, bold = false) => {
    y += 6;
    ensure();
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    text(label, 145, y, { align: 'right' });
    text(value, 190, y, { align: 'right' });
  };
  y += 2;
  row('Subtotal', money(s.subtotal));
  row(`Tax (${inv.taxRate}%)`, money(s.tax));
  row('Total', money(s.total), true);
  if (inv.depositPercent > 0) {
    row(`Deposit (${inv.depositPercent}%)`, money(s.deposit));
    row('Balance due', money(s.balanceDue), true);
  }
  doc.setFont('helvetica', 'normal');

  if (inv.notes.trim()) {
    y += 10;
    ensure(12);
    text('Notes', 20, y);
    for (const line of doc.splitTextToSize(pdfSafe(inv.notes), 170) as string[]) {
      y += 5;
      ensure();
      doc.text(line, 20, y);
    }
  }

  if (payee) {
    const lines: string[] = [];
    if (payee.upiId.trim() && inv.currency.toUpperCase() === 'INR') lines.push(`UPI: ${payee.upiId.trim()}`);
    for (const [k, v] of bankDetails(payee)) lines.push(`${k}: ${v}`);
    const links: [string, string][] = [
      ['Paystack', payee.paystackLink],
      ['Flutterwave', payee.flutterwaveLink],
      ['Stripe', payee.stripeLink],
      ['PayPal', payee.paypalLink],
      ['Wise', payee.wiseLink],
    ];
    for (const [k, v] of links) if (v.trim()) lines.push(`${k}: ${v.trim()}`);
    if (lines.length) {
      y += 10;
      ensure(12);
      doc.setFont('helvetica', 'bold');
      text(`Payment instructions (pay ${money(amountDue(inv, inv.depositPercent > 0 && inv.depositPercent < 100 ? 'deposit' : 'full'))} now)`, 20, y);
      doc.setFont('helvetica', 'normal');
      for (const l of lines) {
        y += 5;
        ensure();
        doc.text(doc.splitTextToSize(pdfSafe(l), 170) as string[], 20, y);
      }
    }
  }
  return doc;
}

export function downloadInvoicePdf(inv: Invoice, payee?: Payee): void {
  buildInvoicePdf(inv, payee).save(`invoice-${inv.id}.pdf`);
}
