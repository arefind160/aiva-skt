import { jsPDF } from 'jspdf';
import type { CompanySignatureConfig, DigitalSignatureStamp } from '../types/vault';
import { ensureDocumentCalibriFont, getDocDisplayFont, getDocFont } from './pdfFonts';
import {
  buildDocumentVerifyPayload,
  generateQrDataUrl,
  getImageDimensionsFromDataUrl,
} from './signatureHelpers';
import { loadActiveCompanySignatureConfig } from './storage';

export type SktLetterheadVariant =
  | 'confirmation'
  | 'services'
  | 'business'
  | 'management';

export const SKT_COMPANY_PROFILE = {
  legalName: 'PT. SKT GLOBAL INDONESIA',
  shortLegalName: 'PT. SKT Global Indonesia',
  addressLine1: 'Jl. Perdamaian No.36 Bunut, RT. 001 / RW. 002',
  addressLine2: 'Desa. Pasir Gadung Kec. Cikupa',
  addressLine3: 'Kab. Tangerang – Banten 15710',
  websiteHeader: 'www.skt-global.co.id',
  websiteContact: 'www.sktgi.com',
  whatsapp: '+62 858 9133 2179',
  instagram: '@sktglobalindonesia',
  email: 'cs.admin@skt-global.co.id',
  defaultBankName: 'BCA',
  defaultAccountNumber: '8881068532',
  defaultAccountName: 'SKT GLOBAL INDONESIA PT',
  defaultSignerName: 'A. Haris Nasution',
} as const;

const LETTERHEAD_META: Record<
  SktLetterheadVariant,
  { brandSuffix: string; tagline: string; imageUrl?: string; cropRatio?: number }
> = {
  confirmation: {
    brandSuffix: 'CONFIRMATION',
    tagline: 'Your invoice, proof of our best service',
  },
  services: {
    brandSuffix: 'SERVICES',
    tagline: 'We are here to provide solutions',
    imageUrl: '/assets/aistudio/image_5f394187.png',
  },
  business: {
    brandSuffix: 'BUSINESS',
    tagline: 'Business Solutions & Professional Services',
    imageUrl: '/assets/aistudio/image_bf6606b2.png',
  },
  management: {
    brandSuffix: 'MANAGEMENT',
    tagline: 'We are here to grow together',
    imageUrl: '/assets/aistudio/image_41d3c282.png',
    cropRatio: 0.615,
  },
};

interface LoadedImageAsset {
  dataUrl: string;
  width: number;
  height: number;
}

const assetCache = new Map<string, Promise<LoadedImageAsset | null>>();

function loadAssetImage(
  url: string,
  cropOpts?: { xRatio?: number; yRatio?: number; wRatio?: number; hRatio?: number }
): Promise<LoadedImageAsset | null> {
  const cacheKey = `${url}::${JSON.stringify(cropOpts ?? {})}`;
  const existing = assetCache.get(cacheKey);
  if (existing) return existing;

  const task = new Promise<LoadedImageAsset | null>((resolve) => {
    if (typeof window === 'undefined' || typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const sx = Math.round((cropOpts?.xRatio ?? 0) * img.naturalWidth);
        const sy = Math.round((cropOpts?.yRatio ?? 0) * img.naturalHeight);
        const sw = Math.max(
          1,
          Math.round((cropOpts?.wRatio ?? 1) * img.naturalWidth)
        );
        const sh = Math.max(
          1,
          Math.round((cropOpts?.hRatio ?? 1) * img.naturalHeight)
        );

        const canvas = document.createElement('canvas');
        canvas.width = sw;
        canvas.height = sh;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          width: sw,
          height: sh,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });

  assetCache.set(cacheKey, task);
  return task;
}

async function getSktSquareLogoAsset(): Promise<LoadedImageAsset | null> {
  // Crop the crisp rounded black/gold SK icon on the left side of image_bf6606b2.png (785x107)
  return loadAssetImage('/assets/aistudio/image_bf6606b2.png', {
    xRatio: 0.015,
    yRatio: 0.09,
    wRatio: 0.103,
    hRatio: 0.74,
  });
}

function drawVectorSktIcon(doc: jsPDF, x: number, y: number, size: number) {
  doc.setFillColor(20, 20, 22);
  doc.roundedRect(x, y, size, size, 1.8, 1.8, 'F');
  doc.setFillColor(255, 255, 255);
  doc.rect(x + size * 0.41, y + size * 0.18, size * 0.12, size * 0.64, 'F');
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(size * 0.1);
  doc.line(x + size * 0.48, y + size * 0.56, x + size * 0.76, y + size * 0.8);
  doc.setDrawColor(232, 194, 27);
  doc.setLineWidth(size * 0.11);
  doc.line(x + size * 0.28, y + size * 0.44, x + size * 0.28, y + size * 0.76);
  doc.line(x + size * 0.28, y + size * 0.76, x + size * 0.76, y + size * 0.34);
  doc.setLineWidth(0.2);
}

/**
 * Renders the standardized SKT letterhead at the top of a portrait A4 PDF page.
 * Uses the exact uploaded letterhead images for SKT SERVICES, SKT BUSINESS, and SKT MANAGEMENT,
 * and crisp vector + logo badge matching the template for SKT CONFIRMATION.
 */
export async function drawSktLetterhead(
  doc: jsPDF,
  variant: SktLetterheadVariant,
  margin = 14,
  options?: { vectorOnly?: boolean }
): Promise<number> {
  const pageWidth = 210;
  const contentWidth = pageWidth - margin * 2;
  const meta = LETTERHEAD_META[variant];
  const topY = margin < 10 ? margin : 10;
  const font = await ensureDocumentCalibriFont(doc);

  if (meta.imageUrl && !options?.vectorOnly) {
    const asset = await loadAssetImage(
      meta.imageUrl,
      meta.cropRatio ? { xRatio: 0, yRatio: 0, wRatio: 1, hRatio: meta.cropRatio } : undefined
    );
    if (asset) {
      const drawW = contentWidth;
      const drawH = (drawW * asset.height) / asset.width;
      doc.addImage(asset.dataUrl, 'PNG', margin, topY, drawW, drawH);
      return topY + drawH + 4;
    }
  }

  // Crisp vector rendering (used for SKT CONFIRMATION and fallback)
  const logoSize = 19;
  const logoAsset = await getSktSquareLogoAsset();
  if (logoAsset) {
    doc.addImage(logoAsset.dataUrl, 'PNG', margin, topY + 0.8, logoSize, logoSize);
  } else {
    drawVectorSktIcon(doc, margin, topY + 0.8, logoSize);
  }

  const brandX = margin + logoSize + 4.5;
  const displayFont = getDocDisplayFont(doc);
  const sktFontSize = 23.5;
  // Black Han Sans cap-height ratio (0.750) vs Calibri/Carlito Bold (0.648) -> 27.2pt matches cap-height 1:1
  const suffixFontSize = font === 'calibri' ? 27.2 : sktFontSize;
  const titleBaselineY = topY + 11.2;

  doc.setFont(displayFont, displayFont === 'blackhansans' ? 'normal' : 'bold');
  doc.setFontSize(sktFontSize);
  doc.setTextColor(232, 194, 27);
  doc.text('SKT', brandX, titleBaselineY);
  const sktW = doc.getTextWidth('SKT ');

  doc.setFont(font, 'bold');
  doc.setFontSize(suffixFontSize);
  doc.setTextColor(24, 24, 27);
  doc.text(meta.brandSuffix, brandX + sktW, titleBaselineY);

  doc.setFont(font, 'italic');
  doc.setFontSize(9.2);
  doc.setTextColor(39, 39, 42);
  doc.text(meta.tagline, brandX + 0.3, topY + 16.8);

  // Right-side corporate address block
  const rightX = pageWidth - margin;
  doc.setFont(font, 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(24, 24, 27);
  doc.text(SKT_COMPANY_PROFILE.legalName, rightX, topY + 4.5, { align: 'right' });

  doc.setFont(font, 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(39, 39, 42);
  doc.text(SKT_COMPANY_PROFILE.addressLine1, rightX, topY + 8.5, { align: 'right' });
  doc.text(SKT_COMPANY_PROFILE.addressLine2, rightX, topY + 12.1, { align: 'right' });
  doc.text(SKT_COMPANY_PROFILE.addressLine3, rightX, topY + 15.7, { align: 'right' });
  doc.text(
    `${SKT_COMPANY_PROFILE.websiteHeader} | ${SKT_COMPANY_PROFILE.whatsapp}`,
    rightX,
    topY + 19.3,
    { align: 'right' }
  );

  const lineY = topY + 23.5;
  doc.setDrawColor(218, 179, 34);
  doc.setLineWidth(0.75);
  doc.line(margin, lineY, pageWidth - margin, lineY);
  doc.setLineWidth(0.2);

  return lineY + 4.5;
}

/**
 * Draws the PT. SKT Global Indonesia circular company stamp and authorized signature.
 */
export function drawSktCompanyStampAndSignature(
  doc: jsPDF,
  centerX: number,
  topY: number,
  signerName: string = SKT_COMPANY_PROFILE.defaultSignerName,
  companyLabel: string = SKT_COMPANY_PROFILE.shortLegalName
): number {
  const stampCenterY = topY + 12.5;
  const rOuter = 10.5;
  const rInner = 7.4;

  // Outer & inner circular stamp rings
  doc.setDrawColor(45, 45, 52);
  doc.setLineWidth(0.45);
  doc.circle(centerX - 3, stampCenterY, rOuter, 'S');
  doc.setLineWidth(0.25);
  doc.circle(centerX - 3, stampCenterY, rInner, 'S');

  // Center gold emblem inside stamp
  doc.setDrawColor(218, 179, 34);
  doc.setLineWidth(0.9);
  doc.line(centerX - 6.2, stampCenterY - 1.2, centerX - 6.2, stampCenterY + 3.2);
  doc.line(centerX - 6.2, stampCenterY + 3.2, centerX + 0.2, stampCenterY - 2.6);
  doc.setDrawColor(45, 45, 52);
  doc.setLineWidth(0.7);
  doc.line(centerX - 3.6, stampCenterY - 3.6, centerX - 3.6, stampCenterY + 3.8);

  const font = getDocFont(doc);
  // Stamp ring text
  doc.setFont(font, 'bold');
  doc.setFontSize(4.4);
  doc.setTextColor(45, 45, 52);
  doc.text('PT. SKT GLOBAL INDONESIA', centerX - 3, stampCenterY - 8.1, { align: 'center' });
  doc.setFontSize(4);
  doc.text('TANGERANG · INDONESIA', centerX - 3, stampCenterY + 9.2, { align: 'center' });

  // Stylized signature flourish crossing the stamp
  doc.setDrawColor(24, 24, 27);
  doc.setLineWidth(0.45);
  doc.line(centerX - 7, stampCenterY + 2.5, centerX + 6, stampCenterY - 3.5);
  doc.line(centerX + 6, stampCenterY - 3.5, centerX + 12, stampCenterY + 0.2);
  doc.line(centerX + 12, stampCenterY + 0.2, centerX - 4, stampCenterY + 3.4);
  doc.line(centerX - 11, stampCenterY + 5.2, centerX + 15, stampCenterY + 5.2);
  doc.setLineWidth(0.2);

  // Label & gold underline
  const nameY = topY + 26.2;
  doc.setFont(font, 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(24, 24, 27);
  doc.text(companyLabel, centerX, nameY, { align: 'center' });

  doc.setDrawColor(218, 179, 34);
  doc.setLineWidth(0.65);
  doc.line(centerX - 24, nameY + 1.3, centerX + 24, nameY + 1.3);
  doc.setLineWidth(0.2);

  doc.setFont(font, 'bolditalic');
  doc.setFontSize(8.2);
  doc.setTextColor(24, 24, 27);
  doc.text(signerName || SKT_COMPANY_PROFILE.defaultSignerName, centerX, nameY + 5.2, {
    align: 'center',
  });

  return nameY + 8;
}

async function drawImageFitCentered(
  doc: jsPDF,
  dataUrl: string,
  centerX: number,
  centerY: number,
  maxW: number,
  maxH: number
): Promise<boolean> {
  if (!dataUrl) return false;
  const dims = await getImageDimensionsFromDataUrl(dataUrl);
  if (!dims) return false;
  const ratio = Math.min(maxW / dims.width, maxH / dims.height);
  const drawW = dims.width * ratio;
  const drawH = dims.height * ratio;
  const imgType = dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg') ? 'JPEG' : 'PNG';
  doc.addImage(dataUrl, imgType, centerX - drawW / 2, centerY - drawH / 2, drawW, drawH);
  return true;
}

/**
 * Renders hybrid PT. SKT Global Indonesia official signature, stamp (custom PNG or vector),
 * and QR verification block according to CompanySignatureConfig.
 */
export async function drawDigitalSignatureOrQrBox(
  doc: jsPDF,
  params: {
    centerX: number;
    topY: number;
    docNumber: string;
    docType: string;
    signerName?: string;
    signerTitle?: string;
    companyLabel?: string;
    signature?: DigitalSignatureStamp | null;
    signatureConfig?: CompanySignatureConfig | null;
    prefixHint?: keyof CompanySignatureConfig['defaultSigners'];
  }
): Promise<number> {
  const cfg = params.signatureConfig ?? loadActiveCompanySignatureConfig();
  const mode = cfg.renderMode || 'both';
  const font = getDocFont(doc);
  const centerX = params.centerX;
  const topY = params.topY;

  const resolvedSigner =
    params.signature?.signerName?.trim() ||
    params.signerName?.trim() ||
    (params.prefixHint ? cfg.defaultSigners?.[params.prefixHint] : '') ||
    cfg.directorName ||
    SKT_COMPANY_PROFILE.defaultSignerName;
  const companyLabel = params.companyLabel || SKT_COMPANY_PROFILE.shortLegalName;
  const sigImageUrl =
    params.signature?.signatureDataUrl || cfg.directorSignatureDataUrl || '';
  const stampImageUrl =
    cfg.useCustomStamp && cfg.companyStampDataUrl ? cfg.companyStampDataUrl : '';

  const qrPayload = buildDocumentVerifyPayload({
    docNumber: params.docNumber,
    docType: params.docType,
    signerName: resolvedSigner,
    verificationCode: params.signature?.verificationCode,
    signedAt: params.signature?.signedAt,
  });
  const qrDataUrl =
    mode === 'qr_only' || mode === 'both' ? await generateQrDataUrl(qrPayload, 160) : null;

  if (mode === 'qr_only') {
    if (qrDataUrl) {
      doc.setDrawColor(212, 212, 216);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(centerX - 10, topY + 2, 20, 20, 1.5, 1.5, 'FD');
      doc.addImage(qrDataUrl, 'PNG', centerX - 9, topY + 3, 18, 18);
    }
    const nameY = topY + 26.2;
    doc.setFont(font, 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(24, 24, 27);
    doc.text(companyLabel, centerX, nameY, { align: 'center' });

    doc.setDrawColor(218, 179, 34);
    doc.setLineWidth(0.65);
    doc.line(centerX - 24, nameY + 1.3, centerX + 24, nameY + 1.3);
    doc.setLineWidth(0.2);

    doc.setFont(font, 'bolditalic');
    doc.setFontSize(8.0);
    doc.setTextColor(24, 24, 27);
    doc.text(resolvedSigner, centerX, nameY + 5.1, { align: 'center' });

    doc.setFont(font, 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(100, 116, 139);
    doc.text(
      params.signature?.verificationCode || `Terverifikasi QR · ${params.docNumber}`,
      centerX,
      nameY + 8.3,
      { align: 'center' }
    );
    return nameY + 10;
  }

  // 'png_stamp' or 'both'
  const sigCenterX = mode === 'both' && qrDataUrl ? centerX - 6 : centerX;
  const stampCenterY = topY + 12.5;

  if (stampImageUrl) {
    await drawImageFitCentered(doc, stampImageUrl, sigCenterX - 5, stampCenterY, 22, 22);
  } else {
    // Draw crisp vector SKT stamp ring
    doc.setDrawColor(55, 55, 62);
    doc.setLineWidth(0.45);
    doc.circle(sigCenterX - 4, stampCenterY, 9.8, 'S');
    doc.setLineWidth(0.25);
    doc.circle(sigCenterX - 4, stampCenterY, 6.9, 'S');
    doc.setDrawColor(218, 179, 34);
    doc.setLineWidth(0.8);
    doc.line(sigCenterX - 7, stampCenterY - 1, sigCenterX - 7, stampCenterY + 3);
    doc.line(sigCenterX - 7, stampCenterY + 3, sigCenterX - 1, stampCenterY - 2.3);
    doc.setFont(font, 'bold');
    doc.setFontSize(4.2);
    doc.setTextColor(55, 55, 62);
    doc.text('PT. SKT GLOBAL INDONESIA', sigCenterX - 4, stampCenterY - 7.5, { align: 'center' });
    doc.setFontSize(3.8);
    doc.text('TANGERANG · INDONESIA', sigCenterX - 4, stampCenterY + 8.5, { align: 'center' });
    doc.setLineWidth(0.2);
  }

  if (sigImageUrl) {
    await drawImageFitCentered(doc, sigImageUrl, sigCenterX + 1, stampCenterY, 34, 18);
  } else {
    doc.setDrawColor(24, 24, 27);
    doc.setLineWidth(0.42);
    doc.line(sigCenterX - 8, stampCenterY + 2.5, sigCenterX + 6, stampCenterY - 3.3);
    doc.line(sigCenterX + 6, stampCenterY - 3.3, sigCenterX + 11, stampCenterY + 0.3);
    doc.line(sigCenterX + 11, stampCenterY + 0.3, sigCenterX - 4, stampCenterY + 3.2);
    doc.setLineWidth(0.2);
  }

  if (mode === 'both' && qrDataUrl) {
    const qrX = centerX + 16;
    const qrY = topY + 5;
    doc.setDrawColor(228, 228, 231);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(qrX, qrY, 13.5, 13.5, 1, 1, 'FD');
    doc.addImage(qrDataUrl, 'PNG', qrX + 0.7, qrY + 0.7, 12.1, 12.1);
  }

  const nameY = topY + 26.2;
  doc.setFont(font, 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(24, 24, 27);
  doc.text(companyLabel, centerX, nameY, { align: 'center' });

  doc.setDrawColor(218, 179, 34);
  doc.setLineWidth(0.65);
  doc.line(centerX - 24, nameY + 1.3, centerX + 24, nameY + 1.3);
  doc.setLineWidth(0.2);

  doc.setFont(font, 'bolditalic');
  doc.setFontSize(8.2);
  doc.setTextColor(24, 24, 27);
  doc.text(resolvedSigner, centerX, nameY + 5.2, { align: 'center' });

  if (params.signature?.verificationCode || mode === 'both') {
    doc.setFont(font, 'normal');
    doc.setFontSize(6);
    doc.setTextColor(100, 116, 139);
    doc.text(
      params.signature?.verificationCode || `QR Verified · ${params.docNumber}`,
      centerX,
      nameY + 8.2,
      { align: 'center' }
    );
    return nameY + 10;
  }

  return nameY + 8;
}

/**
 * Draws a counterpart or individual signer block (e.g. Client PIC, Technician, Partner, Approver)
 * with transparent PNG/canvas signature if present, or clean manual signature line when unsigned.
 */
export async function drawPartySignatureBox(
  doc: jsPDF,
  params: {
    centerX: number;
    topY: number;
    roleLabel: string;
    signerName?: string;
    signature?: DigitalSignatureStamp | null;
    maxWidth?: number;
  }
): Promise<number> {
  const font = getDocFont(doc);
  const maxW = params.maxWidth ?? 44;

  doc.setFont(font, 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(63, 63, 70);
  doc.text(params.roleLabel, params.centerX, params.topY + 4, { align: 'center' });

  if (params.signature?.signatureDataUrl) {
    await drawImageFitCentered(
      doc,
      params.signature.signatureDataUrl,
      params.centerX,
      params.topY + 14.5,
      Math.min(38, maxW - 4),
      16
    );
  }

  const lineY = params.topY + 24.5;
  doc.setDrawColor(161, 161, 170);
  doc.setLineWidth(0.35);
  doc.line(params.centerX - maxW / 2, lineY, params.centerX + maxW / 2, lineY);
  doc.setLineWidth(0.2);

  const displayName =
    params.signature?.signerName?.trim() || params.signerName?.trim() || '( .................................... )';
  doc.setFont(font, 'bold');
  doc.setFontSize(8);
  doc.setTextColor(24, 24, 27);
  doc.text(displayName, params.centerX, lineY + 3.8, { align: 'center' });

  if (params.signature?.signedAt) {
    doc.setFont(font, 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `TTD Digital · ${params.signature.signedAt.slice(0, 10)} · ${params.signature.verificationCode}`,
      params.centerX,
      lineY + 7,
      { align: 'center' }
    );
    return lineY + 9;
  }

  return lineY + 7;
}

const ONES = [
  '',
  'Satu',
  'Dua',
  'Tiga',
  'Empat',
  'Lima',
  'Enam',
  'Tujuh',
  'Delapan',
  'Sembilan',
  'Sepuluh',
  'Sebelas',
];

function convertBelowThousand(n: number): string {
  if (n < 12) return ONES[n];
  if (n < 20) return `${ONES[n - 10]} Belas`;
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const rem = n % 10;
    return `${ONES[tens]} Puluh${rem ? ` ${convertBelowThousand(rem)}` : ''}`;
  }
  const hundreds = Math.floor(n / 100);
  const rem = n % 100;
  const prefix = hundreds === 1 ? 'Seratus' : `${ONES[hundreds]} Ratus`;
  return `${prefix}${rem ? ` ${convertBelowThousand(rem)}` : ''}`;
}

export function numberToIndonesianWords(value: number): string {
  const amount = Math.round(Math.max(0, Number(value) || 0));
  if (amount === 0) return 'Nol Rupiah';

  const scales = [
    { div: 1_000_000_000_000, label: 'Triliun' },
    { div: 1_000_000_000, label: 'Miliar' },
    { div: 1_000_000, label: 'Juta' },
    { div: 1_000, label: 'Ribu' },
  ];

  let rem = amount;
  const parts: string[] = [];

  for (const s of scales) {
    if (rem >= s.div) {
      const q = Math.floor(rem / s.div);
      rem %= s.div;
      if (s.div === 1_000 && q === 1) {
        parts.push('Seribu');
      } else {
        parts.push(`${convertBelowThousand(q)} ${s.label}`);
      }
    }
  }

  if (rem > 0) {
    parts.push(convertBelowThousand(rem));
  }

  return `${parts.join(' ').replace(/\s+/g, ' ').trim()} Rupiah`;
}

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const SHORT_INDONESIAN_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatIndonesianDate(dateStr?: string, shortMonth = false): string {
  if (!dateStr) return '-';
  const clean = dateStr.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  const year = parts[0];
  const monthIdx = Number(parts[1]) - 1;
  const day = String(Number(parts[2])).padStart(2, '0');
  const monthName = (shortMonth ? SHORT_INDONESIAN_MONTHS : INDONESIAN_MONTHS)[monthIdx];
  if (!monthName) return dateStr;
  return `${day} ${monthName} ${year}`;
}

export function formatAccountingNumber(value: number): string {
  return Math.round(Number(value) || 0)
    .toLocaleString('id-ID')
    .replace(/,/g, '.');
}

export function parseBankAccountDetails(bankAccountInfo?: string): {
  bankName: string;
  accountNumber: string;
  accountName: string;
} {
  const raw = (bankAccountInfo || '').trim();
  if (!raw) {
    return {
      bankName: SKT_COMPANY_PROFILE.defaultBankName,
      accountNumber: SKT_COMPANY_PROFILE.defaultAccountNumber,
      accountName: SKT_COMPANY_PROFILE.defaultAccountName,
    };
  }

  // Support pipe format: "BCA | 8881068532 | SKT GLOBAL INDONESIA PT"
  if (raw.includes('|')) {
    const segs = raw.split('|').map((s) => s.trim()).filter(Boolean);
    if (segs.length >= 2) {
      return {
        bankName: segs[0] || SKT_COMPANY_PROFILE.defaultBankName,
        accountNumber: segs[1] || SKT_COMPANY_PROFILE.defaultAccountNumber,
        accountName: segs[2] || SKT_COMPANY_PROFILE.defaultAccountName,
      };
    }
  }

  // Support "BCA 8881068532 a.n. SKT GLOBAL INDONESIA PT"
  const anMatch = raw.match(/^(.*?)\s+a\.?n\.?\s+(.*)$/i);
  const leftPart = (anMatch ? anMatch[1] : raw).trim();
  const accountName = (anMatch ? anMatch[2] : SKT_COMPANY_PROFILE.defaultAccountName).trim();

  const numMatch = leftPart.match(/([0-9][0-9\-\.\s]{4,})$/);
  if (numMatch) {
    const accountNumber = numMatch[1].trim();
    const bankName = leftPart.slice(0, leftPart.length - numMatch[1].length).trim() || SKT_COMPANY_PROFILE.defaultBankName;
    return { bankName, accountNumber, accountName };
  }

  return {
    bankName: raw,
    accountNumber: SKT_COMPANY_PROFILE.defaultAccountNumber,
    accountName,
  };
}

export function sanitizePdfFilenamePart(text: string): string {
  return (text || '')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildDocumentPdfFilename(
  docNumber: string,
  companyName?: string | null,
  fallbackCompany = 'Internal PT SKT'
): string {
  const cleanNo = sanitizePdfFilenamePart(docNumber) || 'DOKUMEN';
  const cleanCompany = sanitizePdfFilenamePart(companyName || '') || fallbackCompany;
  return `${cleanNo} - ${cleanCompany}.pdf`;
}

export type SktDocumentPrefix = 'INV' | 'QTN' | 'PR' | 'BAST' | 'BAIT' | 'MSP' | 'SPK' | 'SLIP';

/**
 * Generates standardized SKT document numbers in format: PREFIX-YYMM0001-SKT
 * (e.g. INV-26120001-SKT -> year 26, month 12, sequence 0001).
 * Sequence increments continuously across months within the same year (YY)
 * and resets to 0001 only when the year (YY) changes.
 */
export function formatSktDocumentNumber(
  prefix: SktDocumentPrefix,
  dateStr?: string,
  existingNumbers: string[] = [],
  fallbackSeq = 1
): string {
  const cleanDate = (dateStr || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const match = cleanDate.match(/^(\d{4})-(\d{2})/);
  const now = new Date();
  const yy = match ? match[1].slice(2, 4) : String(now.getFullYear()).slice(-2);
  const mm = match ? match[2] : String(now.getMonth() + 1).padStart(2, '0');

  // Match any month (MM) within the same year (YY) so numbering resets per year, not per month
  const yearPattern = new RegExp(`^${prefix}-${yy}(?:\\d{2})(\\d{4,})(?:-SKT)?$`, 'i');
  const existingSet = new Set(
    existingNumbers.map((n) => (n || '').trim().toUpperCase()).filter(Boolean)
  );

  let maxSeq = 0;
  existingNumbers.forEach((num) => {
    const m = (num || '').trim().match(yearPattern);
    if (m) {
      const val = Number(m[1]);
      if (Number.isFinite(val) && val > maxSeq) maxSeq = val;
    }
  });

  let nextSeq = maxSeq > 0 ? maxSeq + 1 : Math.max(1, Math.floor(fallbackSeq));
  let candidate = `${prefix}-${yy}${mm}${String(nextSeq).padStart(4, '0')}-SKT`;
  while (existingSet.has(candidate.toUpperCase())) {
    nextSeq += 1;
    candidate = `${prefix}-${yy}${mm}${String(nextSeq).padStart(4, '0')}-SKT`;
  }
  return candidate;
}

/**
 * Ensures a newly created document number does not collide with existing numbers.
 * If blank or already used, automatically generates the next sequential number for that year.
 */
export function resolveUniqueSktDocumentNumber(
  prefix: SktDocumentPrefix,
  requestedNumber: string | undefined,
  dateStr: string | undefined,
  existingNumbers: string[] = [],
  fallbackSeq = 1
): string {
  const trimmed = (requestedNumber || '').trim();
  const existingSet = new Set(
    existingNumbers.map((n) => (n || '').trim().toUpperCase()).filter(Boolean)
  );
  if (!trimmed || existingSet.has(trimmed.toUpperCase())) {
    return formatSktDocumentNumber(prefix, dateStr, existingNumbers, fallbackSeq);
  }
  return trimmed;
}
