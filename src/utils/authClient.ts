import type {
  AuditActionType,
  AuditLogEntry,
  AuditModuleType,
  AuthUser,
  UserRole,
} from '../types/auth';

// Session Bearer token lives strictly in JS memory (never persisted to browser storage).
// HttpOnly cookie handles refresh persistence in LOCKED state until unlocked with PIN.
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'AIVA-SKT');
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(url, {
    ...options,
    credentials: 'include',
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as T & {
    error?: string;
    code?: string;
    forceLogout?: boolean;
    remainingAttempts?: number;
  };
  if (!res.ok) {
    const err = new Error(data.error || `Permintaan gagal (${res.status})`) as Error & {
      status?: number;
      code?: string;
      forceLogout?: boolean;
      remainingAttempts?: number;
    };
    err.status = res.status;
    err.code = data.code;
    err.forceLogout = data.forceLogout;
    err.remainingAttempts = data.remainingAttempts;
    throw err;
  }
  return data;
}

export async function fetchAuthStatus(): Promise<{
  initialized: boolean;
  adminPasscodeConfigured: boolean;
}> {
  return apiFetch('/api/auth/status');
}

export async function restoreSessionOnBoot(): Promise<{
  authenticated: boolean;
  locked?: boolean;
  token?: string;
  user?: AuthUser;
  remainingAttempts?: number;
}> {
  try {
    const res = await apiFetch<{
      authenticated: boolean;
      locked?: boolean;
      token?: string;
      user?: AuthUser;
      remainingAttempts?: number;
    }>('/api/auth/session');
    if (res.authenticated && !res.locked && res.token) {
      setAuthToken(res.token);
    } else {
      setAuthToken(null);
    }
    return res;
  } catch {
    setAuthToken(null);
    return { authenticated: false };
  }
}

export async function lockCurrentSession(): Promise<void> {
  try {
    await apiFetch('/api/auth/lock', { method: 'POST' });
  } catch {
    // Even on transient network error, clear unlocked in-memory token locally
  } finally {
    setAuthToken(null);
  }
}

export async function setupUserPin(payload: {
  currentPin?: string;
  newPin: string;
  idleTimeoutMinutes?: number;
}): Promise<{ ok: boolean; user: AuthUser; token: string }> {
  const res = await apiFetch<{ ok: boolean; user: AuthUser; token: string }>('/api/auth/pin/setup', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (res.token) setAuthToken(res.token);
  return res;
}

export async function updateIdleTimeoutPreference(idleTimeoutMinutes: number): Promise<{
  ok: boolean;
  user: AuthUser;
}> {
  return apiFetch('/api/auth/pin/preferences', {
    method: 'POST',
    body: JSON.stringify({ idleTimeoutMinutes }),
  });
}

export async function unlockSessionWithPin(pin: string): Promise<{
  ok: boolean;
  token: string;
  user: AuthUser;
  locked: boolean;
}> {
  const res = await apiFetch<{
    ok: boolean;
    token: string;
    user: AuthUser;
    locked: boolean;
  }>('/api/auth/pin/unlock', {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });
  setAuthToken(res.token);
  return res;
}

export async function bootstrapAdminAccount(payload: {
  name: string;
  email: string;
  password: string;
  adminPasscode?: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/bootstrap', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(res.token);
  return res;
}

export async function loginWithPassword(payload: {
  email: string;
  password: string;
}): Promise<{
  token?: string;
  user?: AuthUser;
  requiresTwoFactor?: boolean;
  challengeToken?: string;
  challengeUser?: { name: string; email: string; role: UserRole };
}> {
  const res = await apiFetch<{
    token?: string;
    user?: AuthUser;
    requiresTwoFactor?: boolean;
    challengeToken?: string;
    challengeUser?: { name: string; email: string; role: UserRole };
  }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (res.token && !res.requiresTwoFactor) {
    setAuthToken(res.token);
  }
  return res;
}

export async function verifyTwoFactorLogin(payload: {
  challengeToken: string;
  code: string;
}): Promise<{
  token: string;
  user: AuthUser;
  usedRecoveryCode?: boolean;
  remainingRecoveryCodes?: number;
}> {
  const res = await apiFetch<{
    token: string;
    user: AuthUser;
    usedRecoveryCode?: boolean;
    remainingRecoveryCodes?: number;
  }>('/api/auth/login/2fa', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(res.token);
  return res;
}

export async function setupTwoFactor(): Promise<{
  secret: string;
  qrDataUrl: string;
  issuer: string;
}> {
  return apiFetch('/api/auth/2fa/setup', { method: 'POST' });
}

export async function enableTwoFactor(code: string): Promise<{
  ok: boolean;
  user: AuthUser;
  recoveryCodes: string[];
}> {
  return apiFetch('/api/auth/2fa/verify-enable', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export async function disableTwoFactor(payload: {
  currentPassword: string;
  code: string;
}): Promise<{ ok: boolean; user: AuthUser }> {
  return apiFetch('/api/auth/2fa/disable', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function regenerateTwoFactorRecoveryCodes(payload: {
  currentPassword: string;
  code: string;
}): Promise<{ ok: boolean; user: AuthUser; recoveryCodes: string[] }> {
  return apiFetch('/api/auth/2fa/recovery-codes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchActiveSessions(): Promise<
  Array<{
    id: string;
    deviceLabel: string;
    ipAddress: string;
    createdAt: string;
    lastSeenAt: string;
    expiresAt: string;
    isCurrent: boolean;
  }>
> {
  const res = await apiFetch<{
    sessions: Array<{
      id: string;
      deviceLabel: string;
      ipAddress: string;
      createdAt: string;
      lastSeenAt: string;
      expiresAt: string;
      isCurrent: boolean;
    }>;
  }>('/api/auth/sessions');
  return res.sessions;
}

export async function revokeSessionById(sessionId: string): Promise<{
  ok: boolean;
  revokedCurrent: boolean;
}> {
  const res = await apiFetch<{ ok: boolean; revokedCurrent: boolean }>(
    `/api/auth/sessions/${encodeURIComponent(sessionId)}`,
    { method: 'DELETE' }
  );
  if (res.revokedCurrent) {
    setAuthToken(null);
  }
  return res;
}

export async function revokeOtherSessions(): Promise<{
  ok: boolean;
  revokedCount: number;
}> {
  return apiFetch('/api/auth/sessions/revoke-others', { method: 'POST' });
}

export async function revokeAllSessions(): Promise<{
  ok: boolean;
  revokedCount: number;
}> {
  const res = await apiFetch<{ ok: boolean; revokedCount: number }>(
    '/api/auth/sessions/revoke-all',
    { method: 'POST' }
  );
  setAuthToken(null);
  return res;
}

export async function logoutSession(): Promise<void> {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' });
  } catch {
    // ignore errors when clearing session
  } finally {
    setAuthToken(null);
  }
}

export async function changeOwnPassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(res.token);
  return res;
}

export async function fetchUsers(): Promise<AuthUser[]> {
  const res = await apiFetch<{ users: AuthUser[] }>('/api/users');
  return res.users;
}

export async function createUserAccount(payload: {
  name: string;
  email: string;
  role: UserRole;
  companyId: string | null;
  companyName: string | null;
  password: string;
  isActive: boolean;
}): Promise<AuthUser> {
  const res = await apiFetch<{ user: AuthUser }>('/api/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.user;
}

export async function updateUserAccount(
  id: string,
  payload: {
    name?: string;
    role?: UserRole;
    companyId?: string | null;
    companyName?: string | null;
    isActive?: boolean;
    newPassword?: string;
  }
): Promise<AuthUser> {
  const res = await apiFetch<{ user: AuthUser }>(`/api/users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.user;
}

export async function deleteUserAccount(id: string): Promise<void> {
  await apiFetch(`/api/users/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function fetchAuditLogs(limit = 300): Promise<AuditLogEntry[]> {
  const res = await apiFetch<{ logs: AuditLogEntry[] }>(`/api/audit?limit=${limit}`);
  return res.logs;
}

export async function postAuditEvent(payload: {
  action: AuditActionType;
  module: AuditModuleType;
  targetLabel: string;
  detail: string;
  companyId?: string | null;
}): Promise<void> {
  if (!inMemoryToken) return;
  try {
    await apiFetch('/api/audit', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch {
    // Non-blocking operational audit submission
  }
}

export interface PublicClientRegistrationRecord {
  id: string;
  registrationNumber: string;
  customerType: 'Perusahaan' | 'Individu';
  entityName: string;
  industryOrSector: string;
  picName: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  serviceInterest: string;
  notes: string;
  status: 'Baru' | 'Sedang Diproses' | 'Selesai Dihubungi';
  submittedAt: string;
  updatedAt: string;
}

export async function submitPublicClientRegistration(payload: {
  customerType: 'Perusahaan' | 'Individu';
  entityName: string;
  industryOrSector: string;
  picName: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  serviceInterest: string;
  notes: string;
}): Promise<{
  registrationNumber: string;
  customerType: 'Perusahaan' | 'Individu';
  entityName: string;
  submittedAt: string;
}> {
  const res = await apiFetch<{
    registration: {
      registrationNumber: string;
      customerType: 'Perusahaan' | 'Individu';
      entityName: string;
      submittedAt: string;
    };
  }>('/api/public/register-client', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.registration;
}

export async function fetchPublicRegistrations(): Promise<PublicClientRegistrationRecord[]> {
  const res = await apiFetch<{ registrations: PublicClientRegistrationRecord[] }>(
    '/api/public/registrations'
  );
  return res.registrations;
}

export async function updatePublicRegistrationStatus(
  id: string,
  status: 'Baru' | 'Sedang Diproses' | 'Selesai Dihubungi'
): Promise<PublicClientRegistrationRecord> {
  const res = await apiFetch<{ registration: PublicClientRegistrationRecord }>(
    `/api/public/registrations/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }
  );
  return res.registration;
}

export async function fetchRemoteVault<T = Record<string, unknown>>(): Promise<{
  exists: boolean;
  vault: T | null;
}> {
  return apiFetch('/api/vault');
}

export async function saveRemoteVault(vault: unknown): Promise<{ ok: boolean; updatedAt: string }> {
  return apiFetch('/api/vault', {
    method: 'PUT',
    body: JSON.stringify({ vault }),
  });
}

export async function submitClientVaultAction<T = Record<string, unknown>>(
  payload: Record<string, unknown>
): Promise<{ ok: boolean; vault: T }> {
  return apiFetch('/api/vault/client-action', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface MigrationScanResult {
  hasVaultFile: boolean;
  hasAuthFile: boolean;
  totalBytes: number;
  oversizedCount: number;
  inlineBase64Count: number;
  encryptionKeyConfigured: boolean;
  counts: Record<string, number>;
}

export async function scanJsonMigrationSource(): Promise<MigrationScanResult> {
  return apiFetch('/api/migration/scan');
}

export async function fetchJsonMigrationSource(): Promise<{
  users: AuthUser[];
  auditLogs: AuditLogEntry[];
  vault: Record<string, unknown> | null;
}> {
  return apiFetch('/api/migration/source');
}

export async function downloadPreMigrationArchive(): Promise<void> {
  const headers = new Headers({ 'X-Requested-With': 'AIVA-SKT' });
  if (inMemoryToken) headers.set('Authorization', `Bearer ${inMemoryToken}`);
  const res = await fetch('/api/migration/export', { credentials: 'include', headers });
  if (!res.ok) throw new Error('Gagal mengunduh cadangan pra-migrasi.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `aiva-skt-pre-migration-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export interface VerifiedDocumentRecord {
  documentType: string;
  docNumber: string;
  title: string;
  companyName: string;
  status: string;
  issuedDate: string;
  signers: {
    slot: string;
    signerName: string;
    signerRole: string;
    signedAt: string;
    method: string;
    verificationCode: string;
  }[];
}

export async function verifyDocumentByNumber(
  docNumber: string
): Promise<{ found: boolean; document: VerifiedDocumentRecord }> {
  return apiFetch(`/api/verify-doc/${encodeURIComponent(docNumber.trim())}`);
}
