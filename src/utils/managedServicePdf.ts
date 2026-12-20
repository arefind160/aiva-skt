import { jsPDF } from 'jspdf';
import {
  ClientBranch,
  CompanyEntity,
  ManagedServiceContract,
  VaultEntry,
} from '../types/vault';
import { formatCurrencyIdr } from './storage';
import {
  SKT_COMPANY_PROFILE,
  buildDocumentPdfFilename,
  drawDigitalSignatureOrQrBox,
  drawPartySignatureBox,
  drawSktLetterhead,
  formatIndonesianDate,
} from './sktLetterhead';
import { ensureDocumentCalibriFont, getDocFont } from './pdfFonts';

export interface ExportManagedServicePdfContext {
  company?: CompanyEntity | null;
  branch?: ClientBranch | null;
  assets?: VaultEntry[];
  usedTicketsThisMonth?: number;
  usedVisitsThisMonth?: number;
}

export async function exportManagedServicePdf(
  contract: ManagedServiceContract,
  ctx: ExportManagedServicePdfContext = {}
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  await ensureDocumentCalibriFont(doc);
  const font = getDocFont(doc);

  const margin = 5;
  const pageWidth = 210;
  const pageHeight = 297;
  const contentWidth = pageWidth - margin * 2;
  const maxY = pageHeight - 16;

  let y = await drawSktLetterhead(doc, 'services', margin, { vectorOnly: true });

  const ensureSpace = (needed: number) => {
    if (y + needed > maxY) {
      doc.addPage();
      y = 10;
    }
  };

  // Title Banner
  y += 1.5;
  doc.setFillColor(232, 200, 96);
  doc.roundedRect(margin, y, contentWidth, 9.5, 1.5, 1.5, 'F');
  doc.setFont(font, 'bold');
  doc.setFontSize(11);
  doc.setTextColor(18, 18, 22);
  doc.text('RINGKASAN KONTRAK & SLA MANAGED SERVICE', pageWidth / 2, y + 6.2, {
    align: 'center',
  });
  y += 13;

  // Identity Grid
  const companyLabel = ctx.company?.name || 'Klien PT. SKT Global Indonesia';
  const branchLabel = ctx.branch?.name ? ` (${ctx.branch.name})` : '';
  const metaRows: [string, string, string, string][] = [
    [
      'No. Kontrak',
      contract.contractNumber,
      'Status Kontrak',
      contract.status,
    ],
    [
      'Perusahaan Klien',
      `${companyLabel}${branchLabel}`,
      'Kategori Layanan',
      contract.serviceCategory,
    ],
    [
      'Periode Kontrak',
      `${formatIndonesianDate(contract.startDate, true)} s/d ${formatIndonesianDate(contract.endDate, true)}`,
      'Mode & Frekuensi',
      `${contract.serviceMode} · ${contract.maintenanceFrequency}`,
    ],
    [
      'PIC Klien',
      `${contract.clientPic || '-'}${contract.clientPhone ? ` (${contract.clientPhone})` : ''}`,
      'PIC Teknisi SKT',
      contract.assignedLead || '-',
    ],
    [
      'Biaya Berulang (DPP)',
      `${formatCurrencyIdr(contract.recurringFee)} / ${contract.billingCycle}${contract.taxPercent > 0 ? ` (+PPN ${contract.taxPercent}%)` : ''}`,
      'Target SLA & Kuota',
      `Respon ${contract.slaResponseHours}j / Solusi ${contract.slaResolutionHours}j · ${contract.monthlyTicketQuota} tiket/bln`,
    ],
  ];

  const cardH = metaRows.length * 10.5 + 3;
  doc.setDrawColor(220, 220, 225);
  doc.setFillColor(250, 250, 250);
  doc.roundedRect(margin, y, contentWidth, cardH, 1.5, 1.5, 'FD');

  const halfW = contentWidth / 2;
  metaRows.forEach(([l1, v1, l2, v2], idx) => {
    const ry = y + 2 + idx * 10.5;
    doc.setFont(font, 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(l1, margin + 3.5, ry + 3.8);
    doc.text(l2, margin + halfW + 3.5, ry + 3.8);

    doc.setFont(font, 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(24, 24, 27);
    doc.text((v1 || '-').slice(0, 52), margin + 3.5, ry + 8);
    doc.text((v2 || '-').slice(0, 52), margin + halfW + 3.5, ry + 8);
  });
  y += cardH + 5;

  // Title & Monthly Usage Summary
  ensureSpace(16);
  doc.setFont(font, 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(24, 24, 27);
  doc.text(`Judul Layanan: ${contract.title}`, margin, y);
  y += 4.5;
  doc.setFont(font, 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(63, 63, 70);
  const usedTickets = ctx.usedTicketsThisMonth ?? 0;
  const usedVisits = ctx.usedVisitsThisMonth ?? 0;
  doc.text(
    `Pemakaian Bulan Berjalan: Tiket Support ${usedTickets}/${contract.monthlyTicketQuota} · Kunjungan/Audit ${usedVisits}/${contract.monthlyVisitQuota}`,
    margin,
    y
  );
  y += 6;

  // Technical Specifications Section
  const specRows: [string, string][] = [];
  const specs = contract.technicalSpecs;
  if (specs.domainOrUrl) specRows.push(['Domain / URL Layanan', specs.domainOrUrl]);
  if (specs.serverOrHostingInfo) specRows.push(['Infrastruktur / Server', specs.serverOrHostingInfo]);
  if (specs.emailAccountQuota || specs.storageQuota) {
    specRows.push([
      'Kapasitas Email & Storage',
      `${specs.emailAccountQuota ? specs.emailAccountQuota : ''}${specs.emailAccountQuota && specs.storageQuota ? ' · ' : ''}${specs.storageQuota ? specs.storageQuota : ''}`,
    ]);
  }
  if (specs.applicationModules) specRows.push(['Modul Sistem Terkelola', specs.applicationModules]);
  if (specs.sslOrDomainExpiry) specRows.push(['Jatuh Tempo Domain / SSL', specs.sslOrDomainExpiry]);
  if (specs.backupSchedule) specRows.push(['Jadwal Backup', specs.backupSchedule]);
  if (contract.supportWindow) specRows.push(['Jam Dukungan (Support Window)', contract.supportWindow]);

  if (specRows.length > 0) {
    ensureSpace(14 + specRows.length * 6);
    doc.setFont(font, 'bold');
    doc.setFontSize(9);
    doc.setTextColor(24, 24, 27);
    doc.text('A. SPESIFIKASI TEKNIS & LINGKUP LAYANAN', margin, y);
    y += 3.5;

    specRows.forEach(([k, val]) => {
      const wrapped = doc.splitTextToSize(val, contentWidth - 52) as string[];
      const rowH = Math.max(5.5, wrapped.length * 4 + 1.5);
      ensureSpace(rowH);
      doc.setDrawColor(232, 232, 236);
      doc.line(margin, y + rowH, pageWidth - margin, y + rowH);
      doc.setFont(font, 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(71, 85, 105);
      doc.text(k, margin + 2, y + 4);
      doc.setFont(font, 'normal');
      doc.setTextColor(24, 24, 27);
      doc.text(wrapped, margin + 50, y + 4);
      y += rowH;
    });
    y += 4;
  }

  // Managed Assets
  const assets = ctx.assets ?? [];
  if (assets.length > 0) {
    ensureSpace(16);
    doc.setFont(font, 'bold');
    doc.setFontSize(9);
    doc.setTextColor(24, 24, 27);
    doc.text(`B. ASET & PERANGKAT TERKELOLA (${assets.length} UNIT)`, margin, y);
    y += 4;
    assets.forEach((a, idx) => {
      ensureSpace(6);
      doc.setFont(font, 'normal');
      doc.setFontSize(8);
      doc.setTextColor(24, 24, 27);
      doc.text(
        `${idx + 1}. ${a.name} (${a.subType})${a.host ? ` — ${a.host}` : ''}${a.assetTag ? ` [${a.assetTag}]` : ''}`,
        margin + 2,
        y
      );
      y += 4.5;
    });
    y += 3;
  }

  // Visit Schedules
  if (contract.visitSchedules.length > 0) {
    ensureSpace(18);
    doc.setFont(font, 'bold');
    doc.setFontSize(9);
    doc.setTextColor(24, 24, 27);
    doc.text('C. JADWAL PEMELIHARAAN & KUNJUNGAN RUTIN', margin, y);
    y += 3.5;

    doc.setFillColor(244, 244, 245);
    doc.rect(margin, y, contentWidth, 6, 'F');
    doc.setFont(font, 'bold');
    doc.setFontSize(7.6);
    doc.text('No. Agenda', margin + 2, y + 4.2);
    doc.text('Tanggal', margin + 45, y + 4.2);
    doc.text('Aktivitas & Mode', margin + 72, y + 4.2);
    doc.text('Status', pageWidth - margin - 2, y + 4.2, { align: 'right' });
    y += 6;

    contract.visitSchedules.slice(0, 12).forEach((v) => {
      ensureSpace(6);
      doc.setFont(font, 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(24, 24, 27);
      doc.text(v.visitNumber.slice(0, 24), margin + 2, y + 4.2);
      doc.text(v.scheduledDate, margin + 45, y + 4.2);
      doc.text(`${v.visitType} (${v.deliveryMode})`.slice(0, 46), margin + 72, y + 4.2);
      doc.text(v.status, pageWidth - margin - 2, y + 4.2, { align: 'right' });
      doc.setDrawColor(236, 236, 240);
      doc.line(margin, y + 5.8, pageWidth - margin, y + 5.8);
      y += 5.8;
    });
    y += 4;
  }

  // Billing Schedules
  if (contract.billingSchedules.length > 0) {
    ensureSpace(18);
    doc.setFont(font, 'bold');
    doc.setFontSize(9);
    doc.setTextColor(24, 24, 27);
    doc.text('D. JADWAL PENAGIHAN BERULANG', margin, y);
    y += 3.5;

    doc.setFillColor(244, 244, 245);
    doc.rect(margin, y, contentWidth, 6, 'F');
    doc.setFont(font, 'bold');
    doc.setFontSize(7.6);
    doc.text('Termin / Periode', margin + 2, y + 4.2);
    doc.text('Tgl Tagih', margin + 54, y + 4.2);
    doc.text('Jatuh Tempo', margin + 82, y + 4.2);
    doc.text('Nominal (Incl. PPN)', margin + 142, y + 4.2, { align: 'right' });
    doc.text('Status', pageWidth - margin - 2, y + 4.2, { align: 'right' });
    y += 6;

    contract.billingSchedules.slice(0, 12).forEach((b) => {
      ensureSpace(6);
      doc.setFont(font, 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(24, 24, 27);
      doc.text(b.periodLabel.slice(0, 28), margin + 2, y + 4.2);
      doc.text(b.billingDate, margin + 54, y + 4.2);
      doc.text(b.dueDate, margin + 82, y + 4.2);
      doc.text(formatCurrencyIdr(b.amount), margin + 142, y + 4.2, { align: 'right' });
      doc.text(
        b.invoiceNumber ? `${b.status} (${b.invoiceNumber})` : b.status,
        pageWidth - margin - 2,
        y + 4.2,
        { align: 'right' }
      );
      doc.setDrawColor(236, 236, 240);
      doc.line(margin, y + 5.8, pageWidth - margin, y + 5.8);
      y += 5.8;
    });
    y += 4;
  }

  // Terms
  if (contract.termsAndConditions) {
    const termsLines = doc.splitTextToSize(contract.termsAndConditions, contentWidth) as string[];
    ensureSpace(12 + termsLines.length * 4);
    doc.setFont(font, 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(24, 24, 27);
    doc.text('KETENTUAN LAYANAN & SLA', margin, y);
    y += 4;
    doc.setFont(font, 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(63, 63, 70);
    doc.text(termsLines, margin, y);
    y += termsLines.length * 4 + 4;
  }

  // Dual Signature block (Client Approval + SKT Hybrid Digital Signature & QR)
  ensureSpace(44);
  y += 3;
  const leftSigX = margin + contentWidth * 0.25;
  const rightSigX = pageWidth - margin - contentWidth * 0.25;

  await drawPartySignatureBox(doc, {
    centerX: leftSigX,
    topY: y + 2,
    roleLabel: 'Menyetujui / Pihak Klien,',
    signerName: contract.clientPic || ctx.company?.picName || 'PIC Perusahaan Klien',
    signature: contract.clientSignature,
    maxWidth: 52,
  });

  doc.setFont(font, 'normal');
  doc.setFontSize(8.0);
  doc.setTextColor(24, 24, 27);
  doc.text(`Tangerang, ${formatIndonesianDate(new Date().toISOString().slice(0, 10))}`, rightSigX, y, {
    align: 'center',
  });
  await drawDigitalSignatureOrQrBox(doc, {
    centerX: rightSigX,
    topY: y + 2,
    docNumber: contract.contractNumber,
    docType: 'Kontrak Managed Service',
    signerName: contract.assignedLead || SKT_COMPANY_PROFILE.defaultSignerName,
    companyLabel: SKT_COMPANY_PROFILE.shortLegalName,
    signature: contract.sktSignature,
    prefixHint: 'MSP',
  });

  // Page footer (5mm margin)
  const footerY = pageHeight - margin;
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFont(font, 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(113, 113, 122);
    doc.setDrawColor(228, 228, 231);
    doc.line(margin, footerY - 5, pageWidth - margin, footerY - 5);
    doc.text(
      `Dokumen Kontrak Managed Service · ${contract.contractNumber} · ${SKT_COMPANY_PROFILE.shortLegalName}`,
      margin,
      footerY
    );
    doc.text(`Halaman ${i} dari ${pageCount}`, pageWidth - margin, footerY, {
      align: 'right',
    });
  }

  const filename = buildDocumentPdfFilename(
    contract.contractNumber,
    ctx.company?.name,
    'Managed Service PT SKT'
  );
  doc.save(filename);
}
