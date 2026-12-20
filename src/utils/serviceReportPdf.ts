import { jsPDF } from 'jspdf';
import {
  ClientBranch,
  CompanyEntity,
  ServiceReport,
  ServiceReportDeviceItem,
  VaultEntry,
} from '../types/vault';
import { formatCurrencyIdr } from './storage';
import {
  SKT_COMPANY_PROFILE,
  buildDocumentPdfFilename,
  drawDigitalSignatureOrQrBox,
  drawPartySignatureBox,
  drawSktLetterhead,
} from './sktLetterhead';
import { ensureDocumentCalibriFont, getDocFont } from './pdfFonts';
import { resolveImageUrlToDataUrl } from './fileUpload';

export async function compressImageFileToDataUrl(
  file: File,
  maxDim = 1024,
  quality = 0.72
): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas context tidak tersedia.'));
          return;
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Gagal memuat gambar: ${file.name}`));
    };

    img.src = objectUrl;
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

export function resolveReportDeviceBlocks(
  report: ServiceReport,
  assets: VaultEntry[],
  fallbackBranchName?: string
): ServiceReportDeviceItem[] {
  if (report.deviceItems && report.deviceItems.length > 0) {
    return report.deviceItems;
  }

  const legacyActs = report.activities ?? [];
  const assetMap = new Map(assets.map((a) => [a.id, a]));
  const items: ServiceReportDeviceItem[] = [];

  for (const aid of report.assetEntryIds) {
    const a = assetMap.get(aid);
    if (!a) continue;
    const matchedActs = legacyActs.filter((act) => act.assetEntryId === aid);
    const actLines = matchedActs.map((act) =>
      [act.title, act.detail].filter(Boolean).join(' — ')
    );
    const specs = [a.cpu, a.ram, a.storage, a.osVersion].filter(Boolean).join(' / ');
    items.push({
      id: `leg_${aid}`,
      assetEntryId: a.id,
      deviceName: a.name,
      userName: a.assignedTo || '-',
      deviceType: [a.subType, a.manufacturer, a.model].filter(Boolean).join(' · ') || a.category,
      specsSummary: specs || (a.location || fallbackBranchName || '-'),
      serviceStatus: a.status === 'Maintenance' ? 'Dalam Proses' : 'Selesai',
      activityDescription: actLines.join('\n'),
    });
  }

  for (const lbl of report.manualAssetLabels) {
    const matchedActs = legacyActs.filter((act) => !act.assetEntryId && act.assetLabel === lbl);
    const actLines = matchedActs.map((act) =>
      [act.title, act.detail].filter(Boolean).join(' — ')
    );
    items.push({
      id: `leg_m_${lbl}`,
      assetEntryId: null,
      deviceName: lbl,
      userName: '-',
      deviceType: 'Perangkat IT / Non-Vault',
      specsSummary: fallbackBranchName || '-',
      serviceStatus: 'Selesai',
      activityDescription: actLines.join('\n'),
    });
  }

  // Distribute general activities or workSummary when none were linked directly to specific devices
  const unlinkedActs = legacyActs.filter(
    (act) => !act.assetEntryId && !act.assetLabel
  );
  const generalTextParts = [
    report.workSummary?.trim() || '',
    ...unlinkedActs.map((act, i) => `${i + 1}. ${act.title}${act.detail ? ` — ${act.detail}` : ''}`),
  ].filter(Boolean);
  const generalText = generalTextParts.join('\n');

  if (items.length === 0 && generalText) {
    items.push({
      id: 'leg_general',
      assetEntryId: null,
      deviceName: 'Perangkat / Infrastruktur Umum',
      userName: report.clientPic || '-',
      deviceType: report.sourceType || 'Layanan IT',
      specsSummary: fallbackBranchName || '-',
      serviceStatus: 'Selesai',
      activityDescription: generalText,
    });
  } else if (items.length > 0 && generalText) {
    const allBlank = items.every((it) => !it.activityDescription.trim());
    if (allBlank) {
      items[0] = {
        ...items[0],
        activityDescription: generalText,
      };
    } else if (!items[0].activityDescription.includes(generalText)) {
      items[0] = {
        ...items[0],
        activityDescription: [items[0].activityDescription, generalText].filter(Boolean).join('\n'),
      };
    }
  }

  return items;
}

export async function exportServiceReportPdf(
  report: ServiceReport,
  context: {
    company?: CompanyEntity | null;
    branch?: ClientBranch | null;
    assets: VaultEntry[];
  }
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  await ensureDocumentCalibriFont(doc);
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 5; // 5 mm margin (kiri, kanan, atas, bawah)
  const contentWidth = pageWidth - margin * 2; // 200mm
  const footerY = pageHeight - margin; // 292mm (5 mm dari tepi bawah)
  const bottomLimit = footerY - 8; // 284mm batas aman isi sebelum footer

  let y = margin;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimit) {
      doc.addPage();
      y = margin + 2;
    }
  };

  const drawYellowCenteredHeading = (title: string) => {
    ensureSpace(12);
    doc.setFillColor(232, 200, 96); // Kuning SKT
    doc.roundedRect(margin, y, contentWidth, 7.4, 1.5, 1.5, 'F');

    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(18, 18, 22);
    doc.text(title.toUpperCase(), pageWidth / 2, y + 5.0, { align: 'center' });
    y += 9.8;
  };

  // 1. Kop Surat SKT SERVICES (vector style seperti invoice PDF, tanpa foto)
  y = await drawSktLetterhead(doc, 'services', margin, { vectorOnly: true });
  y += 3.5; // Jarak lega di bawah garis emas kop surat

  // 2. Judul Center & Nomor Dokumen di bawah judul (tanpa background)
  const reportNo = report.reportNumber || 'BAIT';
  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(11.8);
  doc.setTextColor(18, 18, 22);
  doc.text('BERITA ACARA & LAPORAN PEKERJAAN IT (BAIT)', pageWidth / 2, y, {
    align: 'center',
  });
  y += 5.8;

  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(63, 63, 70);
  doc.text(`No. ${reportNo}`, pageWidth / 2, y, { align: 'center' });
  y += 6.2;

  // Client & Schedule Summary Card (tanpa Kategori Layanan, Status Final, Tanggal Dicetak, Judul Project)
  const metaRows: [string, string, string, string][] = [
    [
      'Perusahaan Klien',
      context.company?.name ?? 'Umum / Internal',
      'Tanggal Pengerjaan',
      report.workStartDate
        ? report.workEndDate && report.workEndDate !== report.workStartDate
          ? `${report.workStartDate} s/d ${report.workEndDate}`
          : report.workStartDate
        : '-',
    ],
    [
      'Lokasi / Cabang',
      context.branch ? `${context.branch.name}${context.branch.city ? ` (${context.branch.city})` : ''}` : '-',
      'Teknisi Pelaksana',
      report.technician || '-',
    ],
    [
      'PIC Perusahaan Klien',
      report.clientPic || context.company?.picName || '-',
      'Garansi Pekerjaan',
      report.serviceWarrantyMonths > 0
        ? `${report.serviceWarrantyMonths} Bulan (s/d ${report.serviceWarrantyExpiry || '-'})`
        : report.serviceWarrantyExpiry
          ? `s/d ${report.serviceWarrantyExpiry}`
          : 'Sesuai Ketentuan',
    ],
  ];

  const metaRowStep = 9.4;
  const cardHeight = metaRows.length * metaRowStep + 4.4;
  ensureSpace(cardHeight + 4);
  doc.setDrawColor(228, 228, 231);
  doc.setFillColor(250, 250, 250);
  doc.roundedRect(margin, y, contentWidth, cardHeight, 1.8, 1.8, 'FD');

  let metaY = y + 5.2;
  for (const [l1, v1, l2, v2] of metaRows) {
    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(113, 113, 122);
    doc.text(l1, margin + 4.5, metaY);
    doc.text(l2, margin + contentWidth / 2 + 4, metaY);

    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(24, 24, 27);
    const v1Text = doc.splitTextToSize(v1, contentWidth / 2 - 9)[0] ?? '-';
    const v2Text = doc.splitTextToSize(v2, contentWidth / 2 - 9)[0] ?? '-';
    doc.text(v1Text, margin + 4.5, metaY + 4.0);
    doc.text(v2Text, margin + contentWidth / 2 + 4, metaY + 4.0);
    metaY += metaRowStep;
  }
  y += cardHeight + 6;

  // 3. DAFTAR PERANGKAT & AKTIFITAS PENGERJAAN (Tanpa angka, center, card kuning)
  drawYellowCenteredHeading('DAFTAR PERANGKAT & AKTIFITAS PENGERJAAN');

  const deviceBlocks = resolveReportDeviceBlocks(report, context.assets, context.branch?.name);

  if (deviceBlocks.length === 0) {
    doc.setFont(getDocFont(doc), 'italic');
    doc.setFontSize(8.3);
    doc.setTextColor(113, 113, 122);
    doc.text('Belum ada data perangkat dan aktivitas pengerjaan yang dicatat.', margin + 2.5, y + 1);
    y += 8;
  } else {
    deviceBlocks.forEach((dev, idx) => {
      const userVal = dev.userName.trim() || '-';
      const devVal = dev.deviceName.trim() || '-';
      const typeVal = dev.deviceType.trim() || '-';
      const statusVal = dev.serviceStatus.trim() || 'Selesai';
      const specVal = dev.specsSummary.trim() || '-';
      const actText = dev.activityDescription.trim() || 'Tidak ada catatan aktivitas tambahan.';

      const colHalfW = contentWidth / 2 - 6;
      const userLines = doc.splitTextToSize(userVal, colHalfW - 28);
      const devLines = doc.splitTextToSize(devVal, colHalfW - 28);
      const typeLines = doc.splitTextToSize(typeVal, colHalfW - 28);
      const specLines = doc.splitTextToSize(specVal, contentWidth - 36);
      const actLines = doc.splitTextToSize(actText, contentWidth - 9);

      const headerH = 6.2;
      const lineStep = 4.0;
      const rowGap = 1.6;
      const row1Lines = Math.max(userLines.length, devLines.length);
      const row2Lines = Math.max(typeLines.length, 1);
      const infoH =
        4.4 +
        row1Lines * lineStep +
        rowGap +
        row2Lines * lineStep +
        rowGap +
        specLines.length * lineStep +
        2.2;
      const actSectionH = 4.2 + 4.0 + actLines.length * lineStep + 2.4;
      const totalBoxH = headerH + infoH + actSectionH;

      ensureSpace(totalBoxH + 3.5);

      // Card container
      doc.setDrawColor(212, 212, 216);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(margin, y, contentWidth, totalBoxH, 1.5, 1.5, 'FD');

      // Card top strip
      doc.setFillColor(244, 244, 245);
      doc.rect(margin + 0.2, y + 0.2, contentWidth - 0.4, headerH - 0.2, 'F');

      doc.setFont(getDocFont(doc), 'bold');
      doc.setFontSize(8.1);
      doc.setTextColor(24, 24, 27);
      doc.text(`PERANGKAT ${idx + 1} — ${devVal}`, margin + 4, y + 4.3);

      doc.setFont(getDocFont(doc), 'bold');
      doc.setFontSize(7.6);
      doc.setTextColor(140, 106, 0);
      doc.text(`Status Service: ${statusVal}`, margin + contentWidth - 4, y + 4.3, {
        align: 'right',
      });

      let curY = y + headerH + 4.4;
      const leftLabelX = margin + 4;
      const leftValX = margin + 30.5;
      const rightLabelX = margin + contentWidth / 2 + 3;
      const rightValX = margin + contentWidth / 2 + 30.5;

      // Row 1: Nama Pengguna | Nama Perangkat
      doc.setFont(getDocFont(doc), 'bold');
      doc.setFontSize(7.6);
      doc.setTextColor(100, 116, 139);
      doc.text('Nama Pengguna', leftLabelX, curY);
      doc.text(':', leftValX - 2.5, curY);
      doc.text('Nama Perangkat', rightLabelX, curY);
      doc.text(':', rightValX - 2.5, curY);

      doc.setFont(getDocFont(doc), 'normal');
      doc.setTextColor(24, 24, 27);
      doc.text(userLines, leftValX, curY);
      doc.setFont(getDocFont(doc), 'bold');
      doc.text(devLines, rightValX, curY);
      curY += row1Lines * lineStep + rowGap;

      // Row 2: Type | Status Service
      doc.setFont(getDocFont(doc), 'bold');
      doc.setTextColor(100, 116, 139);
      doc.text('Type', leftLabelX, curY);
      doc.text(':', leftValX - 2.5, curY);
      doc.text('Status Service', rightLabelX, curY);
      doc.text(':', rightValX - 2.5, curY);

      doc.setFont(getDocFont(doc), 'normal');
      doc.setTextColor(24, 24, 27);
      doc.text(typeLines, leftValX, curY);
      doc.setFont(getDocFont(doc), 'bold');
      doc.text(statusVal, rightValX, curY);
      curY += row2Lines * lineStep + rowGap;

      // Row 3: Spesifikasi (Singkat)
      doc.setFont(getDocFont(doc), 'bold');
      doc.setTextColor(100, 116, 139);
      doc.text('Spesifikasi', leftLabelX, curY);
      doc.text(':', leftValX - 2.5, curY);
      doc.setFont(getDocFont(doc), 'normal');
      doc.setTextColor(39, 39, 42);
      doc.text(specLines, leftValX, curY);
      curY += specLines.length * lineStep + 2.2;

      // Divider before Activity
      doc.setDrawColor(228, 228, 231);
      doc.line(margin + 3.5, curY, margin + contentWidth - 3.5, curY);
      curY += 4.2;

      // Activity Description below Device Identity
      doc.setFont(getDocFont(doc), 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(24, 24, 27);
      doc.text('Aktivitas yang Dikerjakan:', leftLabelX, curY);
      curY += 4.0;

      doc.setFont(getDocFont(doc), 'normal');
      doc.setFontSize(8);
      doc.setTextColor(39, 39, 42);
      doc.text(actLines, leftLabelX, curY);

      y += totalBoxH + 3.5;
    });
    y += 3;
  }

  const assetNameById = new Map(context.assets.map((a) => [a.id, a.name]));

  // Optional Section: Service Catalog SKUs (tanpa angka, center, card kuning)
  const serviceCatalogItems = report.serviceCatalogItems ?? [];
  const hasServices = serviceCatalogItems.length > 0;
  if (hasServices) {
    drawYellowCenteredHeading('JASA & LAYANAN DIKERJAKAN (MASTER SKU)');
    ensureSpace(12);
    doc.setFillColor(244, 244, 245);
    doc.rect(margin, y, contentWidth, 7.2, 'F');
    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(82, 82, 91);
    doc.text('Kode SKU', margin + 3, y + 4.8);
    doc.text('Nama Layanan & Kategori', margin + 35, y + 4.8);
    doc.text('Qty', margin + 124, y + 4.8);
    doc.text('Tarif Satuan', margin + 148, y + 4.8);
    doc.text('Subtotal', margin + contentWidth - 3, y + 4.8, { align: 'right' });
    y += 7.2;

    serviceCatalogItems.forEach((svc) => {
      const skuLines = doc.splitTextToSize(svc.sku || '-', 30);
      const nameText = `${svc.serviceName}${svc.category ? ` (${svc.category})` : ''}`;
      const nameLines = doc.splitTextToSize(nameText, 86);
      const rowH = Math.max(7.2, Math.max(skuLines.length, nameLines.length) * 4.0 + 3.4);

      ensureSpace(rowH + 1);
      doc.setDrawColor(228, 228, 231);
      doc.line(margin, y + rowH, margin + contentWidth, y + rowH);

      doc.setFont(getDocFont(doc), 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(39, 39, 42);
      doc.text(skuLines, margin + 3, y + 4.6);
      doc.text(nameLines, margin + 35, y + 4.6);

      doc.setFont(getDocFont(doc), 'normal');
      doc.text(`${svc.qty} ${svc.unit}`, margin + 124, y + 4.6);
      doc.text(formatCurrencyIdr(svc.unitPrice), margin + 148, y + 4.6);
      doc.setFont(getDocFont(doc), 'bold');
      doc.text(
        formatCurrencyIdr(svc.qty * svc.unitPrice),
        margin + contentWidth - 3,
        y + 4.6,
        { align: 'right' }
      );
      y += rowH;
    });
    y += 6;
  }

  // Spare Parts & Warranties (Tanpa angka 3, align center, card kuning, TANPA kolom Serial Number)
  drawYellowCenteredHeading('KOMPONEN SPARE PART TERPAKAI & KETENTUAN GARANSI');

  if (report.usedParts.length === 0) {
    doc.setFont(getDocFont(doc), 'italic');
    doc.setFontSize(8.2);
    doc.setTextColor(113, 113, 122);
    doc.text(
      'Tidak ada penggantian spare part pada pekerjaan ini (hanya jasa / konfigurasi).',
      margin + 2.5,
      y + 1
    );
    y += 7.5;
  } else {
    ensureSpace(12);
    doc.setFillColor(244, 244, 245);
    doc.rect(margin, y, contentWidth, 7.2, 'F');
    doc.setFont(getDocFont(doc), 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(82, 82, 91);
    doc.text('Komponen Spare Part', margin + 3, y + 4.8);
    doc.text('Perangkat / Aset', margin + 76, y + 4.8);
    doc.text('Qty', margin + 124, y + 4.8);
    doc.text('Garansi Part', margin + 138, y + 4.8);
    doc.text('Garansi Pasang', margin + 169, y + 4.8);
    y += 7.2;

    report.usedParts.forEach((p) => {
      const partLabel = p.partCode ? `[${p.partCode}] ${p.partName}` : p.partName;
      const partDeviceName = p.assetEntryId
        ? assetNameById.get(p.assetEntryId) || p.assetLabel || 'Umum'
        : p.assetLabel || 'Umum';
      const nameLines = doc.splitTextToSize(partLabel, 70);
      const devLines = doc.splitTextToSize(partDeviceName, 45);
      const partWarText =
        p.partWarrantyMonths > 0
          ? `${p.partWarrantyMonths} bln (${p.partWarrantyExpiry || '-'})`
          : p.partWarrantyExpiry || '-';
      const instWarText =
        p.installWarrantyMonths > 0
          ? `${p.installWarrantyMonths} bln (${p.installWarrantyExpiry || '-'})`
          : p.installWarrantyExpiry || '-';
      const pwLines = doc.splitTextToSize(partWarText, 28);
      const iwLines = doc.splitTextToSize(instWarText, 28);

      const maxLines = Math.max(
        nameLines.length,
        devLines.length,
        pwLines.length,
        iwLines.length
      );
      const rowH = Math.max(7.2, maxLines * 4.0 + 3.4);

      ensureSpace(rowH + 1);
      doc.setDrawColor(228, 228, 231);
      doc.line(margin, y + rowH, margin + contentWidth, y + rowH);

      doc.setFont(getDocFont(doc), 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(39, 39, 42);
      doc.text(nameLines, margin + 3, y + 4.6);

      doc.setFont(getDocFont(doc), 'normal');
      doc.text(devLines, margin + 76, y + 4.6);
      doc.text(`${p.qty}x`, margin + 124, y + 4.6);
      doc.text(pwLines, margin + 138, y + 4.6);
      doc.text(iwLines, margin + 169, y + 4.6);

      y += rowH;
    });
    y += 5;
  }

  if (report.warrantyTerms.trim() || report.notes.trim()) {
    const termsText = [
      report.warrantyTerms.trim() ? `Ketentuan Garansi: ${report.warrantyTerms.trim()}` : '',
      report.notes.trim() ? `Catatan Tambahan: ${report.notes.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    const termLines = doc.splitTextToSize(termsText, contentWidth - 7);
    const boxH = termLines.length * 4.0 + 5.2;
    ensureSpace(boxH + 3.5);
    doc.setDrawColor(228, 228, 231);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(margin, y, contentWidth, boxH, 1.5, 1.5, 'FD');
    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(63, 63, 70);
    doc.text(termLines, margin + 3.5, y + 4.6);
    y += boxH + 5;
  }

  // Hybrid Digital Signature & QR Verification Block
  ensureSpace(44);
  y += 2;
  doc.setDrawColor(228, 228, 231);
  doc.line(margin, y, margin + contentWidth, y);
  y += 4;

  const leftSigCenterX = margin + contentWidth * 0.25;
  const rightSigCenterX = margin + contentWidth * 0.75;

  doc.setFont(getDocFont(doc), 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(63, 63, 70);
  doc.text('Pelaksana Layanan IT,', leftSigCenterX, y + 3, { align: 'center' });

  const leftEndY = await drawDigitalSignatureOrQrBox(doc, {
    centerX: leftSigCenterX,
    topY: y + 4.5,
    docNumber: reportNo,
    docType: 'BAIT Laporan Pekerjaan IT',
    signerName: report.technician || 'Tim Teknis IT',
    companyLabel: SKT_COMPANY_PROFILE.shortLegalName,
    signature: report.sktSignature,
    prefixHint: 'BAIT',
  });

  const rightEndY = await drawPartySignatureBox(doc, {
    centerX: rightSigCenterX,
    topY: y,
    roleLabel: 'Mengetahui / Penerima Layanan (Klien),',
    signerName: report.clientPic || context.company?.picName || 'PIC Klien',
    signature: report.clientSignature,
    maxWidth: 58,
  });

  y = Math.max(leftEndY, rightEndY) + 2;

  // Documentation Photos — Di bawah TTD dengan jarak (otomatis lanjut halaman bila ruang tidak cukup)
  if (report.photos.length > 0) {
    const colWidth = (contentWidth - 6) / 2;
    const imgBoxH = 44;
    const cardH = imgBoxH + 17;

    y += 7; // Jarak bersih di bawah blok TTD
    // Pastikan judul dokumentasi & baris pertama foto tidak terpisah halaman
    ensureSpace(9.8 + 5.5 + cardH + 3);

    drawYellowCenteredHeading(
      `DOKUMENTASI FOTO PENGERJAAN (${report.photos.length} LAMPIRAN)`
    );

    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(113, 113, 122);
    doc.text(
      `Lampiran Dokumentasi — ${reportNo}${context.company?.name ? ` (${context.company.name})` : ''}`,
      pageWidth / 2,
      y,
      { align: 'center' }
    );
    y += 5.5;

    for (let i = 0; i < report.photos.length; i += 2) {
      ensureSpace(cardH + 4.5);
      const pair = report.photos.slice(i, i + 2);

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
          doc.text('Gagal merender pratinjau foto', x + 6, y + imgBoxH / 2);
        }

        const stageBadge = `[${photo.stage}]`;
        doc.setFont(getDocFont(doc), 'bold');
        doc.setFontSize(7.4);
        doc.setTextColor(140, 106, 0);
        doc.text(stageBadge, x + 3.5, y + imgBoxH + 4.8);

        const photoAssetLabel = photo.assetEntryId
          ? assetNameById.get(photo.assetEntryId) || photo.assetLabel || ''
          : photo.assetLabel || '';
        if (photoAssetLabel) {
          const stageW = doc.getTextWidth(stageBadge);
          const maxTagW = Math.max(24, colWidth - stageW - 10);
          const tagText = doc.splitTextToSize(`Aset: ${photoAssetLabel}`, maxTagW)[0] ?? '';
          doc.setFont(getDocFont(doc), 'bold');
          doc.setFontSize(7.2);
          doc.setTextColor(39, 39, 42);
          doc.text(tagText, x + colWidth - 3.5, y + imgBoxH + 4.8, { align: 'right' });
        }

        doc.setFont(getDocFont(doc), 'normal');
        doc.setFontSize(7.6);
        doc.setTextColor(39, 39, 42);
        const capLines = doc.splitTextToSize(
          photo.caption.trim() || 'Dokumentasi pekerjaan lapangan',
          colWidth - 7
        );
        doc.text(capLines.slice(0, 2), x + 3.5, y + imgBoxH + 9.2);
      }

      y += cardH + 4.5;
    }
  }

  // Page Numbers Footer (5 mm dari bawah halaman)
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(228, 228, 231);
    doc.line(margin, footerY - 5, pageWidth - margin, footerY - 5);
    doc.setFont(getDocFont(doc), 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(113, 113, 122);
    doc.text(
      `PT. SKT Global Indonesia · AIVA SKT · ${reportNo} · Dokumen Berita Acara Layanan IT`,
      margin,
      footerY
    );
    doc.text(`Halaman ${p} dari ${totalPages}`, pageWidth - margin, footerY, {
      align: 'right',
    });
  }

  const filename = buildDocumentPdfFilename(reportNo, context.company?.name, 'Klien Umum');
  doc.save(filename);
}
