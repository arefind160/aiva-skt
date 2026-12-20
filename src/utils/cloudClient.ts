import type {
  CloudFileRecord,
  CloudFolder,
  CloudItemsResponse,
  CloudVisibility,
} from '../types/cloud';
import { getAuthToken } from './authClient';

async function cloudFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'AIVA-SKT');
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getAuthToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(url, {
    ...options,
    credentials: 'include',
    headers,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (${res.status})`);
  }
  return data;
}

export function fetchCloudItems(): Promise<CloudItemsResponse> {
  return cloudFetch<CloudItemsResponse>('/api/cloud/items');
}

export function createCloudFolder(payload: {
  name: string;
  parentId: string | null;
  visibility?: CloudVisibility;
  companyId?: string | null;
}): Promise<{ folder: CloudFolder }> {
  return cloudFetch('/api/cloud/folders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateCloudFolder(
  id: string,
  payload: {
    name?: string;
    parentId?: string | null;
    visibility?: CloudVisibility;
    companyId?: string | null;
  }
): Promise<{ folder: CloudFolder }> {
  return cloudFetch(`/api/cloud/folders/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteCloudFolder(id: string): Promise<{ ok: boolean; id: string }> {
  return cloudFetch(`/api/cloud/folders/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas lokal.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadCloudFile(payload: {
  file: File;
  folderId: string | null;
  visibility: CloudVisibility;
  companyId: string | null;
  description?: string;
  tags?: string[];
}): Promise<{ file: CloudFileRecord }> {
  const base64 = await fileToBase64(payload.file);
  return cloudFetch('/api/cloud/upload', {
    method: 'POST',
    body: JSON.stringify({
      fileName: payload.file.name,
      mimeType: payload.file.type || 'application/octet-stream',
      dataBase64: base64,
      folderId: payload.folderId,
      visibility: payload.visibility,
      companyId: payload.companyId,
      description: payload.description ?? '',
      tags: payload.tags ?? [],
    }),
  });
}

export function updateCloudFile(
  id: string,
  payload: {
    originalName?: string;
    folderId?: string | null;
    starred?: boolean;
    description?: string;
    tags?: string[];
    visibility?: CloudVisibility;
    companyId?: string | null;
  }
): Promise<{ file: CloudFileRecord }> {
  return cloudFetch(`/api/cloud/files/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteCloudFile(
  id: string,
  permanent = false
): Promise<{ ok: boolean; id: string; permanent: boolean }> {
  return cloudFetch(
    `/api/cloud/files/${encodeURIComponent(id)}${permanent ? '?permanent=1' : ''}`,
    { method: 'DELETE' }
  );
}

export function restoreCloudFile(id: string): Promise<{ file: CloudFileRecord }> {
  return cloudFetch(`/api/cloud/files/${encodeURIComponent(id)}/restore`, {
    method: 'POST',
  });
}

export async function fetchCloudFileBlob(id: string, download = false): Promise<Blob> {
  const headers = new Headers({ 'X-Requested-With': 'AIVA-SKT' });
  const token = getAuthToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(
    `/api/cloud/files/${encodeURIComponent(id)}/content${download ? '?download=1' : ''}`,
    { credentials: 'include', headers }
  );
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Gagal mengambil berkas dari server.');
  }
  return res.blob();
}

export async function downloadEncryptedCloudBackup(adminPassword: string): Promise<{
  fileName: string;
  fileCount: number;
  sha256Manifest: string;
}> {
  const headers = new Headers({
    'X-Requested-With': 'AIVA-SKT',
    'Content-Type': 'application/json',
  });
  const token = getAuthToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch('/api/cloud/backup', {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify({ adminPassword }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Gagal membuat cadangan terenkripsi.');
  }
  const fileCount = Number(res.headers.get('X-Backup-File-Count') || '0');
  const sha256Manifest = res.headers.get('X-Backup-Manifest-Sha256') || '';
  const fileName = `aiva-skt-cloud-backup-${new Date().toISOString().slice(0, 10)}.aivabak.json`;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { fileName, fileCount, sha256Manifest };
}
