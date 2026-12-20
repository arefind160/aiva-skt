import { getAuthToken } from './authClient';

export interface EncryptedEnvelope {
  alg: 'aes-256-gcm';
  kv: 'v1';
  iv: string;
  tag: string;
  ct: string;
}

export function isEncryptedEnvelope(val: unknown): val is EncryptedEnvelope {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const o = val as Record<string, unknown>;
  return (
    o.alg === 'aes-256-gcm' &&
    typeof o.iv === 'string' &&
    typeof o.tag === 'string' &&
    typeof o.ct === 'string'
  );
}

async function cryptoPost<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'AIVA-SKT',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Gagal memproses enkripsi (${res.status})`);
  }
  return data;
}

export async function fetchCryptoStatus(): Promise<{
  configured: boolean;
  algorithm: string;
  keyVersion: string;
}> {
  const token = getAuthToken();
  const headers: Record<string, string> = { 'X-Requested-With': 'AIVA-SKT' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch('/api/crypto/status', {
    credentials: 'include',
    headers,
  });
  if (!res.ok) {
    return { configured: false, algorithm: 'aes-256-gcm', keyVersion: 'v1' };
  }
  return (await res.json()) as {
    configured: boolean;
    algorithm: string;
    keyVersion: string;
  };
}

export async function encryptBatch(
  purpose: 'credential' | 'pii',
  items: { key: string; value: string }[]
): Promise<Record<string, EncryptedEnvelope>> {
  const nonEmpty = items.filter((it) => it.value !== '');
  if (nonEmpty.length === 0) return {};
  const chunks: { key: string; value: string }[][] = [];
  for (let i = 0; i < nonEmpty.length; i += 150) {
    chunks.push(nonEmpty.slice(i, i + 150));
  }
  const merged: Record<string, EncryptedEnvelope> = {};
  for (const chunk of chunks) {
    const res = await cryptoPost<{ results: Record<string, EncryptedEnvelope> }>(
      '/api/crypto/encrypt',
      { purpose, items: chunk }
    );
    Object.assign(merged, res.results);
  }
  return merged;
}

export async function decryptBatch(
  purpose: 'credential' | 'pii',
  items: { key: string; envelope: EncryptedEnvelope }[],
  ownerUserId?: string
): Promise<Record<string, string>> {
  if (items.length === 0) return {};
  const chunks: { key: string; envelope: EncryptedEnvelope }[][] = [];
  for (let i = 0; i < items.length; i += 150) {
    chunks.push(items.slice(i, i + 150));
  }
  const merged: Record<string, string> = {};
  for (const chunk of chunks) {
    const res = await cryptoPost<{ results: Record<string, string> }>(
      '/api/crypto/decrypt',
      { purpose, items: chunk, ownerUserId }
    );
    Object.assign(merged, res.results);
  }
  return merged;
}
