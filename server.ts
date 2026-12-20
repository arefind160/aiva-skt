import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import QRCode from 'qrcode';
import {
  type AuthStorePgPayload,
  type BackupHistoryRecord,
  checkPostgresHealth,
  closePgPool,
  initPostgresSchema,
  isPostgresConfigured,
  listBackupHistoryPg,
  loadAuthStoreFromPg,
  loadCloudMetaFromPg,
  loadUploadsMetaFromPg,
  loadVaultFromPg,
  migrateJsonSnapshotToPostgres,
  recordBackupHistoryPg,
  syncAuthStoreToPg,
  syncCloudMetaToPg,
  syncUploadsMetaToPg,
  syncVaultToPg,
} from './server/db/postgres.ts';
import {
  buildOtpAuthUri,
  formatUserAgentLabel,
  generateBase32Secret,
  generateRecoveryCodes,
  normalizeRecoveryCode,
  verifyTotpCode,
} from './server/security/totp.ts';

type UserRole =
  | 'admin'
  | 'staff_admin'
  | 'technician'
  | 'finance'
  | 'hr'
  | 'employee'
  | 'client'
  | 'client_finance';

interface StoredUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  companyId: string | null;
  companyName: string | null;
  isActive: boolean;
  mustChangePassword?: boolean;
  salt: string;
  passwordHash: string;
  pinSalt?: string;
  pinHash?: string;
  idleTimeoutMinutes?: number;
  pinFailedAttempts?: number;
  totpEnabled?: boolean;
  totpSecretEnc?: EncryptedEnvelope;
  totpPendingSecretEnc?: EncryptedEnvelope;
  totpRecoveryCodes?: Array<{ salt: string; hash: string; usedAt: string | null }>;
  totpFailedAttempts?: number;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

interface StoredSession {
  id: string;
  userId: string;
  deviceLabel: string;
  ipAddress: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  revokedAt?: string | null;
}

interface AuditLogRecord {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorEmail: string;
  actorRole: UserRole | 'system';
  actorCompanyId: string | null;
  action: string;
  module: string;
  targetLabel: string;
  detail: string;
  companyId: string | null;
}

interface PublicClientRegistration {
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

interface AuthStoreData {
  users: StoredUser[];
  auditLogs: AuditLogRecord[];
  publicRegistrations: PublicClientRegistration[];
  sessions: StoredSession[];
  loginRateLimits: Record<string, number[]>;
}

interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
  authSessionId?: string;
}

const VALID_ROLES = new Set<UserRole>([
  'admin',
  'staff_admin',
  'technician',
  'finance',
  'hr',
  'employee',
  'client',
  'client_finance',
]);
const isClientRole = (role: UserRole): boolean => role === 'client' || role === 'client_finance';
const VALID_AUDIT_ACTIONS = new Set([
  'LOGIN',
  'LOGIN_FAILED',
  'LOGOUT',
  'BOOTSTRAP_ADMIN',
  'CREATE',
  'UPDATE',
  'DELETE',
  'ROLE_CHANGE',
  'PASSWORD_RESET',
  'APPROVE',
  'EXPORT',
]);
const VALID_AUDIT_MODULES = new Set([
  'Autentikasi',
  'Pengguna & Akses',
  'Aset & Remote',
  'Perusahaan Klien',
  'Inventory & Stok',
  'Helpdesk & SLA',
  'Operasional & Report',
  'Serah Terima Unit',
  'Finance & BOP',
  'Invoice & Quotation',
  'Master Katalog SKU',
  'Purchase Request',
  'HRIS & Absensi',
  'Arena Misi KPI',
  'Managed Service SKT',
  'Layanan Pihak Ketiga',
  'TTD Digital & Dokumen',
  'Cloud Dokumen',
  'Sistem',
]);

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'vaultaset_auth.json');
const VAULT_PATH = path.resolve(DATA_DIR, 'vaultaset_vault.json');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const UPLOADS_META_PATH = path.resolve(DATA_DIR, 'uploads_meta.json');
const CLOUD_FILES_DIR = path.resolve(DATA_DIR, 'cloud_files');
const CLOUD_META_PATH = path.resolve(DATA_DIR, 'cloud_files_meta.json');
const BACKUP_HISTORY_PATH = path.resolve(DATA_DIR, 'backup_history.json');
if (
  !STORE_PATH.startsWith(DATA_DIR + path.sep) ||
  !VAULT_PATH.startsWith(DATA_DIR + path.sep) ||
  !UPLOADS_DIR.startsWith(DATA_DIR + path.sep) ||
  !UPLOADS_META_PATH.startsWith(DATA_DIR + path.sep) ||
  !CLOUD_FILES_DIR.startsWith(DATA_DIR + path.sep) ||
  !CLOUD_META_PATH.startsWith(DATA_DIR + path.sep) ||
  !BACKUP_HISTORY_PATH.startsWith(DATA_DIR + path.sep)
) {
  throw new Error('Invalid store path configuration.');
}

interface UploadFileMeta {
  id: string;
  fileName: string;
  mimeType: string;
  ext: string;
  sizeBytes: number;
  category: string;
  uploadedBy: string;
  uploadedAt: string;
}

const ALLOWED_UPLOAD_MIMES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const UPLOAD_ID_REGEX = /^[a-f0-9-]{8,64}$/i;
const INLINE_ATTACHMENT_DATA_URL_RE =
  /^data:(image\/(?:jpeg|jpg|png|webp)|application\/pdf);base64,([A-Za-z0-9+/=\s]+)$/i;

const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const ENV_AUTH_SECRET_RAW = process.env.AUTH_TOKEN_SECRET?.trim() ?? '';
if (IS_PRODUCTION && ENV_AUTH_SECRET_RAW.length < 16) {
  throw new Error(
    '[AIVA SKT] AUTH_TOKEN_SECRET wajib diatur di environment (minimal 16 karakter) pada mode production.'
  );
}
const TOKEN_SECRET: string =
  ENV_AUTH_SECRET_RAW.length >= 16
    ? ENV_AUTH_SECRET_RAW
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const SESSION_COOKIE_NAME = 'aiva_session';
const MAX_PIN_ATTEMPTS = 5;
const ALLOWED_IDLE_TIMEOUTS = new Set([5, 10, 15, 30]);
const LOGIN_RATE_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_RATE_MAX_FAILS = 10;
const loginFailuresByKey = new Map<string, number[]>();

const ENV_ENCRYPTION_KEY_RAW = process.env.VAULT_ENCRYPTION_KEY?.trim() ?? '';
const ENCRYPTION_KEY_CONFIGURED = ENV_ENCRYPTION_KEY_RAW.length >= 16;
if (IS_PRODUCTION && !ENCRYPTION_KEY_CONFIGURED) {
  throw new Error(
    '[AIVA SKT] VAULT_ENCRYPTION_KEY wajib diatur di environment (minimal 16 karakter) pada mode production.'
  );
}
const DERIVED_ENCRYPTION_KEY: Buffer = crypto.scryptSync(
  ENCRYPTION_KEY_CONFIGURED ? ENV_ENCRYPTION_KEY_RAW : TOKEN_SECRET,
  'aiva-skt-aes256gcm-v1',
  32
);

if (!ENCRYPTION_KEY_CONFIGURED) {
  console.warn(
    '[AIVA SKT] VAULT_ENCRYPTION_KEY belum diatur di environment. Menggunakan kunci sementara di memori; atur VAULT_ENCRYPTION_KEY di Settings -> Secrets sebelum menyimpan kredensial permanen di Firestore.'
  );
}

interface EncryptedEnvelope {
  alg: 'aes-256-gcm';
  kv: 'v1';
  iv: string;
  tag: string;
  ct: string;
}

function isEncryptedEnvelope(val: unknown): val is EncryptedEnvelope {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const o = val as Record<string, unknown>;
  return (
    o.alg === 'aes-256-gcm' &&
    typeof o.iv === 'string' &&
    typeof o.tag === 'string' &&
    typeof o.ct === 'string'
  );
}

function encryptSecretString(plain: string): EncryptedEnvelope {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', DERIVED_ENCRYPTION_KEY, iv);
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    alg: 'aes-256-gcm',
    kv: 'v1',
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ct: ct.toString('base64'),
  };
}

function decryptSecretEnvelope(env: EncryptedEnvelope): string {
  const iv = Buffer.from(env.iv, 'base64');
  const tag = Buffer.from(env.tag, 'base64');
  const ct = Buffer.from(env.ct, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', DERIVED_ENCRYPTION_KEY, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(ct), decipher.final()]);
  return plain.toString('utf8');
}

function hasValidMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  const norm = mimeType.toLowerCase() === 'image/jpg' ? 'image/jpeg' : mimeType.toLowerCase();
  if (norm === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (norm === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (norm === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (norm === 'application/pdf') {
    return buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  return false;
}

function isWeakPin(pin: string): boolean {
  if (!/^\d{6}$/.test(pin)) return true;
  if (/^(\d)\1{5}$/.test(pin)) return true;
  const weakList = new Set(['123456', '654321', '012345', '543210', '112233', '121212', '000111']);
  return weakList.has(pin);
}

function parseCookies(req: Request): Record<string, string> {
  const raw = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!raw) return out;
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    out[key] = decodeURIComponent(val);
  }
  return out;
}

function setSessionCookie(res: Response, token: string): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${Math.floor(TOKEN_TTL_MS / 1000)}`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0`
  );
}

function passesCsrfCheck(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return true;
  const customHeader = String(req.headers['x-requested-with'] ?? '').trim();
  if (customHeader === 'AIVA-SKT') return true;
  const origin = String(req.headers.origin ?? '').trim();
  const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '')
    .split(',')[0]
    .trim();
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function getClientIp(req: Request): string {
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) {
    return cfIp.split(',')[0].trim().slice(0, 64);
  }
  const forwarded = req.headers['x-real-ip'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 64);
  }
  return String(req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
}

function getLoginRateKey(req: Request, email: string): string {
  return `${getClientIp(req)}::${email}`;
}

function isLoginRateLimited(key: string): boolean {
  const now = Date.now();
  const store = readStore();
  const persisted = (store.loginRateLimits[key] ?? []).filter(
    (t) => typeof t === 'number' && now - t < LOGIN_RATE_WINDOW_MS
  );
  if (persisted.length !== (store.loginRateLimits[key] ?? []).length) {
    if (persisted.length > 0) store.loginRateLimits[key] = persisted;
    else delete store.loginRateLimits[key];
    writeStore(store);
  }
  loginFailuresByKey.set(key, persisted);
  return persisted.length >= LOGIN_RATE_MAX_FAILS;
}

function recordLoginFailure(key: string): void {
  const now = Date.now();
  const store = readStore();
  const history = (store.loginRateLimits[key] ?? []).filter(
    (t) => typeof t === 'number' && now - t < LOGIN_RATE_WINDOW_MS
  );
  history.push(now);
  store.loginRateLimits[key] = history;
  loginFailuresByKey.set(key, history);
  writeStore(store);
}

function clearLoginFailures(key: string): void {
  loginFailuresByKey.delete(key);
  const store = readStore();
  if (key in store.loginRateLimits) {
    delete store.loginRateLimits[key];
    writeStore(store);
  }
}

function ensureStoreFile(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: AuthStoreData = {
      users: [],
      auditLogs: [],
      publicRegistrations: [],
      sessions: [],
      loginRateLimits: {},
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
  }
}

type JsonRecord = Record<string, unknown>;

let pgRuntimeActive = false;
let authRuntimeCache: AuthStoreData | null = null;
let vaultRuntimeCache: JsonRecord | null = null;
let uploadsRuntimeCache: UploadFileMeta[] | null = null;
let cloudMetaRuntimeCache: { folders: unknown[]; files: unknown[] } | null = null;

const pgSyncQueues: Record<'auth' | 'vault' | 'uploads' | 'cloud', Promise<void>> = {
  auth: Promise.resolve(),
  vault: Promise.resolve(),
  uploads: Promise.resolve(),
  cloud: Promise.resolve(),
};

function enqueuePgSync(channel: keyof typeof pgSyncQueues, task: () => Promise<void>): void {
  pgSyncQueues[channel] = pgSyncQueues[channel]
    .then(() => task())
    .catch((err) => {
      console.error(
        `[AIVA SKT] Gagal sinkronisasi PostgreSQL (${channel}):`,
        err instanceof Error ? err.message : err
      );
    });
}

async function flushAllPgSyncs(): Promise<void> {
  await Promise.all(Object.values(pgSyncQueues));
}

function readStore(): AuthStoreData {
  if (pgRuntimeActive) {
    return structuredClone(
      authRuntimeCache ?? {
        users: [],
        auditLogs: [],
        publicRegistrations: [],
        sessions: [],
        loginRateLimits: {},
      }
    );
  }
  ensureStoreFile();
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AuthStoreData>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      publicRegistrations: Array.isArray(parsed.publicRegistrations)
        ? parsed.publicRegistrations
        : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      loginRateLimits:
        parsed.loginRateLimits && typeof parsed.loginRateLimits === 'object' && !Array.isArray(parsed.loginRateLimits)
          ? (parsed.loginRateLimits as Record<string, number[]>)
          : {},
    };
  } catch {
    return { users: [], auditLogs: [], publicRegistrations: [], sessions: [], loginRateLimits: {} };
  }
}

function writeStore(data: AuthStoreData): void {
  const now = Date.now();
  const liveSessions = (data.sessions ?? [])
    .filter((s) => {
      if (!s || !s.id || !s.userId) return false;
      const expMs = Date.parse(s.expiresAt);
      if (Number.isNaN(expMs) || expMs < now) return false;
      if (s.revokedAt) {
        const revMs = Date.parse(s.revokedAt);
        // Keep recently revoked entries briefly for auditing, prune after 24h
        return !Number.isNaN(revMs) && now - revMs < 24 * 60 * 60 * 1000;
      }
      return true;
    })
    .slice(0, 1000);

  const prunedRateLimits: Record<string, number[]> = {};
  for (const [k, list] of Object.entries(data.loginRateLimits ?? {})) {
    if (!Array.isArray(list)) continue;
    const active = list.filter((t) => typeof t === 'number' && now - t < LOGIN_RATE_WINDOW_MS);
    if (active.length > 0) prunedRateLimits[k] = active.slice(-25);
  }

  const trimmed: AuthStoreData = {
    users: data.users,
    auditLogs: data.auditLogs.slice(0, 2500),
    publicRegistrations: (data.publicRegistrations ?? []).slice(0, 500),
    sessions: liveSessions,
    loginRateLimits: prunedRateLimits,
  };

  if (pgRuntimeActive) {
    authRuntimeCache = structuredClone(trimmed);
    enqueuePgSync('auth', () => syncAuthStoreToPg(trimmed as unknown as AuthStorePgPayload));
    return;
  }

  ensureStoreFile();
  const tmpPath = path.resolve(DATA_DIR, `.vaultaset_auth.${process.pid}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp store path.');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(trimmed, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function readVaultFile(): JsonRecord | null {
  if (pgRuntimeActive) {
    return vaultRuntimeCache ? structuredClone(vaultRuntimeCache) : null;
  }
  ensureStoreFile();
  if (!fs.existsSync(VAULT_PATH)) return null;
  try {
    const raw = fs.readFileSync(VAULT_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as JsonRecord;
  } catch {
    return null;
  }
}

function writeVaultFile(vault: JsonRecord): void {
  if (pgRuntimeActive) {
    vaultRuntimeCache = structuredClone(vault);
    enqueuePgSync('vault', () => syncVaultToPg(vault, encryptSecretString));
    return;
  }
  ensureStoreFile();
  const tmpPath = path.resolve(DATA_DIR, `.vaultaset_vault.${process.pid}.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp vault path.');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(vault), 'utf8');
  fs.renameSync(tmpPath, VAULT_PATH);
}

function isValidImageDataUrl(val: unknown, maxBytes = 400_000): boolean {
  if (typeof val !== 'string') return false;
  if (val === '') return true;
  if (val.length > maxBytes) return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(val);
}

function ensureUploadsStore(): void {
  ensureStoreFile();
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_META_PATH)) {
    fs.writeFileSync(UPLOADS_META_PATH, '[]', 'utf8');
  }
}

function readUploadsMeta(): UploadFileMeta[] {
  if (pgRuntimeActive) {
    return structuredClone(uploadsRuntimeCache ?? []);
  }
  ensureUploadsStore();
  try {
    const raw = fs.readFileSync(UPLOADS_META_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UploadFileMeta[]) : [];
  } catch {
    return [];
  }
}

function writeUploadsMeta(list: UploadFileMeta[]): void {
  if (pgRuntimeActive) {
    uploadsRuntimeCache = structuredClone(list);
    enqueuePgSync('uploads', () =>
      syncUploadsMetaToPg(list as unknown as Record<string, unknown>[])
    );
    return;
  }
  ensureUploadsStore();
  const tmpPath = path.resolve(DATA_DIR, `.uploads_meta.${process.pid}.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp uploads meta path.');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(list, null, 2), 'utf8');
  fs.renameSync(tmpPath, UPLOADS_META_PATH);
}

function sanitizeDownloadFileName(raw: string, fallbackExt: string): string {
  const cleaned = String(raw || '')
    .replace(/[^\w.\-\s()]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  return cleaned || `lampiran${fallbackExt}`;
}

function saveBufferAsUploadFile(
  buffer: Buffer,
  rawMimeType: string,
  rawFileName: string,
  uploadedBy: string,
  category: string
): UploadFileMeta {
  const normalizedMime = rawMimeType.toLowerCase() === 'image/jpg' ? 'image/jpeg' : rawMimeType.toLowerCase();
  const ext = ALLOWED_UPLOAD_MIMES[normalizedMime];
  if (!ext) {
    throw new Error('Format file tidak didukung. Gunakan JPG, PNG, WebP, atau PDF.');
  }
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('Ukuran file melebihi batas maksimal 5 MB.');
  }
  ensureUploadsStore();
  const id = crypto.randomUUID();
  const filePath = path.resolve(UPLOADS_DIR, `${id}${ext}`);
  if (!filePath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid upload target path.');
  }
  fs.writeFileSync(filePath, buffer);
  const meta: UploadFileMeta = {
    id,
    fileName: sanitizeDownloadFileName(rawFileName, ext),
    mimeType: normalizedMime,
    ext,
    sizeBytes: buffer.length,
    category: cleanText(category, 40) || 'general',
    uploadedBy: cleanText(uploadedBy, 80) || 'system',
    uploadedAt: new Date().toISOString(),
  };
  const all = readUploadsMeta();
  all.unshift(meta);
  writeUploadsMeta(all);
  return meta;
}

function offloadSingleDataUrl(
  val: unknown,
  fileName: string,
  actorId: string,
  category: string,
  metaList: UploadFileMeta[]
): { url: string; id: string } | null {
  if (typeof val !== 'string') return null;
  const m = INLINE_ATTACHMENT_DATA_URL_RE.exec(val);
  if (!m) return null;
  const rawMime = m[1].toLowerCase();
  const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  const ext = ALLOWED_UPLOAD_MIMES[normalizedMime];
  if (!ext) return null;
  const buf = Buffer.from(m[2].replace(/\s+/g, ''), 'base64');
  if (buf.length === 0 || buf.length > MAX_UPLOAD_BYTES) return null;
  ensureUploadsStore();
  const id = crypto.randomUUID();
  const filePath = path.resolve(UPLOADS_DIR, `${id}${ext}`);
  if (!filePath.startsWith(UPLOADS_DIR + path.sep)) return null;
  fs.writeFileSync(filePath, buf);
  metaList.unshift({
    id,
    fileName: sanitizeDownloadFileName(fileName, ext),
    mimeType: normalizedMime,
    ext,
    sizeBytes: buf.length,
    category,
    uploadedBy: actorId,
    uploadedAt: new Date().toISOString(),
  });
  return { url: `/api/uploads/${id}`, id };
}

function offloadInlineAttachments(vault: JsonRecord, actorId: string): { changed: boolean; offloadedCount: number } {
  let offloadedCount = 0;
  const metaList = readUploadsMeta();

  const processArray = (arrKey: string, nestedKey: string, category: string, nameKey: string) => {
    const items = vault[arrKey];
    if (!Array.isArray(items)) return;
    for (const item of items) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const rec = item as JsonRecord;
      const nested = rec[nestedKey];
      if (!Array.isArray(nested)) continue;
      for (const att of nested) {
        if (!att || typeof att !== 'object' || Array.isArray(att)) continue;
        const attRec = att as JsonRecord;
        const rawUrl = attRec.dataUrl;
        if (typeof rawUrl === 'string' && rawUrl.startsWith('data:')) {
          const fname = typeof attRec[nameKey] === 'string' && attRec[nameKey] ? String(attRec[nameKey]) : `${category}-attachment`;
          const off = offloadSingleDataUrl(rawUrl, fname, actorId, category, metaList);
          if (off) {
            attRec.dataUrl = off.url;
            attRec.storageFileId = off.id;
            offloadedCount++;
          }
        }
      }
    }
  };

  processArray('purchaseRequests', 'receiptAttachments', 'pr_receipt', 'fileName');
  processArray('serviceReports', 'photos', 'service_report_photo', 'caption');
  processArray('deviceHandovers', 'photos', 'handover_photo', 'caption');

  if (offloadedCount > 0) {
    writeUploadsMeta(metaList);
  }
  return { changed: offloadedCount > 0, offloadedCount };
}

function clientCanAccessUploadId(vault: JsonRecord, actor: StoredUser, fileId: string): boolean {
  const scoped = sanitizeClientVaultScope(vault, actor);
  const targetUrl = `/api/uploads/${fileId}`;
  const checkNested = (arrKey: string, nestedKey: string): boolean => {
    const items = scoped[arrKey];
    if (!Array.isArray(items)) return false;
    for (const item of items) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const nested = (item as JsonRecord)[nestedKey];
      if (!Array.isArray(nested)) continue;
      for (const att of nested) {
        if (!att || typeof att !== 'object' || Array.isArray(att)) continue;
        const rec = att as JsonRecord;
        if (rec.storageFileId === fileId || rec.dataUrl === targetUrl) return true;
      }
    }
    return false;
  };
  return (
    checkNested('serviceReports', 'photos') ||
    checkNested('deviceHandovers', 'photos') ||
    checkNested('purchaseRequests', 'receiptAttachments')
  );
}

function sanitizeClientVaultScope(vault: JsonRecord, actor: StoredUser): JsonRecord {
  const companyId = actor.companyId ?? '';
  const arr = (key: string): JsonRecord[] =>
    Array.isArray(vault[key]) ? (vault[key] as JsonRecord[]) : [];
  const matchCompany = (items: JsonRecord[]) =>
    items.filter((item) => item && item.companyId === companyId);

  const companies = arr('companies').filter((c) => c && c.id === companyId);
  const rawEntries = matchCompany(arr('entries'));
  const entries =
    actor.role === 'client_finance'
      ? []
      : rawEntries.map((entry) =>
          entry.category === 'credential' || entry.category === 'session'
            ? { ...entry, password: '', privateKeyOrToken: '', mfaNote: '' }
            : entry
        );

  return {
    version: vault.version ?? 18,
    companies,
    clientBranches: matchCompany(arr('clientBranches')),
    clientContacts: matchCompany(arr('clientContacts')),
    suppliers: [],
    scopes: matchCompany(arr('scopes')),
    folders: Array.isArray(vault.folders) ? vault.folders : [],
    entries,
    spareParts: [],
    partInboundLogs: [],
    partReplacementLogs: [],
    stockOpnames: [],
    maintenanceRecords: matchCompany(arr('maintenanceRecords')),
    serviceProjects: matchCompany(arr('serviceProjects')),
    serviceReports: matchCompany(arr('serviceReports')),
    deviceHandovers: matchCompany(arr('deviceHandovers')),
    financeTransactions: [],
    financeAccounts: [],
    financeTransfers: [],
    supplierPayables: [],
    invoicePaymentConfirmations: matchCompany(arr('invoicePaymentConfirmations')),
    clientInvoices: matchCompany(arr('clientInvoices')),
    clientQuotations: matchCompany(arr('clientQuotations')),
    purchaseRequests: [],
    productCatalog: [],
    employeeProfiles: [],
    attendanceRecords: [],
    leaveRequests: [],
    hrShiftSettings: vault.hrShiftSettings ?? null,
    attendanceCorrections: [],
    overtimeRequests: [],
    employeeContracts: [],
    payrollSlips: [],
    hrAnnouncements: [],
    kpiQuestConfig: null,
    kpiPointTransactions: [],
    kpiCashbackClaims: [],
    vendorContracts: matchCompany(arr('vendorContracts')),
    managedServiceContracts: matchCompany(arr('managedServiceContracts')),
    thirdPartyPartners: [],
    thirdPartyWorkOrders: [],
    userSignatures: [],
    companySignatureConfig: vault.companySignatureConfig ?? null,
    helpdeskTickets: matchCompany(arr('helpdeskTickets')),
    knowledgeArticles: Array.isArray(vault.knowledgeArticles) ? vault.knowledgeArticles : [],
    updatedAt: vault.updatedAt ?? new Date().toISOString(),
  };
}

function sanitizeUser(user: StoredUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    companyId: user.companyId,
    companyName: user.companyName,
    isActive: user.isActive,
    mustChangePassword: Boolean(user.mustChangePassword),
    hasPin: Boolean(user.pinHash && user.pinSalt),
    idleTimeoutMinutes:
      typeof user.idleTimeoutMinutes === 'number' && ALLOWED_IDLE_TIMEOUTS.has(user.idleTimeoutMinutes)
        ? user.idleTimeoutMinutes
        : 10,
    totpEnabled: Boolean(user.totpEnabled && user.totpSecretEnc),
    totpRecoveryCodesRemaining: (user.totpRecoveryCodes ?? []).filter((c) => !c.usedAt).length,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    lastLoginAt: user.lastLoginAt,
  };
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function verifyAdminPasscode(provided: string): boolean {
  const configured = process.env.ADMIN_PASSCODE?.trim() ?? '';
  if (!configured) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(configured, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function createUserSession(store: AuthStoreData, userId: string, req: Request): StoredSession {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const session: StoredSession = {
    id: `ses_${crypto.randomUUID()}`,
    userId,
    deviceLabel: formatUserAgentLabel(req.headers['user-agent']),
    ipAddress: getClientIp(req),
    createdAt: nowIso,
    lastSeenAt: nowIso,
    expiresAt: new Date(nowMs + TOKEN_TTL_MS).toISOString(),
    revokedAt: null,
  };
  store.sessions.unshift(session);
  // Cap active sessions per user to 20 most recent devices
  let kept = 0;
  for (const s of store.sessions) {
    if (s.userId === userId && !s.revokedAt) {
      kept += 1;
      if (kept > 20) s.revokedAt = nowIso;
    }
  }
  return session;
}

function revokeSessionByIdInStore(store: AuthStoreData, sessionId: string): boolean {
  const target = store.sessions.find((s) => s.id === sessionId && !s.revokedAt);
  if (!target) return false;
  target.revokedAt = new Date().toISOString();
  return true;
}

function revokeUserSessionsInStore(
  store: AuthStoreData,
  userId: string,
  exceptSessionId?: string
): number {
  const nowIso = new Date().toISOString();
  let count = 0;
  for (const s of store.sessions) {
    if (s.userId === userId && !s.revokedAt && s.id !== exceptSessionId) {
      s.revokedAt = nowIso;
      count += 1;
    }
  }
  return count;
}

function signToken(userId: string, locked = false, sessionId?: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      uid: userId,
      sid: sessionId || '',
      locked: Boolean(locked),
      purpose: 'session',
      iat: Date.now(),
      exp: Date.now() + TOKEN_TTL_MS,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): { uid: string; locked: boolean; sid: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      sid?: string;
      locked?: boolean;
      purpose?: string;
      exp?: number;
    };
    if (decoded.purpose && decoded.purpose !== 'session') return null;
    if (!decoded.uid || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    return {
      uid: decoded.uid,
      locked: Boolean(decoded.locked),
      sid: typeof decoded.sid === 'string' ? decoded.sid : '',
    };
  } catch {
    return null;
  }
}

function signTwoFactorChallenge(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      uid: userId,
      purpose: '2fa_challenge',
      iat: Date.now(),
      exp: Date.now() + 5 * 60 * 1000, // 5 minutes to enter 2FA code
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyTwoFactorChallenge(token: string): { uid: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      purpose?: string;
      exp?: number;
    };
    if (decoded.purpose !== '2fa_challenge') return null;
    if (!decoded.uid || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    return { uid: decoded.uid };
  } catch {
    return null;
  }
}

function hashRecoveryCodes(codes: string[]): Array<{ salt: string; hash: string; usedAt: string | null }> {
  return codes.map((c) => {
    const salt = crypto.randomBytes(16).toString('hex');
    return {
      salt,
      hash: hashPassword(normalizeRecoveryCode(c), salt),
      usedAt: null,
    };
  });
}

function verifyUserTotpOrRecovery(
  user: StoredUser,
  rawCode: string
): { valid: boolean; usedRecoveryCode: boolean; recoveryIdx: number } {
  const trimmed = rawCode.trim();
  if (!user.totpEnabled || !user.totpSecretEnc) {
    return { valid: false, usedRecoveryCode: false, recoveryIdx: -1 };
  }
  if (/^\d{6}$/.test(trimmed.replace(/\s+/g, ''))) {
    try {
      const secret = decryptSecretEnvelope(user.totpSecretEnc);
      if (verifyTotpCode(secret, trimmed)) {
        return { valid: true, usedRecoveryCode: false, recoveryIdx: -1 };
      }
    } catch {
      return { valid: false, usedRecoveryCode: false, recoveryIdx: -1 };
    }
  }
  const normalizedRec = normalizeRecoveryCode(trimmed);
  if (normalizedRec.length === 8 && Array.isArray(user.totpRecoveryCodes)) {
    for (let i = 0; i < user.totpRecoveryCodes.length; i += 1) {
      const rec = user.totpRecoveryCodes[i];
      if (!rec || rec.usedAt) continue;
      if (verifyPassword(normalizedRec, rec.salt, rec.hash)) {
        return { valid: true, usedRecoveryCode: true, recoveryIdx: i };
      }
    }
  }
  return { valid: false, usedRecoveryCode: false, recoveryIdx: -1 };
}

function normalizeEmail(email: unknown): string {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

function cleanText(val: unknown, maxLen = 200): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function appendAudit(
  store: AuthStoreData,
  actor: {
    id: string;
    name: string;
    email: string;
    role: UserRole | 'system';
    companyId: string | null;
  },
  entry: {
    action: string;
    module: string;
    targetLabel: string;
    detail: string;
    companyId?: string | null;
  }
): AuditLogRecord {
  const record: AuditLogRecord = {
    id: `aud_${crypto.randomUUID()}`,
    timestamp: new Date().toISOString(),
    actorId: actor.id,
    actorName: actor.name,
    actorEmail: actor.email,
    actorRole: actor.role,
    actorCompanyId: actor.companyId,
    action: entry.action,
    module: entry.module,
    targetLabel: entry.targetLabel.slice(0, 180),
    detail: entry.detail.slice(0, 400),
    companyId: entry.companyId ?? actor.companyId ?? null,
  };
  store.auditLogs.unshift(record);
  return record;
}

function extractRequestToken(req: Request): { token: string | null; fromCookie: boolean } {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const bearer = header.slice(7).trim();
    if (bearer) return { token: bearer, fromCookie: false };
  }
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE_NAME]) {
    return { token: cookies[SESSION_COOKIE_NAME], fromCookie: true };
  }
  return { token: null, fromCookie: false };
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const { token, fromCookie } = extractRequestToken(req);
  if (!token) {
    res.status(401).json({ error: 'Sesi tidak valid atau belum masuk.' });
    return;
  }
  if (fromCookie && !passesCsrfCheck(req)) {
    res.status(403).json({ error: 'Permintaan lintas sumber ditolak (CSRF guard).' });
    return;
  }
  const verified = verifyToken(token);
  if (!verified || !verified.sid) {
    res.status(401).json({ error: 'Sesi telah berakhir. Silakan masuk kembali.' });
    return;
  }
  const store = readStore();
  const session = store.sessions.find((s) => s.id === verified.sid && s.userId === verified.uid);
  if (!session || session.revokedAt || Date.parse(session.expiresAt) < Date.now()) {
    res.status(401).json({ error: 'Sesi telah dicabut atau berakhir. Silakan masuk kembali.' });
    return;
  }

  const user = store.users.find((u) => u.id === verified.uid);
  if (!user || !user.isActive) {
    res.status(403).json({ error: 'Akun tidak ditemukan atau sudah dinonaktifkan.' });
    return;
  }

  // Throttle lastSeenAt updates to once per minute per session
  const nowMs = Date.now();
  const lastSeenMs = Date.parse(session.lastSeenAt);
  if (Number.isNaN(lastSeenMs) || nowMs - lastSeenMs > 60 * 1000) {
    session.lastSeenAt = new Date(nowMs).toISOString();
    session.ipAddress = getClientIp(req);
    writeStore(store);
  }

  const lockAllowedPaths = new Set([
    '/api/auth/session',
    '/api/auth/logout',
    '/api/auth/lock',
    '/api/auth/pin/unlock',
  ]);
  if (verified.locked && !lockAllowedPaths.has(req.path)) {
    res.status(423).json({
      error: 'Sesi sedang terkunci. Masukkan PIN 6 digit Anda untuk melanjutkan.',
      code: 'SESSION_LOCKED',
    });
    return;
  }

  const passwordChangeAllowedPaths = new Set([
    '/api/auth/me',
    '/api/auth/session',
    '/api/auth/logout',
    '/api/auth/change-password',
  ]);
  if (user.mustChangePassword && !passwordChangeAllowedPaths.has(req.path)) {
    res.status(403).json({
      error: 'Anda wajib mengganti kata sandi sementara terlebih dahulu sebelum mengakses sistem.',
      code: 'PASSWORD_CHANGE_REQUIRED',
    });
    return;
  }
  req.authUser = user;
  req.authSessionId = verified.sid;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Akses ditolak. Khusus Administrator.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  const trustProxyRaw = Number(process.env.TRUST_PROXY);
  app.set(
    'trust proxy',
    Number.isFinite(trustProxyRaw) && trustProxyRaw >= 0 ? trustProxyRaw : 1
  );
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  const defaultJsonParser = express.json({ limit: '10mb' });
  const restoreJsonParser = express.json({ limit: '50mb' });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/api/backup/full-inspect' || req.path === '/api/backup/full-restore') {
      restoreJsonParser(req, res, next);
      return;
    }
    defaultJsonParser(req, res, next);
  });

  // Public auth status check
  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const store = readStore();
    const adminPasscodeConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
    res.json({
      initialized: store.users.length > 0,
      adminPasscodeConfigured,
    });
  });

  // Public customer registration endpoint (Perusahaan or Individu)
  app.post('/api/public/register-client', (req: Request, res: Response) => {
    const customerType =
      req.body?.customerType === 'Individu' ? 'Individu' : req.body?.customerType === 'Perusahaan' ? 'Perusahaan' : null;
    const entityName = cleanText(req.body?.entityName, 140);
    const industryOrSector = cleanText(req.body?.industryOrSector, 80);
    const rawPic = cleanText(req.body?.picName, 100);
    const picName = customerType === 'Individu' ? rawPic || entityName : rawPic;
    const email = normalizeEmail(req.body?.email);
    const phone = cleanText(req.body?.phone, 32).replace(/[^0-9+\-\s()]/g, '');
    const city = cleanText(req.body?.city, 80);
    const address = cleanText(req.body?.address, 240);
    const serviceInterest = cleanText(req.body?.serviceInterest, 100) || 'Managed IT & Layanan Perusahaan';
    const notes = cleanText(req.body?.notes, 500);

    if (!customerType) {
      res.status(400).json({ error: 'Pilih tipe pelanggan: Perusahaan atau Individu.' });
      return;
    }
    if (entityName.length < 2) {
      res.status(400).json({
        error:
          customerType === 'Perusahaan'
            ? 'Nama perusahaan minimal 2 karakter.'
            : 'Nama lengkap minimal 2 karakter.',
      });
      return;
    }
    if (customerType === 'Perusahaan' && picName.length < 2) {
      res.status(400).json({ error: 'Nama Penanggung Jawab (PIC) minimal 2 karakter.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Masukkan alamat email aktif yang valid.' });
      return;
    }
    if (phone.replace(/\D/g, '').length < 8) {
      res.status(400).json({ error: 'Masukkan nomor WhatsApp / telepon aktif minimal 8 digit.' });
      return;
    }

    const store = readStore();
    const recentDup = store.publicRegistrations.find(
      (r) =>
        r.email === email &&
        Date.now() - new Date(r.submittedAt).getTime() < 5 * 60 * 1000
    );
    if (recentDup) {
      res.status(429).json({
        error: `Pendaftaran dengan email tersebut baru saja diterima (${recentDup.registrationNumber}). Tim kami akan segera menghubungi Anda.`,
      });
      return;
    }

    const now = new Date().toISOString();
    const dateStamp = now.slice(0, 10).replace(/-/g, '');
    const randSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const registrationNumber = `REG-${dateStamp}-${randSuffix}`;

    const record: PublicClientRegistration = {
      id: `pubreg_${crypto.randomUUID()}`,
      registrationNumber,
      customerType,
      entityName,
      industryOrSector,
      picName,
      email,
      phone,
      city,
      address,
      serviceInterest,
      notes,
      status: 'Baru',
      submittedAt: now,
      updatedAt: now,
    };

    store.publicRegistrations.unshift(record);
    appendAudit(
      store,
      {
        id: 'public_portal',
        name: picName,
        email,
        role: 'system',
        companyId: null,
      },
      {
        action: 'CREATE',
        module: 'Perusahaan Klien',
        targetLabel: `${registrationNumber} · ${entityName}`,
        detail: `Pendaftaran pelanggan baru (${customerType}) dikirim melalui formulir publik untuk layanan ${serviceInterest}.`,
      }
    );
    writeStore(store);

    res.status(201).json({
      registration: {
        registrationNumber: record.registrationNumber,
        customerType: record.customerType,
        entityName: record.entityName,
        submittedAt: record.submittedAt,
      },
    });
  });

  // Admin: List & update public client registrations
  app.get('/api/public/registrations', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const store = readStore();
    res.json({ registrations: store.publicRegistrations });
  });

  app.patch('/api/public/registrations/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const targetId = cleanText(req.params.id, 80);
    const nextStatus = req.body?.status;
    if (
      nextStatus !== 'Baru' &&
      nextStatus !== 'Sedang Diproses' &&
      nextStatus !== 'Selesai Dihubungi'
    ) {
      res.status(400).json({ error: 'Status pendaftaran tidak valid.' });
      return;
    }

    const store = readStore();
    const target = store.publicRegistrations.find((r) => r.id === targetId);
    if (!target) {
      res.status(404).json({ error: 'Data pendaftaran tidak ditemukan.' });
      return;
    }

    target.status = nextStatus;
    target.updatedAt = new Date().toISOString();
    appendAudit(
      store,
      {
        id: actor.id,
        name: actor.name,
        email: actor.email,
        role: actor.role,
        companyId: actor.companyId,
      },
      {
        action: 'UPDATE',
        module: 'Perusahaan Klien',
        targetLabel: `${target.registrationNumber} · ${target.entityName}`,
        detail: `Mengubah status tindak lanjut pendaftaran publik menjadi "${nextStatus}".`,
      }
    );
    writeStore(store);
    res.json({ registration: target });
  });

  // First-run atomic Admin claim/bootstrap route (locks itself once first user exists)
  app.post('/api/auth/bootstrap', (req: Request, res: Response) => {
    const store = readStore();
    if (store.users.length > 0) {
      res.status(409).json({
        error: 'Administrator awal sudah terdaftar. Silakan masuk menggunakan akun yang ada.',
      });
      return;
    }

    const name = cleanText(req.body?.name, 100);
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const adminPasscode = typeof req.body?.adminPasscode === 'string' ? req.body.adminPasscode : '';

    if (process.env.ADMIN_PASSCODE?.trim() && !verifyAdminPasscode(adminPasscode)) {
      res.status(403).json({ error: 'Passcode administrator tidak sesuai.' });
      return;
    }

    if (name.length < 2) {
      res.status(400).json({ error: 'Nama lengkap minimal 2 karakter.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Format alamat email tidak valid.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Kata sandi harus terdiri dari 8 hingga 128 karakter.' });
      return;
    }

    const now = new Date().toISOString();
    const salt = crypto.randomBytes(16).toString('hex');
    const created: StoredUser = {
      id: `usr_${crypto.randomUUID()}`,
      name,
      email,
      role: 'admin',
      companyId: null,
      companyName: null,
      isActive: true,
      mustChangePassword: false,
      salt,
      passwordHash: hashPassword(password, salt),
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    };

    store.users.push(created);
    if (fs.existsSync(VAULT_PATH)) {
      fs.unlinkSync(VAULT_PATH);
    }
    appendAudit(
      store,
      {
        id: created.id,
        name: created.name,
        email: created.email,
        role: created.role,
        companyId: null,
      },
      {
        action: 'BOOTSTRAP_ADMIN',
        module: 'Autentikasi',
        targetLabel: `${created.name} (${created.email})`,
        detail: 'Aktivasi akun Administrator pertama sistem AIVA SKT.',
      }
    );
    const session = createUserSession(store, created.id, req);
    writeStore(store);

    const token = signToken(created.id, false, session.id);
    setSessionCookie(res, token);
    res.status(201).json({ token, user: sanitizeUser(created), locked: false });
  });

  // Login endpoint
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Masukkan email dan kata sandi yang valid.' });
      return;
    }

    const rateKey = getLoginRateKey(req, email);
    if (isLoginRateLimited(rateKey)) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan login gagal. Silakan tunggu 15 menit sebelum mencoba lagi.',
      });
      return;
    }

    const store = readStore();
    const user = store.users.find((u) => u.email === email);

    if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
      recordLoginFailure(rateKey);
      appendAudit(
        store,
        {
          id: user?.id ?? 'unknown',
          name: user?.name ?? email,
          email,
          role: user?.role ?? 'system',
          companyId: user?.companyId ?? null,
        },
        {
          action: 'LOGIN_FAILED',
          module: 'Autentikasi',
          targetLabel: email,
          detail: 'Percobaan masuk ditolak karena email atau kata sandi salah.',
        }
      );
      writeStore(store);
      res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
      return;
    }
    clearLoginFailures(rateKey);

    if (!user.isActive) {
      appendAudit(
        store,
        {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          companyId: user.companyId,
        },
        {
          action: 'LOGIN_FAILED',
          module: 'Autentikasi',
          targetLabel: `${user.name} (${user.email})`,
          detail: 'Akun berstatus nonaktif saat mencoba masuk.',
        }
      );
      writeStore(store);
      res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan oleh Administrator.' });
      return;
    }

    // If user enabled 2FA (TOTP), require second-factor verification before issuing session
    if (user.totpEnabled && user.totpSecretEnc) {
      const challengeToken = signTwoFactorChallenge(user.id);
      res.json({
        requiresTwoFactor: true,
        challengeToken,
        challengeUser: {
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
      return;
    }

    const now = new Date().toISOString();
    user.lastLoginAt = now;
    user.pinFailedAttempts = 0;
    const session = createUserSession(store, user.id, req);
    appendAudit(
      store,
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        companyId: user.companyId,
      },
      {
        action: 'LOGIN',
        module: 'Autentikasi',
        targetLabel: `${user.name} (${user.role})`,
        detail:
          isClientRole(user.role) && user.companyName
            ? `Berhasil masuk ke Portal Klien ${user.companyName} (${session.deviceLabel}).`
            : `Berhasil masuk ke sistem AIVA SKT (${session.deviceLabel}).`,
        companyId: user.companyId,
      }
    );
    writeStore(store);

    const token = signToken(user.id, false, session.id);
    setSessionCookie(res, token);
    res.json({ token, user: sanitizeUser(user), locked: false });
  });

  // Step 2 of 2FA Login (TOTP 6-digit code or single-use recovery code)
  app.post('/api/auth/login/2fa', (req: Request, res: Response) => {
    const challengeToken =
      typeof req.body?.challengeToken === 'string' ? req.body.challengeToken.trim() : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

    const verified = verifyTwoFactorChallenge(challengeToken);
    if (!verified) {
      res.status(401).json({
        error: 'Sesi verifikasi 2FA telah kedaluwarsa. Silakan masukkan email dan kata sandi ulang.',
      });
      return;
    }
    if (!code) {
      res.status(400).json({ error: 'Masukkan kode Authenticator 6 digit atau kode cadangan.' });
      return;
    }

    const store = readStore();
    const user = store.users.find((u) => u.id === verified.uid);
    if (!user || !user.isActive || !user.totpEnabled || !user.totpSecretEnc) {
      res.status(401).json({ error: 'Akun tidak valid untuk verifikasi 2FA.' });
      return;
    }

    const rateKey = getLoginRateKey(req, `2fa:${user.email}`);
    if (isLoginRateLimited(rateKey)) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan kode 2FA salah. Silakan tunggu 15 menit.',
      });
      return;
    }

    const check = verifyUserTotpOrRecovery(user, code);
    if (!check.valid) {
      recordLoginFailure(rateKey);
      const nextStore = readStore();
      const targetUser = nextStore.users.find((u) => u.id === user.id);
      if (targetUser) {
        appendAudit(
          nextStore,
          {
            id: targetUser.id,
            name: targetUser.name,
            email: targetUser.email,
            role: targetUser.role,
            companyId: targetUser.companyId,
          },
          {
            action: 'LOGIN_FAILED',
            module: 'Autentikasi',
            targetLabel: `${targetUser.name} (${targetUser.email})`,
            detail: 'Verifikasi 2FA gagal: kode Authenticator atau kode cadangan tidak sesuai.',
            companyId: targetUser.companyId,
          }
        );
        writeStore(nextStore);
      }
      res.status(401).json({ error: 'Kode verifikasi 2FA tidak sesuai.' });
      return;
    }

    clearLoginFailures(rateKey);
    const freshStore = readStore();
    const freshUser = freshStore.users.find((u) => u.id === user.id);
    if (!freshUser || !freshUser.isActive) {
      res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan.' });
      return;
    }

    const now = new Date().toISOString();
    if (check.usedRecoveryCode && Array.isArray(freshUser.totpRecoveryCodes) && check.recoveryIdx >= 0) {
      freshUser.totpRecoveryCodes[check.recoveryIdx].usedAt = now;
    }
    freshUser.lastLoginAt = now;
    freshUser.pinFailedAttempts = 0;
    freshUser.totpFailedAttempts = 0;

    const session = createUserSession(freshStore, freshUser.id, req);
    appendAudit(
      freshStore,
      {
        id: freshUser.id,
        name: freshUser.name,
        email: freshUser.email,
        role: freshUser.role,
        companyId: freshUser.companyId,
      },
      {
        action: 'LOGIN',
        module: 'Autentikasi',
        targetLabel: `${freshUser.name} (${freshUser.role})`,
        detail: check.usedRecoveryCode
          ? `Berhasil masuk dengan kode cadangan 2FA (${session.deviceLabel}).`
          : `Berhasil masuk dengan 2FA Authenticator (${session.deviceLabel}).`,
        companyId: freshUser.companyId,
      }
    );
    writeStore(freshStore);

    const token = signToken(freshUser.id, false, session.id);
    setSessionCookie(res, token);
    res.json({
      token,
      user: sanitizeUser(freshUser),
      locked: false,
      usedRecoveryCode: check.usedRecoveryCode,
      remainingRecoveryCodes: (freshUser.totpRecoveryCodes ?? []).filter((c) => !c.usedAt).length,
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: sanitizeUser(req.authUser!) });
  });

  // Restore session on page refresh (F5): automatically locks session if user has configured a PIN
  app.get('/api/auth/session', (req: Request, res: Response) => {
    const { token } = extractRequestToken(req);
    if (!token) {
      res.json({ authenticated: false });
      return;
    }
    const verified = verifyToken(token);
    if (!verified || !verified.sid) {
      clearSessionCookie(res);
      res.json({ authenticated: false });
      return;
    }
    const store = readStore();
    const session = store.sessions.find((s) => s.id === verified.sid && s.userId === verified.uid);
    if (!session || session.revokedAt || Date.parse(session.expiresAt) < Date.now()) {
      clearSessionCookie(res);
      res.json({ authenticated: false });
      return;
    }
    const user = store.users.find((u) => u.id === verified.uid);
    if (!user || !user.isActive) {
      clearSessionCookie(res);
      res.json({ authenticated: false });
      return;
    }
    const hasPin = Boolean(user.pinHash && user.pinSalt);
    if (hasPin) {
      const lockedToken = signToken(user.id, true, verified.sid);
      setSessionCookie(res, lockedToken);
      res.json({
        authenticated: true,
        locked: true,
        user: sanitizeUser(user),
        remainingAttempts: Math.max(0, MAX_PIN_ATTEMPTS - (user.pinFailedAttempts ?? 0)),
      });
      return;
    }
    const activeToken = signToken(user.id, false, verified.sid);
    setSessionCookie(res, activeToken);
    res.json({
      authenticated: true,
      locked: false,
      token: activeToken,
      user: sanitizeUser(user),
    });
  });

  // Lock current session immediately (idle timeout / manual lock)
  app.post('/api/auth/lock', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const lockedToken = signToken(actor.id, true, req.authSessionId);
    setSessionCookie(res, lockedToken);
    res.json({ ok: true, locked: true });
  });

  // Setup or update 6-digit PIN & optional idle timeout
  app.post('/api/auth/pin/setup', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const currentPin = typeof req.body?.currentPin === 'string' ? req.body.currentPin.trim() : '';
    const newPin = typeof req.body?.newPin === 'string' ? req.body.newPin.trim() : '';
    const idleTimeoutRaw = Number(req.body?.idleTimeoutMinutes);

    if (!/^\d{6}$/.test(newPin)) {
      res.status(400).json({ error: 'PIN harus terdiri dari tepat 6 digit angka.' });
      return;
    }
    if (isWeakPin(newPin)) {
      res.status(400).json({ error: 'PIN terlalu mudah ditebak. Hindari angka kembar atau berurutan.' });
      return;
    }

    const store = readStore();
    const user = store.users.find((u) => u.id === actor.id);
    if (!user || !user.isActive) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    if (user.pinHash && user.pinSalt) {
      if (!currentPin || !verifyPassword(currentPin, user.pinSalt, user.pinHash)) {
        res.status(401).json({ error: 'PIN saat ini tidak sesuai.' });
        return;
      }
    }

    const pinSalt = crypto.randomBytes(16).toString('hex');
    user.pinSalt = pinSalt;
    user.pinHash = hashPassword(newPin, pinSalt);
    user.pinFailedAttempts = 0;
    if (ALLOWED_IDLE_TIMEOUTS.has(idleTimeoutRaw)) {
      user.idleTimeoutMinutes = idleTimeoutRaw;
    } else if (!user.idleTimeoutMinutes) {
      user.idleTimeoutMinutes = 10;
    }
    user.updatedAt = new Date().toISOString();

    appendAudit(
      store,
      { id: user.id, name: user.name, email: user.email, role: user.role, companyId: user.companyId },
      {
        action: 'UPDATE',
        module: 'Autentikasi',
        targetLabel: `${user.name} (${user.email})`,
        detail: `Mengatur ulang PIN kunci layar (${user.idleTimeoutMinutes} menit idle timeout).`,
        companyId: user.companyId,
      }
    );
    writeStore(store);

    const unlockedToken = signToken(user.id, false, req.authSessionId);
    setSessionCookie(res, unlockedToken);
    res.json({ ok: true, user: sanitizeUser(user), token: unlockedToken });
  });

  // Update idle auto-lock timeout preference
  app.post('/api/auth/pin/preferences', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const idleTimeoutRaw = Number(req.body?.idleTimeoutMinutes);
    if (!ALLOWED_IDLE_TIMEOUTS.has(idleTimeoutRaw)) {
      res.status(400).json({ error: 'Pilih batas waktu idle: 5, 10, 15, atau 30 menit.' });
      return;
    }
    const store = readStore();
    const user = store.users.find((u) => u.id === actor.id);
    if (!user || !user.isActive) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    user.idleTimeoutMinutes = idleTimeoutRaw;
    user.updatedAt = new Date().toISOString();
    writeStore(store);
    res.json({ ok: true, user: sanitizeUser(user) });
  });

  // Unlock session with 6-digit PIN (locks out after 5 consecutive failures)
  app.post('/api/auth/pin/unlock', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    const store = readStore();
    const user = store.users.find((u) => u.id === actor.id);
    if (!user || !user.isActive) {
      clearSessionCookie(res);
      res.status(403).json({ error: 'Akun tidak aktif.', forceLogout: true });
      return;
    }
    if (!user.pinHash || !user.pinSalt) {
      const unlockedToken = signToken(user.id, false);
      setSessionCookie(res, unlockedToken);
      res.json({ ok: true, token: unlockedToken, user: sanitizeUser(user), locked: false });
      return;
    }

    if (!/^\d{6}$/.test(pin) || !verifyPassword(pin, user.pinSalt, user.pinHash)) {
      const nextFails = (user.pinFailedAttempts ?? 0) + 1;
      user.pinFailedAttempts = nextFails;
      if (nextFails >= MAX_PIN_ATTEMPTS) {
        user.pinFailedAttempts = 0;
        appendAudit(
          store,
          { id: user.id, name: user.name, email: user.email, role: user.role, companyId: user.companyId },
          {
            action: 'LOGIN_FAILED',
            module: 'Autentikasi',
            targetLabel: `${user.name} (${user.email})`,
            detail: 'Sesi dicabut otomatis karena salah PIN sebanyak 5 kali berturut-turut.',
            companyId: user.companyId,
          }
        );
        if (req.authSessionId) {
          revokeSessionByIdInStore(store, req.authSessionId);
        }
        writeStore(store);
        clearSessionCookie(res);
        res.status(401).json({
          error: 'Terlalu banyak percobaan PIN salah (5x). Silakan masuk ulang dengan kata sandi.',
          forceLogout: true,
          remainingAttempts: 0,
        });
        return;
      }
      writeStore(store);
      res.status(401).json({
        error: `PIN tidak sesuai. Sisa percobaan: ${MAX_PIN_ATTEMPTS - nextFails}.`,
        remainingAttempts: MAX_PIN_ATTEMPTS - nextFails,
      });
      return;
    }

    user.pinFailedAttempts = 0;
    writeStore(store);
    const unlockedToken = signToken(user.id, false, req.authSessionId);
    setSessionCookie(res, unlockedToken);
    res.json({ ok: true, token: unlockedToken, user: sanitizeUser(user), locked: false });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const store = readStore();
    if (req.authSessionId) {
      revokeSessionByIdInStore(store, req.authSessionId);
    }
    appendAudit(
      store,
      {
        id: actor.id,
        name: actor.name,
        email: actor.email,
        role: actor.role,
        companyId: actor.companyId,
      },
      {
        action: 'LOGOUT',
        module: 'Autentikasi',
        targetLabel: `${actor.name} (${actor.email})`,
        detail: 'Keluar dari sesi sistem.',
      }
    );
    writeStore(store);
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // Change password (required on first login with temporary credentials, or user-initiated)
  app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!currentPassword) {
      res.status(400).json({ error: 'Masukkan kata sandi sementara / saat ini.' });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'Kata sandi baru harus terdiri dari 8 hingga 128 karakter.' });
      return;
    }
    if (newPassword === currentPassword) {
      res.status(400).json({
        error: 'Kata sandi baru tidak boleh sama dengan kata sandi sementara / sebelumnya.',
      });
      return;
    }

    const store = readStore();
    const user = store.users.find((u) => u.id === actor.id);
    if (!user || !user.isActive) {
      res.status(404).json({ error: 'Akun tidak ditemukan atau sudah dinonaktifkan.' });
      return;
    }

    if (!verifyPassword(currentPassword, user.salt, user.passwordHash)) {
      res.status(401).json({ error: 'Kata sandi sementara / saat ini tidak sesuai.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const wasForced = Boolean(user.mustChangePassword);
    user.salt = salt;
    user.passwordHash = hashPassword(newPassword, salt);
    user.mustChangePassword = false;
    user.updatedAt = new Date().toISOString();

    appendAudit(
      store,
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        companyId: user.companyId,
      },
      {
        action: 'PASSWORD_RESET',
        module: 'Autentikasi',
        targetLabel: `${user.name} (${user.email})`,
        detail: wasForced
          ? 'Berhasil mengganti kata sandi sementara saat login pertama.'
          : 'Pengguna berhasil memperbarui kata sandi akun.',
        companyId: user.companyId,
      }
    );
    const revokedOthers = revokeUserSessionsInStore(store, user.id, req.authSessionId);
    writeStore(store);

    const token = signToken(user.id, false, req.authSessionId);
    setSessionCookie(res, token);
    res.json({ token, user: sanitizeUser(user), locked: false, revokedOtherSessions: revokedOthers });
  });

  // 2FA TOTP Setup (generates encrypted pending secret + QR Data URL)
  app.post('/api/auth/2fa/setup', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const store = readStore();
    const user = store.users.find((u) => u.id === actor.id);
    if (!user || !user.isActive) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }

    const secret = generateBase32Secret(20);
    const issuer = 'AIVA SKT';
    const otpAuthUri = buildOtpAuthUri({
      issuer,
      accountEmail: user.email,
      secretBase32: secret,
    });
    const qrDataUrl = await QRCode.toDataURL(otpAuthUri, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 220,
    });

    user.totpPendingSecretEnc = encryptSecretString(secret);
    user.updatedAt = new Date().toISOString();
    writeStore(store);

    res.json({ secret, qrDataUrl, issuer });
  });

  // 2FA TOTP Verify & Enable (returns single-use recovery codes once!)
  app.post('/api/auth/2fa/verify-enable', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    if (!/^\d{6}$/.test(code.replace(/\s+/g, ''))) {
      res.status(400).json({ error: 'Masukkan kode 6 digit dari aplikasi Authenticator.' });
      return;
    }

    const store = readStore();
    const user = store.users.find((u) => u.id === actor.id);
    if (!user || !user.isActive || !user.totpPendingSecretEnc) {
      res.status(400).json({ error: 'Belum ada penyiapan 2FA aktif. Klik Mulai Aktifkan 2FA terlebih dahulu.' });
      return;
    }

    let secret = '';
    try {
      secret = decryptSecretEnvelope(user.totpPendingSecretEnc);
    } catch {
      res.status(500).json({ error: 'Gagal membaca kunci penyiapan 2FA. Silakan ulangi penyiapan.' });
      return;
    }

    if (!verifyTotpCode(secret, code)) {
      res.status(401).json({ error: 'Kode 6 digit tidak sesuai. Pastikan jam perangkat Anda akurat.' });
      return;
    }

    const recoveryCodes = generateRecoveryCodes(8);
    user.totpSecretEnc = user.totpPendingSecretEnc;
    delete user.totpPendingSecretEnc;
    user.totpEnabled = true;
    user.totpRecoveryCodes = hashRecoveryCodes(recoveryCodes);
    user.totpFailedAttempts = 0;
    user.updatedAt = new Date().toISOString();

    appendAudit(store, user, {
      action: 'UPDATE',
      module: 'Autentikasi',
      targetLabel: `${user.name} (${user.email})`,
      detail: 'Mengaktifkan autentikasi dua faktor (2FA Authenticator) dan membuat 8 kode cadangan.',
      companyId: user.companyId,
    });
    writeStore(store);

    res.json({ ok: true, user: sanitizeUser(user), recoveryCodes });
  });

  // 2FA TOTP Disable (requires current password + valid TOTP or recovery code)
  app.post('/api/auth/2fa/disable', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

    const store = readStore();
    const user = store.users.find((u) => u.id === actor.id);
    if (!user || !user.isActive) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    if (!verifyPassword(currentPassword, user.salt, user.passwordHash)) {
      res.status(401).json({ error: 'Kata sandi saat ini tidak sesuai.' });
      return;
    }
    const check = verifyUserTotpOrRecovery(user, code);
    if (!check.valid) {
      res.status(401).json({ error: 'Kode Authenticator atau kode cadangan tidak sesuai.' });
      return;
    }

    user.totpEnabled = false;
    delete user.totpSecretEnc;
    delete user.totpPendingSecretEnc;
    user.totpRecoveryCodes = [];
    user.totpFailedAttempts = 0;
    user.updatedAt = new Date().toISOString();

    appendAudit(store, user, {
      action: 'UPDATE',
      module: 'Autentikasi',
      targetLabel: `${user.name} (${user.email})`,
      detail: 'Menonaktifkan autentikasi dua faktor (2FA Authenticator).',
      companyId: user.companyId,
    });
    writeStore(store);

    res.json({ ok: true, user: sanitizeUser(user) });
  });

  // 2FA Regenerate recovery codes (requires current password + valid TOTP code)
  app.post('/api/auth/2fa/recovery-codes', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

    const store = readStore();
    const user = store.users.find((u) => u.id === actor.id);
    if (!user || !user.isActive || !user.totpEnabled || !user.totpSecretEnc) {
      res.status(400).json({ error: '2FA belum aktif pada akun ini.' });
      return;
    }
    if (!verifyPassword(currentPassword, user.salt, user.passwordHash)) {
      res.status(401).json({ error: 'Kata sandi saat ini tidak sesuai.' });
      return;
    }
    const secret = decryptSecretEnvelope(user.totpSecretEnc);
    if (!verifyTotpCode(secret, code)) {
      res.status(401).json({ error: 'Masukkan kode Authenticator 6 digit yang aktif saat ini.' });
      return;
    }

    const recoveryCodes = generateRecoveryCodes(8);
    user.totpRecoveryCodes = hashRecoveryCodes(recoveryCodes);
    user.updatedAt = new Date().toISOString();

    appendAudit(store, user, {
      action: 'UPDATE',
      module: 'Autentikasi',
      targetLabel: `${user.name} (${user.email})`,
      detail: 'Memperbarui 8 kode cadangan 2FA (kode lama dinonaktifkan).',
      companyId: user.companyId,
    });
    writeStore(store);

    res.json({ ok: true, user: sanitizeUser(user), recoveryCodes });
  });

  // Active Sessions: List current user's live sessions
  app.get('/api/auth/sessions', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const store = readStore();
    const nowMs = Date.now();
    const sessions = store.sessions
      .filter(
        (s) =>
          s.userId === actor.id &&
          !s.revokedAt &&
          Date.parse(s.expiresAt) > nowMs
      )
      .sort((a, b) => Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt))
      .map((s) => ({
        id: s.id,
        deviceLabel: s.deviceLabel,
        ipAddress: s.ipAddress,
        createdAt: s.createdAt,
        lastSeenAt: s.lastSeenAt,
        expiresAt: s.expiresAt,
        isCurrent: s.id === req.authSessionId,
      }));
    res.json({ sessions });
  });

  // Active Sessions: Revoke all OTHER sessions except current device
  app.post(
    '/api/auth/sessions/revoke-others',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const actor = req.authUser!;
      const store = readStore();
      const revokedCount = revokeUserSessionsInStore(store, actor.id, req.authSessionId);
      appendAudit(store, actor, {
        action: 'LOGOUT',
        module: 'Autentikasi',
        targetLabel: `${actor.name} (${actor.email})`,
        detail: `Mencabut ${revokedCount} sesi aktif di perangkat lain.`,
        companyId: actor.companyId,
      });
      writeStore(store);
      res.json({ ok: true, revokedCount });
    }
  );

  // Active Sessions: Revoke ALL sessions including current device
  app.post(
    '/api/auth/sessions/revoke-all',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const actor = req.authUser!;
      const store = readStore();
      const revokedCount = revokeUserSessionsInStore(store, actor.id);
      appendAudit(store, actor, {
        action: 'LOGOUT',
        module: 'Autentikasi',
        targetLabel: `${actor.name} (${actor.email})`,
        detail: `Mencabut seluruh (${revokedCount}) sesi aktif di semua perangkat.`,
        companyId: actor.companyId,
      });
      writeStore(store);
      clearSessionCookie(res);
      res.json({ ok: true, revokedCount });
    }
  );

  // Active Sessions: Revoke a single session owned by current user
  app.delete('/api/auth/sessions/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const targetSessionId = cleanText(req.params.id, 100);
    const store = readStore();
    const target = store.sessions.find(
      (s) => s.id === targetSessionId && s.userId === actor.id && !s.revokedAt
    );
    if (!target) {
      res.status(404).json({ error: 'Sesi aktif tidak ditemukan.' });
      return;
    }
    target.revokedAt = new Date().toISOString();
    const revokedCurrent = target.id === req.authSessionId;
    appendAudit(store, actor, {
      action: 'LOGOUT',
      module: 'Autentikasi',
      targetLabel: target.deviceLabel,
      detail: `Mencabut sesi perangkat (${target.ipAddress}).`,
      companyId: actor.companyId,
    });
    writeStore(store);
    if (revokedCurrent) {
      clearSessionCookie(res);
    }
    res.json({ ok: true, revokedCurrent });
  });

  // Admin: List users
  app.get('/api/users', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const store = readStore();
    res.json({ users: store.users.map(sanitizeUser) });
  });

  // Admin: Create user (Admin / Teknisi / Finance / User Client)
  app.post('/api/users', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const name = cleanText(req.body?.name, 100);
    const email = normalizeEmail(req.body?.email);
    const role = req.body?.role as UserRole;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const companyId = cleanText(req.body?.companyId, 80) || null;
    const companyName = cleanText(req.body?.companyName, 140) || null;
    const isActive = req.body?.isActive !== false;

    if (name.length < 2) {
      res.status(400).json({ error: 'Nama pengguna minimal 2 karakter.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Format email pengguna tidak valid.' });
      return;
    }
    if (!VALID_ROLES.has(role)) {
      res.status(400).json({ error: 'Role pengguna tidak valid.' });
      return;
    }
    if (isClientRole(role) && !companyId) {
      res.status(400).json({ error: 'Akun User Client wajib ditautkan ke Perusahaan Klien.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Kata sandi minimal 8 karakter.' });
      return;
    }

    const store = readStore();
    if (store.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'Email tersebut sudah terdaftar.' });
      return;
    }

    const now = new Date().toISOString();
    const salt = crypto.randomBytes(16).toString('hex');
    const created: StoredUser = {
      id: `usr_${crypto.randomUUID()}`,
      name,
      email,
      role,
      companyId: isClientRole(role) ? companyId : null,
      companyName: isClientRole(role) ? companyName : null,
      isActive,
      mustChangePassword: true,
      salt,
      passwordHash: hashPassword(password, salt),
      createdAt: now,
      updatedAt: now,
      lastLoginAt: null,
    };

    store.users.unshift(created);
    appendAudit(
      store,
      {
        id: actor.id,
        name: actor.name,
        email: actor.email,
        role: actor.role,
        companyId: actor.companyId,
      },
      {
        action: 'CREATE',
        module: 'Pengguna & Akses',
        targetLabel: `${created.name} (${created.email})`,
        detail: `Menambahkan akun role ${created.role}${
          created.companyName ? ` untuk klien ${created.companyName}` : ''
        }.`,
        companyId: created.companyId,
      }
    );
    writeStore(store);

    res.status(201).json({ user: sanitizeUser(created) });
  });

  // Admin: Update user (role, client scope, status, password reset)
  app.patch(
    '/api/users/:id',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const actor = req.authUser!;
      const targetId = cleanText(req.params.id, 80);
      const store = readStore();
      const target = store.users.find((u) => u.id === targetId);
      if (!target) {
        res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
        return;
      }

      const nextName = req.body?.name !== undefined ? cleanText(req.body.name, 100) : target.name;
      const nextRole =
        req.body?.role !== undefined ? (req.body.role as UserRole) : target.role;
      const nextIsActive =
        req.body?.isActive !== undefined ? Boolean(req.body.isActive) : target.isActive;
      const nextCompanyId =
        isClientRole(nextRole)
          ? req.body?.companyId !== undefined
            ? cleanText(req.body.companyId, 80) || null
            : target.companyId
          : null;
      const nextCompanyName =
        isClientRole(nextRole)
          ? req.body?.companyName !== undefined
            ? cleanText(req.body.companyName, 140) || null
            : target.companyName
          : null;
      const newPassword =
        typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

      if (nextName.length < 2) {
        res.status(400).json({ error: 'Nama pengguna minimal 2 karakter.' });
        return;
      }
      if (!VALID_ROLES.has(nextRole)) {
        res.status(400).json({ error: 'Role tidak valid.' });
        return;
      }
      if (isClientRole(nextRole) && !nextCompanyId) {
        res.status(400).json({ error: 'User Client wajib terhubung dengan Perusahaan Klien.' });
        return;
      }
      if (newPassword && (newPassword.length < 8 || newPassword.length > 128)) {
        res.status(400).json({ error: 'Kata sandi baru minimal 8 karakter.' });
        return;
      }

      // Guard against disabling or demoting the last active admin
      const activeAdminsAfter = store.users.filter((u) => {
        if (u.id === target.id) return nextRole === 'admin' && nextIsActive;
        return u.role === 'admin' && u.isActive;
      });
      if (activeAdminsAfter.length === 0) {
        res.status(400).json({
          error: 'Sistem harus menyisakan minimal 1 akun Administrator yang aktif.',
        });
        return;
      }

      const prevRole = target.role;
      target.name = nextName;
      target.role = nextRole;
      target.companyId = nextCompanyId;
      target.companyName = nextCompanyName;
      target.isActive = nextIsActive;
      target.updatedAt = new Date().toISOString();

      if (newPassword) {
        const salt = crypto.randomBytes(16).toString('hex');
        target.salt = salt;
        target.passwordHash = hashPassword(newPassword, salt);
        if (target.id !== actor.id) {
          target.mustChangePassword = true;
        }
        revokeUserSessionsInStore(store, target.id, target.id === actor.id ? req.authSessionId : undefined);
      } else if (!nextIsActive) {
        revokeUserSessionsInStore(store, target.id);
      }

      const actionType = newPassword
        ? 'PASSWORD_RESET'
        : prevRole !== nextRole
        ? 'ROLE_CHANGE'
        : 'UPDATE';

      appendAudit(
        store,
        {
          id: actor.id,
          name: actor.name,
          email: actor.email,
          role: actor.role,
          companyId: actor.companyId,
        },
        {
          action: actionType,
          module: 'Pengguna & Akses',
          targetLabel: `${target.name} (${target.email})`,
          detail: `Memperbarui akun: role ${nextRole}, status ${
            nextIsActive ? 'Aktif' : 'Nonaktif'
          }${newPassword ? ', kata sandi direset' : ''}.`,
          companyId: target.companyId,
        }
      );
      writeStore(store);

      res.json({ user: sanitizeUser(target) });
    }
  );

  // Admin: Delete user
  app.delete(
    '/api/users/:id',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const actor = req.authUser!;
      const targetId = cleanText(req.params.id, 80);
      if (targetId === actor.id) {
        res.status(400).json({ error: 'Tidak dapat menghapus akun yang sedang digunakan.' });
        return;
      }

      const store = readStore();
      const idx = store.users.findIndex((u) => u.id === targetId);
      if (idx === -1) {
        res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
        return;
      }

      const target = store.users[idx];
      if (
        target.role === 'admin' &&
        target.isActive &&
        store.users.filter((u) => u.role === 'admin' && u.isActive).length <= 1
      ) {
        res.status(400).json({ error: 'Tidak dapat menghapus Administrator aktif terakhir.' });
        return;
      }

      store.users.splice(idx, 1);
      appendAudit(
        store,
        {
          id: actor.id,
          name: actor.name,
          email: actor.email,
          role: actor.role,
          companyId: actor.companyId,
        },
        {
          action: 'DELETE',
          module: 'Pengguna & Akses',
          targetLabel: `${target.name} (${target.email})`,
          detail: `Menghapus akun role ${target.role}.`,
          companyId: target.companyId,
        }
      );
      writeStore(store);
      res.json({ ok: true });
    }
  );

  // Admin: Query audit logs
  app.get('/api/audit', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const store = readStore();
    const limitParam = Number(req.query.limit);
    const limit =
      Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 500) : 250;
    res.json({ logs: store.auditLogs.slice(0, limit) });
  });

  // Authenticated: Record operational audit event (actor identity comes from verified token)
  app.post('/api/audit', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const rawAction = cleanText(req.body?.action, 40);
    const rawModule = cleanText(req.body?.module, 60);
    const targetLabel = cleanText(req.body?.targetLabel, 180);
    const detail = cleanText(req.body?.detail, 400);
    const requestedCompanyId = cleanText(req.body?.companyId, 80) || null;

    if (!VALID_AUDIT_ACTIONS.has(rawAction) || !VALID_AUDIT_MODULES.has(rawModule) || !targetLabel) {
      res.status(400).json({ error: 'Payload audit log tidak lengkap.' });
      return;
    }

    // Client users can only log activity scoped to their own company
    const scopedCompanyId =
      isClientRole(actor.role) ? actor.companyId : requestedCompanyId;

    const store = readStore();
    const record = appendAudit(
      store,
      {
        id: actor.id,
        name: actor.name,
        email: actor.email,
        role: actor.role,
        companyId: actor.companyId,
      },
      {
        action: rawAction,
        module: rawModule,
        targetLabel,
        detail: detail || targetLabel,
        companyId: scopedCompanyId,
      }
    );
    writeStore(store);

    res.status(201).json({ log: record });
  });

  // Authenticated: Read vault state (auto-offloads legacy inline base64 files; company-isolated for client roles)
  app.get('/api/vault', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const existing = readVaultFile();
    if (!existing) {
      res.json({ exists: false, vault: null });
      return;
    }
    const { changed } = offloadInlineAttachments(existing, actor.id);
    if (changed) {
      writeVaultFile(existing);
    }
    if (isClientRole(actor.role)) {
      res.json({ exists: true, vault: sanitizeClientVaultScope(existing, actor) });
      return;
    }
    res.json({ exists: true, vault: existing });
  });

  // Authenticated: Save full vault state (internal staff only; employee scoped to own ESS/signature)
  app.put('/api/vault', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    if (isClientRole(actor.role)) {
      res.status(403).json({
        error: 'Portal Klien tidak diizinkan menimpa data vault penuh.',
      });
      return;
    }

    const incoming = req.body?.vault;
    if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
      res.status(400).json({ error: 'Payload vault tidak valid.' });
      return;
    }
    const incomingObj = incoming as JsonRecord;
    if (!Array.isArray(incomingObj.folders) || !Array.isArray(incomingObj.entries)) {
      res.status(400).json({ error: 'Struktur data vault tidak lengkap.' });
      return;
    }

    const sigCfg = incomingObj.companySignatureConfig as JsonRecord | undefined;
    if (sigCfg && typeof sigCfg === 'object') {
      if (
        !isValidImageDataUrl(sigCfg.directorSignatureDataUrl ?? '') ||
        !isValidImageDataUrl(sigCfg.companyStampDataUrl ?? '')
      ) {
        res.status(400).json({ error: 'Format gambar TTD / stempel perusahaan tidak valid (maks 400KB).' });
        return;
      }
    }

    if (Array.isArray(incomingObj.userSignatures)) {
      for (const us of incomingObj.userSignatures as JsonRecord[]) {
        if (us && !isValidImageDataUrl(us.signatureDataUrl ?? '')) {
          res.status(400).json({ error: 'Format gambar TTD profil karyawan tidak valid (maks 400KB).' });
          return;
        }
      }
    }

    if (actor.role === 'employee') {
      const existing = readVaultFile();
      if (!existing) {
        res.status(409).json({ error: 'Vault sistem belum diinisialisasi oleh Admin.' });
        return;
      }
      const nextVault: JsonRecord = { ...existing, updatedAt: new Date().toISOString() };
      const mergeOwnByUserId = (key: string) => {
        const curList = Array.isArray(existing[key]) ? (existing[key] as JsonRecord[]) : [];
        const incList = Array.isArray(incomingObj[key]) ? (incomingObj[key] as JsonRecord[]) : [];
        const others = curList.filter((item) => item && item.userId !== actor.id);
        const own = incList.filter((item) => item && item.userId === actor.id);
        nextVault[key] = [...own, ...others];
      };
      mergeOwnByUserId('userSignatures');
      mergeOwnByUserId('attendanceRecords');
      mergeOwnByUserId('leaveRequests');
      mergeOwnByUserId('attendanceCorrections');
      mergeOwnByUserId('overtimeRequests');
      writeVaultFile(nextVault);
      res.json({ ok: true, updatedAt: nextVault.updatedAt });
      return;
    }

    const existing = readVaultFile() ?? {};
    const savedObj: JsonRecord = { ...existing, updatedAt: new Date().toISOString() };

    if (actor.role === 'admin') {
      Object.assign(savedObj, incomingObj, { updatedAt: new Date().toISOString() });
    } else {
      // Role-scoped merge prevents non-admin internal roles from overwriting unauthorized sections
      const ALLOWED_KEYS_BY_ROLE: Record<string, string[]> = {
        staff_admin: [
          'companies', 'clientBranches', 'clientContacts', 'suppliers', 'scopes', 'folders',
          'spareParts', 'partInboundLogs', 'partReplacementLogs', 'stockOpnames',
          'maintenanceRecords', 'serviceProjects', 'serviceReports', 'deviceHandovers',
          'vendorContracts', 'managedServiceContracts', 'thirdPartyPartners', 'thirdPartyWorkOrders',
          'helpdeskTickets', 'knowledgeArticles', 'productCatalog', 'clientQuotations',
          'purchaseRequests', 'financeTransactions', 'kpiPointTransactions', 'kpiCashbackClaims',
          'userSignatures', 'attendanceRecords', 'leaveRequests', 'attendanceCorrections', 'overtimeRequests',
        ],
        technician: [
          'scopes', 'folders', 'entries', 'spareParts', 'partInboundLogs', 'partReplacementLogs',
          'stockOpnames', 'maintenanceRecords', 'serviceProjects', 'serviceReports', 'deviceHandovers',
          'thirdPartyPartners', 'thirdPartyWorkOrders', 'helpdeskTickets', 'knowledgeArticles',
          'purchaseRequests', 'financeTransactions', 'kpiPointTransactions', 'kpiCashbackClaims',
          'userSignatures', 'attendanceRecords', 'leaveRequests', 'attendanceCorrections', 'overtimeRequests',
        ],
        finance: [
          'financeTransactions', 'financeAccounts', 'financeTransfers', 'supplierPayables',
          'invoicePaymentConfirmations', 'clientInvoices', 'clientQuotations', 'purchaseRequests',
          'productCatalog', 'chartOfAccounts', 'journalEntries', 'taxFilings', 'accountingPeriods',
          'accountingMapping', 'bankStatementLines', 'fixedAssets', 'recurringJournals',
          'accountBudgets', 'currencyRates', 'payrollSlips', 'kpiCashbackClaims',
          'managedServiceContracts', 'thirdPartyWorkOrders',
          'userSignatures', 'attendanceRecords', 'leaveRequests', 'attendanceCorrections', 'overtimeRequests',
        ],
        hr: [
          'employeeProfiles', 'attendanceRecords', 'leaveRequests', 'hrShiftSettings',
          'attendanceCorrections', 'overtimeRequests', 'employeeContracts', 'payrollSlips',
          'hrAnnouncements', 'userSignatures',
        ],
      };

      const allowed = ALLOWED_KEYS_BY_ROLE[actor.role] ?? [];
      for (const key of allowed) {
        if (key in incomingObj) {
          savedObj[key] = incomingObj[key];
        }
      }
      // Special guard: staff_admin may update non-credential entries only
      if (actor.role === 'staff_admin' && Array.isArray(incomingObj.entries)) {
        const prevCreds = (Array.isArray(existing.entries) ? (existing.entries as JsonRecord[]) : []).filter(
          (e) => e && e.category === 'credential'
        );
        const nextNonCreds = (incomingObj.entries as JsonRecord[]).filter(
          (e) => e && e.category !== 'credential'
        );
        savedObj.entries = [...nextNonCreds, ...prevCreds];
      }
    }

    offloadInlineAttachments(savedObj, actor.id);
    writeVaultFile(savedObj);
    res.json({ ok: true, updatedAt: savedObj.updatedAt });
  });

  // Server-side AES-256-GCM encryption status & batch endpoints
  app.get('/api/crypto/status', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.json({
      configured: ENCRYPTION_KEY_CONFIGURED,
      algorithm: 'aes-256-gcm',
      keyVersion: 'v1',
    });
  });

  app.post('/api/crypto/encrypt', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const purpose = req.body?.purpose === 'pii' ? 'pii' : 'credential';
    if (purpose === 'credential' && actor.role !== 'admin' && actor.role !== 'technician') {
      res.status(403).json({ error: 'Akses ditolak untuk mengenkripsi kredensial.' });
      return;
    }
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (items.length > 200) {
      res.status(400).json({ error: 'Maksimal 200 item per permintaan enkripsi.' });
      return;
    }
    const results: Record<string, EncryptedEnvelope> = {};
    for (const item of items) {
      if (!item || typeof item.key !== 'string' || typeof item.value !== 'string') continue;
      if (item.value.length > 8192) {
        res.status(400).json({ error: `Nilai "${item.key}" melebihi batas 8 KB.` });
        return;
      }
      if (item.value === '') continue;
      results[item.key] = encryptSecretString(item.value);
    }
    res.json({ results, configured: ENCRYPTION_KEY_CONFIGURED });
  });

  app.post('/api/crypto/decrypt', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const purpose = req.body?.purpose === 'pii' ? 'pii' : 'credential';
    if (purpose === 'credential' && actor.role !== 'admin' && actor.role !== 'technician') {
      res.status(403).json({ error: 'Hanya Admin atau Teknisi yang dapat mendekripsi kredensial RDM.' });
      return;
    }
    if (purpose === 'pii') {
      const ownerUserId = typeof req.body?.ownerUserId === 'string' ? req.body.ownerUserId : '';
      const allowedPii =
        actor.role === 'admin' ||
        actor.role === 'hr' ||
        actor.role === 'finance' ||
        (ownerUserId && ownerUserId === actor.id);
      if (!allowedPii) {
        res.status(403).json({ error: 'Akses ditolak untuk mendekripsi data pribadi karyawan.' });
        return;
      }
    }
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (items.length > 200) {
      res.status(400).json({ error: 'Maksimal 200 item per permintaan dekripsi.' });
      return;
    }
    const results: Record<string, string> = {};
    for (const item of items) {
      if (!item || typeof item.key !== 'string' || !isEncryptedEnvelope(item.envelope)) continue;
      try {
        results[item.key] = decryptSecretEnvelope(item.envelope);
      } catch {
        results[item.key] = '';
      }
    }
    res.json({ results });
  });

  // Admin: Scan existing local JSON files for Firestore migration preview
  app.get('/api/migration/scan', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const store = readStore();
    const vault = readVaultFile();
    const counts: Record<string, number> = {
      users: store.users.length,
      auditLogs: store.auditLogs.length,
    };
    let oversizedCount = 0;
    let inlineBase64Count = 0;
    let totalBytes = 0;

    if (fs.existsSync(VAULT_PATH)) {
      totalBytes += fs.statSync(VAULT_PATH).size;
    }
    if (fs.existsSync(STORE_PATH)) {
      totalBytes += fs.statSync(STORE_PATH).size;
    }

    if (vault) {
      for (const [key, val] of Object.entries(vault)) {
        if (!Array.isArray(val)) continue;
        counts[key] = val.length;
        for (const item of val) {
          const serialized = JSON.stringify(item ?? {});
          if (serialized.length > 900_000) oversizedCount++;
          if (serialized.includes('"dataUrl":"data:')) inlineBase64Count++;
        }
      }
    }

    res.json({
      hasVaultFile: Boolean(vault),
      hasAuthFile: fs.existsSync(STORE_PATH),
      totalBytes,
      oversizedCount,
      inlineBase64Count,
      encryptionKeyConfigured: ENCRYPTION_KEY_CONFIGURED,
      counts,
    });
  });

  // Admin: Download complete local JSON backup archive before migrating
  app.get('/api/migration/export', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const store = readStore();
    const vault = readVaultFile();
    const archive = {
      exportedAt: new Date().toISOString(),
      users: store.users.map(sanitizeUser),
      auditLogs: store.auditLogs,
      publicRegistrations: store.publicRegistrations,
      vault,
    };
    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="aiva-skt-pre-migration-${new Date().toISOString().slice(0, 10)}.json"`
    );
    res.send(JSON.stringify(archive, null, 2));
  });

  // Admin: Provide sanitized JSON source records for idempotent Firestore batch migration
  app.get('/api/migration/source', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const store = readStore();
    const vault = readVaultFile();
    if (vault) {
      const { changed } = offloadInlineAttachments(vault, _req.authUser!.id);
      if (changed) writeVaultFile(vault);
    }
    res.json({
      users: store.users.map(sanitizeUser),
      auditLogs: store.auditLogs,
      vault,
    });
  });

  // Admin: List stored attachment files and total disk usage
  app.get('/api/uploads', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const files = readUploadsMeta();
    const totalBytes = files.reduce((sum, f) => sum + (Number(f.sizeBytes) || 0), 0);
    res.json({
      fileCount: files.length,
      totalBytes,
      files: files.map((f) => ({
        id: f.id,
        fileName: f.fileName,
        mimeType: f.mimeType,
        sizeBytes: f.sizeBytes,
        category: f.category,
        uploadedBy: f.uploadedBy,
        uploadedAt: f.uploadedAt,
        url: `/api/uploads/${f.id}`,
      })),
    });
  });

  // Authenticated (internal non-client): Upload attachment file to separate server storage
  app.post('/api/uploads', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    if (isClientRole(actor.role)) {
      res.status(403).json({ error: 'Portal Klien tidak diizinkan mengunggah file ke penyimpanan server.' });
      return;
    }
    const rawDataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const rawFileName = typeof req.body?.fileName === 'string' ? req.body.fileName : 'lampiran';
    const rawCategory = typeof req.body?.category === 'string' ? req.body.category : 'general';
    const match = INLINE_ATTACHMENT_DATA_URL_RE.exec(rawDataUrl);
    if (!match) {
      res.status(400).json({ error: 'Format file tidak valid. Gunakan JPG, PNG, WebP, atau PDF.' });
      return;
    }
    const matchedMime = match[1].toLowerCase();
    const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
    if (!hasValidMagicBytes(buffer, matchedMime)) {
      res.status(400).json({ error: 'Isi file tidak cocok dengan format yang dinyatakan (magic bytes invalid).' });
      return;
    }
    try {
      const meta = saveBufferAsUploadFile(buffer, matchedMime, rawFileName, actor.id, rawCategory);
      res.status(201).json({
        id: meta.id,
        fileName: meta.fileName,
        mimeType: meta.mimeType,
        sizeBytes: meta.sizeBytes,
        url: `/api/uploads/${meta.id}`,
        uploadedAt: meta.uploadedAt,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menyimpan file.' });
    }
  });

  // Authenticated: Serve stored attachment file with path-traversal and client-scope protection
  app.get('/api/uploads/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const fileId = String(req.params.id ?? '').trim();
    if (!UPLOAD_ID_REGEX.test(fileId)) {
      res.status(400).json({ error: 'ID lampiran tidak valid.' });
      return;
    }
    const meta = readUploadsMeta().find((m) => m.id === fileId);
    if (!meta) {
      res.status(404).json({ error: 'Lampiran tidak ditemukan.' });
      return;
    }
    if (isClientRole(actor.role)) {
      const vault = readVaultFile();
      if (!vault || !clientCanAccessUploadId(vault, actor, fileId)) {
        res.status(403).json({ error: 'Akses ke lampiran ini ditolak.' });
        return;
      }
    }
    const safeExt = ALLOWED_UPLOAD_MIMES[meta.mimeType] ?? '';
    if (!safeExt || meta.ext !== safeExt) {
      res.status(400).json({ error: 'Metadata lampiran tidak valid.' });
      return;
    }
    const resolvedPath = path.resolve(UPLOADS_DIR, `${meta.id}${safeExt}`);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'File lampiran tidak tersedia di disk.' });
      return;
    }
    const safeHeaderName = meta.fileName.replace(/["\\\r\n]/g, '_');
    res.setHeader('Content-Type', meta.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.setHeader('Content-Disposition', `inline; filename="${safeHeaderName}"`);
    res.sendFile(resolvedPath);
  });

  // Authenticated (internal non-client): Delete stored attachment file
  app.delete('/api/uploads/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    if (isClientRole(actor.role)) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const fileId = String(req.params.id ?? '').trim();
    if (!UPLOAD_ID_REGEX.test(fileId)) {
      res.status(400).json({ error: 'ID lampiran tidak valid.' });
      return;
    }
    const all = readUploadsMeta();
    const idx = all.findIndex((m) => m.id === fileId);
    if (idx === -1) {
      res.status(404).json({ error: 'Lampiran tidak ditemukan.' });
      return;
    }
    const meta = all[idx];
    const safeExt = ALLOWED_UPLOAD_MIMES[meta.mimeType] ?? '';
    if (safeExt && meta.ext === safeExt) {
      const resolvedPath = path.resolve(UPLOADS_DIR, `${meta.id}${safeExt}`);
      if (resolvedPath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolvedPath)) {
        try {
          fs.unlinkSync(resolvedPath);
        } catch {
          // Ignore already removed file
        }
      }
    }
    all.splice(idx, 1);
    writeUploadsMeta(all);
    res.json({ ok: true, id: fileId });
  });

  // =========================================================================
  // Encrypted Cloud File Manager (Self-Hosted Disk Store, AES-256-GCM at rest)
  // =========================================================================
  type CloudVisibility = 'internal_all' | 'management_only' | 'admin_only' | 'company_shared';
  const VALID_CLOUD_VISIBILITY = new Set<CloudVisibility>([
    'internal_all',
    'management_only',
    'admin_only',
    'company_shared',
  ]);
  const MAX_CLOUD_FILE_BYTES = 7 * 1024 * 1024; // 7 MB fits safely inside 10mb JSON parser
  const CLOUD_ID_REGEX = /^c[fd]_[a-f0-9-]{8,64}$/i;

  const ALLOWED_CLOUD_EXT_MIMES: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.txt': 'text/plain',
    '.csv': 'text/csv',
    '.json': 'application/json',
    '.doc': 'application/msword',
    '.xls': 'application/vnd.ms-excel',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    '.zip': 'application/zip',
  };
  const INLINE_PREVIEW_MIMES = new Set([
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'text/plain',
  ]);

  interface StoredCloudFolder {
    id: string;
    name: string;
    parentId: string | null;
    visibility: CloudVisibility;
    companyId: string | null;
    createdBy: string;
    createdByName: string;
    createdAt: string;
    updatedAt: string;
  }

  interface StoredCloudFile {
    id: string;
    originalName: string;
    folderId: string | null;
    mimeType: string;
    ext: string;
    sizeBytes: number;
    sha256: string;
    description: string;
    tags: string[];
    starred: boolean;
    visibility: CloudVisibility;
    companyId: string | null;
    encryptedAtRest: boolean;
    uploadedBy: string;
    uploadedByName: string;
    uploadedAt: string;
    updatedAt: string;
    trashedAt: string | null;
    trashedBy: string | null;
  }

  interface CloudMetaStore {
    folders: StoredCloudFolder[];
    files: StoredCloudFile[];
  }

  function ensureCloudStore(): void {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(CLOUD_FILES_DIR)) fs.mkdirSync(CLOUD_FILES_DIR, { recursive: true });
    if (!fs.existsSync(CLOUD_META_PATH)) {
      const initial: CloudMetaStore = { folders: [], files: [] };
      fs.writeFileSync(CLOUD_META_PATH, JSON.stringify(initial, null, 2), 'utf8');
    }
  }

  function readCloudMeta(): CloudMetaStore {
    if (pgRuntimeActive) {
      return structuredClone(
        (cloudMetaRuntimeCache as CloudMetaStore | null) ?? { folders: [], files: [] }
      );
    }
    ensureCloudStore();
    try {
      const parsed = JSON.parse(fs.readFileSync(CLOUD_META_PATH, 'utf8')) as Partial<CloudMetaStore>;
      return {
        folders: Array.isArray(parsed.folders) ? parsed.folders : [],
        files: Array.isArray(parsed.files) ? parsed.files : [],
      };
    } catch {
      return { folders: [], files: [] };
    }
  }

  function writeCloudMeta(meta: CloudMetaStore): void {
    if (pgRuntimeActive) {
      cloudMetaRuntimeCache = structuredClone(meta);
      enqueuePgSync('cloud', () =>
        syncCloudMetaToPg(
          meta as unknown as {
            folders: Record<string, unknown>[];
            files: Record<string, unknown>[];
          }
        )
      );
      return;
    }
    ensureCloudStore();
    const tmpPath = path.resolve(DATA_DIR, `.cloud_files_meta.${process.pid}.${Date.now()}.tmp`);
    if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
      throw new Error('Path metadata cloud tidak valid.');
    }
    fs.writeFileSync(tmpPath, JSON.stringify(meta, null, 2), 'utf8');
    fs.renameSync(tmpPath, CLOUD_META_PATH);
  }

  function resolveEncryptedCloudPath(fileId: string): string | null {
    if (!CLOUD_ID_REGEX.test(fileId)) return null;
    const p = path.resolve(CLOUD_FILES_DIR, `${fileId}.enc`);
    if (!p.startsWith(CLOUD_FILES_DIR + path.sep)) return null;
    return p;
  }

  function encryptCloudBuffer(plain: Buffer): Buffer {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', DERIVED_ENCRYPTION_KEY, iv);
    const ct = Buffer.concat([cipher.update(plain), cipher.final()]);
    const tag = cipher.getAuthTag();
    return Buffer.concat([iv, tag, ct]);
  }

  function decryptCloudBuffer(packed: Buffer): Buffer {
    if (packed.length < 28) {
      throw new Error('Format berkas terenkripsi tidak valid.');
    }
    const iv = packed.subarray(0, 12);
    const tag = packed.subarray(12, 28);
    const ct = packed.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', DERIVED_ENCRYPTION_KEY, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ct), decipher.final()]);
  }

  function hasValidCloudMagicBytes(buffer: Buffer, ext: string, mimeType: string): boolean {
    if (buffer.length === 0) return false;
    if (ext === '.jpg' || ext === '.jpeg' || ext === '.png' || ext === '.webp' || ext === '.pdf') {
      return hasValidMagicBytes(buffer, mimeType);
    }
    if (ext === '.zip' || ext === '.docx' || ext === '.xlsx' || ext === '.pptx') {
      return buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07);
    }
    if (ext === '.doc' || ext === '.xls') {
      return (
        buffer.length >= 8 &&
        buffer[0] === 0xd0 &&
        buffer[1] === 0xcf &&
        buffer[2] === 0x11 &&
        buffer[3] === 0xe0
      );
    }
    if (ext === '.txt' || ext === '.csv') {
      // Reject binary nulls in plain text files
      return !buffer.subarray(0, Math.min(buffer.length, 4096)).includes(0);
    }
    if (ext === '.json') {
      try {
        JSON.parse(buffer.toString('utf8'));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  function sanitizeCloudDisplayName(raw: string): string {
    const base = path.basename(String(raw || 'dokumen')).replace(/["\\\r\n\x00-\x1f<>:|?*]/g, '_').trim();
    return (base || 'dokumen').slice(0, 180);
  }

  function canReadCloudItem(
    user: StoredUser,
    item: { visibility: CloudVisibility; companyId: string | null; uploadedBy?: string; createdBy?: string }
  ): boolean {
    if (user.role === 'admin') return true;
    if (isClientRole(user.role)) {
      return item.visibility === 'company_shared' && Boolean(user.companyId) && item.companyId === user.companyId;
    }
    if (item.visibility === 'admin_only') return false;
    if (item.visibility === 'management_only') {
      return user.role === 'staff_admin' || user.role === 'hr' || user.role === 'finance';
    }
    return true; // internal_all or company_shared readable by internal staff
  }

  function canManageCloudFile(user: StoredUser, file: StoredCloudFile): boolean {
    if (user.role === 'admin') return true;
    if (isClientRole(user.role)) return false;
    if (file.uploadedBy === user.id) return true;
    if (user.role === 'staff_admin' && file.visibility !== 'admin_only') return true;
    return false;
  }

  function canSetVisibility(user: StoredUser, vis: CloudVisibility): boolean {
    if (user.role === 'admin') return true;
    if (vis === 'admin_only') return false;
    if (vis === 'management_only') {
      return user.role === 'staff_admin' || user.role === 'hr' || user.role === 'finance';
    }
    return !isClientRole(user.role);
  }

  function isFolderAncestor(folders: StoredCloudFolder[], candidateParentId: string, folderId: string): boolean {
    let curr: string | null = candidateParentId;
    const seen = new Set<string>();
    while (curr) {
      if (curr === folderId) return true;
      if (seen.has(curr)) return true;
      seen.add(curr);
      const found = folders.find((f) => f.id === curr);
      curr = found?.parentId ?? null;
    }
    return false;
  }

  // List authorized folders, files, and storage metrics
  app.get('/api/cloud/items', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const meta = readCloudMeta();
    const visibleFolders = meta.folders.filter((f) => canReadCloudItem(actor, f));
    const visibleFiles = meta.files.filter((f) => {
      if (!canReadCloudItem(actor, f)) return false;
      if (isClientRole(actor.role) && f.trashedAt) return false;
      return true;
    });
    const activeFiles = visibleFiles.filter((f) => !f.trashedAt);
    const totalBytes = activeFiles.reduce((sum, f) => sum + (Number(f.sizeBytes) || 0), 0);
    const trashedCount = visibleFiles.filter((f) => Boolean(f.trashedAt)).length;

    res.json({
      folders: visibleFolders,
      files: visibleFiles,
      stats: {
        totalFiles: activeFiles.length,
        totalBytes,
        trashedCount,
        foldersCount: visibleFolders.length,
        encryptedFilesCount: activeFiles.filter((f) => f.encryptedAtRest).length,
        encryptionKeyConfigured: ENCRYPTION_KEY_CONFIGURED,
        maxUploadBytes: MAX_CLOUD_FILE_BYTES,
      },
    });
  });

  // Create folder
  app.post('/api/cloud/folders', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    if (isClientRole(actor.role)) {
      res.status(403).json({ error: 'Akun klien tidak dapat membuat folder.' });
      return;
    }
    const name = cleanText(req.body?.name, 100).replace(/[/\\<>:"|?*\x00-\x1f]/g, '_');
    if (name.length < 1) {
      res.status(400).json({ error: 'Nama folder wajib diisi.' });
      return;
    }
    const parentIdRaw = typeof req.body?.parentId === 'string' && req.body.parentId.trim() ? req.body.parentId.trim() : null;
    const visibilityRaw = (req.body?.visibility ?? 'internal_all') as CloudVisibility;
    const visibility: CloudVisibility = VALID_CLOUD_VISIBILITY.has(visibilityRaw) ? visibilityRaw : 'internal_all';
    if (!canSetVisibility(actor, visibility)) {
      res.status(403).json({ error: 'Anda tidak memiliki izin untuk tingkat akses folder ini.' });
      return;
    }
    const companyId =
      visibility === 'company_shared' && typeof req.body?.companyId === 'string' && req.body.companyId.trim()
        ? req.body.companyId.trim().slice(0, 120)
        : null;
    if (visibility === 'company_shared' && !companyId) {
      res.status(400).json({ error: 'Pilih perusahaan klien saat membagikan folder ke klien.' });
      return;
    }

    const meta = readCloudMeta();
    if (parentIdRaw && !meta.folders.some((f) => f.id === parentIdRaw && canReadCloudItem(actor, f))) {
      res.status(404).json({ error: 'Folder induk tidak ditemukan atau akses ditolak.' });
      return;
    }

    const now = new Date().toISOString();
    const folder: StoredCloudFolder = {
      id: `cf_${crypto.randomUUID()}`,
      name,
      parentId: parentIdRaw,
      visibility,
      companyId,
      createdBy: actor.id,
      createdByName: actor.name,
      createdAt: now,
      updatedAt: now,
    };
    meta.folders.push(folder);
    writeCloudMeta(meta);

    const store = readStore();
    appendAudit(store, actor, {
      action: 'CREATE',
      module: 'Cloud Dokumen',
      targetLabel: folder.name,
      detail: `Membuat folder cloud "${folder.name}" (${folder.visibility}).`,
      companyId: folder.companyId,
    });
    writeStore(store);

    res.status(201).json({ folder });
  });

  // Update folder (rename / move / visibility)
  app.patch('/api/cloud/folders/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    if (isClientRole(actor.role)) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const folderId = String(req.params.id ?? '').trim();
    if (!CLOUD_ID_REGEX.test(folderId)) {
      res.status(400).json({ error: 'ID folder tidak valid.' });
      return;
    }
    const meta = readCloudMeta();
    const idx = meta.folders.findIndex((f) => f.id === folderId);
    if (idx === -1) {
      res.status(404).json({ error: 'Folder tidak ditemukan.' });
      return;
    }
    const existing = meta.folders[idx];
    if (actor.role !== 'admin' && existing.createdBy !== actor.id && actor.role !== 'staff_admin') {
      res.status(403).json({ error: 'Anda tidak memiliki izin mengubah folder ini.' });
      return;
    }

    if (typeof req.body?.name === 'string') {
      const nextName = cleanText(req.body.name, 100).replace(/[/\\<>:"|?*\x00-\x1f]/g, '_');
      if (!nextName) {
        res.status(400).json({ error: 'Nama folder tidak boleh kosong.' });
        return;
      }
      existing.name = nextName;
    }
    if (req.body?.parentId !== undefined) {
      const nextParent =
        typeof req.body.parentId === 'string' && req.body.parentId.trim() ? req.body.parentId.trim() : null;
      if (nextParent === folderId || (nextParent && isFolderAncestor(meta.folders, nextParent, folderId))) {
        res.status(400).json({ error: 'Tidak dapat memindahkan folder ke dalam dirinya sendiri.' });
        return;
      }
      if (nextParent && !meta.folders.some((f) => f.id === nextParent)) {
        res.status(404).json({ error: 'Folder tujuan tidak ditemukan.' });
        return;
      }
      existing.parentId = nextParent;
    }
    if (typeof req.body?.visibility === 'string' && VALID_CLOUD_VISIBILITY.has(req.body.visibility as CloudVisibility)) {
      const nextVis = req.body.visibility as CloudVisibility;
      if (!canSetVisibility(actor, nextVis)) {
        res.status(403).json({ error: 'Tidak memiliki izin untuk tingkat akses ini.' });
        return;
      }
      existing.visibility = nextVis;
      existing.companyId =
        nextVis === 'company_shared' && typeof req.body?.companyId === 'string' && req.body.companyId.trim()
          ? req.body.companyId.trim().slice(0, 120)
          : nextVis === 'company_shared'
          ? existing.companyId
          : null;
    }
    existing.updatedAt = new Date().toISOString();
    meta.folders[idx] = existing;
    writeCloudMeta(meta);
    res.json({ folder: existing });
  });

  // Delete folder (moves child folders & files up to parent so data is never lost silently)
  app.delete('/api/cloud/folders/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    if (isClientRole(actor.role)) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const folderId = String(req.params.id ?? '').trim();
    if (!CLOUD_ID_REGEX.test(folderId)) {
      res.status(400).json({ error: 'ID folder tidak valid.' });
      return;
    }
    const meta = readCloudMeta();
    const idx = meta.folders.findIndex((f) => f.id === folderId);
    if (idx === -1) {
      res.status(404).json({ error: 'Folder tidak ditemukan.' });
      return;
    }
    const target = meta.folders[idx];
    if (actor.role !== 'admin' && target.createdBy !== actor.id) {
      res.status(403).json({ error: 'Hanya pembuat folder atau Admin yang dapat menghapus folder.' });
      return;
    }
    meta.folders.forEach((f) => {
      if (f.parentId === folderId) f.parentId = target.parentId;
    });
    meta.files.forEach((f) => {
      if (f.folderId === folderId) f.folderId = target.parentId;
    });
    meta.folders.splice(idx, 1);
    writeCloudMeta(meta);

    const store = readStore();
    appendAudit(store, actor, {
      action: 'DELETE',
      module: 'Cloud Dokumen',
      targetLabel: target.name,
      detail: `Menghapus folder cloud "${target.name}". Isi dipindahkan ke folder induk.`,
    });
    writeStore(store);

    res.json({ ok: true, id: folderId });
  });

  // Upload & encrypt file at rest (AES-256-GCM)
  app.post('/api/cloud/upload', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    if (isClientRole(actor.role)) {
      res.status(403).json({ error: 'Akun klien tidak dapat mengunggah file ke Cloud File Manager.' });
      return;
    }
    const originalName = sanitizeCloudDisplayName(String(req.body?.fileName ?? 'dokumen'));
    const ext = path.extname(originalName).toLowerCase();
    const canonicalMime = ALLOWED_CLOUD_EXT_MIMES[ext];
    if (!canonicalMime) {
      res.status(400).json({
        error: `Ekstensi "${ext || 'tanpa ekstensi'}" tidak didukung. Gunakan PDF, JPG, PNG, WebP, DOCX, XLSX, PPTX, DOC, XLS, TXT, CSV, JSON, atau ZIP.`,
      });
      return;
    }
    const base64 = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64.replace(/\s+/g, '') : '';
    if (!base64) {
      res.status(400).json({ error: 'Isi berkas kosong.' });
      return;
    }
    const plainBuffer = Buffer.from(base64, 'base64');
    if (plainBuffer.length === 0) {
      res.status(400).json({ error: 'Berkas kosong atau gagal dibaca.' });
      return;
    }
    if (plainBuffer.length > MAX_CLOUD_FILE_BYTES) {
      res.status(400).json({
        error: `Ukuran berkas melebihi batas maksimal ${Math.floor(MAX_CLOUD_FILE_BYTES / (1024 * 1024))} MB.`,
      });
      return;
    }
    if (!hasValidCloudMagicBytes(plainBuffer, ext, canonicalMime)) {
      res.status(400).json({
        error: 'Isi berkas tidak cocok dengan format/ekstensi yang dipilih.',
      });
      return;
    }

    const visibilityRaw = (req.body?.visibility ?? 'internal_all') as CloudVisibility;
    const visibility: CloudVisibility = VALID_CLOUD_VISIBILITY.has(visibilityRaw) ? visibilityRaw : 'internal_all';
    if (!canSetVisibility(actor, visibility)) {
      res.status(403).json({ error: 'Anda tidak memiliki izin menetapkan tingkat akses ini.' });
      return;
    }
    const companyId =
      visibility === 'company_shared' && typeof req.body?.companyId === 'string' && req.body.companyId.trim()
        ? req.body.companyId.trim().slice(0, 120)
        : null;
    if (visibility === 'company_shared' && !companyId) {
      res.status(400).json({ error: 'Pilih perusahaan klien saat membagikan file ke klien.' });
      return;
    }

    const meta = readCloudMeta();
    const folderId =
      typeof req.body?.folderId === 'string' && req.body.folderId.trim() ? req.body.folderId.trim() : null;
    if (folderId && !meta.folders.some((f) => f.id === folderId && canReadCloudItem(actor, f))) {
      res.status(404).json({ error: 'Folder tujuan tidak ditemukan atau akses ditolak.' });
      return;
    }

    const id = `cd_${crypto.randomUUID()}`;
    const encPath = resolveEncryptedCloudPath(id);
    if (!encPath) {
      res.status(500).json({ error: 'Gagal menentukan lokasi penyimpanan.' });
      return;
    }

    const sha256 = crypto.createHash('sha256').update(plainBuffer).digest('hex');
    const encryptedBlob = encryptCloudBuffer(plainBuffer);
    ensureCloudStore();
    fs.writeFileSync(encPath, encryptedBlob);

    const rawTags = Array.isArray(req.body?.tags) ? req.body.tags : [];
    const tags = rawTags
      .filter((t: unknown): t is string => typeof t === 'string' && t.trim().length > 0)
      .map((t: string) => t.trim().slice(0, 32))
      .slice(0, 8);

    const now = new Date().toISOString();
    const record: StoredCloudFile = {
      id,
      originalName,
      folderId,
      mimeType: canonicalMime,
      ext,
      sizeBytes: plainBuffer.length,
      sha256,
      description: cleanText(req.body?.description, 400),
      tags,
      starred: false,
      visibility,
      companyId,
      encryptedAtRest: true,
      uploadedBy: actor.id,
      uploadedByName: actor.name,
      uploadedAt: now,
      updatedAt: now,
      trashedAt: null,
      trashedBy: null,
    };

    meta.files.unshift(record);
    writeCloudMeta(meta);

    const store = readStore();
    appendAudit(store, actor, {
      action: 'CREATE',
      module: 'Cloud Dokumen',
      targetLabel: record.originalName,
      detail: `Mengunggah dokumen terenkripsi (${record.sizeBytes} bytes, ${record.visibility}).`,
      companyId: record.companyId,
    });
    writeStore(store);

    res.status(201).json({ file: record });
  });

  // Decrypt & stream file content (inline preview allowed only for safe raster/PDF/text)
  app.get('/api/cloud/files/:id/content', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const fileId = String(req.params.id ?? '').trim();
    const encPath = resolveEncryptedCloudPath(fileId);
    if (!encPath) {
      res.status(400).json({ error: 'ID berkas tidak valid.' });
      return;
    }
    const meta = readCloudMeta();
    const file = meta.files.find((f) => f.id === fileId);
    if (!file) {
      res.status(404).json({ error: 'Berkas tidak ditemukan.' });
      return;
    }
    if (!canReadCloudItem(actor, file) || (isClientRole(actor.role) && file.trashedAt)) {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke dokumen ini.' });
      return;
    }
    if (!fs.existsSync(encPath)) {
      res.status(404).json({ error: 'Berkas terenkripsi tidak ditemukan di server.' });
      return;
    }
    try {
      const packed = fs.readFileSync(encPath);
      const plain = file.encryptedAtRest ? decryptCloudBuffer(packed) : packed;
      const forceDownload = req.query.download === '1';
      const canInline = !forceDownload && INLINE_PREVIEW_MIMES.has(file.mimeType);
      const safeHeaderName = sanitizeCloudDisplayName(file.originalName);
      res.setHeader('Content-Type', file.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader(
        'Content-Disposition',
        `${canInline ? 'inline' : 'attachment'}; filename="${safeHeaderName}"`
      );
      res.send(plain);
    } catch {
      res.status(500).json({
        error: 'Gagal mendekripsi berkas. Pastikan VAULT_ENCRYPTION_KEY sesuai dengan saat unggah.',
      });
    }
  });

  // Update file metadata (rename, move, star, description, tags, visibility)
  app.patch('/api/cloud/files/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const fileId = String(req.params.id ?? '').trim();
    if (!CLOUD_ID_REGEX.test(fileId)) {
      res.status(400).json({ error: 'ID berkas tidak valid.' });
      return;
    }
    const meta = readCloudMeta();
    const idx = meta.files.findIndex((f) => f.id === fileId);
    if (idx === -1) {
      res.status(404).json({ error: 'Berkas tidak ditemukan.' });
      return;
    }
    const existing = meta.files[idx];
    if (!canManageCloudFile(actor, existing)) {
      res.status(403).json({ error: 'Anda tidak memiliki izin mengubah dokumen ini.' });
      return;
    }

    if (typeof req.body?.originalName === 'string') {
      const nextName = sanitizeCloudDisplayName(req.body.originalName);
      // Preserve original verified extension so users can't bypass extension checks on rename
      const nextBase = nextName.endsWith(existing.ext) ? nextName : `${nextName.replace(/\.[^.]+$/, '')}${existing.ext}`;
      existing.originalName = nextBase.slice(0, 180);
    }
    if (req.body?.folderId !== undefined) {
      const nextFolderId =
        typeof req.body.folderId === 'string' && req.body.folderId.trim() ? req.body.folderId.trim() : null;
      if (nextFolderId && !meta.folders.some((f) => f.id === nextFolderId && canReadCloudItem(actor, f))) {
        res.status(404).json({ error: 'Folder tujuan tidak ditemukan.' });
        return;
      }
      existing.folderId = nextFolderId;
    }
    if (typeof req.body?.starred === 'boolean') {
      existing.starred = req.body.starred;
    }
    if (typeof req.body?.description === 'string') {
      existing.description = cleanText(req.body.description, 400);
    }
    if (Array.isArray(req.body?.tags)) {
      existing.tags = req.body.tags
        .filter((t: unknown): t is string => typeof t === 'string' && t.trim().length > 0)
        .map((t: string) => t.trim().slice(0, 32))
        .slice(0, 8);
    }
    if (typeof req.body?.visibility === 'string' && VALID_CLOUD_VISIBILITY.has(req.body.visibility as CloudVisibility)) {
      const nextVis = req.body.visibility as CloudVisibility;
      if (!canSetVisibility(actor, nextVis)) {
        res.status(403).json({ error: 'Anda tidak memiliki izin untuk tingkat akses ini.' });
        return;
      }
      existing.visibility = nextVis;
      if (nextVis === 'company_shared') {
        const nextCompanyId =
          typeof req.body?.companyId === 'string' && req.body.companyId.trim()
            ? req.body.companyId.trim().slice(0, 120)
            : existing.companyId;
        if (!nextCompanyId) {
          res.status(400).json({ error: 'Pilih perusahaan klien saat membagikan file ke klien.' });
          return;
        }
        existing.companyId = nextCompanyId;
      } else {
        existing.companyId = null;
      }
    }
    existing.updatedAt = new Date().toISOString();
    meta.files[idx] = existing;
    writeCloudMeta(meta);
    res.json({ file: existing });
  });

  // Soft-delete to Trash OR permanent delete (?permanent=1)
  app.delete('/api/cloud/files/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const fileId = String(req.params.id ?? '').trim();
    const encPath = resolveEncryptedCloudPath(fileId);
    if (!encPath) {
      res.status(400).json({ error: 'ID berkas tidak valid.' });
      return;
    }
    const meta = readCloudMeta();
    const idx = meta.files.findIndex((f) => f.id === fileId);
    if (idx === -1) {
      res.status(404).json({ error: 'Berkas tidak ditemukan.' });
      return;
    }
    const file = meta.files[idx];
    if (!canManageCloudFile(actor, file)) {
      res.status(403).json({ error: 'Anda tidak memiliki izin menghapus dokumen ini.' });
      return;
    }
    const permanent = req.query.permanent === '1';
    if (permanent) {
      if (actor.role !== 'admin' && file.uploadedBy !== actor.id) {
        res.status(403).json({ error: 'Hanya pemilik dokumen atau Admin yang dapat menghapus permanen.' });
        return;
      }
      if (fs.existsSync(encPath)) {
        try {
          fs.unlinkSync(encPath);
        } catch {
          // already removed
        }
      }
      meta.files.splice(idx, 1);
    } else {
      file.trashedAt = new Date().toISOString();
      file.trashedBy = actor.id;
      file.updatedAt = file.trashedAt;
      meta.files[idx] = file;
    }
    writeCloudMeta(meta);

    const store = readStore();
    appendAudit(store, actor, {
      action: 'DELETE',
      module: 'Cloud Dokumen',
      targetLabel: file.originalName,
      detail: permanent
        ? `Menghapus permanen dokumen "${file.originalName}".`
        : `Memindahkan dokumen "${file.originalName}" ke Sampah.`,
    });
    writeStore(store);

    res.json({ ok: true, id: fileId, permanent });
  });

  // Restore soft-deleted file from Trash
  app.post('/api/cloud/files/:id/restore', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const fileId = String(req.params.id ?? '').trim();
    if (!CLOUD_ID_REGEX.test(fileId)) {
      res.status(400).json({ error: 'ID berkas tidak valid.' });
      return;
    }
    const meta = readCloudMeta();
    const idx = meta.files.findIndex((f) => f.id === fileId);
    if (idx === -1) {
      res.status(404).json({ error: 'Berkas tidak ditemukan.' });
      return;
    }
    const file = meta.files[idx];
    if (!canManageCloudFile(actor, file)) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    file.trashedAt = null;
    file.trashedBy = null;
    file.updatedAt = new Date().toISOString();
    meta.files[idx] = file;
    writeCloudMeta(meta);
    res.json({ file });
  });

  // Admin-only Encrypted Backup Export (re-verifies Admin password!)
  app.post('/api/cloud/backup', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const adminPassword = typeof req.body?.adminPassword === 'string' ? req.body.adminPassword : '';
    const rateKey = getLoginRateKey(req, `cloud-backup:${actor.email}`);
    if (isLoginRateLimited(rateKey)) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan kata sandi backup gagal. Coba lagi beberapa menit lagi.',
      });
      return;
    }
    if (!adminPassword || !verifyPassword(adminPassword, actor.salt, actor.passwordHash)) {
      recordLoginFailure(rateKey);
      const store = readStore();
      appendAudit(store, actor, {
        action: 'LOGIN_FAILED',
        module: 'Cloud Dokumen',
        targetLabel: 'Verifikasi Backup Terenkripsi',
        detail: 'Kata sandi administrator tidak sesuai saat meminta ekspor backup terenkripsi.',
      });
      writeStore(store);
      res.status(401).json({ error: 'Kata sandi administrator tidak sesuai.' });
      return;
    }
    clearLoginFailures(rateKey);

    const meta = readCloudMeta();
    const encryptedBlobs: Record<string, string> = {};
    let includedCount = 0;
    for (const file of meta.files) {
      const encPath = resolveEncryptedCloudPath(file.id);
      if (!encPath || !fs.existsSync(encPath)) continue;
      encryptedBlobs[file.id] = fs.readFileSync(encPath).toString('base64');
      includedCount++;
    }

    const bundlePayload = {
      format: 'aiva-skt-cloud-backup',
      version: 1,
      encryptionAlgorithm: 'aes-256-gcm',
      keyVersion: 'v1',
      exportedAt: new Date().toISOString(),
      exportedBy: actor.email,
      folders: meta.folders,
      files: meta.files,
      encryptedBlobs,
    };
    const serialized = JSON.stringify(bundlePayload);
    const manifestSha256 = crypto.createHash('sha256').update(serialized).digest('hex');

    const store = readStore();
    appendAudit(store, actor, {
      action: 'EXPORT',
      module: 'Cloud Dokumen',
      targetLabel: `Backup Terenkripsi (${includedCount} berkas)`,
      detail: `Mengunduh paket cadangan cloud terenkripsi AES-256-GCM. SHA-256: ${manifestSha256.slice(0, 16)}...`,
    });
    writeStore(store);

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Backup-File-Count', String(includedCount));
    res.setHeader('X-Backup-Manifest-Sha256', manifestSha256);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="aiva-skt-cloud-backup-${new Date().toISOString().slice(0, 10)}.aivabak.json"`
    );
    res.send(serialized);
  });

  // =========================================================================
  // Self-Hosted PostgreSQL Status, Migration & Unified Encrypted Backup/Restore
  // =========================================================================
  function readLocalBackupHistory(): BackupHistoryRecord[] {
    try {
      if (!fs.existsSync(BACKUP_HISTORY_PATH)) return [];
      const parsed = JSON.parse(fs.readFileSync(BACKUP_HISTORY_PATH, 'utf8'));
      return Array.isArray(parsed) ? (parsed as BackupHistoryRecord[]) : [];
    } catch {
      return [];
    }
  }

  async function saveBackupHistory(entry: BackupHistoryRecord): Promise<void> {
    if (isPostgresConfigured()) {
      try {
        await recordBackupHistoryPg(entry);
        return;
      } catch {
        // Fallback to local JSON history so record is never silently lost
      }
    }
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const list = readLocalBackupHistory();
    list.unshift(entry);
    const trimmed = list.slice(0, 100);
    const tmp = path.resolve(DATA_DIR, `.backup_history.${process.pid}.${Date.now()}.tmp`);
    if (!tmp.startsWith(DATA_DIR + path.sep)) return;
    fs.writeFileSync(tmp, JSON.stringify(trimmed, null, 2), 'utf8');
    fs.renameSync(tmp, BACKUP_HISTORY_PATH);
  }

  async function getBackupHistoryList(limit = 20): Promise<BackupHistoryRecord[]> {
    if (isPostgresConfigured()) {
      try {
        const pgRows = await listBackupHistoryPg(limit);
        if (pgRows.length > 0) return pgRows;
      } catch {
        // Fallback below
      }
    }
    return readLocalBackupHistory().slice(0, limit);
  }

  interface EncryptedFullArchive {
    format: 'aiva-skt-full-backup';
    version: 1;
    alg: 'aes-256-gcm';
    kdf: 'scrypt-passphrase' | 'server-key';
    salt?: string;
    iv: string;
    tag: string;
    ct: string;
    sha256: string;
    createdAt: string;
    exportedBy: string;
    notes: string;
  }

  function encryptFullArchive(
    plainObj: Record<string, unknown>,
    exportedBy: string,
    notes: string,
    passphrase: string
  ): { serialized: string; archive: EncryptedFullArchive } {
    const plainBuf = Buffer.from(JSON.stringify(plainObj), 'utf8');
    const iv = crypto.randomBytes(12);
    let key: Buffer;
    let kdf: 'scrypt-passphrase' | 'server-key';
    let saltB64: string | undefined;

    if (passphrase) {
      const salt = crypto.randomBytes(16);
      saltB64 = salt.toString('base64');
      key = crypto.scryptSync(passphrase, salt, 32);
      kdf = 'scrypt-passphrase';
    } else {
      key = DERIVED_ENCRYPTION_KEY;
      kdf = 'server-key';
    }

    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const ct = Buffer.concat([cipher.update(plainBuf), cipher.final()]);
    const tag = cipher.getAuthTag();
    const ctB64 = ct.toString('base64');
    const sha256 = crypto.createHash('sha256').update(ct).digest('hex');

    const archive: EncryptedFullArchive = {
      format: 'aiva-skt-full-backup',
      version: 1,
      alg: 'aes-256-gcm',
      kdf,
      ...(saltB64 ? { salt: saltB64 } : {}),
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      ct: ctB64,
      sha256,
      createdAt: new Date().toISOString(),
      exportedBy,
      notes: notes.slice(0, 240),
    };
    return { serialized: JSON.stringify(archive, null, 2), archive };
  }

  function decryptFullArchive(rawContent: string, passphrase: string): {
    archive: EncryptedFullArchive;
    payload: Record<string, unknown>;
  } {
    let parsed: EncryptedFullArchive;
    try {
      parsed = JSON.parse(rawContent) as EncryptedFullArchive;
    } catch {
      throw new Error('Format berkas backup tidak valid (bukan JSON arsip AIVA SKT).');
    }
    if (!parsed || parsed.format !== 'aiva-skt-full-backup' || parsed.alg !== 'aes-256-gcm') {
      throw new Error('Berkas ini bukan arsip backup terenkripsi AIVA SKT yang sah.');
    }
    if (!parsed.iv || !parsed.tag || !parsed.ct || !parsed.sha256) {
      throw new Error('Struktur arsip backup tidak lengkap atau rusak.');
    }
    const ctBuf = Buffer.from(parsed.ct, 'base64');
    const actualSha = crypto.createHash('sha256').update(ctBuf).digest('hex');
    if (actualSha !== parsed.sha256) {
      throw new Error('Integritas berkas backup gagal (checksum SHA-256 tidak cocok).');
    }

    let key: Buffer;
    if (parsed.kdf === 'scrypt-passphrase') {
      if (!passphrase || !parsed.salt) {
        throw new Error('Arsip ini dilindungi passphrase backup. Masukkan passphrase yang benar.');
      }
      key = crypto.scryptSync(passphrase, Buffer.from(parsed.salt, 'base64'), 32);
    } else {
      key = DERIVED_ENCRYPTION_KEY;
    }

    try {
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parsed.iv, 'base64'));
      decipher.setAuthTag(Buffer.from(parsed.tag, 'base64'));
      const plainBuf = Buffer.concat([decipher.update(ctBuf), decipher.final()]);
      const payload = JSON.parse(plainBuf.toString('utf8')) as Record<string, unknown>;
      return { archive: parsed, payload };
    } catch {
      throw new Error(
        parsed.kdf === 'scrypt-passphrase'
          ? 'Gagal mendekripsi arsip backup. Periksa kembali passphrase arsip Anda.'
          : 'Gagal mendekripsi arsip backup. Pastikan VAULT_ENCRYPTION_KEY sama dengan saat backup dibuat.'
      );
    }
  }

  function summarizeFullPayload(payload: Record<string, unknown>) {
    const authObj = (payload.auth ?? {}) as Record<string, unknown>;
    const vaultObj = (payload.vault ?? null) as Record<string, unknown> | null;
    const cloudObj = (payload.cloudMeta ?? {}) as Record<string, unknown>;
    const uploadsArr = Array.isArray(payload.uploadsMeta) ? payload.uploadsMeta : [];
    const usersCount = Array.isArray(authObj.users) ? authObj.users.length : 0;
    const auditCount = Array.isArray(authObj.auditLogs) ? authObj.auditLogs.length : 0;
    const cloudFoldersCount = Array.isArray(cloudObj.folders) ? cloudObj.folders.length : 0;
    const cloudFilesCount = Array.isArray(cloudObj.files) ? cloudObj.files.length : 0;
    const companiesCount = vaultObj && Array.isArray(vaultObj.companies) ? vaultObj.companies.length : 0;
    const entriesCount = vaultObj && Array.isArray(vaultObj.entries) ? vaultObj.entries.length : 0;
    const invoicesCount = vaultObj && Array.isArray(vaultObj.clientInvoices) ? vaultObj.clientInvoices.length : 0;
    const employeesCount = vaultObj && Array.isArray(vaultObj.employeeProfiles) ? vaultObj.employeeProfiles.length : 0;

    return {
      users: usersCount,
      auditLogs: auditCount,
      companies: companiesCount,
      entries: entriesCount,
      invoices: invoicesCount,
      employees: employeesCount,
      cloudFolders: cloudFoldersCount,
      cloudFiles: cloudFilesCount,
      uploads: uploadsArr.length,
    };
  }

  // Admin: Self-host storage & PostgreSQL posture + recent backup history
  app.get('/api/system/storage-status', requireAuth, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
    const pg = await checkPostgresHealth();
    const cloudMeta = readCloudMeta();
    const uploadsMeta = readUploadsMeta();
    const store = readStore();
    const vault = readVaultFile();
    const activeCloudFiles = cloudMeta.files.filter((f) => !f.trashedAt);
    const cloudBytes = activeCloudFiles.reduce((s, f) => s + (Number(f.sizeBytes) || 0), 0);
    const history = await getBackupHistoryList(15);

    res.json({
      activeBackend: pgRuntimeActive && pg.connected ? 'postgresql' : 'json_local',
      encryptionKeyConfigured: ENCRYPTION_KEY_CONFIGURED,
      postgres: pg,
      localSummary: {
        users: store.users.length,
        auditLogs: store.auditLogs.length,
        hasVault: Boolean(vault),
        companies: vault && Array.isArray(vault.companies) ? vault.companies.length : 0,
        entries: vault && Array.isArray(vault.entries) ? vault.entries.length : 0,
        cloudFolders: cloudMeta.folders.length,
        cloudFiles: activeCloudFiles.length,
        cloudBytes,
        uploadsCount: uploadsMeta.length,
      },
      backupHistory: history,
    });
  });

  // Admin: Trigger atomic JSON -> PostgreSQL migration (requires Admin password verification)
  app.post('/api/system/postgres/migrate', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const adminPassword = typeof req.body?.adminPassword === 'string' ? req.body.adminPassword : '';
    const rateKey = getLoginRateKey(req, `pg-migrate:${actor.email}`);
    if (isLoginRateLimited(rateKey)) {
      res.status(429).json({ error: 'Terlalu banyak percobaan gagal. Coba beberapa menit lagi.' });
      return;
    }
    if (!adminPassword || !verifyPassword(adminPassword, actor.salt, actor.passwordHash)) {
      recordLoginFailure(rateKey);
      res.status(401).json({ error: 'Kata sandi administrator tidak sesuai.' });
      return;
    }
    clearLoginFailures(rateKey);

    if (!isPostgresConfigured()) {
      res.status(400).json({
        error: 'DATABASE_URL belum diatur di environment server. Jalankan PostgreSQL self-host dan atur DATABASE_URL terlebih dahulu.',
      });
      return;
    }

    try {
      const store = readStore();
      const vault = readVaultFile();
      const uploadsMeta = readUploadsMeta();
      const cloudMeta = readCloudMeta();

      const counts = await migrateJsonSnapshotToPostgres({
        users: store.users as unknown as Record<string, unknown>[],
        auditLogs: store.auditLogs as unknown as Record<string, unknown>[],
        publicRegistrations: store.publicRegistrations as unknown as Record<string, unknown>[],
        vault,
        uploadsMeta: uploadsMeta as unknown as Record<string, unknown>[],
        cloudFolders: cloudMeta.folders as unknown as Record<string, unknown>[],
        cloudFiles: cloudMeta.files as unknown as Record<string, unknown>[],
        encryptSecret: encryptSecretString,
      });

      appendAudit(store, actor, {
        action: 'UPDATE',
        module: 'Sistem',
        targetLabel: 'Migrasi ke PostgreSQL',
        detail: `Migrasi atomik selesai. Total tabel termigrasi: ${Object.keys(counts).length}.`,
      });
      writeStore(store);

      res.json({ ok: true, counts });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal menjalankan migrasi PostgreSQL.',
      });
    }
  });

  // Admin: Unified Full-System Encrypted Backup Export (.aivafull.enc.json)
  app.post('/api/backup/full-export', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const adminPassword = typeof req.body?.adminPassword === 'string' ? req.body.adminPassword : '';
    const archivePassphrase = typeof req.body?.archivePassphrase === 'string' ? req.body.archivePassphrase.trim() : '';
    const notes = cleanText(req.body?.notes, 240);

    const rateKey = getLoginRateKey(req, `full-backup:${actor.email}`);
    if (isLoginRateLimited(rateKey)) {
      res.status(429).json({ error: 'Terlalu banyak percobaan kata sandi gagal. Coba beberapa menit lagi.' });
      return;
    }
    if (!adminPassword || !verifyPassword(adminPassword, actor.salt, actor.passwordHash)) {
      recordLoginFailure(rateKey);
      const store = readStore();
      appendAudit(store, actor, {
        action: 'LOGIN_FAILED',
        module: 'Sistem',
        targetLabel: 'Backup Penuh Terenkripsi',
        detail: 'Verifikasi kata sandi administrator gagal saat meminta ekspor backup penuh.',
      });
      writeStore(store);
      res.status(401).json({ error: 'Kata sandi administrator tidak sesuai.' });
      return;
    }
    if (archivePassphrase && archivePassphrase.length < 8) {
      res.status(400).json({ error: 'Passphrase arsip opsional minimal 8 karakter.' });
      return;
    }
    clearLoginFailures(rateKey);

    const store = readStore();
    const vault = readVaultFile();
    const uploadsMeta = readUploadsMeta();
    const cloudMeta = readCloudMeta();

    const cloudBlobs: Record<string, string> = {};
    let fileCount = 0;
    for (const f of cloudMeta.files) {
      const p = resolveEncryptedCloudPath(f.id);
      if (p && fs.existsSync(p)) {
        cloudBlobs[f.id] = fs.readFileSync(p).toString('base64');
        fileCount++;
      }
    }

    const uploadBlobs: Record<string, string> = {};
    for (const u of uploadsMeta) {
      const safeExt = ALLOWED_UPLOAD_MIMES[u.mimeType] ?? '';
      if (!safeExt || u.ext !== safeExt) continue;
      const p = path.resolve(UPLOADS_DIR, `${u.id}${safeExt}`);
      if (p.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(p)) {
        uploadBlobs[u.id] = fs.readFileSync(p).toString('base64');
        fileCount++;
      }
    }

    const plainPayload = {
      exportedAt: new Date().toISOString(),
      exportedBy: actor.email,
      auth: store,
      vault,
      uploadsMeta,
      uploadBlobs,
      cloudMeta,
      cloudBlobs,
    };

    const { serialized, archive } = encryptFullArchive(
      plainPayload,
      actor.email,
      notes,
      archivePassphrase
    );
    const counts = summarizeFullPayload(plainPayload);
    const recordCount =
      counts.users + counts.companies + counts.entries + counts.invoices + counts.employees;

    await saveBackupHistory({
      id: `bak_${crypto.randomUUID()}`,
      backupType: 'full_encrypted',
      exportedBy: actor.email,
      fileCount,
      recordCount,
      totalBytes: Buffer.byteLength(serialized, 'utf8'),
      sha256Manifest: archive.sha256,
      encrypted: true,
      encryptionMode: archive.kdf === 'scrypt-passphrase' ? 'passphrase' : 'server_key',
      status: 'completed',
      notes: notes || 'Backup penuh sistem & Cloud File Manager',
      createdAt: archive.createdAt,
    });

    appendAudit(store, actor, {
      action: 'EXPORT',
      module: 'Sistem',
      targetLabel: `Backup Penuh Terenkripsi (${fileCount} berkas)`,
      detail: `Mode: ${archive.kdf}, SHA-256: ${archive.sha256.slice(0, 16)}...`,
    });
    writeStore(store);

    const fileName = `aiva-skt-full-backup-${new Date().toISOString().slice(0, 10)}.aivafull.json`;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Backup-File-Count', String(fileCount));
    res.setHeader('X-Backup-Record-Count', String(recordCount));
    res.setHeader('X-Backup-Manifest-Sha256', archive.sha256);
    res.setHeader('X-Backup-Encryption-Mode', archive.kdf);
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(serialized);
  });

  // Admin: Inspect & verify an encrypted backup archive without altering live data
  app.post('/api/backup/full-inspect', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const adminPassword = typeof req.body?.adminPassword === 'string' ? req.body.adminPassword : '';
    const archivePassphrase = typeof req.body?.archivePassphrase === 'string' ? req.body.archivePassphrase.trim() : '';
    const archiveContent = typeof req.body?.archiveContent === 'string' ? req.body.archiveContent : '';

    const rateKey = getLoginRateKey(req, `full-restore:${actor.email}`);
    if (isLoginRateLimited(rateKey)) {
      res.status(429).json({ error: 'Terlalu banyak percobaan gagal. Coba beberapa menit lagi.' });
      return;
    }
    if (!adminPassword || !verifyPassword(adminPassword, actor.salt, actor.passwordHash)) {
      recordLoginFailure(rateKey);
      res.status(401).json({ error: 'Kata sandi administrator tidak sesuai.' });
      return;
    }
    clearLoginFailures(rateKey);

    try {
      const { archive, payload } = decryptFullArchive(archiveContent, archivePassphrase);
      res.json({
        valid: true,
        metadata: {
          createdAt: archive.createdAt,
          exportedBy: archive.exportedBy,
          encryptionMode: archive.kdf,
          sha256: archive.sha256,
          notes: archive.notes,
        },
        counts: summarizeFullPayload(payload),
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal memeriksa arsip backup.',
      });
    }
  });

  // Admin: Restore verified full-system encrypted backup atomically
  app.post('/api/backup/full-restore', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const adminPassword = typeof req.body?.adminPassword === 'string' ? req.body.adminPassword : '';
    const archivePassphrase = typeof req.body?.archivePassphrase === 'string' ? req.body.archivePassphrase.trim() : '';
    const archiveContent = typeof req.body?.archiveContent === 'string' ? req.body.archiveContent : '';
    const confirmRestore = req.body?.confirmRestore === true;

    if (!confirmRestore) {
      res.status(400).json({ error: 'Konfirmasi pemulihan data wajib dicentang.' });
      return;
    }

    const rateKey = getLoginRateKey(req, `full-restore:${actor.email}`);
    if (isLoginRateLimited(rateKey)) {
      res.status(429).json({ error: 'Terlalu banyak percobaan gagal. Coba beberapa menit lagi.' });
      return;
    }
    if (!adminPassword || !verifyPassword(adminPassword, actor.salt, actor.passwordHash)) {
      recordLoginFailure(rateKey);
      res.status(401).json({ error: 'Kata sandi administrator tidak sesuai.' });
      return;
    }
    clearLoginFailures(rateKey);

    try {
      const { archive, payload } = decryptFullArchive(archiveContent, archivePassphrase);

      // 1. Restore auth store (always keep current admin account active if missing in archive)
      const incomingAuth = (payload.auth ?? {}) as Partial<AuthStoreData>;
      if (Array.isArray(incomingAuth.users) && incomingAuth.users.length > 0) {
        const currentStore = readStore();
        const activeAdminSession = req.authSessionId
          ? currentStore.sessions.find((s) => s.id === req.authSessionId && !s.revokedAt)
          : undefined;
        const nextStore: AuthStoreData = {
          users: incomingAuth.users,
          auditLogs: Array.isArray(incomingAuth.auditLogs) ? incomingAuth.auditLogs : [],
          publicRegistrations: Array.isArray(incomingAuth.publicRegistrations)
            ? incomingAuth.publicRegistrations
            : [],
          sessions: activeAdminSession ? [activeAdminSession] : [],
          loginRateLimits: {},
        };
        if (!nextStore.users.some((u) => u.id === actor.id || u.email === actor.email)) {
          nextStore.users.push(actor);
        }
        appendAudit(nextStore, actor, {
          action: 'APPROVE',
          module: 'Sistem',
          targetLabel: 'Pemulihan Backup Penuh',
          detail: `Memulihkan sistem dari arsip terenkripsi tanggal ${archive.createdAt} (SHA-256: ${archive.sha256.slice(0, 16)}...).`,
        });
        writeStore(nextStore);
      }

      // 2. Restore vault data
      if (payload.vault && typeof payload.vault === 'object' && !Array.isArray(payload.vault)) {
        writeVaultFile(payload.vault as Record<string, unknown>);
      }

      // 3. Restore encrypted Cloud File Manager metadata & .enc blobs (strictly confined paths!)
      const incomingCloudMeta = (payload.cloudMeta ?? {}) as Partial<CloudMetaStore>;
      const incomingCloudBlobs = (payload.cloudBlobs ?? {}) as Record<string, string>;
      if (Array.isArray(incomingCloudMeta.folders) && Array.isArray(incomingCloudMeta.files)) {
        ensureCloudStore();
        for (const [id, b64] of Object.entries(incomingCloudBlobs)) {
          if (typeof b64 !== 'string') continue;
          const dest = resolveEncryptedCloudPath(id);
          if (!dest) continue;
          fs.writeFileSync(dest, Buffer.from(b64, 'base64'));
        }
        writeCloudMeta({
          folders: incomingCloudMeta.folders,
          files: incomingCloudMeta.files,
        });
      }

      // 4. Restore upload attachments (strictly confined paths!)
      const incomingUploads = Array.isArray(payload.uploadsMeta) ? (payload.uploadsMeta as UploadFileMeta[]) : [];
      const incomingUploadBlobs = (payload.uploadBlobs ?? {}) as Record<string, string>;
      if (incomingUploads.length > 0) {
        if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        for (const um of incomingUploads) {
          const safeExt = ALLOWED_UPLOAD_MIMES[um.mimeType] ?? '';
          if (!UPLOAD_ID_REGEX.test(um.id) || !safeExt || um.ext !== safeExt) continue;
          const b64 = incomingUploadBlobs[um.id];
          if (typeof b64 !== 'string') continue;
          const dest = path.resolve(UPLOADS_DIR, `${um.id}${safeExt}`);
          if (!dest.startsWith(UPLOADS_DIR + path.sep)) continue;
          fs.writeFileSync(dest, Buffer.from(b64, 'base64'));
        }
        writeUploadsMeta(incomingUploads);
      }

      // 5. If PostgreSQL is configured, mirror restored state atomically into PostgreSQL
      let postgresSynced = false;
      if (isPostgresConfigured()) {
        await flushAllPgSyncs();
        const currentStore = readStore();
        const currentVault = readVaultFile();
        const currentUploads = readUploadsMeta();
        const currentCloud = readCloudMeta();
        await migrateJsonSnapshotToPostgres({
          users: currentStore.users as unknown as Record<string, unknown>[],
          auditLogs: currentStore.auditLogs as unknown as Record<string, unknown>[],
          publicRegistrations: currentStore.publicRegistrations as unknown as Record<string, unknown>[],
          vault: currentVault,
          uploadsMeta: currentUploads as unknown as Record<string, unknown>[],
          cloudFolders: currentCloud.folders as unknown as Record<string, unknown>[],
          cloudFiles: currentCloud.files as unknown as Record<string, unknown>[],
          encryptSecret: encryptSecretString,
        });
        postgresSynced = true;
      }

      const counts = summarizeFullPayload(payload);
      await saveBackupHistory({
        id: `rst_${crypto.randomUUID()}`,
        backupType: 'restore',
        exportedBy: actor.email,
        fileCount: counts.cloudFiles + counts.uploads,
        recordCount:
          counts.users + counts.companies + counts.entries + counts.invoices + counts.employees,
        totalBytes: Buffer.byteLength(archiveContent, 'utf8'),
        sha256Manifest: archive.sha256,
        encrypted: true,
        encryptionMode: archive.kdf === 'scrypt-passphrase' ? 'passphrase' : 'server_key',
        status: 'verified',
        notes: `Restore selesai (${postgresSynced ? 'PostgreSQL + disk' : 'server lokal + disk'})`,
        createdAt: new Date().toISOString(),
      });

      res.json({
        ok: true,
        postgresSynced,
        counts,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal memulihkan arsip backup.',
      });
    }
  });

  // Authenticated: Client-scoped mutation endpoint (Client approvals, BAIT/BAST signatures, tickets, payment confirmations)
  app.post('/api/vault/client-action', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    if (!isClientRole(actor.role) || !actor.companyId) {
      res.status(403).json({ error: 'Akses ditolak. Khusus pengguna Portal Klien terdaftar.' });
      return;
    }

    const existing = readVaultFile();
    if (!existing) {
      res.status(404).json({ error: 'Data perusahaan belum tersedia di server.' });
      return;
    }

    const action = cleanText(req.body?.action, 60);
    const now = new Date().toISOString();
    const companyId = actor.companyId;

    const validateSigObj = (rawSig: unknown): JsonRecord | null => {
      if (!rawSig || typeof rawSig !== 'object' || Array.isArray(rawSig)) return null;
      const s = rawSig as JsonRecord;
      const dataUrl = typeof s.signatureDataUrl === 'string' ? s.signatureDataUrl : '';
      if (!dataUrl || !isValidImageDataUrl(dataUrl, 350_000)) return null;
      const signerName = cleanText(s.signerName, 120) || actor.name;
      const signerRole = cleanText(s.signerRole, 120) || 'PIC Perusahaan Klien';
      const method = s.method === 'png' || s.method === 'canvas' || s.method === 'qr' ? s.method : 'canvas';
      const verificationCode =
        cleanText(s.verificationCode, 80) ||
        `SKT-VER-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      return {
        signerName,
        signerRole,
        signedAt: now,
        method,
        signatureDataUrl: dataUrl,
        verificationCode,
      };
    };

    if (action === 'sign_service_report') {
      const reportId = cleanText(req.body?.reportId, 80);
      const sig = validateSigObj(req.body?.signature);
      if (!reportId || !sig) {
        res.status(400).json({ error: 'Data tanda tangan Berita Acara tidak lengkap atau tidak valid.' });
        return;
      }
      const list = Array.isArray(existing.serviceReports) ? [...(existing.serviceReports as JsonRecord[])] : [];
      const idx = list.findIndex((r) => r && r.id === reportId && r.companyId === companyId);
      if (idx === -1) {
        res.status(404).json({ error: 'Berita Acara tidak ditemukan untuk perusahaan Anda.' });
        return;
      }
      list[idx] = {
        ...list[idx],
        status: 'Disetujui Klien',
        clientSignature: sig,
        updatedAt: now,
      };
      existing.serviceReports = list;
      existing.updatedAt = now;
      writeVaultFile(existing);
      res.json({ ok: true, vault: sanitizeClientVaultScope(existing, actor) });
      return;
    }

    if (action === 'sign_device_handover') {
      const handoverId = cleanText(req.body?.handoverId, 80);
      const slot = req.body?.slot === 'return' ? 'return' : 'pickup';
      const sig = validateSigObj(req.body?.signature);
      if (!handoverId || !sig) {
        res.status(400).json({ error: 'Data tanda tangan BAST tidak lengkap atau tidak valid.' });
        return;
      }
      const list = Array.isArray(existing.deviceHandovers) ? [...(existing.deviceHandovers as JsonRecord[])] : [];
      const idx = list.findIndex((h) => h && h.id === handoverId && h.companyId === companyId);
      if (idx === -1) {
        res.status(404).json({ error: 'Dokumen BAST tidak ditemukan untuk perusahaan Anda.' });
        return;
      }
      list[idx] = {
        ...list[idx],
        ...(slot === 'return'
          ? { returnClientSignature: sig, receivedBackByClient: cleanText(sig.signerName, 120) || list[idx].receivedBackByClient }
          : { pickupClientSignature: sig, clientHandedBy: cleanText(sig.signerName, 120) || list[idx].clientHandedBy }),
        updatedAt: now,
      };
      existing.deviceHandovers = list;
      existing.updatedAt = now;
      writeVaultFile(existing);
      res.json({ ok: true, vault: sanitizeClientVaultScope(existing, actor) });
      return;
    }

    if (action === 'decision_quotation') {
      const quotationId = cleanText(req.body?.quotationId, 80);
      const status = req.body?.status;
      const note = cleanText(req.body?.note, 400);
      const sig = req.body?.signature ? validateSigObj(req.body.signature) : null;
      if (!quotationId || (status !== 'Disetujui Klien' && status !== 'Ditolak / Revisi')) {
        res.status(400).json({ error: 'Status keputusan penawaran tidak valid.' });
        return;
      }
      const list = Array.isArray(existing.clientQuotations) ? [...(existing.clientQuotations as JsonRecord[])] : [];
      const idx = list.findIndex((q) => q && q.id === quotationId && q.companyId === companyId);
      if (idx === -1) {
        res.status(404).json({ error: 'Penawaran tidak ditemukan untuk perusahaan Anda.' });
        return;
      }
      list[idx] = {
        ...list[idx],
        status,
        clientDecisionNote: note,
        clientDecidedBy: actor.name,
        clientDecidedAt: now,
        ...(sig ? { clientSignature: sig } : {}),
        updatedAt: now,
      };
      existing.clientQuotations = list;
      existing.updatedAt = now;
      writeVaultFile(existing);
      res.json({ ok: true, vault: sanitizeClientVaultScope(existing, actor) });
      return;
    }

    if (action === 'confirm_invoice_payment') {
      const conf = req.body?.confirmation;
      if (!conf || typeof conf !== 'object' || Array.isArray(conf)) {
        res.status(400).json({ error: 'Data konfirmasi pembayaran tidak valid.' });
        return;
      }
      const list = Array.isArray(existing.invoicePaymentConfirmations)
        ? [...(existing.invoicePaymentConfirmations as JsonRecord[])]
        : [];
      const safeConf: JsonRecord = {
        ...conf,
        companyId,
        submittedByUserId: actor.id,
        submittedByName: actor.name,
        createdAt: conf.createdAt ?? now,
        updatedAt: now,
      };
      list.unshift(safeConf);
      existing.invoicePaymentConfirmations = list;
      existing.updatedAt = now;
      writeVaultFile(existing);
      res.json({ ok: true, vault: sanitizeClientVaultScope(existing, actor) });
      return;
    }

    if (action === 'create_ticket') {
      const ticket = req.body?.ticket;
      if (!ticket || typeof ticket !== 'object' || Array.isArray(ticket)) {
        res.status(400).json({ error: 'Data tiket tidak valid.' });
        return;
      }
      const list = Array.isArray(existing.helpdeskTickets) ? [...(existing.helpdeskTickets as JsonRecord[])] : [];
      list.unshift({
        ...ticket,
        companyId,
        createdAt: ticket.createdAt ?? now,
        updatedAt: now,
      });
      existing.helpdeskTickets = list;
      existing.updatedAt = now;
      writeVaultFile(existing);
      res.json({ ok: true, vault: sanitizeClientVaultScope(existing, actor) });
      return;
    }

    if (action === 'reply_ticket') {
      const ticketId = cleanText(req.body?.ticketId, 80);
      const message = cleanText(req.body?.message, 1000);
      if (!ticketId || !message) {
        res.status(400).json({ error: 'Pesan balasan tiket tidak boleh kosong.' });
        return;
      }
      const list = Array.isArray(existing.helpdeskTickets) ? [...(existing.helpdeskTickets as JsonRecord[])] : [];
      const idx = list.findIndex((t) => t && t.id === ticketId && t.companyId === companyId);
      if (idx === -1) {
        res.status(404).json({ error: 'Tiket tidak ditemukan untuk perusahaan Anda.' });
        return;
      }
      const updates = Array.isArray(list[idx].updates) ? [...(list[idx].updates as JsonRecord[])] : [];
      updates.push({
        id: `upd_${crypto.randomUUID()}`,
        author: `${actor.name} (Klien)`,
        message,
        timestamp: now,
      });
      list[idx] = {
        ...list[idx],
        updates,
        updatedAt: now,
      };
      existing.helpdeskTickets = list;
      existing.updatedAt = now;
      writeVaultFile(existing);
      res.json({ ok: true, vault: sanitizeClientVaultScope(existing, actor) });
      return;
    }

    res.status(400).json({ error: 'Aksi Portal Klien tidak dikenali.' });
  });

  // Authenticated: Verify authenticity of any SKT document by document number or QR code
  app.get('/api/verify-doc/:docNumber', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const query = cleanText(req.params.docNumber, 120).toUpperCase();
    if (!query) {
      res.status(400).json({ error: 'Masukkan nomor dokumen atau kode verifikasi QR.' });
      return;
    }

    const vault = readVaultFile();
    if (!vault) {
      res.status(404).json({ error: 'Belum ada database dokumen di server.' });
      return;
    }

    const arr = (key: string): JsonRecord[] =>
      Array.isArray(vault[key]) ? (vault[key] as JsonRecord[]) : [];
    const companies = new Map(
      arr('companies').map((c) => [String(c.id ?? ''), String(c.name ?? 'Umum / Internal')])
    );

    const checkCode = (sig: unknown): boolean => {
      if (!sig || typeof sig !== 'object') return false;
      const code = String((sig as JsonRecord).verificationCode ?? '').toUpperCase();
      return Boolean(code && code === query);
    };

    const matchesScope = (companyId: unknown): boolean => {
      if (!isClientRole(actor.role)) return true;
      return Boolean(companyId && companyId === actor.companyId);
    };

    const candidates: {
      type: string;
      items: JsonRecord[];
      numberKey: string;
      titleKey: string;
      dateKey: string;
      sigKeys: string[];
      payrollOnly?: boolean;
    }[] = [
      { type: 'Invoice Klien', items: arr('clientInvoices'), numberKey: 'invoiceNumber', titleKey: 'title', dateKey: 'issueDate', sigKeys: ['sktSignature'] },
      { type: 'Penawaran Harga (Quotation)', items: arr('clientQuotations'), numberKey: 'quotationNumber', titleKey: 'title', dateKey: 'quoteDate', sigKeys: ['sktSignature', 'clientSignature'] },
      { type: 'Purchase Request (PR)', items: arr('purchaseRequests'), numberKey: 'prNumber', titleKey: 'purpose', dateKey: 'requestDate', sigKeys: ['requesterSignature', 'adminSignature', 'financeSignature'] },
      { type: 'Berita Acara Pekerjaan (BAIT)', items: arr('serviceReports'), numberKey: 'reportNumber', titleKey: 'title', dateKey: 'workEndDate', sigKeys: ['sktSignature', 'clientSignature'] },
      { type: 'Berita Acara Serah Terima (BAST)', items: arr('deviceHandovers'), numberKey: 'handoverNumber', titleKey: 'deviceName', dateKey: 'handoverDate', sigKeys: ['pickupClientSignature', 'pickupTechSignature', 'returnTechSignature', 'returnClientSignature'] },
      { type: 'Kontrak Managed Service (MSP)', items: arr('managedServiceContracts'), numberKey: 'contractNumber', titleKey: 'title', dateKey: 'startDate', sigKeys: ['sktSignature', 'clientSignature'] },
      { type: 'SPK Layanan Pihak Ketiga', items: arr('thirdPartyWorkOrders'), numberKey: 'spkNumber', titleKey: 'title', dateKey: 'issueDate', sigKeys: ['sktSignature', 'partnerSignature'] },
      { type: 'Slip Gaji Karyawan', items: arr('payrollSlips'), numberKey: 'slipNumber', titleKey: 'employeeName', dateKey: 'periodMonth', sigKeys: ['sktSignature'], payrollOnly: true },
    ];

    for (const c of candidates) {
      for (const item of c.items) {
        const num = String(item[c.numberKey] ?? '').toUpperCase();
        const sigMatched = c.sigKeys.some((sk) => checkCode(item[sk]));
        if (num === query || sigMatched) {
          if (c.payrollOnly) {
            if (
              actor.role !== 'admin' &&
              actor.role !== 'finance' &&
              actor.role !== 'hr' &&
              item.authUserId !== actor.id
            ) {
              res.status(403).json({ error: 'Anda tidak memiliki akses untuk memverifikasi slip gaji ini.' });
              return;
            }
          } else if (!matchesScope(item.companyId)) {
            res.status(403).json({ error: 'Dokumen ini tidak termasuk dalam lingkup perusahaan Anda.' });
            return;
          }

          const signers = c.sigKeys
            .map((sk) => {
              const s = item[sk] as JsonRecord | null | undefined;
              if (!s || typeof s !== 'object') return null;
              return {
                slot: sk,
                signerName: String(s.signerName ?? ''),
                signerRole: String(s.signerRole ?? ''),
                signedAt: String(s.signedAt ?? ''),
                method: String(s.method ?? 'canvas'),
                verificationCode: String(s.verificationCode ?? ''),
              };
            })
            .filter(Boolean);

          res.json({
            found: true,
            document: {
              documentType: c.type,
              docNumber: String(item[c.numberKey] ?? ''),
              title: String(item[c.titleKey] ?? ''),
              companyName: item.companyId
                ? companies.get(String(item.companyId)) ?? 'Perusahaan Klien'
                : 'PT. SKT Global Indonesia (Internal)',
              status: String(item.status ?? 'Aktif'),
              issuedDate: String(item[c.dateKey] ?? ''),
              signers,
            },
          });
          return;
        }
      }
    }

    res.status(404).json({ error: `Dokumen atau kode verifikasi "${query}" tidak ditemukan.` });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  if (isPostgresConfigured()) {
    try {
      await initPostgresSchema();
      let pgAuth = (await loadAuthStoreFromPg()) as unknown as AuthStoreData;
      let pgVault = await loadVaultFromPg(decryptSecretEnvelope);
      let pgUploads = (await loadUploadsMetaFromPg()) as unknown as UploadFileMeta[];
      let pgCloud = await loadCloudMetaFromPg();

      // Seamless first-time migration if PostgreSQL is empty and local JSON users exist
      if (pgAuth.users.length === 0 && fs.existsSync(STORE_PATH)) {
        try {
          const localAuth = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as Partial<AuthStoreData>;
          if (Array.isArray(localAuth.users) && localAuth.users.length > 0) {
            const localVault = fs.existsSync(VAULT_PATH)
              ? (JSON.parse(fs.readFileSync(VAULT_PATH, 'utf8')) as JsonRecord)
              : null;
            const localUploads = fs.existsSync(UPLOADS_META_PATH)
              ? (JSON.parse(fs.readFileSync(UPLOADS_META_PATH, 'utf8')) as Record<string, unknown>[])
              : [];
            const localCloud = fs.existsSync(CLOUD_META_PATH)
              ? (JSON.parse(fs.readFileSync(CLOUD_META_PATH, 'utf8')) as {
                  folders?: Record<string, unknown>[];
                  files?: Record<string, unknown>[];
                })
              : {};
            console.log('[AIVA SKT] Mengimpor data JSON lokal awal ke PostgreSQL...');
            await migrateJsonSnapshotToPostgres({
              users: localAuth.users as unknown as Record<string, unknown>[],
              auditLogs: Array.isArray(localAuth.auditLogs)
                ? (localAuth.auditLogs as unknown as Record<string, unknown>[])
                : [],
              publicRegistrations: Array.isArray(localAuth.publicRegistrations)
                ? (localAuth.publicRegistrations as unknown as Record<string, unknown>[])
                : [],
              vault: localVault,
              uploadsMeta: Array.isArray(localUploads) ? localUploads : [],
              cloudFolders: Array.isArray(localCloud.folders) ? localCloud.folders : [],
              cloudFiles: Array.isArray(localCloud.files) ? localCloud.files : [],
              encryptSecret: encryptSecretString,
            });
            pgAuth = (await loadAuthStoreFromPg()) as unknown as AuthStoreData;
            pgVault = await loadVaultFromPg(decryptSecretEnvelope);
            pgUploads = (await loadUploadsMetaFromPg()) as unknown as UploadFileMeta[];
            pgCloud = await loadCloudMetaFromPg();
          }
        } catch (seedErr) {
          console.warn(
            '[AIVA SKT] Peringatan auto-migrasi JSON awal ke PostgreSQL:',
            seedErr instanceof Error ? seedErr.message : seedErr
          );
        }
      }

      authRuntimeCache = pgAuth;
      vaultRuntimeCache = pgVault;
      uploadsRuntimeCache = pgUploads;
      cloudMetaRuntimeCache = pgCloud;
      pgRuntimeActive = true;
      console.log('[AIVA SKT] PostgreSQL terhubung dan aktif sebagai database runtime utama.');
    } catch (err) {
      if (IS_PRODUCTION) {
        console.error(
          '[AIVA SKT] FATAL: Gagal inisialisasi PostgreSQL pada mode production:',
          err instanceof Error ? err.message : err
        );
        process.exit(1);
      }
      console.warn(
        '[AIVA SKT] Gagal inisialisasi PostgreSQL saat startup (tetap berjalan di mode cadangan lokal):',
        err instanceof Error ? err.message : err
      );
    }
  }

  const port = Number(process.env.PORT) || 3000;
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`AIVA SKT server listening on http://0.0.0.0:${port}`);
  });

  const gracefulShutdown = async (signal: string) => {
    console.log(`[AIVA SKT] Menerima sinyal ${signal}, menutup server dan menyinkronkan PostgreSQL...`);
    server.close(async () => {
      try {
        await flushAllPgSyncs();
        await closePgPool();
      } finally {
        process.exit(0);
      }
    });
  };
  process.once('SIGTERM', () => void gracefulShutdown('SIGTERM'));
  process.once('SIGINT', () => void gracefulShutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
