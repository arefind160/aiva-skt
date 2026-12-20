import { jsPDF } from 'jspdf';
import {
  ClientBranch,
  ClientInvoice,
  ClientQuotation,
  CompanyEntity,
  InvoicePaymentRecord,
  PurchaseRequest,
} from '../types/vault';
import { ComputedAccountLedger, ProfitLossAndVatReport } from './financeHelpers';
import { formatCurrencyIdr } from './storage';
import {
  SKT_COMPANY_PROFILE,
  buildDocumentPdfFilename,
  drawDigitalSignatureOrQrBox,
  drawPartySignatureBox,
  drawSktLetterhead,
  formatAccountingNumber,
  formatIndonesianDate,
  numberToIndonesianWords,
  parseBankAccountDetails,
} from './sktLetterhead';
import { buildDocumentVerifyPayload, generateQrDataUrl } from './signatureHelpers';
import { ensureDocumentCalibriFont, getDocFont } from './pdfFonts';

function drawGoldBannerBox(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  fontSize = 12,
  radius = 0
) {
  doc.setFillColor(232, 200, 96);
  if (radius > 0) {
    doc.roundedRect(x, y, w, h, radius, radius, 'F');
  } else {
    doc.rect(x, y, w, h, 'F');
  }
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(fontSize);
  doc.setTextColor(18, 18, 22);
  doc.text(label, x + w / 2, y + h / 2 + fontSize * 0.13, { align: 'center' });
}

function drawMetaGrid(doc: jsPDF, y: number, rows: [string, string, string, string][]): number {
  const margin = 14;
  const contentWidth = 182;
  const halfWidth = contentWidth / 2;
  const cardHeight = rows.length * 11.5 + 4;

  doc.setDrawColor(228, 228, 231);
  doc.setFillColor(250, 250, 250);
  doc.roundedRect(margin, y, contentWidth, cardHeight, 2, 2, 'FD');

  rows.forEach(([l1, v1, l2, v2], idx) => {
    const rowY = y + 2 + idx * 11.5;
    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(l1, margin + 4, rowY + 4.5);
    doc.text(l2, margin + halfWidth + 4, rowY + 4.5);

    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(24, 24, 27);
    doc.text((v1 || '-').slice(0, 44), margin + 4, rowY + 9);
    doc.text((v2 || '-').slice(0, 44), margin + halfWidth + 4, rowY + 9);
  });

  return y + cardHeight + 5;
}

function drawAccountingCurrencyCell(
  doc: jsPDF,
  xLeft: number,
  xRight: number,
  y: number,
  amount: number | null,
  bold = false
) {
  doc.setFont(getDocFont(doc), bold ? 'bold' : 'normal');
  doc.setFontSize(bold ? 8.2 : 7.8);
  doc.setTextColor(24, 24, 27);
  doc.text('Rp', xLeft, y);
  if (amount === null || amount === 0) {
    doc.text('-', xRight, y, { align: 'right' });
  } else {
    doc.text(formatAccountingNumber(amount), xRight, y, { align: 'right' });
  }
}

function addPageFooter(
  doc: jsPDF,
  leftOrCenterNote: string,
  centerMode = false,
  footerMargin = 14,
  footerY = 290
) {
  const pageCount = doc.getNumberOfPages();
  const rightX = 210 - footerMargin;
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(113, 113, 122);
    if (centerMode) {
      doc.text(leftOrCenterNote, 105, footerY, { align: 'center' });
      if (pageCount > 1) {
        doc.text(`Hal. ${i}/${pageCount}`, rightX, footerY, { align: 'right' });
      }
    } else {
      doc.setDrawColor(228, 228, 231);
      doc.line(footerMargin, footerY - 5, rightX, footerY - 5);
      doc.text(leftOrCenterNote, footerMargin, footerY);
      doc.text(`Halaman ${i} dari ${pageCount}`, rightX, footerY, { align: 'right' });
    }
  }
}

function deriveClientShortCode(company?: CompanyEntity | null): string {
  if (company?.code?.trim()) {
    return company.code.trim().toUpperCase();
  }
  const name = (company?.name || 'KLIEN').toUpperCase();
  const cleaned = name.replace(/^(PT\.?|CV\.?|UD\.?)\s+/i, '').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return words.map((w) => w[0]).join('').slice(0, 5);
  }
  return cleaned.slice(0, 5) || 'KLIEN';
}

/* ============================================================================
 * 1. CLIENT INVOICE PDF — SKT CONFIRMATION (Margin 5mm, Yellow Table, Aligned Rp)
 * ========================================================================== */
function drawAlignedRpCell(
  doc: jsPDF,
  rpX: number,
  valRightX: number,
  y: number,
  amount: number,
  options?: { bold?: boolean; fontSize?: number; color?: [number, number, number]; negative?: boolean }
) {
  const fontSize = options?.fontSize ?? 8;
  const color = options?.color ?? [24, 24, 27];
  doc.setFont(getDocFont(doc), options?.bold ? 'bold' : 'normal');
  doc.setFontSize(fontSize);
  doc.setTextColor(color[0], color[1], color[2]);
  doc.text('Rp', rpX, y);
  const absNum = Math.round(Math.abs(Number(amount) || 0));
  const formatted = formatAccountingNumber(absNum);
  const numText = options?.negative || amount < 0 ? `-${formatted}` : formatted;
  doc.text(numText, valRightX, y, { align: 'right' });
}

export async function exportClientInvoicePdf(
  invoice: ClientInvoice,
  context: { company?: CompanyEntity | null; branch?: ClientBranch | null }
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  await ensureDocumentCalibriFont(doc);
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 5; // 5 mm atas, bawah, kiri, kanan
  const contentWidth = pageWidth - margin * 2; // 200mm
  const rightEdge = pageWidth - margin; // 205mm
  const footerY = pageHeight - margin; // 292mm (5 mm dari tepi bawah)
  const thankYouY = footerY - 5.5; // 286.5mm paling bawah di atas footer halaman
  const maxBodyY = thankYouY - 5; // 281.5mm batas aman isi sebelum garis penutup

  let y = await drawSktLetterhead(doc, 'confirmation', margin);

  const metaTopY = y;

  // Header Meta: Lebar & X card INVOICE (kanan atas) disamakan dengan Card No. Dokumen di bawahnya
  const metaGap = 4;
  const leftMetaW = 122;
  const rightMetaW = contentWidth - leftMetaW - metaGap; // 74mm
  const rightMetaX = margin + leftMetaW + metaGap;

  // Badge INVOICE rounded selebar rightMetaW (74mm) tepat di atas Card No. Dokumen
  const bannerW = rightMetaW;
  const bannerH = 8;
  const bannerX = rightMetaX;
  drawGoldBannerBox(doc, bannerX, metaTopY - 0.5, bannerW, bannerH, 'INVOICE', 12, 2);

  const clientName = context.company?.name ?? 'Klien Umum';
  const orderName = invoice.clientPic || context.company?.picName || '-';
  const clientPhone =
    invoice.clientPhone || context.branch?.picPhone || context.company?.picContact || '-';
  const addressText =
    context.branch?.address ||
    context.company?.address ||
    (context.branch
      ? `${context.branch.name}${context.branch.city ? `, ${context.branch.city}` : ''}`
      : '-');
  const terminDisplay =
    invoice.terminLabel?.trim() ||
    (invoice.status === 'Lunas' ? 'LUNAS' : invoice.status.toUpperCase());

  const leftValMaxW = leftMetaW - 30;
  const leftMetaRows: { label: string; lines: string[]; boldVal?: boolean }[] = [
    {
      label: 'PERUSAHAAN',
      lines: doc.splitTextToSize(clientName.toUpperCase(), leftValMaxW),
      boldVal: true,
    },
    { label: 'UP / ORDER', lines: doc.splitTextToSize(orderName, leftValMaxW) },
    { label: 'TELEPON', lines: doc.splitTextToSize(clientPhone, leftValMaxW) },
    { label: 'ALAMAT', lines: doc.splitTextToSize(String(addressText || '-'), leftValMaxW).slice(0, 3) },
  ];

  const rightMetaRows: { label: string; value: string; boldVal?: boolean }[] = [
    { label: 'NO. INVOICE', value: invoice.invoiceNumber, boldVal: true },
    { label: 'TANGGAL', value: formatIndonesianDate(invoice.issueDate) },
    { label: 'JATUH TEMPO', value: invoice.dueDate ? formatIndonesianDate(invoice.dueDate) : '-' },
    { label: 'STATUS / TERMIN', value: `${invoice.status} · ${terminDisplay}`, boldVal: true },
  ];

  const rightMetaY = metaTopY + bannerH + 2;
  const rightNeedH = 6.5 + rightMetaRows.length * 4.7;
  const metaCardH = Math.max(rightNeedH, 23);

  // Left client info (tanpa background & stroke card, posisi Y sejajar dengan Card No. Dokumen)
  let ly = rightMetaY + 4.8;
  leftMetaRows.forEach((row) => {
    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(row.label, margin, ly);
    doc.text(':', margin + 24, ly);

    doc.setFont(getDocFont(doc), row.boldVal ? 'bold' : 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(24, 24, 27);
    doc.text(row.lines, margin + 27, ly);
    ly += Math.max(4.6, row.lines.length * 3.8 + 1);
  });

  // Right invoice reference card (Card No. Dokumen)
  doc.setDrawColor(228, 228, 231);
  doc.setFillColor(255, 255, 255);
  doc.setLineWidth(0.25);
  doc.roundedRect(rightMetaX, rightMetaY, rightMetaW, metaCardH, 2.2, 2.2, 'FD');

  let ry = rightMetaY + 4.8;
  rightMetaRows.forEach((row) => {
    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(100, 116, 139);
    doc.text(row.label, rightMetaX + 3.5, ry);
    doc.text(':', rightMetaX + 28, ry);

    doc.setFont(getDocFont(doc), row.boldVal ? 'bold' : 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(24, 24, 27);
    const valClip = doc.splitTextToSize(row.value || '-', rightMetaW - 33.5);
    doc.text(valClip[0] || '-', rightMetaX + 31, ry);
    ry += 4.7;
  });

  y = Math.max(ly, rightMetaY + metaCardH) + 3.5;

  // Table Geometry (200mm total)
  // No (10) | Kode SKU (28) | Deskripsi Item & Layanan (74) | Qty (20) | Harga Satuan (34) | Subtotal (34)
  const colW = {
    no: 10,
    sku: 28,
    desc: 74,
    qty: 20,
    price: 34,
    subtotal: 34,
  };
  const colX = {
    no: margin,
    sku: margin + colW.no,
    desc: margin + colW.no + colW.sku,
    qty: margin + colW.no + colW.sku + colW.desc,
    price: margin + colW.no + colW.sku + colW.desc + colW.qty,
    subtotal: margin + colW.no + colW.sku + colW.desc + colW.qty + colW.price,
  };

  const drawTableHeader = (headerY: number) => {
    doc.setFillColor(232, 200, 96);
    doc.setDrawColor(218, 179, 34);
    doc.setLineWidth(0.35);
    doc.roundedRect(margin, headerY, contentWidth, 8.6, 2.2, 2.2, 'FD');

    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(18, 18, 22);
    doc.text('NO', colX.no + colW.no / 2, headerY + 5.6, { align: 'center' });
    doc.text('KODE SKU', colX.sku + 1.5, headerY + 5.6);
    doc.text('DESKRIPSI ITEM & LAYANAN', colX.desc + 1.5, headerY + 5.6);
    doc.text('QTY', colX.qty + colW.qty / 2, headerY + 5.6, { align: 'center' });
    doc.text('HARGA SATUAN', colX.price + colW.price - 2, headerY + 5.6, { align: 'right' });
    doc.text('SUBTOTAL', colX.subtotal + colW.subtotal - 3, headerY + 5.6, { align: 'right' });

    return headerY + 9.2;
  };

  y = drawTableHeader(y);

  const itemsToRender = invoice.items;
  if (itemsToRender.length === 0) {
    doc.setFont(getDocFont(doc), 'italic');
    doc.setFontSize(8);
    doc.setTextColor(113, 113, 122);
    doc.text('Belum ada item tagihan.', margin + 4, y + 6);
    y += 10;
    doc.setDrawColor(218, 179, 34);
    doc.setLineWidth(0.3);
    doc.line(margin, y, rightEdge, y);
  } else {
    for (let idx = 0; idx < itemsToRender.length; idx += 1) {
      const item = itemsToRender[idx];
      const skuStr = item.itemCode?.trim() || '-';
      const titleStr = `[${item.itemType}] ${item.productName?.trim() || item.description || '-'}`;
      const rawDesc = item.description?.trim() || '';
      const hasSeparateDesc =
        rawDesc.length > 0 &&
        rawDesc.toLowerCase() !== (item.productName?.trim() || '').toLowerCase();

      const skuLines = doc.splitTextToSize(skuStr, colW.sku - 3);
      const titleLines = doc.splitTextToSize(titleStr, colW.desc - 3);
      const descLines = hasSeparateDesc ? doc.splitTextToSize(rawDesc, colW.desc - 3) : [];
      const qtyStr = `${item.qty}${item.unit ? ` ${item.unit}` : ''}`.trim();
      const qtyLines = doc.splitTextToSize(qtyStr, colW.qty - 2);

      const descBlockLines = titleLines.length + descLines.length;
      const maxBlockLines = Math.max(skuLines.length, descBlockLines, qtyLines.length, 1);
      const rowH = Math.max(10, maxBlockLines * 3.8 + 4.4);

      if (y + rowH > maxBodyY - 12) {
        doc.addPage();
        y = await drawSktLetterhead(doc, 'confirmation', margin);
        y = drawTableHeader(y);
      }

      if (idx % 2 === 1) {
        doc.setFillColor(254, 252, 242);
        doc.rect(margin, y, contentWidth, rowH, 'F');
      }

      const textBaseY = y + 5;

      // No
      doc.setFont(getDocFont(doc), 'normal');
      doc.setFontSize(8);
      doc.setTextColor(24, 24, 27);
      doc.text(String(idx + 1), colX.no + colW.no / 2, textBaseY, { align: 'center' });

      // Kode SKU
      doc.setFont(getDocFont(doc), 'bold');
      doc.setFontSize(7.4);
      doc.setTextColor(63, 63, 70);
      doc.text(skuLines, colX.sku + 1.5, textBaseY);

      // Deskripsi Item & Layanan
      doc.setFont(getDocFont(doc), 'normal');
      doc.setFontSize(8);
      doc.setTextColor(24, 24, 27);
      doc.text(titleLines, colX.desc + 1.5, textBaseY);
      if (descLines.length > 0) {
        doc.setFont(getDocFont(doc), 'normal');
        doc.setFontSize(7.4);
        doc.setTextColor(82, 82, 91);
        doc.text(descLines, colX.desc + 1.5, textBaseY + titleLines.length * 3.8);
      }

      // Qty
      doc.setFont(getDocFont(doc), 'normal');
      doc.setFontSize(8);
      doc.setTextColor(24, 24, 27);
      doc.text(qtyLines, colX.qty + colW.qty / 2, textBaseY, { align: 'center' });

      // Harga Satuan (tanda Rp sejajar vertikal, angka rata kanan)
      drawAlignedRpCell(doc, colX.price + 2, colX.price + colW.price - 2, textBaseY, item.unitPrice, {
        fontSize: 8,
        color: [24, 24, 27],
      });

      // Subtotal (tanda Rp sejajar vertikal, angka bold rata kanan)
      drawAlignedRpCell(
        doc,
        colX.subtotal + 2,
        colX.subtotal + colW.subtotal - 3,
        textBaseY,
        item.qty * item.unitPrice,
        {
          bold: true,
          fontSize: 8.2,
          color: [18, 18, 22],
        }
      );

      y += rowH;
      doc.setDrawColor(218, 179, 34);
      doc.setLineWidth(0.3);
      doc.line(margin, y, rightEdge, y);
    }
  }

  y += 4;

  // ROW 1 — Kolom Kiri (Deskripsi penyebutan angka + Terms & Conditions) sejajar horizontal dengan Kolom Kanan (Angka Pembayaran tanpa card + Card Kuning Total Tagihan)
  const cardGap = 5;
  const leftCardW = 112;
  const rightCardW = contentWidth - leftCardW - cardGap; // 83mm
  const rightCardX = margin + leftCardW + cardGap;

  const terbilangText = numberToIndonesianWords(invoice.totalAmount);
  doc.setFont(getDocFont(doc), 'bolditalic');
  doc.setFontSize(7.6);
  const terbilangLines = doc.splitTextToSize(terbilangText, leftCardW - 8);
  const terbilangBoxH = Math.max(9.2, terbilangLines.length * 3.8 + 4.8);
  const tcGap = 3.5;

  const tcText =
    invoice.termsAndConditions?.trim() ||
    '1. Pembayaran mengacu pada ruang lingkup pekerjaan yang disepakati.\n2. Pembayaran dilakukan melalui rekening resmi PT. SKT Global Indonesia.';
  const tcLines = doc.splitTextToSize(tcText, leftCardW - 2);
  const tcVisibleLines = tcLines.slice(0, 6);
  const tcBlockNeedH = Math.max(22, 11 + tcVisibleLines.length * 3.8 + 2);
  const leftStackNeedH = terbilangBoxH + tcGap + tcBlockNeedH;

  const handlingFee = Math.max(0, Number(invoice.handlingFee) || 0);
  const pphPercent = Math.max(0, Number(invoice.pphPercent) || 0);
  const pphAmount = Math.max(0, Number(invoice.pphAmount) || 0);
  const remainingAmount = Math.max(0, invoice.totalAmount - invoice.paidAmount);

  const preTotalRows: {
    label: string;
    amount: number;
    negative?: boolean;
  }[] = [
    { label: 'Subtotal', amount: invoice.subtotal },
    { label: 'Diskon', amount: invoice.discountAmount },
  ];
  if (handlingFee > 0) {
    preTotalRows.push({ label: 'Biaya Penanganan', amount: handlingFee });
  }
  if (invoice.taxPercent > 0 || invoice.taxAmount > 0) {
    preTotalRows.push({
      label: `PPN (${invoice.taxPercent}%)`,
      amount: invoice.taxAmount,
    });
  }
  if (pphPercent > 0 || pphAmount > 0) {
    preTotalRows.push({
      label: `PPh (${Number(pphPercent.toFixed(2))}%)`,
      amount: pphAmount,
      negative: true,
    });
  }

  const postTotalRows: {
    label: string;
    amount: number;
    bold?: boolean;
    muted?: boolean;
  }[] = [
    { label: 'Sudah Dibayar', amount: invoice.paidAmount, muted: true },
    { label: 'Sisa Tagihan', amount: remainingAmount, bold: true },
  ];

  const totalCardH = 8;
  const row1RightNeedH =
    4.5 + preTotalRows.length * 5.2 + 1.5 + totalCardH + 5 + postTotalRows.length * 5.2;
  const row1CardsH = Math.max(leftStackNeedH, row1RightNeedH, 42);

  if (y + row1CardsH > maxBodyY) {
    doc.addPage();
    y = await drawSktLetterhead(doc, 'confirmation', margin);
  }

  // Row 1 Left Top — Kotak Penyebutan Angka (tanpa teks "Terbilang :")
  doc.setDrawColor(228, 228, 231);
  doc.setFillColor(250, 250, 251);
  doc.setLineWidth(0.25);
  doc.roundedRect(margin, y, leftCardW, terbilangBoxH, 2.2, 2.2, 'FD');

  doc.setFont(getDocFont(doc), 'bolditalic');
  doc.setFontSize(7.6);
  doc.setTextColor(24, 24, 27);
  doc.text(terbilangLines, margin + 4, y + 5.6);

  // Row 1 Left Bottom — Terms & Conditions (polos tanpa background & stroke card)
  const tcStartY = y + terbilangBoxH + tcGap;
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(8);
  doc.setTextColor(18, 18, 22);
  doc.text('TERMS & CONDITIONS (SYARAT & KETENTUAN)', margin, tcStartY + 4.5);

  doc.setDrawColor(218, 179, 34);
  doc.setLineWidth(0.3);
  doc.line(margin, tcStartY + 6.8, margin + leftCardW, tcStartY + 6.8);

  doc.setFont(getDocFont(doc), 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(63, 63, 70);
  doc.text(tcVisibleLines, margin, tcStartY + 11.2);

  // Row 1 Right — Angka Pembayaran (polos tanpa outer card) + Card Kuning terpisah khusus TOTAL TAGIHAN
  const sumLabelX = rightCardX + 3.5;
  const sumRpX = rightEdge - 31;
  const sumValRightX = rightEdge - 3.5;
  let rightCardY = y + 4.5;

  preTotalRows.forEach((row) => {
    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(7.9);
    doc.setTextColor(63, 63, 70);
    doc.text(row.label, sumLabelX, rightCardY);

    drawAlignedRpCell(doc, sumRpX, sumValRightX, rightCardY, row.amount, {
      fontSize: 7.9,
      color: [63, 63, 70],
      negative: row.negative,
    });
    rightCardY += 5.2;
  });

  // Card terpisah berwarna kuning (seperti card INVOICE) untuk Total Tagihan
  const totalBoxY = rightCardY - 1.5;
  doc.setFillColor(232, 200, 96);
  doc.setDrawColor(218, 179, 34);
  doc.setLineWidth(0.35);
  doc.roundedRect(rightCardX, totalBoxY, rightCardW, totalCardH, 2, 2, 'FD');

  const totalTextY = totalBoxY + 5.2;
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(8.4);
  doc.setTextColor(18, 18, 22);
  doc.text('TOTAL TAGIHAN', sumLabelX, totalTextY);

  drawAlignedRpCell(doc, sumRpX, sumValRightX, totalTextY, invoice.totalAmount, {
    bold: true,
    fontSize: 8.6,
    color: [18, 18, 22],
  });

  rightCardY = totalBoxY + totalCardH + 5;

  postTotalRows.forEach((row) => {
    const rowColor: [number, number, number] = row.bold
      ? [18, 18, 22]
      : row.muted
        ? [100, 116, 139]
        : [63, 63, 70];

    doc.setFont(getDocFont(doc), row.bold ? 'bold' : 'normal');
    doc.setFontSize(row.bold ? 8.4 : 7.9);
    doc.setTextColor(rowColor[0], rowColor[1], rowColor[2]);
    doc.text(row.label, sumLabelX, rightCardY);

    drawAlignedRpCell(doc, sumRpX, sumValRightX, rightCardY, row.amount, {
      bold: row.bold,
      fontSize: row.bold ? 8.4 : 7.9,
      color: rowColor,
    });
    rightCardY += 5.2;
  });

  y += row1CardsH + 4;

  // ROW 2 — Kolom Kiri (Payment Info & Contact Info tanpa card) + Kolom Kanan (Card Note Tambahan)
  const bankInfo = parseBankAccountDetails(invoice.bankAccountInfo);
  const paymentInfoRows: [string, string][] = [
    ['BANK NAME', bankInfo.bankName],
    ['ACCOUNT NUMBER', bankInfo.accountNumber],
    ['ACCOUNT NAME', bankInfo.accountName],
  ];
  const contactInfoRows: [string, string][] = [
    ['WHATSAPP', SKT_COMPANY_PROFILE.whatsapp],
    ['INSTAGRAM', SKT_COMPANY_PROFILE.instagram],
    ['EMAIL', SKT_COMPANY_PROFILE.email],
    ['WEBSITE', SKT_COMPANY_PROFILE.websiteContact],
  ];

  const rawNote = invoice.notes?.trim() || '-';
  const extraNoteLines = doc.splitTextToSize(rawNote, rightCardW - 9);
  const row2LeftNeedH = 4.5 + 4.8 + paymentInfoRows.length * 4.3 + 8 + 4.6 + contactInfoRows.length * 4.1 + 2;
  const row2RightNeedH = 14 + extraNoteLines.slice(0, 7).length * 4 + 10;
  const row2CardsH = Math.max(row2LeftNeedH, row2RightNeedH, 46);

  if (y + row2CardsH > maxBodyY) {
    doc.addPage();
    y = await drawSktLetterhead(doc, 'confirmation', margin);
  }

  // Row 2 Left — Payment Info & Contact Info (polos tanpa background & stroke card, tanda ":" sejajar)
  const payLabelX = margin;
  const payColonX = margin + 31;
  const payValX = margin + 34;
  const payValMaxW = leftCardW - 36;

  let py = y + 4.5;
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(8);
  doc.setTextColor(18, 18, 22);
  doc.text('PAYMENT INFO', payLabelX, py);
  py += 4.8;

  paymentInfoRows.forEach(([lbl, val], idx) => {
    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(100, 116, 139);
    doc.text(lbl, payLabelX, py);
    doc.text(':', payColonX, py);

    doc.setFont(getDocFont(doc), idx === 1 ? 'bold' : 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(24, 24, 27);
    const clipped = doc.splitTextToSize(val || '-', payValMaxW);
    doc.text(clipped[0] || '-', payValX, py);
    py += 4.3;
  });

  // Garis kuning pemisah dengan jarak lebih lega (~2mm tambahan ke judul Contact Info)
  py += 1.6;
  doc.setDrawColor(218, 179, 34);
  doc.setLineWidth(0.28);
  doc.line(payLabelX, py - 0.5, margin + leftCardW, py - 0.5);
  py += 6.2;

  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(18, 18, 22);
  doc.text('CONTACT INFO', payLabelX, py);
  py += 4.6;

  contactInfoRows.forEach(([lbl, val]) => {
    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(100, 116, 139);
    doc.text(lbl, payLabelX, py);
    doc.text(':', payColonX, py);

    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(24, 24, 27);
    const clipped = doc.splitTextToSize(val || '-', payValMaxW);
    doc.text(clipped[0] || '-', payValX, py);
    py += 4.1;
  });

  // Row 2 Right Card — Note Tambahan (di bekas posisi TTD)
  doc.setDrawColor(212, 212, 216);
  doc.setFillColor(255, 255, 255);
  doc.setLineWidth(0.28);
  doc.roundedRect(rightCardX, y, rightCardW, row2CardsH, 2.5, 2.5, 'FD');

  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(8);
  doc.setTextColor(18, 18, 22);
  doc.text('NOTE TAMBAHAN / CATATAN', rightCardX + 4.5, y + 6);

  doc.setDrawColor(228, 228, 231);
  doc.line(rightCardX + 4.5, y + 8.5, rightEdge - 4.5, y + 8.5);

  doc.setFont(getDocFont(doc), 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(63, 63, 70);
  doc.text(extraNoteLines.slice(0, 7), rightCardX + 4.5, y + 13);

  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(113, 113, 122);
  doc.text(
    `Status: ${invoice.status.toUpperCase()}  ·  Termin: ${terminDisplay}`,
    rightCardX + 4.5,
    y + row2CardsH - 4
  );

  y += row2CardsH + 5;

  // ROW 3 — Dedicated Signatures Section di bawah Payment Info & Note Tambahan
  const sigSectionH = 40;
  if (y + sigSectionH > maxBodyY) {
    doc.addPage();
    y = await drawSktLetterhead(doc, 'confirmation', margin);
  }

  const sktSigCenterX = margin + contentWidth * 0.27;
  const custSigCenterX = margin + contentWidth * 0.73;

  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(24, 24, 27);
  doc.text('Best Regards', sktSigCenterX, y + 2, { align: 'center' });
  doc.text('Customer', custSigCenterX, y + 2, { align: 'center' });

  const afterStampY = await drawDigitalSignatureOrQrBox(doc, {
    centerX: sktSigCenterX,
    topY: y + 3.5,
    docNumber: invoice.invoiceNumber,
    docType: 'Invoice Klien',
    signerName: invoice.signerName || SKT_COMPANY_PROFILE.defaultSignerName,
    companyLabel: SKT_COMPANY_PROFILE.shortLegalName,
    signature: invoice.sktSignature,
    prefixHint: 'INV',
  });

  doc.setDrawColor(212, 212, 216);
  doc.line(custSigCenterX - 22, y + 31, custSigCenterX + 22, y + 31);
  doc.setFont(getDocFont(doc), 'bolditalic');
  doc.setFontSize(8.2);
  doc.setTextColor(24, 24, 27);
  doc.text(orderName, custSigCenterX, y + 34.9, { align: 'center' });

  // Deskripsi "We Thank You For Your Trust And Cooperation" ditempatkan paling bawah halaman terakhir
  const bottomClosingY = Math.max(afterStampY + 3, thankYouY);
  if (bottomClosingY > footerY - 3) {
    doc.addPage();
    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(24, 24, 27);
    doc.text('We Thank You For Your Trust And Cooperation', pageWidth / 2, thankYouY, {
      align: 'center',
    });
  } else {
    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(24, 24, 27);
    doc.text('We Thank You For Your Trust And Cooperation', pageWidth / 2, thankYouY, {
      align: 'center',
    });
  }

  const shortCode = deriveClientShortCode(context.company);
  addPageFooter(doc, `INVOICE PT.${shortCode}`, true, margin, footerY);
  doc.save(buildDocumentPdfFilename(invoice.invoiceNumber, clientName, 'Klien Umum'));
}

/* ============================================================================
 * 2. KWITANSI PEMBAYARAN RESMI PDF — SKT CONFIRMATION
 * ========================================================================== */
export async function exportInvoiceReceiptPdf(
  invoice: ClientInvoice,
  payment: InvoicePaymentRecord,
  context: { company?: CompanyEntity | null }
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  await ensureDocumentCalibriFont(doc);
  const margin = 5;
  const contentWidth = 210 - margin * 2;
  const rightEdge = 210 - margin;
  const footerY = 297 - margin;

  let y = await drawSktLetterhead(doc, 'confirmation', margin, { vectorOnly: true });
  y += 2;

  drawGoldBannerBox(doc, rightEdge - 72, y - 0.5, 72, 8.2, 'KWITANSI PEMBAYARAN', 11.5, 2);

  const clientName = context.company?.name ?? 'Klien Umum';
  const kwtNo = `KWT-${payment.referenceNo || invoice.invoiceNumber}`;

  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(24, 24, 27);
  doc.text(`NO. KWITANSI : ${kwtNo}`, margin, y + 3.5);
  doc.setFont(getDocFont(doc), 'normal');
  doc.text(`Tanggal Bayar : ${formatIndonesianDate(payment.paidAt)}`, margin, y + 8);
  y += 14;

  // Details Box
  doc.setDrawColor(218, 179, 34);
  doc.setFillColor(253, 252, 246);
  doc.roundedRect(margin, y, contentWidth, 35, 1.8, 1.8, 'FD');

  const rows: [string, string][] = [
    ['Sudah Terima Dari', clientName],
    ['Ref. Nomor Invoice', `${invoice.invoiceNumber} (${invoice.title})`],
    ['Metode & Referensi', `${payment.method}${payment.referenceNo ? ` · Ref: ${payment.referenceNo}` : ''}`],
    ['Terbilang', numberToIndonesianWords(payment.amount)],
  ];
  let ry = y + 6.8;
  rows.forEach(([lbl, val]) => {
    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(82, 82, 91);
    doc.text(lbl, margin + 4.5, ry);
    doc.text(':', margin + 42, ry);
    doc.setFont(getDocFont(doc), 'normal');
    doc.setTextColor(24, 24, 27);
    const valLines = doc.splitTextToSize(val, contentWidth - 48);
    doc.text(valLines[0] || '-', margin + 45, ry);
    ry += 7.4;
  });

  y += 42;

  // Nominal Banner
  doc.setFillColor(232, 200, 96);
  doc.roundedRect(margin, y, contentWidth, 14, 1.8, 1.8, 'F');
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(24, 24, 27);
  doc.text('JUMLAH DITERIMA :', margin + 6, y + 8.8);
  doc.setFontSize(14);
  doc.text(`Rp ${formatAccountingNumber(payment.amount)}`, rightEdge - 6, y + 9.2, {
    align: 'right',
  });

  y += 22;
  if (payment.notes) {
    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(63, 63, 70);
    doc.text(`Catatan Pembayaran: ${payment.notes}`, margin, y);
    y += 10;
  }

  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(24, 24, 27);
  doc.text('Diterima Oleh,', rightEdge - 32, y, { align: 'center' });
  await drawDigitalSignatureOrQrBox(doc, {
    centerX: rightEdge - 32,
    topY: y + 2,
    docNumber: kwtNo,
    docType: 'Kwitansi Pembayaran',
    signerName: invoice.signerName || payment.recordedBy || SKT_COMPANY_PROFILE.defaultSignerName,
    companyLabel: SKT_COMPANY_PROFILE.shortLegalName,
    signature: invoice.sktSignature,
    prefixHint: 'INV',
  });

  addPageFooter(
    doc,
    `PT. SKT Global Indonesia · Kwitansi Pembayaran ${invoice.invoiceNumber}`,
    false,
    margin,
    footerY
  );
  doc.save(buildDocumentPdfFilename(kwtNo, clientName, 'Klien Umum'));
}

/* ============================================================================
 * 3. QUOTATION PDF — SKT BUSINESS (Margin 5mm, Vector Header, BAIT Title, Aligned Rp)
 * ========================================================================== */
export async function exportQuotationPdf(
  quotation: ClientQuotation,
  context: { company?: CompanyEntity | null; branch?: ClientBranch | null }
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  await ensureDocumentCalibriFont(doc);
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 5; // 5 mm atas, bawah, kiri, kanan
  const contentWidth = pageWidth - margin * 2; // 200mm
  const rightEdge = pageWidth - margin; // 205mm
  const footerY = pageHeight - margin; // 292mm (5 mm dari tepi bawah)
  const maxBodyY = footerY - 8; // 284mm batas aman sebelum garis footer

  let y = await drawSktLetterhead(doc, 'business', margin, { vectorOnly: true });
  y += 3.5; // Jarak lega di bawah garis emas kop surat

  // Judul & No. Dokumen center seperti dokumen BAIT
  const qtnNo = quotation.quotationNumber || 'QTN';
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(11.8);
  doc.setTextColor(18, 18, 22);
  doc.text('SURAT PENAWARAN HARGA (QUOTATION)', pageWidth / 2, y, {
    align: 'center',
  });
  y += 5.8;

  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(63, 63, 70);
  doc.text(`No. ${qtnNo}`, pageWidth / 2, y, { align: 'center' });
  y += 6.2;

  const clientName = context.company?.name ?? 'Calon Klien / Umum';
  const branchOrAddress = context.branch
    ? `${context.branch.name}${context.branch.city ? ` (${context.branch.city})` : ''}`
    : context.company?.address || '-';
  const clientPhone =
    context.branch?.picPhone || context.company?.picContact || '-';

  // Meta Card (tanpa Status, tanpa Berlaku Hingga, tanpa Judul Penawaran)
  const metaRows: [string, string, string, string][] = [
    [
      'Ditujukan Kepada',
      clientName,
      'Tanggal Penawaran',
      formatIndonesianDate(quotation.quoteDate),
    ],
    [
      'PIC Perusahaan Klien',
      quotation.clientPic || context.company?.picName || '-',
      'Disiapkan Oleh',
      quotation.salesOrAdminName || 'Staff Admin',
    ],
    [
      'Cabang / Lokasi',
      branchOrAddress,
      'Kontak Klien',
      clientPhone,
    ],
  ];

  const metaRowStep = 9.4;
  const metaCardH = metaRows.length * metaRowStep + 4.4;
  doc.setDrawColor(228, 228, 231);
  doc.setFillColor(250, 250, 250);
  doc.setLineWidth(0.25);
  doc.roundedRect(margin, y, contentWidth, metaCardH, 1.8, 1.8, 'FD');

  let metaY = y + 5.2;
  const halfColW = contentWidth / 2;
  metaRows.forEach(([l1, v1, l2, v2]) => {
    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(100, 116, 139);
    doc.text(l1, margin + 4.5, metaY);
    doc.text(l2, margin + halfColW + 4, metaY);

    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(24, 24, 27);
    const v1Text = doc.splitTextToSize(v1 || '-', halfColW - 9)[0] ?? '-';
    const v2Text = doc.splitTextToSize(v2 || '-', halfColW - 9)[0] ?? '-';
    doc.text(v1Text, margin + 4.5, metaY + 4.0);
    doc.text(v2Text, margin + halfColW + 4, metaY + 4.0);
    metaY += metaRowStep;
  });
  y += metaCardH + 6;

  // Table Geometry (200mm total)
  // NO (10) | KODE SKU (28) | ITEM PENAWARAN & SPESIFIKASI (78) | QTY (16) | HARGA SATUAN (34) | SUBTOTAL (34)
  const colW = {
    no: 10,
    sku: 28,
    desc: 78,
    qty: 16,
    price: 34,
    subtotal: 34,
  };
  const colX = {
    no: margin,
    sku: margin + colW.no,
    desc: margin + colW.no + colW.sku,
    qty: margin + colW.no + colW.sku + colW.desc,
    price: margin + colW.no + colW.sku + colW.desc + colW.qty,
    subtotal: margin + colW.no + colW.sku + colW.desc + colW.qty + colW.price,
  };

  const drawTableHead = (hy: number) => {
    doc.setFillColor(232, 200, 96);
    doc.setDrawColor(218, 179, 34);
    doc.setLineWidth(0.35);
    doc.roundedRect(margin, hy, contentWidth, 8.8, 2, 2, 'FD');

    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(18, 18, 22);
    doc.text('NO', colX.no + colW.no / 2, hy + 5.8, { align: 'center' });
    doc.text('KODE SKU', colX.sku + 1.5, hy + 5.8);
    doc.text('ITEM PENAWARAN & SPESIFIKASI', colX.desc + 1.5, hy + 5.8);
    doc.text('QTY', colX.qty + colW.qty / 2, hy + 5.8, { align: 'center' });
    doc.text('HARGA SATUAN', colX.price + colW.price - 2, hy + 5.8, { align: 'right' });
    doc.text('SUBTOTAL', colX.subtotal + colW.subtotal - 3, hy + 5.8, { align: 'right' });
    return hy + 9.2;
  };

  y = drawTableHead(y);

  if (quotation.items.length === 0) {
    doc.setFont(getDocFont(doc), 'italic');
    doc.setFontSize(8);
    doc.setTextColor(113, 113, 122);
    doc.text('Belum ada item penawaran.', margin + 4.5, y + 6.5);
    y += 11;
    doc.setDrawColor(218, 179, 34);
    doc.setLineWidth(0.3);
    doc.line(margin, y, rightEdge, y);
  } else {
    for (let idx = 0; idx < quotation.items.length; idx += 1) {
      const item = quotation.items[idx];
      const skuStr = item.itemCode?.trim() || '-';
      const mainTitle = item.productName?.trim() || item.description?.trim() || '-';
      const detailParts: string[] = [];
      if (
        item.description?.trim() &&
        item.description.trim().toLowerCase() !== mainTitle.toLowerCase()
      ) {
        detailParts.push(item.description.trim());
      }
      if (item.specOrNote?.trim()) {
        detailParts.push(item.specOrNote.trim());
      }
      const subDetail = detailParts.join(' · ');

      const skuLines = doc.splitTextToSize(skuStr, colW.sku - 3);
      const titleLines = doc.splitTextToSize(mainTitle, colW.desc - 3);
      const subLines = subDetail ? doc.splitTextToSize(subDetail, colW.desc - 3) : [];
      const qtyStr = String(Math.max(1, Number(item.qty) || 1));

      const maxBlockLines = Math.max(skuLines.length, titleLines.length + subLines.length, 1);
      const rowH = Math.max(10.8, maxBlockLines * 4.1 + 5.0);

      if (y + rowH > maxBodyY - 10) {
        doc.addPage();
        y = await drawSktLetterhead(doc, 'business', margin, { vectorOnly: true });
        y += 2;
        y = drawTableHead(y);
      }

      if (idx % 2 === 1) {
        doc.setFillColor(254, 252, 242);
        doc.rect(margin, y, contentWidth, rowH, 'F');
      }

      const textBaseY = y + 5.5;

      // NO
      doc.setFont(getDocFont(doc), 'normal');
      doc.setFontSize(8);
      doc.setTextColor(24, 24, 27);
      doc.text(String(idx + 1), colX.no + colW.no / 2, textBaseY, { align: 'center' });

      // KODE SKU
      doc.setFont(getDocFont(doc), 'bold');
      doc.setFontSize(7.4);
      doc.setTextColor(63, 63, 70);
      doc.text(skuLines, colX.sku + 1.5, textBaseY);

      // ITEM PENAWARAN & SPESIFIKASI
      doc.setFont(getDocFont(doc), 'normal');
      doc.setFontSize(8);
      doc.setTextColor(24, 24, 27);
      doc.text(titleLines, colX.desc + 1.5, textBaseY);
      if (subLines.length > 0) {
        doc.setFont(getDocFont(doc), 'normal');
        doc.setFontSize(7.4);
        doc.setTextColor(82, 82, 91);
        doc.text(subLines, colX.desc + 1.5, textBaseY + titleLines.length * 4.1 + 0.3);
      }

      // QTY (tanpa satuan unit)
      doc.setFont(getDocFont(doc), 'normal');
      doc.setFontSize(8);
      doc.setTextColor(24, 24, 27);
      doc.text(qtyStr, colX.qty + colW.qty / 2, textBaseY, { align: 'center' });

      // HARGA SATUAN (Rp sejajar vertikal)
      drawAlignedRpCell(doc, colX.price + 2, colX.price + colW.price - 2, textBaseY, item.unitPrice, {
        fontSize: 8,
        color: [24, 24, 27],
      });

      // SUBTOTAL (Rp sejajar vertikal)
      drawAlignedRpCell(
        doc,
        colX.subtotal + 2,
        colX.subtotal + colW.subtotal - 3,
        textBaseY,
        item.qty * item.unitPrice,
        {
          bold: true,
          fontSize: 8.2,
          color: [18, 18, 22],
        }
      );

      y += rowH;
      doc.setDrawColor(218, 179, 34);
      doc.setLineWidth(0.3);
      doc.line(margin, y, rightEdge, y);
    }
  }

  y += 6.5;

  // Hitung total tanpa PPN
  const computedSubtotal = quotation.items.reduce(
    (s, it) => s + Math.max(1, Number(it.qty) || 1) * Math.max(0, Number(it.unitPrice) || 0),
    0
  );
  const discountVal = Math.min(computedSubtotal, Math.max(0, Number(quotation.discountAmount) || 0));
  const netTotal = Math.max(0, computedSubtotal - discountVal);

  // Summary + Syarat & Ketentuan (tanpa PPN, Rp sejajar vertikal, 200mm total)
  const cardGap = 6;
  const leftCardW = 110;
  const rightCardW = contentWidth - leftCardW - cardGap; // 84mm
  const rightCardX = margin + leftCardW + cardGap;

  const tcText =
    quotation.termsAndConditions?.trim() ||
    'Pembayaran dilakukan sesuai kesepakatan ruang lingkup pekerjaan dan Berita Acara selesai.';
  const tcLines = doc.splitTextToSize(tcText, leftCardW - 2).slice(0, 6);
  const tcBlockH = Math.max(24, 12 + tcLines.length * 4.1);

  const summaryRows: { label: string; amount: number; negative?: boolean }[] = [
    { label: 'Subtotal', amount: computedSubtotal },
  ];
  if (discountVal > 0) {
    summaryRows.push({ label: 'Diskon', amount: discountVal, negative: true });
  }
  const totalBoxH = 9;
  const rightSummaryH = 5 + summaryRows.length * 6 + 2 + totalBoxH + 2;
  const summarySectionH = Math.max(tcBlockH, rightSummaryH, 28);

  if (y + summarySectionH + 46 > maxBodyY) {
    doc.addPage();
    y = await drawSktLetterhead(doc, 'business', margin, { vectorOnly: true });
    y += 3;
  }

  // Left — Terms & Conditions
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(18, 18, 22);
  doc.text('SYARAT & KETENTUAN', margin, y + 4.5);
  doc.setDrawColor(218, 179, 34);
  doc.setLineWidth(0.3);
  doc.line(margin, y + 7, margin + leftCardW, y + 7);

  doc.setFont(getDocFont(doc), 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(63, 63, 70);
  doc.text(tcLines, margin, y + 11.8);

  // Right — Subtotal, Diskon (bila ada), dan Card Kuning TOTAL PENAWARAN (tanpa PPN)
  const sumLabelX = rightCardX + 3.5;
  const sumRpX = rightEdge - 33;
  const sumValRightX = rightEdge - 3.5;
  let rightY = y + 5;

  summaryRows.forEach((row) => {
    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(8);
    doc.setTextColor(63, 63, 70);
    doc.text(row.label, sumLabelX, rightY);

    drawAlignedRpCell(doc, sumRpX, sumValRightX, rightY, row.amount, {
      fontSize: 8,
      color: [63, 63, 70],
      negative: row.negative,
    });
    rightY += 6;
  });

  const totalBoxY = rightY - 0.8;
  doc.setFillColor(232, 200, 96);
  doc.setDrawColor(218, 179, 34);
  doc.setLineWidth(0.35);
  doc.roundedRect(rightCardX, totalBoxY, rightCardW, totalBoxH, 2, 2, 'FD');

  const totalTextY = totalBoxY + 5.9;
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(8.4);
  doc.setTextColor(18, 18, 22);
  doc.text('TOTAL PENAWARAN', sumLabelX, totalTextY);

  drawAlignedRpCell(doc, sumRpX, sumValRightX, totalTextY, netTotal, {
    bold: true,
    fontSize: 8.6,
    color: [18, 18, 22],
  });

  y += summarySectionH + 10;

  // Signatures
  if (y + 44 > maxBodyY) {
    doc.addPage();
    y = await drawSktLetterhead(doc, 'business', margin, { vectorOnly: true });
    y += 4;
  }

  const leftSigCenterX = margin + contentWidth * 0.25;
  const rightSigCenterX = margin + contentWidth * 0.75;

  if (quotation.clientSignature?.signatureDataUrl) {
    await drawPartySignatureBox(doc, {
      centerX: leftSigCenterX,
      topY: y,
      roleLabel: 'Persetujuan Klien,',
      signerName: quotation.clientPic || context.company?.picName || 'PIC Perusahaan Klien',
      signature: quotation.clientSignature,
      maxWidth: 48,
    });
  } else {
    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(24, 24, 27);
    doc.text('Persetujuan Klien,', leftSigCenterX, y + 2, { align: 'center' });
    doc.setDrawColor(212, 212, 216);
    doc.line(leftSigCenterX - 24, y + 32, leftSigCenterX + 24, y + 32);
    doc.setFont(getDocFont(doc), 'bolditalic');
    doc.setFontSize(8.2);
    doc.setTextColor(24, 24, 27);
    doc.text(
      quotation.clientPic || context.company?.picName || 'PIC Perusahaan Klien',
      leftSigCenterX,
      y + 36.2,
      { align: 'center' }
    );
    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(113, 113, 122);
    doc.text(clientName, leftSigCenterX, y + 40, { align: 'center' });
  }

  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(24, 24, 27);
  doc.text('Diajukan Oleh,', rightSigCenterX, y + 2, { align: 'center' });

  await drawDigitalSignatureOrQrBox(doc, {
    centerX: rightSigCenterX,
    topY: y + 4.5,
    docNumber: qtnNo,
    docType: 'Surat Penawaran Harga',
    signerName: quotation.salesOrAdminName || SKT_COMPANY_PROFILE.defaultSignerName,
    companyLabel: SKT_COMPANY_PROFILE.shortLegalName,
    signature: quotation.sktSignature,
    prefixHint: 'QTN',
  });

  addPageFooter(
    doc,
    `PT. SKT Global Indonesia · AIVA SKT · Quotation ${qtnNo}`,
    false,
    margin,
    footerY
  );
  doc.save(buildDocumentPdfFilename(qtnNo, clientName, 'Calon Klien'));
}

/* ============================================================================
 * 4. PURCHASE REQUEST PDF — SKT MANAGEMENT (Margin 5mm, Vector Header, BAIT Title, Aligned Rp)
 * ========================================================================== */
export async function exportPurchaseRequestPdf(
  pr: PurchaseRequest,
  context: { company?: CompanyEntity | null }
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  await ensureDocumentCalibriFont(doc);
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 5; // 5 mm atas, bawah, kiri, kanan
  const contentWidth = pageWidth - margin * 2; // 200mm
  const rightEdge = pageWidth - margin; // 205mm
  const footerY = pageHeight - margin; // 292mm (5 mm dari tepi bawah)
  const maxBodyY = footerY - 8; // 284mm batas aman sebelum garis footer

  let y = await drawSktLetterhead(doc, 'management', margin, { vectorOnly: true });
  y += 3.5; // Jarak lega di bawah garis emas kop surat

  // Judul & No. Dokumen center seperti dokumen BAIT
  const prNo = pr.prNumber || 'PR';
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(11.8);
  doc.setTextColor(18, 18, 22);
  doc.text('FORMULIR PURCHASE REQUEST (PR)', pageWidth / 2, y, {
    align: 'center',
  });
  y += 5.8;

  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(63, 63, 70);
  doc.text(`No. ${prNo}`, pageWidth / 2, y, { align: 'center' });
  y += 6.2;

  const clientScopeName = context.company?.name ?? 'Stok Gudang / Internal';

  // Meta Card (Tanggal Pengajuan & identitas pengajuan rapi dalam card 200mm)
  const metaRows: [string, string, string, string][] = [
    [
      'Pemohon',
      `${pr.requesterName || '-'} (${pr.requesterRole || '-'})`,
      'Tanggal Pengajuan',
      formatIndonesianDate(pr.requestDate),
    ],
    [
      'Divisi / Ruang Lingkup',
      pr.departmentOrScope || '-',
      'Dibutuhkan Tanggal',
      pr.neededByDate ? formatIndonesianDate(pr.neededByDate) : '-',
    ],
    [
      'Perusahaan Klien Terkait',
      clientScopeName,
      'Supplier Referensi',
      pr.preferredSupplierName || '-',
    ],
  ];

  const metaRowStep = 9.4;
  const metaCardH = metaRows.length * metaRowStep + 4.4;
  doc.setDrawColor(228, 228, 231);
  doc.setFillColor(250, 250, 250);
  doc.setLineWidth(0.25);
  doc.roundedRect(margin, y, contentWidth, metaCardH, 1.8, 1.8, 'FD');

  let metaY = y + 5.2;
  const halfColW = contentWidth / 2;
  metaRows.forEach(([l1, v1, l2, v2]) => {
    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(100, 116, 139);
    doc.text(l1, margin + 4.5, metaY);
    doc.text(l2, margin + halfColW + 4, metaY);

    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(24, 24, 27);
    const v1Text = doc.splitTextToSize(v1 || '-', halfColW - 9)[0] ?? '-';
    const v2Text = doc.splitTextToSize(v2 || '-', halfColW - 9)[0] ?? '-';
    doc.text(v1Text, margin + 4.5, metaY + 4.0);
    doc.text(v2Text, margin + halfColW + 4, metaY + 4.0);
    metaY += metaRowStep;
  });
  y += metaCardH + 6.5;

  // Tujuan Pengadaan
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(8.4);
  doc.setTextColor(24, 24, 27);
  doc.text('Tujuan Pengadaan:', margin, y);
  y += 4.8;
  doc.setFont(getDocFont(doc), 'normal');
  doc.setFontSize(8);
  doc.setTextColor(63, 63, 70);
  const purposeLines = doc.splitTextToSize(pr.purpose || '-', contentWidth);
  doc.text(purposeLines, margin, y);
  y += purposeLines.length * 4.2 + 5.5;

  // Table Geometry (200mm total)
  // NO (10) | KODE SKU (28) | NAMA BARANG & SPESIFIKASI (76) | QTY (18) | EST. SATUAN (34) | EST. TOTAL (34)
  const colW = {
    no: 10,
    sku: 28,
    desc: 76,
    qty: 18,
    price: 34,
    subtotal: 34,
  };
  const colX = {
    no: margin,
    sku: margin + colW.no,
    desc: margin + colW.no + colW.sku,
    qty: margin + colW.no + colW.sku + colW.desc,
    price: margin + colW.no + colW.sku + colW.desc + colW.qty,
    subtotal: margin + colW.no + colW.sku + colW.desc + colW.qty + colW.price,
  };

  const drawTableHead = (hy: number) => {
    doc.setFillColor(232, 200, 96);
    doc.setDrawColor(218, 179, 34);
    doc.setLineWidth(0.35);
    doc.roundedRect(margin, hy, contentWidth, 8.8, 2, 2, 'FD');

    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(18, 18, 22);
    doc.text('NO', colX.no + colW.no / 2, hy + 5.8, { align: 'center' });
    doc.text('KODE SKU', colX.sku + 1.5, hy + 5.8);
    doc.text('NAMA BARANG & SPESIFIKASI', colX.desc + 1.5, hy + 5.8);
    doc.text('QTY', colX.qty + colW.qty / 2, hy + 5.8, { align: 'center' });
    doc.text('EST. SATUAN', colX.price + colW.price - 2, hy + 5.8, { align: 'right' });
    doc.text('EST. TOTAL', colX.subtotal + colW.subtotal - 3, hy + 5.8, { align: 'right' });
    return hy + 9.2;
  };

  y = drawTableHead(y);

  if (pr.items.length === 0) {
    doc.setFont(getDocFont(doc), 'italic');
    doc.setFontSize(8);
    doc.setTextColor(113, 113, 122);
    doc.text('Belum ada item barang yang diajukan.', margin + 4.5, y + 6.5);
    y += 11;
    doc.setDrawColor(218, 179, 34);
    doc.setLineWidth(0.3);
    doc.line(margin, y, rightEdge, y);
  } else {
    for (let idx = 0; idx < pr.items.length; idx += 1) {
      const item = pr.items[idx];
      const skuStr = item.partCode?.trim() || '-';
      const mainTitle = item.itemName?.trim() || '-';
      const specDetail = item.spec?.trim() || '';

      const skuLines = doc.splitTextToSize(skuStr, colW.sku - 3);
      const titleLines = doc.splitTextToSize(mainTitle, colW.desc - 3);
      const specLines = specDetail ? doc.splitTextToSize(specDetail, colW.desc - 3) : [];
      const qtyStr = `${Math.max(1, Number(item.qty) || 1)}${
        item.unit?.trim() ? ` ${item.unit.trim()}` : ''
      }`;
      const qtyLines = doc.splitTextToSize(qtyStr, colW.qty - 2);

      const maxBlockLines = Math.max(
        skuLines.length,
        titleLines.length + specLines.length,
        qtyLines.length,
        1
      );
      const rowH = Math.max(10.8, maxBlockLines * 4.1 + 5.0);

      if (y + rowH > maxBodyY - 10) {
        doc.addPage();
        y = await drawSktLetterhead(doc, 'management', margin, { vectorOnly: true });
        y += 2;
        y = drawTableHead(y);
      }

      if (idx % 2 === 1) {
        doc.setFillColor(254, 252, 242);
        doc.rect(margin, y, contentWidth, rowH, 'F');
      }

      const textBaseY = y + 5.5;

      // NO
      doc.setFont(getDocFont(doc), 'normal');
      doc.setFontSize(8);
      doc.setTextColor(24, 24, 27);
      doc.text(String(idx + 1), colX.no + colW.no / 2, textBaseY, { align: 'center' });

      // KODE SKU
      doc.setFont(getDocFont(doc), 'bold');
      doc.setFontSize(7.4);
      doc.setTextColor(63, 63, 70);
      doc.text(skuLines, colX.sku + 1.5, textBaseY);

      // NAMA BARANG & SPESIFIKASI
      doc.setFont(getDocFont(doc), 'normal');
      doc.setFontSize(8);
      doc.setTextColor(24, 24, 27);
      doc.text(titleLines, colX.desc + 1.5, textBaseY);
      if (specLines.length > 0) {
        doc.setFont(getDocFont(doc), 'normal');
        doc.setFontSize(7.4);
        doc.setTextColor(82, 82, 91);
        doc.text(specLines, colX.desc + 1.5, textBaseY + titleLines.length * 4.1 + 0.3);
      }

      // QTY
      doc.setFont(getDocFont(doc), 'normal');
      doc.setFontSize(8);
      doc.setTextColor(24, 24, 27);
      doc.text(qtyLines, colX.qty + colW.qty / 2, textBaseY, { align: 'center' });

      // EST. SATUAN (Rp sejajar vertikal)
      drawAlignedRpCell(
        doc,
        colX.price + 2,
        colX.price + colW.price - 2,
        textBaseY,
        item.estimatedUnitPrice,
        {
          fontSize: 8,
          color: [24, 24, 27],
        }
      );

      // EST. TOTAL (Rp sejajar vertikal)
      drawAlignedRpCell(
        doc,
        colX.subtotal + 2,
        colX.subtotal + colW.subtotal - 3,
        textBaseY,
        item.qty * item.estimatedUnitPrice,
        {
          bold: true,
          fontSize: 8.2,
          color: [18, 18, 22],
        }
      );

      y += rowH;
      doc.setDrawColor(218, 179, 34);
      doc.setLineWidth(0.3);
      doc.line(margin, y, rightEdge, y);
    }
  }

  y += 6.5;

  const computedTotal = pr.items.reduce(
    (s, it) =>
      s + Math.max(1, Number(it.qty) || 1) * Math.max(0, Number(it.estimatedUnitPrice) || 0),
    0
  );

  // Summary row (Total Estimasi Anggaran dengan card kuning & Rp sejajar vertikal)
  const rightCardW = 86;
  const rightCardX = rightEdge - rightCardW;
  const totalBoxH = 9;

  if (y + totalBoxH + 44 > maxBodyY) {
    doc.addPage();
    y = await drawSktLetterhead(doc, 'management', margin, { vectorOnly: true });
    y += 3;
  }

  if (pr.notes?.trim()) {
    const noteLines = doc.splitTextToSize(`Catatan: ${pr.notes.trim()}`, contentWidth - rightCardW - 8);
    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(82, 82, 91);
    doc.text(noteLines.slice(0, 3), margin, y + 4.5);
  }

  doc.setFillColor(232, 200, 96);
  doc.setDrawColor(218, 179, 34);
  doc.setLineWidth(0.35);
  doc.roundedRect(rightCardX, y, rightCardW, totalBoxH, 2, 2, 'FD');

  const totalTextY = y + 5.9;
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(18, 18, 22);
  doc.text('TOTAL ESTIMASI', rightCardX + 3.5, totalTextY);

  drawAlignedRpCell(doc, rightEdge - 33, rightEdge - 3.5, totalTextY, computedTotal, {
    bold: true,
    fontSize: 8.6,
    color: [18, 18, 22],
  });

  y += totalBoxH + 14;

  if (y + 46 > maxBodyY) {
    doc.addPage();
    y = await drawSktLetterhead(doc, 'management', margin, { vectorOnly: true });
    y += 4;
  }

  // 3-column approval signature + Verification QR
  const sigAreaW = contentWidth - 28;
  const sigColW = sigAreaW / 3;
  await drawPartySignatureBox(doc, {
    centerX: margin + sigColW * 0.5,
    topY: y,
    roleLabel: 'Diajukan Oleh,',
    signerName: pr.requesterName || '-',
    signature: pr.requesterSignature,
    maxWidth: 46,
  });
  await drawPartySignatureBox(doc, {
    centerX: margin + sigColW * 1.5,
    topY: y,
    roleLabel: 'Disetujui Tahap Admin,',
    signerName: pr.adminApprovedBy || 'Menunggu Admin',
    signature: pr.adminSignature,
    maxWidth: 46,
  });
  await drawPartySignatureBox(doc, {
    centerX: margin + sigColW * 2.5,
    topY: y,
    roleLabel: 'Disetujui Divisi Finance,',
    signerName: pr.financeApprovedBy || 'Menunggu Finance',
    signature: pr.financeSignature,
    maxWidth: 46,
  });

  const prQrPayload = buildDocumentVerifyPayload({
    docNumber: prNo,
    docType: 'Purchase Request',
    signerName: pr.financeApprovedBy || pr.adminApprovedBy || pr.requesterName,
  });
  const prQrDataUrl = await generateQrDataUrl(prQrPayload, 140);
  if (prQrDataUrl) {
    const qrBoxX = rightEdge - 22;
    doc.setDrawColor(228, 228, 231);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(qrBoxX, y + 3, 21, 25.5, 1.5, 1.5, 'FD');
    doc.addImage(prQrDataUrl, 'PNG', qrBoxX + 1.5, y + 4.5, 18, 18);
    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(5.8);
    doc.setTextColor(100, 116, 139);
    doc.text('QR VERIFIKASI', qrBoxX + 10.5, y + 25.8, { align: 'center' });
  }

  addPageFooter(
    doc,
    `PT. SKT Global Indonesia · AIVA SKT · Purchase Request ${prNo}`,
    false,
    margin,
    footerY
  );
  doc.save(
    buildDocumentPdfFilename(prNo, context.company?.name, 'Stok Gudang Internal')
  );
}

/* ============================================================================
 * 5. FINANCE P&L & VAT REPORT PDF — SKT MANAGEMENT (Margin 5mm)
 * ========================================================================== */
export async function exportFinanceReportPdf(
  report: ProfitLossAndVatReport,
  accountLedgers: ComputedAccountLedger[],
  context: { companyName?: string | null; generatedBy: string }
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  await ensureDocumentCalibriFont(doc);
  const margin = 5;
  const pageWidth = 210;
  const pageHeight = 297;
  const contentWidth = pageWidth - margin * 2; // 200mm
  const footerY = pageHeight - margin; // 292mm
  const maxBodyY = footerY - 8;
  const periodStr = `${report.startDate} s/d ${report.endDate}`;

  let y = await drawSktLetterhead(doc, 'management', margin, { vectorOnly: true });
  y += 2;

  drawGoldBannerBox(
    doc,
    margin,
    y - 0.5,
    contentWidth,
    8.5,
    'LAPORAN LABA RUGI, PAJAK PPN & KAS',
    10.8,
    2
  );
  y += 11;

  doc.setDrawColor(228, 228, 231);
  doc.setFillColor(250, 250, 250);
  doc.roundedRect(margin, y, contentWidth, 16, 1.8, 1.8, 'FD');
  doc.setFont(getDocFont(doc), 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Periode Laporan', margin + 4.5, y + 5.2);
  doc.text('Cakupan Entitas', margin + contentWidth / 2 + 4, y + 5.2);
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(8.4);
  doc.setTextColor(24, 24, 27);
  doc.text(`${periodStr} · Oleh ${context.generatedBy || 'Finance'}`, margin + 4.5, y + 10.6);
  doc.text(
    context.companyName || 'Konsolidasi Seluruh Perusahaan & Operasional',
    margin + contentWidth / 2 + 4,
    y + 10.6
  );
  y += 21;

  const drawSectionHeader = async (title: string) => {
    if (y + 18 > maxBodyY) {
      doc.addPage();
      y = await drawSktLetterhead(doc, 'management', margin, { vectorOnly: true });
      y += 2;
    }
    doc.setFillColor(24, 24, 27);
    doc.roundedRect(margin, y, contentWidth, 7.6, 1.5, 1.5, 'F');
    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(8.6);
    doc.setTextColor(255, 255, 255);
    doc.text(title, margin + 4, y + 5.1);
    y += 9.5;
  };

  const drawStatementRow = async (
    label: string,
    amount: number,
    opts?: { bold?: boolean; highlight?: 'positive' | 'negative' | 'neutral'; indent?: boolean }
  ) => {
    if (y + 8 > maxBodyY) {
      doc.addPage();
      y = await drawSktLetterhead(doc, 'management', margin, { vectorOnly: true });
      y += 2;
    }
    if (opts?.bold) {
      doc.setFillColor(244, 244, 245);
      doc.rect(margin, y - 0.4, contentWidth, 6.8, 'F');
    }
    doc.setFont(getDocFont(doc), opts?.bold ? 'bold' : 'normal');
    doc.setFontSize(opts?.bold ? 8.5 : 8);
    doc.setTextColor(24, 24, 27);
    doc.text(label, margin + (opts?.indent ? 7 : 3.5), y + 4.3);

    if (opts?.highlight === 'positive') doc.setTextColor(5, 150, 105);
    else if (opts?.highlight === 'negative') doc.setTextColor(220, 38, 38);
    else doc.setTextColor(24, 24, 27);

    doc.text(formatCurrencyIdr(amount), margin + contentWidth - 3.5, y + 4.3, { align: 'right' });
    doc.setDrawColor(228, 228, 231);
    doc.line(margin, y + 6.3, margin + contentWidth, y + 6.3);
    y += 6.6;
  };

  // Section 1: Laba Rugi
  await drawSectionHeader('1. LAPORAN LABA RUGI (INCOME STATEMENT)');
  await drawStatementRow('Pendapatan Penjualan Spare Part', report.partSalesRevenue, { indent: true });
  await drawStatementRow('Pendapatan Invoice Jasa & Project (DPP)', report.serviceInvoiceRevenue, {
    indent: true,
  });
  await drawStatementRow('Pemasukan Kas Lainnya', report.otherIncomeRevenue, { indent: true });
  await drawStatementRow('TOTAL PENDAPATAN USAHA', report.totalRevenue, { bold: true });
  await drawStatementRow('HPP Modal Spare Part Terpakai (-)', -report.partCogs, { indent: true });
  await drawStatementRow('LABA KOTOR (GROSS PROFIT)', report.grossProfit, {
    bold: true,
    highlight: report.grossProfit >= 0 ? 'positive' : 'negative',
  });
  await drawStatementRow('Beban BOP Kunjungan Lapangan', -report.bopExpenses, { indent: true });
  await drawStatementRow('Beban Operasional Umum & Pengadaan', -report.operationalExpenses, {
    indent: true,
  });
  if ((report.subkonExpenses ?? 0) > 0) {
    await drawStatementRow('Beban Subkon / Layanan Pihak Ketiga (SPK)', -report.subkonExpenses, {
      indent: true,
    });
  }
  await drawStatementRow('Beban Cashback Bonus KPI', -report.kpiCashbackExpenses, { indent: true });
  await drawStatementRow('Beban Payroll Gaji Karyawan Dirilis', -report.payrollExpenses, { indent: true });
  await drawStatementRow('TOTAL BEBAN OPERASIONAL (-)', -report.totalExpenses, { bold: true });
  await drawStatementRow('LABA / RUGI BERSIH OPERASIONAL', report.netProfit, {
    bold: true,
    highlight: report.netProfit >= 0 ? 'positive' : 'negative',
  });

  y += 5;
  // Section 2: Rekap PPN
  await drawSectionHeader('2. REKAPITULASI PAJAK PERTAMBAHAN NILAI (PPN)');
  await drawStatementRow(
    `DPP PPN Keluaran (${report.outputTaxInvoices.length} Invoice Ber-PPN)`,
    report.ppnKeluaranDpp,
    { indent: true }
  );
  await drawStatementRow('Total PPN Keluaran (Output VAT)', report.ppnKeluaranTotal, { bold: true });
  await drawStatementRow(
    `DPP PPN Masukan (${report.inputTaxPayables.length} Tagihan Supplier Ber-PPN)`,
    report.ppnMasukanDpp,
    { indent: true }
  );
  await drawStatementRow('Total PPN Masukan (Input VAT)', report.ppnMasukanTotal, { bold: true });
  await drawStatementRow(
    report.netPpnPayable >= 0 ? 'PPN KURANG BAYAR (SETOR KE KAS NEGARA)' : 'PPN LEBIH BAYAR (KOMPENSASI)',
    report.netPpnPayable,
    {
      bold: true,
      highlight: report.netPpnPayable >= 0 ? 'neutral' : 'positive',
    }
  );

  y += 5;
  // Section 3: Saldo Rekening Kas & Bank
  await drawSectionHeader('3. POSISI SALDO REKENING KAS & BANK SAAT INI');
  let totalCash = 0;
  for (const led of accountLedgers) {
    totalCash += led.currentBalance;
    const bankLabel = led.account.accountNumber
      ? `${led.account.name} (${led.account.bankName} · ${led.account.accountNumber})`
      : led.account.name;
    await drawStatementRow(bankLabel.slice(0, 68), led.currentBalance, { indent: true });
  }
  await drawStatementRow('TOTAL LIKUIDITAS KAS & BANK', totalCash, {
    bold: true,
    highlight: totalCash >= 0 ? 'positive' : 'negative',
  });

  y += 6;
  if (y + 38 > maxBodyY) {
    doc.addPage();
    y = await drawSktLetterhead(doc, 'management', margin, { vectorOnly: true });
    y += 4;
  }

  const signCenterX = pageWidth - margin - 34;
  doc.setFont(getDocFont(doc), 'normal');
  doc.setFontSize(8);
  doc.setTextColor(63, 63, 70);
  doc.text(`Tangerang, ${formatIndonesianDate(new Date().toISOString().slice(0, 10))}`, signCenterX, y, {
    align: 'center',
  });
  await drawDigitalSignatureOrQrBox(doc, {
    centerX: signCenterX,
    topY: y + 2,
    docNumber: `FIN-${report.startDate}-${report.endDate}`,
    docType: 'Laporan Laba Rugi & Pajak',
    signerName: context.generatedBy || SKT_COMPANY_PROFILE.defaultSignerName,
    companyLabel: SKT_COMPANY_PROFILE.shortLegalName,
    prefixHint: 'INV',
  });

  addPageFooter(
    doc,
    `PT. SKT Global Indonesia · SKT Management · Laporan Keuangan Periode ${periodStr}`,
    false,
    margin,
    footerY
  );
  doc.save(`laporan-keuangan-${report.startDate}-sd-${report.endDate}.pdf`);
}
