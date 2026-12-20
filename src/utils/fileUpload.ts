import { PurchaseReceiptAttachment } from '../types/vault';
import { getAuthToken } from './authClient';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_PDF_TYPE = 'application/pdf';
const MAX_PDF_BYTES = 2.5 * 1024 * 1024; // 2.5 MB
const MAX_RAW_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB before compression
const MAX_IMAGE_WIDTH = 1280;

const authBlobUrlCache = new Map<string, string>();
const authDataUrlCache = new Map<string, string>();

function isServerUploadUrl(src: string): boolean {
  return src.startsWith('/api/uploads/');
}

function getAuthHeaders(): HeadersInit {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isPdfMime(mimeType: string): boolean {
  return mimeType === ALLOWED_PDF_TYPE;
}

function readFileAsDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

function compressImageDataUrl(
  dataUrl: string,
  mimeType: string
): Promise<{ dataUrl: string; sizeBytes: number; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const ratio = img.width > MAX_IMAGE_WIDTH ? MAX_IMAGE_WIDTH / img.width : 1;
      const targetW = Math.max(1, Math.round(img.width * ratio));
      const targetH = Math.max(1, Math.round(img.height * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl, sizeBytes: Math.round((dataUrl.length * 3) / 4), mimeType });
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const outputMime = 'image/jpeg';
      const compressed = canvas.toDataURL(outputMime, 0.78);
      const base64Part = compressed.split(',')[1] ?? '';
      const approxBytes = Math.round((base64Part.length * 3) / 4);
      resolve({ dataUrl: compressed, sizeBytes: approxBytes, mimeType: outputMime });
    };
    img.onerror = () => reject(new Error('Invalid image file.'));
    img.src = dataUrl;
  });
}

export async function uploadAttachmentDataUrl(
  dataUrl: string,
  fileName: string,
  category = 'general'
): Promise<{ id: string; url: string; mimeType: string; sizeBytes: number; fileName: string }> {
  const token = getAuthToken();
  if (!token) {
    throw new Error('Sesi belum aktif.');
  }
  const res = await fetch('/api/uploads', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ dataUrl, fileName, category }),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    id?: string;
    url?: string;
    mimeType?: string;
    sizeBytes?: number;
    fileName?: string;
    error?: string;
  };
  if (!res.ok || !payload.id || !payload.url) {
    throw new Error(payload.error || `Upload gagal (${res.status})`);
  }
  return {
    id: payload.id,
    url: payload.url,
    mimeType: payload.mimeType || 'application/octet-stream',
    sizeBytes: payload.sizeBytes || 0,
    fileName: payload.fileName || fileName,
  };
}

export async function deleteUploadedFile(storageFileId?: string): Promise<void> {
  if (!storageFileId) return;
  const token = getAuthToken();
  if (!token) return;
  const url = `/api/uploads/${encodeURIComponent(storageFileId)}`;
  const cachedBlob = authBlobUrlCache.get(url);
  if (cachedBlob) {
    URL.revokeObjectURL(cachedBlob);
    authBlobUrlCache.delete(url);
  }
  authDataUrlCache.delete(url);
  try {
    await fetch(url, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Best-effort cleanup
  }
}

export async function resolveAuthAssetBlobUrl(src: string): Promise<string> {
  if (!src) return '';
  if (!isServerUploadUrl(src)) return src;
  const existing = authBlobUrlCache.get(src);
  if (existing) return existing;
  const res = await fetch(src, { headers: getAuthHeaders() });
  if (!res.ok) {
    throw new Error(`Gagal memuat lampiran (${res.status})`);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  authBlobUrlCache.set(src, objectUrl);
  return objectUrl;
}

export async function resolveImageUrlToDataUrl(src: string): Promise<string> {
  if (!src) return '';
  if (!isServerUploadUrl(src)) return src;
  const existing = authDataUrlCache.get(src);
  if (existing) return existing;
  const res = await fetch(src, { headers: getAuthHeaders() });
  if (!res.ok) {
    throw new Error(`Gagal memuat gambar (${res.status})`);
  }
  const blob = await res.blob();
  const dataUrl = await readFileAsDataUrl(blob);
  authDataUrlCache.set(src, dataUrl);
  return dataUrl;
}

export async function processReceiptFileUpload(
  file: File,
  uploadedBy: string,
  note?: string
): Promise<PurchaseReceiptAttachment> {
  const mime = file.type.toLowerCase();
  const isImage = ALLOWED_IMAGE_TYPES.has(mime);
  const isPdf = mime === ALLOWED_PDF_TYPE;

  if (!isImage && !isPdf) {
    throw new Error('Format file harus JPG, PNG, WebP, atau PDF.');
  }

  if (isPdf && file.size > MAX_PDF_BYTES) {
    throw new Error('Ukuran PDF maksimal 2.5 MB.');
  }
  if (isImage && file.size > MAX_RAW_IMAGE_BYTES) {
    throw new Error('Ukuran gambar maksimal 8 MB.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  let finalDataUrl = rawDataUrl;
  let finalMime = mime;
  let finalSize = file.size;

  if (isImage) {
    const compressed = await compressImageDataUrl(rawDataUrl, mime);
    finalDataUrl = compressed.dataUrl;
    finalMime = compressed.mimeType;
    finalSize = compressed.sizeBytes;
  }

  const safeName = file.name.replace(/[^\w.\-\s()]/g, '_').slice(0, 120) || 'bukti-pembelian';

  let storedUrl = finalDataUrl;
  let storageFileId: string | undefined;
  try {
    const uploaded = await uploadAttachmentDataUrl(finalDataUrl, safeName, 'pr_receipt');
    storedUrl = uploaded.url;
    storageFileId = uploaded.id;
    finalMime = uploaded.mimeType;
    finalSize = uploaded.sizeBytes || finalSize;
    authDataUrlCache.set(storedUrl, finalDataUrl);
  } catch {
    // Fallback to inline dataUrl if server storage is unreachable; server PUT /api/vault will also offload it when saved
  }

  return {
    id: `prc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    fileName: safeName,
    mimeType: finalMime,
    sizeBytes: finalSize,
    dataUrl: storedUrl,
    storageFileId,
    uploadedAt: new Date().toISOString(),
    uploadedBy,
    note: note?.trim() || '',
  };
}

export async function downloadDataUrlAttachment(att: PurchaseReceiptAttachment): Promise<void> {
  if (!att.dataUrl) return;
  if (att.dataUrl.startsWith('data:')) {
    const link = document.createElement('a');
    link.href = att.dataUrl;
    link.download = att.fileName || 'bukti-pembelian';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }
  if (isServerUploadUrl(att.dataUrl)) {
    const blobUrl = await resolveAuthAssetBlobUrl(att.dataUrl);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = att.fileName || 'bukti-pembelian';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}
