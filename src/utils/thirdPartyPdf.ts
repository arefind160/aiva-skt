import { jsPDF } from 'jspdf';
import {
  ClientBranch,
  CompanyEntity,
  ThirdPartyPartner,
  ThirdPartyWorkOrder,
} from '../types/vault';
import { ensureDocumentCalibriFont, getDocFont } from './pdfFonts';
import {
  SKT_COMPANY_PROFILE,
  buildDocumentPdfFilename,
  drawDigitalSignatureOrQrBox,
  drawPartySignatureBox,
  drawSktLetterhead,
  formatAccountingNumber,
  formatIndonesianDate,
} from './sktLetterhead';

function drawAlignedRp(
  doc: jsPDF,
  rpX: number,
  rightX: number,
  y: number,
  amount: number,
  bold = false
) {
  const font = getDocFont(doc);
  doc.setFont(font, bold ? 'bold' : 'normal');
  doc.setFontSize(bold ? 8.3 : 8);
  doc.setTextColor(24, 24, 27);
  doc.text('Rp', rpX, y);
  doc.text(formatAccountingNumber(Math.round(Math.abs(amount || 0))), rightX, y, {
    align: 'right',
  });
}

export async function exportThirdPartySpkPdf(
  workOrder: ThirdPartyWorkOrder,
  context: {
    partner?: ThirdPartyPartner | null;
    company?: CompanyEntity | null;
    branch?: ClientBranch | null;
    linkedReferenceLabel?: string;
  } = {}
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  await ensureDocumentCalibriFont(doc);
  const font = getDocFont(doc);

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 5; // Standardized 5mm margin
  const contentWidth = pageWidth - margin * 2; // 200mm
  const rightEdge = pageWidth - margin; // 205mm
  const footerY = pageHeight - margin; // 292mm
  const maxBodyY = footerY - 8; // 284mm

  let y = await drawSktLetterhead(doc, 'management', margin, { vectorOnly: true });
  y += 2;

  const ensureSpace = async (needed: number) => {
    if (y + needed > maxBodyY) {
      doc.addPage();
      y = await drawSktLetterhead(doc, 'management', margin, { vectorOnly: true });
      y += 2;
    }
  };

  // Title Center
  const spkNo = workOrder.spkNumber || 'SPK-SKT';
  doc.setFont(font, 'bold');
  doc.setFontSize(11.8);
  doc.setTextColor(18, 18, 22);
  doc.text('SURAT PERINTAH KERJA (SPK) LAYANAN PIHAK KETIGA', pageWidth / 2, y + 2, {
    align: 'center',
  });
  y += 6.8;

  doc.setFont(font, 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(63, 63, 70);
  doc.text(`No. ${spkNo}`, pageWidth / 2, y, { align: 'center' });
  y += 6;

  // Identity Meta Card
  const partnerName = workOrder.partnerName || context.partner?.name || 'Mitra Pihak Ketiga';
  const clientScope = context.company
    ? `${context.company.name}${context.branch ? ` (${context.branch.name})` : ''}`
    : 'Operasional Internal PT. SKT Global Indonesia';

  const metaRows: [string, string, string, string][] = [
    [
      'Mitra Pelaksana',
      `${partnerName} (${workOrder.partnerPic || context.partner?.picName || '-'})`,
      'Kategori Pekerjaan',
      workOrder.category,
    ],
    [
      'Kontak Mitra',
      workOrder.partnerPhone || context.partner?.phone || '-',
      'Tanggal Terbit / Target',
      `${formatIndonesianDate(workOrder.issueDate, true)} s/d ${formatIndonesianDate(workOrder.targetCompletionDate, true)}`,
    ],
    [
      'Lokasi / Klien Terkait',
      clientScope,
      'Supervisor SKT & Status',
      `${workOrder.sktSupervisor || '-'} · ${workOrder.status} (${workOrder.progressPercent}%)`,
    ],
  ];

  if (context.linkedReferenceLabel) {
    metaRows.push([
      'Referensi Dokumen SKT',
      context.linkedReferenceLabel,
      'Status Hutang (AP)',
      workOrder.linkedPayableNumber || 'Belum Dikonversi ke AP',
    ]);
  }

  const rowStep = 9.4;
  const metaH = metaRows.length * rowStep + 4.4;
  doc.setDrawColor(228, 228, 231);
  doc.setFillColor(250, 250, 250);
  doc.roundedRect(margin, y, contentWidth, metaH, 1.8, 1.8, 'FD');

  const halfW = contentWidth / 2;
  let my = y + 5.2;
  metaRows.forEach(([l1, v1, l2, v2]) => {
    doc.setFont(font, 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(100, 116, 139);
    doc.text(l1, margin + 4.5, my);
    doc.text(l2, margin + halfW + 4, my);

    doc.setFont(font, 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(24, 24, 27);
    doc.text(doc.splitTextToSize(v1 || '-', halfW - 9)[0] ?? '-', margin + 4.5, my + 4);
    doc.text(doc.splitTextToSize(v2 || '-', halfW - 9)[0] ?? '-', margin + halfW + 4, my + 4);
    my += rowStep;
  });
  y += metaH + 5;

  // Work Title & Scope
  await ensureSpace(24);
  doc.setFont(font, 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(18, 18, 22);
  doc.text(`Judul Pekerjaan: ${workOrder.title}`, margin, y);
  y += 5;

  if (workOrder.scopeOfWork.trim()) {
    const scopeLines = doc.splitTextToSize(workOrder.scopeOfWork.trim(), contentWidth - 7) as string[];
    const boxH = Math.max(12, scopeLines.length * 4.0 + 9);
    await ensureSpace(boxH + 3);
    doc.setDrawColor(228, 228, 231);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(margin, y, contentWidth, boxH, 1.5, 1.5, 'FD');
    doc.setFont(font, 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(71, 85, 105);
    doc.text('RUANG LINGKUP PEKERJAAN (SCOPE OF WORK):', margin + 3.5, y + 4.5);
    doc.setFont(font, 'normal');
    doc.setFontSize(8);
    doc.setTextColor(39, 39, 42);
    doc.text(scopeLines, margin + 3.5, y + 8.8);
    y += boxH + 4;
  }

  if (workOrder.deliverables.trim()) {
    const delivLines = doc.splitTextToSize(workOrder.deliverables.trim(), contentWidth - 7) as string[];
    const boxH = Math.max(11, delivLines.length * 4.0 + 9);
    await ensureSpace(boxH + 3);
    doc.setDrawColor(228, 228, 231);
    doc.setFillColor(254, 252, 242);
    doc.roundedRect(margin, y, contentWidth, boxH, 1.5, 1.5, 'FD');
    doc.setFont(font, 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(140, 106, 0);
    doc.text('DELIVERABLES & KRITERIA SERAH TERIMA (UAT):', margin + 3.5, y + 4.5);
    doc.setFont(font, 'normal');
    doc.setFontSize(8);
    doc.setTextColor(39, 39, 42);
    doc.text(delivLines, margin + 3.5, y + 8.8);
    y += boxH + 5;
  }

  // Cost Breakdown Table (200mm)
  // NO (10) | DESKRIPSI PEKERJAAN / JASA SUBKON (104) | QTY (20) | BIAYA SATUAN (33) | SUBTOTAL (33)
  const colW = { no: 10, desc: 104, qty: 20, price: 33, subtotal: 33 };
  const colX = {
    no: margin,
    desc: margin + colW.no,
    qty: margin + colW.no + colW.desc,
    price: margin + colW.no + colW.desc + colW.qty,
    subtotal: margin + colW.no + colW.desc + colW.qty + colW.price,
  };

  const drawTableHead = (hy: number) => {
    doc.setFillColor(232, 200, 96);
    doc.setDrawColor(218, 179, 34);
    doc.setLineWidth(0.35);
    doc.roundedRect(margin, hy, contentWidth, 8.6, 2, 2, 'FD');

    doc.setFont(font, 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(18, 18, 22);
    doc.text('NO', colX.no + colW.no / 2, hy + 5.6, { align: 'center' });
    doc.text('RINCIAN PEKERJAAN & BIAYA MITRA', colX.desc + 1.5, hy + 5.6);
    doc.text('QTY', colX.qty + colW.qty / 2, hy + 5.6, { align: 'center' });
    doc.text('BIAYA SATUAN', colX.price + colW.price - 2, hy + 5.6, { align: 'right' });
    doc.text('SUBTOTAL', colX.subtotal + colW.subtotal - 3, hy + 5.6, { align: 'right' });
    return hy + 9.2;
  };

  await ensureSpace(20);
  y = drawTableHead(y);

  const items = workOrder.costItems ?? [];
  if (items.length === 0) {
    doc.setFont(font, 'italic');
    doc.setFontSize(8);
    doc.setTextColor(113, 113, 122);
    doc.text('Belum ada rincian item biaya mitra.', margin + 4, y + 6);
    y += 10;
    doc.setDrawColor(218, 179, 34);
    doc.line(margin, y, rightEdge, y);
  } else {
    for (let idx = 0; idx < items.length; idx += 1) {
      const it = items[idx];
      const descLines = doc.splitTextToSize(it.description || '-', colW.desc - 3) as string[];
      const qtyStr = `${it.qty}${it.unit ? ` ${it.unit}` : ''}`.trim();
      const rowH = Math.max(9.5, descLines.length * 4.0 + 4.4);

      if (y + rowH > maxBodyY - 12) {
        doc.addPage();
        y = await drawSktLetterhead(doc, 'management', margin, { vectorOnly: true });
        y += 2;
        y = drawTableHead(y);
      }

      if (idx % 2 === 1) {
        doc.setFillColor(254, 252, 242);
        doc.rect(margin, y, contentWidth, rowH, 'F');
      }

      const textY = y + 5.2;
      doc.setFont(font, 'normal');
      doc.setFontSize(8);
      doc.setTextColor(24, 24, 27);
      doc.text(String(idx + 1), colX.no + colW.no / 2, textY, { align: 'center' });
      doc.text(descLines, colX.desc + 1.5, textY);
      doc.text(qtyStr, colX.qty + colW.qty / 2, textY, { align: 'center' });

      drawAlignedRp(doc, colX.price + 2, colX.price + colW.price - 2, textY, it.unitCost);
      drawAlignedRp(
        doc,
        colX.subtotal + 2,
        colX.subtotal + colW.subtotal - 3,
        textY,
        it.qty * it.unitCost,
        true
      );

      y += rowH;
      doc.setDrawColor(218, 179, 34);
      doc.setLineWidth(0.3);
      doc.line(margin, y, rightEdge, y);
    }
  }

  y += 5;

  // Totals & Warranty Summary
  const sumW = 86;
  const sumX = rightEdge - sumW;
  const leftNoteW = contentWidth - sumW - 6;

  await ensureSpace(36);
  const blockStartY = y;

  // Left: Warranty & PPh note
  doc.setFont(font, 'bold');
  doc.setFontSize(8);
  doc.setTextColor(18, 18, 22);
  doc.text('KETENTUAN GARANSI, PAJAK & PENYELESAIAN', margin, y + 4);
  doc.setDrawColor(218, 179, 34);
  doc.line(margin, y + 6.2, margin + leftNoteW, y + 6.2);

  const warStr =
    workOrder.warrantyMonths > 0
      ? `Garansi Retensi Pekerjaan: ${workOrder.warrantyMonths} Bulan${workOrder.warrantyExpiry ? ` (s/d ${formatIndonesianDate(workOrder.warrantyExpiry, true)})` : ''}.`
      : 'Mengikuti berita acara UAT PT. SKT Global Indonesia.';
  const noteLines = doc.splitTextToSize(
    [
      warStr,
      workOrder.pphNote ? `Catatan Pajak: ${workOrder.pphNote}` : '',
      workOrder.notes ? `Catatan Tambahan: ${workOrder.notes}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    leftNoteW
  ) as string[];
  doc.setFont(font, 'normal');
  doc.setFontSize(7.7);
  doc.setTextColor(63, 63, 70);
  doc.text(noteLines.slice(0, 5), margin, y + 10.5);

  // Right: Totals
  let ry = blockStartY + 4.5;
  doc.setFont(font, 'normal');
  doc.setFontSize(8);
  doc.setTextColor(63, 63, 70);
  doc.text('Subtotal Nilai Kontrak (DPP)', sumX + 3, ry);
  drawAlignedRp(doc, rightEdge - 32, rightEdge - 3, ry, workOrder.subtotalCost);
  ry += 5.5;

  if (workOrder.taxPercent > 0 || workOrder.taxAmount > 0) {
    doc.setFont(font, 'normal');
    doc.text(`PPN (${workOrder.taxPercent}%)`, sumX + 3, ry);
    drawAlignedRp(doc, rightEdge - 32, rightEdge - 3, ry, workOrder.taxAmount);
    ry += 5.5;
  }

  doc.setFillColor(232, 200, 96);
  doc.setDrawColor(218, 179, 34);
  doc.roundedRect(sumX, ry - 1, sumW, 8.8, 1.8, 1.8, 'FD');
  doc.setFont(font, 'bold');
  doc.setFontSize(8.3);
  doc.setTextColor(18, 18, 22);
  doc.text('TOTAL NILAI SPK', sumX + 3.5, ry + 4.9);
  drawAlignedRp(doc, rightEdge - 32, rightEdge - 3.5, ry + 4.9, workOrder.totalCost, true);

  y = Math.max(y + 26, ry + 12) + 4;

  // Dual Signature Block
  await ensureSpace(46);
  doc.setDrawColor(228, 228, 231);
  doc.line(margin, y, rightEdge, y);
  y += 4;

  const leftSigX = margin + contentWidth * 0.25;
  const rightSigX = margin + contentWidth * 0.75;

  await drawPartySignatureBox(doc, {
    centerX: leftSigX,
    topY: y + 2,
    roleLabel: 'Pihak Pelaksana (Mitra Pihak Ketiga),',
    signerName: workOrder.partnerPic || partnerName,
    signature: workOrder.partnerSignature,
    maxWidth: 54,
  });

  doc.setFont(font, 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(63, 63, 70);
  doc.text('Pemberi Tugas (PT. SKT Global Indonesia),', rightSigX, y + 4, { align: 'center' });
  await drawDigitalSignatureOrQrBox(doc, {
    centerX: rightSigX,
    topY: y + 5.5,
    docNumber: spkNo,
    docType: 'SPK Layanan Pihak Ketiga',
    signerName: workOrder.sktSupervisor || SKT_COMPANY_PROFILE.defaultSignerName,
    companyLabel: SKT_COMPANY_PROFILE.shortLegalName,
    signature: workOrder.sktSignature,
    prefixHint: 'SPK',
  });

  // Footer at 292mm (5mm bottom margin)
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(228, 228, 231);
    doc.line(margin, footerY - 5, rightEdge, footerY - 5);
    doc.setFont(font, 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(113, 113, 122);
    doc.text(
      `PT. SKT Global Indonesia · AIVA SKT · SPK Layanan Pihak Ketiga ${spkNo}`,
      margin,
      footerY
    );
    doc.text(`Halaman ${p} dari ${pageCount}`, rightEdge, footerY, { align: 'right' });
  }

  doc.save(buildDocumentPdfFilename(spkNo, partnerName, 'Mitra Pihak Ketiga'));
}
