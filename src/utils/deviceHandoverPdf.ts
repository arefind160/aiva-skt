import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { ClientBranch, CompanyEntity, DeviceHandover, VaultEntry } from '../types/vault';
import { buildDocumentPdfFilename, drawPartySignatureBox, drawSktLetterhead } from './sktLetterhead';
import { buildDocumentVerifyPayload, generateQrDataUrl } from './signatureHelpers';
import { ensureDocumentCalibriFont, getDocFont } from './pdfFonts';
import { resolveImageUrlToDataUrl } from './fileUpload';

export function buildHandoverQrPayload(
  handover: DeviceHandover,
  companyName: string
): string {
  return [
    'VAULTASET-UNIT',
    `ID:${handover.identityCode || handover.handoverNumber}`,
    `STU:${handover.handoverNumber}`,
    `KLIEN:${companyName || 'Umum'}`,
    `UNIT:${handover.deviceName}`,
    handover.assetTag ? `TAG:${handover.assetTag}` : '',
    handover.serialNumber ? `SN:${handover.serialNumber}` : '',
    handover.unitHolderName ? `USER:${handover.unitHolderName}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export async function generateHandoverQrDataUrl(
  handover: DeviceHandover,
  companyName: string,
  width = 220
): Promise<string> {
  const payload = buildHandoverQrPayload(handover, companyName);
  return QRCode.toDataURL(payload, {
    width,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#000000',
      light: '#ffffff',
    },
  });
}

function getImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 4, height: img.naturalHeight || 3 });
    img.onerror = () => resolve({ width: 4, height: 3 });
    img.src = dataUrl;
  });
}

export async function exportDeviceHandoverPdf(
  handover: DeviceHandover,
  context: {
    company?: CompanyEntity | null;
    branch?: ClientBranch | null;
    asset?: VaultEntry | null;
  }
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  await ensureDocumentCalibriFont(doc);
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 5;
  const contentWidth = pageWidth - margin * 2; // 200mm
  const footerY = pageHeight - margin; // 292mm
  const bottomLimit = footerY - 8; // 284mm

  let y = margin;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimit) {
      doc.addPage();
      y = margin + 4;
    }
  };

  const drawSectionHeading = (num: string, title: string) => {
    ensureSpace(12);
    doc.setFillColor(244, 244, 245);
    doc.roundedRect(margin, y, contentWidth, 7.5, 1.5, 1.5, 'F');
    doc.setFillColor(232, 194, 27); // brand gold #E8C21B
    doc.rect(margin, y, 2, 7.5, 'F');

    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(24, 24, 27);
    doc.text(`${num}. ${title.toUpperCase()}`, margin + 4.5, y + 5.1);
    y += 10.5;
  };

  const companyName = context.company?.name ?? 'Umum / Internal';
  const qrDataUrl = await generateHandoverQrDataUrl(handover, companyName, 240);

  y = await drawSktLetterhead(doc, 'services', margin, { vectorOnly: true });
  y += 1.5;

  // Document Title & Reference Strip (SKT Services BAST)
  const docNo = handover.handoverNumber || 'BAST-IT';

  doc.setFillColor(232, 200, 96);
  doc.roundedRect(margin, y - 0.5, contentWidth, 9.5, 1.5, 1.5, 'F');
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(18, 18, 22);
  doc.text('BERITA ACARA SERAH TERIMA UNIT (BAST)', margin + 4, y + 5.7);

  doc.setFontSize(9.5);
  doc.text(docNo, pageWidth - margin - 4, y + 5.7, { align: 'right' });
  y += 11.5;

  doc.setFont(getDocFont(doc), 'normal');
  doc.setFontSize(8);
  doc.setTextColor(82, 82, 91);
  doc.text(
    `Jenis: ${handover.handoverType}  |  Status: ${handover.status}`,
    margin,
    y
  );
  doc.text(`Dicetak: ${new Date().toISOString().slice(0, 10)}`, pageWidth - margin, y, {
    align: 'right',
  });
  y += 5;

  // Client Metadata Card (Left) + Identity QR Card (Right)
  const qrCardW = 38;
  const metaCardW = contentWidth - qrCardW - 4;
  const headerCardH = 38;

  doc.setDrawColor(228, 228, 231);
  doc.setFillColor(250, 250, 250);
  doc.roundedRect(margin, y, metaCardW, headerCardH, 1.8, 1.8, 'FD');

  const metaRows: [string, string, string, string][] = [
    [
      'Perusahaan Klien',
      companyName,
      'Tanggal Serah Terima',
      `${handover.handoverDate || '-'}${handover.handoverTime ? ` (${handover.handoverTime})` : ''}`,
    ],
    [
      'Lokasi / Cabang',
      context.branch ? `${context.branch.name}${context.branch.city ? ` (${context.branch.city})` : ''}` : '-',
      'Target Pengembalian',
      handover.expectedReturnDate || 'Menyesuaikan hasil cek',
    ],
    [
      'Diserahkan Oleh (Klien)',
      `${handover.clientHandedBy || '-'}${handover.clientHandedPhone ? ` · ${handover.clientHandedPhone}` : ''}`,
      'Teknisi (PT. SKT Global Indonesia)',
      handover.technicianName || '-',
    ],
  ];

  let metaY = y + 5.8;
  const colMid = margin + metaCardW / 2 + 1;
  for (const [l1, v1, l2, v2] of metaRows) {
    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(7.3);
    doc.setTextColor(113, 113, 122);
    doc.text(l1, margin + 4, metaY);
    doc.text(l2, colMid, metaY);

    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(24, 24, 27);
    doc.text(doc.splitTextToSize(v1, metaCardW / 2 - 7)[0] ?? '-', margin + 4, metaY + 3.8);
    doc.text(doc.splitTextToSize(v2, metaCardW / 2 - 7)[0] ?? '-', colMid, metaY + 3.8);
    metaY += 10.5;
  }

  // QR Box on Right
  const qrBoxX = margin + metaCardW + 4;
  doc.setDrawColor(228, 228, 231);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(qrBoxX, y, qrCardW, headerCardH, 1.8, 1.8, 'FD');
  doc.addImage(qrDataUrl, 'PNG', qrBoxX + 6.5, y + 2.5, 25, 25);

  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(7);
  doc.setTextColor(113, 113, 122);
  doc.text('KODE IDENTITAS UNIT', qrBoxX + qrCardW / 2, y + 31, { align: 'center' });

  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(24, 24, 27);
  doc.text(
    doc.splitTextToSize(handover.identityCode || docNo, qrCardW - 4)[0] ?? docNo,
    qrBoxX + qrCardW / 2,
    y + 35.2,
    { align: 'center' }
  );

  y += headerCardH + 6;

  // Section 1: Unit Identity Table
  drawSectionHeading('1', 'Identitas Spesifik Unit Perangkat');

  const identityRows: [string, string, string, string][] = [
    [
      'Nama Unit / Perangkat',
      handover.deviceName || context.asset?.name || '-',
      'Kategori Perangkat',
      handover.deviceCategory,
    ],
    [
      'Merk & Tipe / Model',
      handover.brandModel || [context.asset?.manufacturer, context.asset?.model].filter(Boolean).join(' ') || '-',
      'Asset Tag / Stiker',
      handover.assetTag || context.asset?.assetTag || '-',
    ],
    [
      'Serial Number (S/N)',
      handover.serialNumber || context.asset?.serialNumber || '-',
      'Hostname / MAC Address',
      handover.hostnameOrMac || context.asset?.macAddress || '-',
    ],
    [
      'Pengguna Unit (User)',
      handover.unitHolderName || context.asset?.assignedTo || '-',
      'Departemen / Divisi',
      handover.unitHolderDepartment || '-',
    ],
  ];

  identityRows.forEach(([l1, v1, l2, v2]) => {
    const v1Lines = doc.splitTextToSize(v1, contentWidth / 2 - 8);
    const v2Lines = doc.splitTextToSize(v2, contentWidth / 2 - 8);
    const rowH = Math.max(9.5, Math.max(v1Lines.length, v2Lines.length) * 3.8 + 6);
    ensureSpace(rowH + 1);

    doc.setDrawColor(228, 228, 231);
    doc.line(margin, y + rowH, margin + contentWidth, y + rowH);

    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(113, 113, 122);
    doc.text(l1, margin + 2.5, y + 3.8);
    doc.text(l2, margin + contentWidth / 2 + 2, y + 3.8);

    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(8.4);
    doc.setTextColor(24, 24, 27);
    doc.text(v1Lines, margin + 2.5, y + 7.8);
    doc.text(v2Lines, margin + contentWidth / 2 + 2, y + 7.8);
    y += rowH;
  });

  if (handover.specsSummary.trim() || handover.issueOrPurpose.trim()) {
    const extraText = [
      handover.specsSummary.trim() ? `Spesifikasi Unit: ${handover.specsSummary.trim()}` : '',
      handover.issueOrPurpose.trim() ? `Keluhan / Tujuan Dibawa: ${handover.issueOrPurpose.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    const extraLines = doc.splitTextToSize(extraText, contentWidth - 6);
    const boxH = extraLines.length * 4 + 5;
    ensureSpace(boxH + 4);
    doc.setDrawColor(228, 228, 231);
    doc.setFillColor(250, 250, 250);
    doc.roundedRect(margin, y + 2, contentWidth, boxH, 1.5, 1.5, 'FD');
    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(8);
    doc.setTextColor(39, 39, 42);
    doc.text(extraLines, margin + 3, y + 6.5);
    y += boxH + 7;
  } else {
    y += 5;
  }

  // Section 2: Checklist Kelengkapan & Kondisi Fisik
  drawSectionHeading('2', 'Kelengkapan Bawaan & Kondisi Fisik Saat Serah Terima');

  const checklistPairs: [string, boolean][] = [
    ['Adaptor / Charger', handover.checklist.chargerAdapter],
    ['Kabel Power', handover.checklist.powerCable],
    ['Tas / Sleeve Laptop', handover.checklist.bagOrSleeve],
    ['Mouse / Dongle USB', handover.checklist.mouseOrDongle],
    ['Baterai Terpasang', handover.checklist.batteryAttached],
    ['SSD / HDD Eksternal', handover.checklist.externalStorage],
  ];

  const halfW = (contentWidth - 4) / 2;
  for (let i = 0; i < checklistPairs.length; i += 2) {
    ensureSpace(7);
    for (let c = 0; c < 2; c++) {
      const item = checklistPairs[i + c];
      if (!item) continue;
      const [label, checked] = item;
      const boxX = margin + c * (halfW + 4);
      doc.setDrawColor(228, 228, 231);
      doc.setFillColor(checked ? 240 : 250, checked ? 253 : 250, checked ? 244 : 250);
      doc.roundedRect(boxX, y, halfW, 6.2, 1, 1, 'FD');

      doc.setFont(getDocFont(doc), 'normal');
      doc.setFontSize(8);
      doc.setTextColor(39, 39, 42);
      doc.text(label, boxX + 3, y + 4.2);

      doc.setFont(getDocFont(doc), 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(checked ? 5 : 113, checked ? 120 : 113, checked ? 85 : 122);
      doc.text(checked ? 'TERBAWA' : 'TIDAK ADA', boxX + halfW - 3, y + 4.2, { align: 'right' });
    }
    y += 7.4;
  }

  if (handover.checklist.otherAccessories.trim()) {
    const accLines = doc.splitTextToSize(
      `Aksesoris Tambahan: ${handover.checklist.otherAccessories.trim()}`,
      contentWidth - 4
    );
    ensureSpace(accLines.length * 4 + 3);
    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(39, 39, 42);
    doc.text(accLines, margin + 2, y + 2);
    y += accLines.length * 4 + 3;
  }

  const condText =
    handover.physicalConditionIn.trim() ||
    'Tidak ada catatan kerusakan fisik khusus saat serah terima.';
  const condLines = doc.splitTextToSize(`Kondisi Fisik Awal: ${condText}`, contentWidth - 6);
  const condBoxH = condLines.length * 4 + 5;
  ensureSpace(condBoxH + 5);
  doc.setDrawColor(228, 228, 231);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y + 1, contentWidth, condBoxH, 1.5, 1.5, 'FD');
  doc.setFont(getDocFont(doc), 'normal');
  doc.setFontSize(8);
  doc.setTextColor(63, 63, 70);
  doc.text(condLines, margin + 3, y + 5.5);
  y += condBoxH + 6;

  // Section 3: Return / Check-In Tracking
  drawSectionHeading('3', 'Status & Verifikasi Pengembalian Unit ke Klien');

  if (handover.status === 'Dikembalikan ke Klien' || handover.returnedDate) {
    const retLines = doc.splitTextToSize(
      [
        `Tanggal Kembali: ${handover.returnedDate || '-'}${handover.returnedTime ? ` (${handover.returnedTime})` : ''}`,
        `Dikembalikan Oleh (Teknisi): ${handover.returnedByTechnician || handover.technicianName || '-'}`,
        `Diterima Kembali Oleh (Klien): ${handover.receivedBackByClient || '-'}`,
        `Kelengkapan Kembali: ${handover.returnChecklistVerified ? 'Terverifikasi Lengkap Sesuai Daftar Bawaan' : 'Sesuai Catatan Pengembalian'}`,
        handover.returnConditionNotes ? `Catatan Pengembalian: ${handover.returnConditionNotes}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      contentWidth - 6
    );
    const retH = retLines.length * 4.2 + 5;
    ensureSpace(retH + 4);
    doc.setDrawColor(167, 243, 208);
    doc.setFillColor(236, 253, 245);
    doc.roundedRect(margin, y, contentWidth, retH, 1.5, 1.5, 'FD');
    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(6, 95, 70);
    doc.text(retLines, margin + 3, y + 4.8);
    y += retH + 5;
  } else {
    ensureSpace(22);
    doc.setDrawColor(228, 228, 231);
    doc.setFillColor(250, 250, 250);
    doc.roundedRect(margin, y, contentWidth, 18, 1.5, 1.5, 'FD');
    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(8);
    doc.setTextColor(82, 82, 91);
    doc.text(
      'Diisi saat unit selesai & dikembalikan ke klien:',
      margin + 3,
      y + 4.8
    );
    doc.text(
      'Tgl Kembali: _____ / _____ / 20____    Penerima (Klien): _______________________',
      margin + 3,
      y + 10.2
    );
    doc.text(
      'Kelengkapan: [ ] Lengkap sesuai daftar    Catatan Kondisi: ___________________________',
      margin + 3,
      y + 15.2
    );
    y += 22;
  }

  // Section 4: Photos (if attached)
  if (handover.photos.length > 0) {
    drawSectionHeading('4', `Dokumentasi Foto Kondisi Unit (${handover.photos.length} Lampiran)`);
    const colWidth = (contentWidth - 6) / 2;
    const imgBoxH = 46;
    const cardH = imgBoxH + 13;

    for (let i = 0; i < handover.photos.length; i += 2) {
      ensureSpace(cardH + 4);
      const pair = handover.photos.slice(i, i + 2);
      for (let colIdx = 0; colIdx < pair.length; colIdx++) {
        const photo = pair[colIdx];
        const x = margin + colIdx * (colWidth + 6);
        doc.setDrawColor(228, 228, 231);
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(x, y, colWidth, cardH, 1.5, 1.5, 'FD');

        try {
          const resolvedSrc = await resolveImageUrlToDataUrl(photo.dataUrl);
          const dims = await getImageDimensions(resolvedSrc);
          const pad = 2;
          const availW = colWidth - pad * 2;
          const availH = imgBoxH - pad * 2;
          const scale = Math.min(availW / dims.width, availH / dims.height);
          const drawW = dims.width * scale;
          const drawH = dims.height * scale;
          const drawX = x + pad + (availW - drawW) / 2;
          const drawY = y + pad + (availH - drawH) / 2;
          const format = resolvedSrc.startsWith('data:image/png') ? 'PNG' : 'JPEG';
          doc.addImage(resolvedSrc, format, drawX, drawY, drawW, drawH);
        } catch {
          doc.setFont(getDocFont(doc), 'italic');
          doc.setFontSize(8);
          doc.setTextColor(161, 161, 170);
          doc.text('Pratinjau foto tidak tersedia', x + 5, y + imgBoxH / 2);
        }

        doc.setFont(getDocFont(doc), 'bold');
        doc.setFontSize(7.4);
        doc.setTextColor(140, 106, 0);
        doc.text(`[${photo.stage}]`, x + 3, y + imgBoxH + 4.2);

        doc.setFont(getDocFont(doc), 'normal');
        doc.setFontSize(7.6);
        doc.setTextColor(39, 39, 42);
        const capLines = doc.splitTextToSize(photo.caption || 'Kondisi fisik unit', colWidth - 6);
        doc.text(capLines.slice(0, 2), x + 3, y + imgBoxH + 8);
      }
      y += cardH + 4;
    }
  }

  // Dual Signature Blocks (4 slots + Document Verification QR)
  ensureSpace(78);
  y += 2;
  doc.setDrawColor(228, 228, 231);
  doc.line(margin, y, margin + contentWidth, y);
  y += 4;

  const leftCenterX = margin + 42;
  const rightCenterX = pageWidth - margin - 42;
  const centerQrX = pageWidth / 2;

  // Row 1: Initial Handover (Pickup / Issue)
  const row1EndLeft = await drawPartySignatureBox(doc, {
    centerX: leftCenterX,
    topY: y,
    roleLabel: '1. Serah Terima Awal — Diserahkan (Klien):',
    signerName: handover.clientHandedBy || 'PIC / Pengguna Klien',
    signature: handover.pickupClientSignature,
    maxWidth: 56,
  });
  const row1EndRight = await drawPartySignatureBox(doc, {
    centerX: rightCenterX,
    topY: y,
    roleLabel: '1. Diterima / Dibawa (PT. SKT Global Indonesia):',
    signerName: handover.technicianName || 'Teknisi IT',
    signature: handover.pickupTechSignature,
    maxWidth: 56,
  });

  // Document QR verification badge at center between columns
  const docVerifyPayload = buildDocumentVerifyPayload({
    docNumber: docNo,
    docType: 'BAST Serah Terima Unit',
    signerName: handover.technicianName || 'Teknisi IT',
  });
  const docVerifyQr = await generateQrDataUrl(docVerifyPayload, 140);
  if (docVerifyQr) {
    doc.setDrawColor(228, 228, 231);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(centerQrX - 11, y + 6, 22, 26, 1.5, 1.5, 'FD');
    doc.addImage(docVerifyQr, 'PNG', centerQrX - 9.5, y + 7.5, 19, 19);
    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(5.8);
    doc.setTextColor(100, 116, 139);
    doc.text('VERIFIKASI BAST', centerQrX, y + 29.8, { align: 'center' });
  }

  y = Math.max(row1EndLeft, row1EndRight, y + 34) + 3;
  ensureSpace(36);

  // Row 2: Return Handover
  const row2EndLeft = await drawPartySignatureBox(doc, {
    centerX: leftCenterX,
    topY: y,
    roleLabel: '2. Dikembalikan (PT. SKT Global Indonesia):',
    signerName: handover.returnedByTechnician || handover.technicianName || 'Teknisi IT',
    signature: handover.returnTechSignature,
    maxWidth: 56,
  });
  const row2EndRight = await drawPartySignatureBox(doc, {
    centerX: rightCenterX,
    topY: y,
    roleLabel: '2. Pengembalian — Diterima Kembali (Klien):',
    signerName: handover.receivedBackByClient || 'PIC / Penerima Klien',
    signature: handover.returnClientSignature,
    maxWidth: 56,
  });
  y = Math.max(row2EndLeft, row2EndRight) + 2;

  // Page Footer (5mm margin)
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(228, 228, 231);
    doc.line(margin, footerY - 5, pageWidth - margin, footerY - 5);
    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(113, 113, 122);
    doc.text(
      `PT. SKT Global Indonesia · AIVA SKT · ${docNo} · Kode Identitas: ${handover.identityCode || docNo}`,
      margin,
      footerY
    );
    doc.text(`Halaman ${p} dari ${totalPages}`, pageWidth - margin, footerY, {
      align: 'right',
    });
  }

  const filename = buildDocumentPdfFilename(docNo, context.company?.name, 'Internal PT SKT');
  doc.save(filename);
}

export async function exportDeviceIdentityLabelPdf(
  handover: DeviceHandover,
  context: { company?: CompanyEntity | null }
): Promise<void> {
  // Compact 105mm x 68mm Workshop Identity Sticker Label
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [105, 68] });
  await ensureDocumentCalibriFont(doc);
  const companyName = context.company?.name ?? 'Klien Umum';
  const qrDataUrl = await generateHandoverQrDataUrl(handover, companyName, 220);

  // Border & Top Strip
  doc.setDrawColor(24, 24, 27);
  doc.setLineWidth(0.4);
  doc.rect(2, 2, 101, 64);

  doc.setFillColor(0, 0, 0);
  doc.rect(2, 2, 101, 11, 'F');
  doc.setFillColor(232, 194, 27);
  doc.rect(2, 2, 2.5, 11, 'F');

  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text('LABEL IDENTITAS UNIT · PT. SKT GLOBAL INDONESIA', 6.5, 6.8);

  doc.setFont(getDocFont(doc), 'normal');
  doc.setFontSize(7);
  doc.setTextColor(247, 213, 71);
  doc.text(`${handover.handoverNumber} · ${handover.identityCode}`, 6.5, 10.6);

  // QR Code on Right
  doc.addImage(qrDataUrl, 'PNG', 73, 15.5, 27, 27);
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(82, 82, 91);
  doc.text(handover.identityCode || handover.handoverNumber, 86.5, 45.5, { align: 'center' });

  // Unit Details on Left
  let y = 18;
  const maxTextW = 65;

  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(24, 24, 27);
  const nameLine = doc.splitTextToSize(handover.deviceName || 'Unit Perangkat', maxTextW)[0] ?? '';
  doc.text(nameLine, 5, y);
  y += 4.3;

  doc.setFont(getDocFont(doc), 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(63, 63, 70);
  doc.text(doc.splitTextToSize(`Klien: ${companyName}`, maxTextW)[0] ?? '', 5, y);
  y += 3.8;
  doc.text(
    doc.splitTextToSize(
      `Tipe: ${handover.deviceCategory}${handover.brandModel ? ` · ${handover.brandModel}` : ''}`,
      maxTextW
    )[0] ?? '',
    5,
    y
  );
  y += 3.8;
  doc.text(`Tag: ${handover.assetTag || '-'}  |  S/N: ${handover.serialNumber || '-'}`, 5, y);
  y += 3.8;
  doc.text(
    doc.splitTextToSize(
      `User: ${handover.unitHolderName || handover.clientHandedBy || '-'}`,
      maxTextW
    )[0] ?? '',
    5,
    y
  );
  y += 4.2;

  const items: string[] = [];
  if (handover.checklist.chargerAdapter) items.push('Charger');
  if (handover.checklist.powerCable) items.push('Kabel Power');
  if (handover.checklist.bagOrSleeve) items.push('Tas');
  if (handover.checklist.mouseOrDongle) items.push('Mouse/Dongle');
  if (handover.checklist.externalStorage) items.push('Drive Eks');
  if (handover.checklist.otherAccessories.trim()) items.push(handover.checklist.otherAccessories.trim());

  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(24, 24, 27);
  const kelengkapanLines = doc.splitTextToSize(
    `Bawaan: ${items.length > 0 ? items.join(', ') : 'Unit saja'}`,
    maxTextW
  );
  doc.text(kelengkapanLines.slice(0, 2), 5, y);

  // Bottom bar
  doc.setDrawColor(228, 228, 231);
  doc.line(5, 57, 100, 57);
  doc.setFont(getDocFont(doc), 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(82, 82, 91);
  doc.text(
    `Masuk: ${handover.handoverDate || '-'}  |  Target Kembali: ${handover.expectedReturnDate || '-'}`,
    5,
    61.5
  );
  doc.text(`Teknisi: ${handover.technicianName || '-'}`, 99, 61.5, { align: 'right' });

  const filename = buildDocumentPdfFilename(
    `LABEL-${handover.identityCode || handover.handoverNumber}`,
    context.company?.name,
    'Internal PT SKT'
  );
  doc.save(filename);
}
