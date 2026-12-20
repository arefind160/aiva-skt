import QRCode from 'qrcode';
import { DigitalSignatureStamp, SignatureMethod } from '../types/vault';

export function generateVerificationCode(docNumber?: string): string {
  const prefix = (docNumber || 'SKT')
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, 6)
    .toUpperCase();
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function'
      ? Array.from(crypto.getRandomValues(new Uint8Array(3)))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('')
          .toUpperCase()
      : Math.random().toString(36).slice(2, 8).toUpperCase();
  return `SKT-VER-${prefix || 'DOC'}-${rand}`;
}

export function createDigitalSignatureStamp(params: {
  signerName: string;
  signerRole: string;
  method: SignatureMethod;
  signatureDataUrl: string;
  docNumber?: string;
  verificationCode?: string;
}): DigitalSignatureStamp {
  return {
    signerName: params.signerName.trim() || 'Penanda Tangan',
    signerRole: params.signerRole.trim() || 'PT. SKT Global Indonesia',
    signedAt: new Date().toISOString(),
    method: params.method,
    signatureDataUrl: params.signatureDataUrl,
    verificationCode: params.verificationCode || generateVerificationCode(params.docNumber),
  };
}

export function buildDocumentVerifyPayload(params: {
  docNumber: string;
  docType: string;
  signerName?: string;
  verificationCode?: string;
  signedAt?: string;
}): string {
  const code = params.verificationCode || `DOC:${params.docNumber}`;
  return [
    'PT. SKT GLOBAL INDONESIA · VERIFIKASI DOKUMEN RESMI',
    `No: ${params.docNumber}`,
    `Jenis: ${params.docType}`,
    params.signerName ? `TTD: ${params.signerName}` : '',
    params.signedAt ? `Waktu: ${params.signedAt.slice(0, 16).replace('T', ' ')}` : '',
    `Kode: ${code}`,
  ]
    .filter(Boolean)
    .join('\n');
}

const qrCache = new Map<string, Promise<string | null>>();

export async function generateQrDataUrl(text: string, sizePx = 180): Promise<string | null> {
  const key = `${sizePx}::${text}`;
  const cached = qrCache.get(key);
  if (cached) return cached;

  const task = QRCode.toDataURL(text, {
    width: sizePx,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#18181b',
      light: '#ffffff',
    },
  }).catch(() => null);

  qrCache.set(key, task);
  return task;
}

export async function compressSignaturePngToDataUrl(
  file: File,
  options?: { maxWidth?: number; maxHeight?: number; removeWhiteBackground?: boolean }
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar PNG/JPG/WebP untuk tanda tangan atau stempel.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Ukuran file gambar maksimal 5 MB.');
  }

  const maxWidth = options?.maxWidth ?? 600;
  const maxHeight = options?.maxHeight ?? 260;

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('File gambar tidak valid.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Gagal memuat gambar tanda tangan.'));
      img.onload = () => {
        try {
          const ratio = Math.min(1, maxWidth / Math.max(1, img.naturalWidth), maxHeight / Math.max(1, img.naturalHeight));
          const w = Math.max(1, Math.round(img.naturalWidth * ratio));
          const h = Math.max(1, Math.round(img.naturalHeight * ratio));

          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Browser tidak mendukung pemrosesan kanvas gambar.'));
            return;
          }

          // Preserve alpha transparency without filling solid white
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);

          if (options?.removeWhiteBackground) {
            const imgData = ctx.getImageData(0, 0, w, h);
            const data = imgData.data;
            for (let i = 0; i < data.length; i += 4) {
              const r = data[i];
              const g = data[i + 1];
              const b = data[i + 2];
              const minC = Math.min(r, g, b);
              if (minC > 228) {
                data[i + 3] = 0;
              } else if (minC > 195) {
                data[i + 3] = Math.round(((228 - minC) / 33) * data[i + 3]);
              }
            }
            ctx.putImageData(imgData, 0, 0);
          }

          const out = canvas.toDataURL('image/png');
          if (out.length > 340_000) {
            // Downscale slightly if PNG exceeds 340KB limit
            const scale = 0.72;
            const c2 = document.createElement('canvas');
            c2.width = Math.max(1, Math.round(w * scale));
            c2.height = Math.max(1, Math.round(h * scale));
            const ctx2 = c2.getContext('2d');
            if (ctx2) {
              ctx2.clearRect(0, 0, c2.width, c2.height);
              ctx2.drawImage(canvas, 0, 0, c2.width, c2.height);
              resolve(c2.toDataURL('image/png'));
              return;
            }
          }
          resolve(out);
        } catch {
          reject(new Error('Gagal mengolah gambar tanda tangan.'));
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export async function getImageDimensionsFromDataUrl(
  dataUrl: string
): Promise<{ width: number; height: number } | null> {
  if (!dataUrl || typeof window === 'undefined') return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        width: Math.max(1, img.naturalWidth || 1),
        height: Math.max(1, img.naturalHeight || 1),
      });
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}
