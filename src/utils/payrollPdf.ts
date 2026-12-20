import { jsPDF } from 'jspdf';
import { PayrollSlip } from '../types/vault';
import { formatCurrencyIdr } from './storage';
import { ensureDocumentCalibriFont, getDocFont } from './pdfFonts';
import {
  SKT_COMPANY_PROFILE,
  buildDocumentPdfFilename,
  drawDigitalSignatureOrQrBox,
  drawSktLetterhead,
} from './sktLetterhead';

export async function exportPayrollSlipPdf(slip: PayrollSlip): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  await ensureDocumentCalibriFont(doc);
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 5;
  const contentWidth = pageWidth - margin * 2; // 200mm
  const footerY = pageHeight - margin; // 292mm

  let y = await drawSktLetterhead(doc, 'management', margin, { vectorOnly: true });
  y += 2;

  // Gold Corporate Title Banner
  doc.setFillColor(232, 200, 96);
  doc.roundedRect(margin, y, contentWidth, 10, 1.8, 1.8, 'F');
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(11);
  doc.setTextColor(18, 18, 22);
  doc.text('SLIP GAJI KARYAWAN RESMI', margin + 4.5, y + 6.4);

  doc.setFontSize(9.5);
  doc.text(`${slip.slipNumber} · Periode ${slip.periodMonth}`, pageWidth - margin - 4.5, y + 6.4, {
    align: 'right',
  });
  y += 14;

  // Employee Identity Meta Box
  doc.setDrawColor(228, 228, 231);
  doc.setFillColor(250, 250, 250);
  doc.roundedRect(margin, y, contentWidth, 38, 1.8, 1.8, 'FD');

  const half = contentWidth / 2;
  const metaRows: [string, string, string, string][] = [
    ['Nama Karyawan', slip.employeeName, 'NIP / ID Karyawan', slip.nip],
    ['Divisi & Jabatan', `${slip.division} · ${slip.roleTitle}`, 'Rekening Tujuan', slip.bankInfo || '-'],
    [
      'Kehadiran & Telat',
      `${slip.presentDays} hari hadir · ${slip.lateCount}x telat`,
      'Total Jam Lembur',
      `${slip.overtimeHours} jam`,
    ],
  ];

  metaRows.forEach(([l1, v1, l2, v2], idx) => {
    const ry = y + 6.5 + idx * 11.5;
    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(l1, margin + 4.5, ry);
    doc.text(l2, margin + half + 4.5, ry);

    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(24, 24, 27);
    doc.text(String(v1).slice(0, 48), margin + 4.5, ry + 4.3);
    doc.text(String(v2).slice(0, 48), margin + half + 4.5, ry + 4.3);
  });

  y += 45;

  // Earnings & Deductions Breakdown
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(24, 24, 27);
  doc.text('RINCIAN PENERIMAAN & POTONGAN GAJI', margin, y);
  y += 4;

  const lineItems: { label: string; amount: string; isDeduction?: boolean }[] = [
    { label: 'Gaji Pokok Bulanan', amount: formatCurrencyIdr(slip.baseSalary) },
    { label: 'Tunjangan Tetap & Operasional', amount: formatCurrencyIdr(slip.allowance) },
    { label: `Upah Lembur (${slip.overtimeHours} jam disetujui)`, amount: formatCurrencyIdr(slip.overtimePay) },
    { label: 'Bonus Cashback KPI (Arena Misi KPI)', amount: formatCurrencyIdr(slip.kpiCashbackBonus) },
    { label: 'Potongan (Keterlambatan / BPJS / Kasbon)', amount: `- ${formatCurrencyIdr(slip.deductions)}`, isDeduction: true },
  ];

  doc.setDrawColor(228, 228, 231);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin, y, contentWidth, lineItems.length * 10 + 4, 1.8, 1.8, 'FD');

  lineItems.forEach((item, idx) => {
    const ry = y + 7.5 + idx * 10;
    if (idx > 0) {
      doc.setDrawColor(244, 244, 245);
      doc.line(margin + 3.5, ry - 5, pageWidth - margin - 3.5, ry - 5);
    }
    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(39, 39, 42);
    doc.text(item.label, margin + 4.5, ry);

    doc.setFont(getDocFont(doc), 'bold');
    doc.setTextColor(item.isDeduction ? 185 : 24, item.isDeduction ? 28 : 24, item.isDeduction ? 28 : 27);
    doc.text(item.amount, pageWidth - margin - 4.5, ry, { align: 'right' });
  });

  y += lineItems.length * 10 + 10;

  // Take-Home Pay Box
  doc.setFillColor(24, 24, 27);
  doc.roundedRect(margin, y, contentWidth, 16, 1.8, 1.8, 'F');
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(9);
  doc.setTextColor(212, 212, 216);
  doc.text('TOTAL GAJI BERSIH DITERIMA (TAKE HOME PAY)', margin + 5, y + 9.8);

  doc.setFontSize(12);
  doc.setTextColor(232, 194, 27);
  doc.text(formatCurrencyIdr(slip.netSalary), pageWidth - margin - 5, y + 10.2, { align: 'right' });

  y += 23;

  if (slip.notes) {
    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(8);
    doc.setTextColor(82, 82, 91);
    doc.text(`Catatan Payroll: ${slip.notes}`, margin, y);
    y += 10;
  }

  // Signature Footer + Hybrid Digital Stamp & QR
  y = Math.max(y + 4, 218);
  doc.setFont(getDocFont(doc), 'normal');
  doc.setFontSize(8);
  doc.setTextColor(82, 82, 91);
  doc.text(`Status Slip: ${slip.status}`, margin, y + 4);
  doc.text(
    slip.releasedAt ? `Dirilis Pada: ${slip.releasedAt.slice(0, 10)}` : 'Dokumen Rahasia Internal Karyawan',
    margin,
    y + 9
  );

  const rightSigX = pageWidth - margin - 34;
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(24, 24, 27);
  doc.text('Dikeluarkan Secara Resmi Oleh,', rightSigX, y, { align: 'center' });

  await drawDigitalSignatureOrQrBox(doc, {
    centerX: rightSigX,
    topY: y + 2,
    docNumber: slip.slipNumber,
    docType: 'Slip Gaji Resmi',
    signerName: slip.releasedBy || SKT_COMPANY_PROFILE.defaultSignerName,
    companyLabel: `${SKT_COMPANY_PROFILE.shortLegalName} · Finance & HRD`,
    signature: slip.sktSignature,
    prefixHint: 'INV',
  });

  doc.setDrawColor(228, 228, 231);
  doc.line(margin, footerY - 5, pageWidth - margin, footerY - 5);
  doc.setFont(getDocFont(doc), 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(113, 113, 122);
  doc.text(`PT. SKT Global Indonesia · Slip Gaji Rahasia Karyawan · ${slip.slipNumber}`, margin, footerY);
  doc.text('Halaman 1 dari 1', pageWidth - margin, footerY, { align: 'right' });

  doc.save(buildDocumentPdfFilename(slip.slipNumber, slip.employeeName, slip.nip));
}
