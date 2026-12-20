import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';

export interface EncryptedEnvelopeLike {
  alg: 'aes-256-gcm';
  kv: 'v1';
  iv: string;
  tag: string;
  ct: string;
}

export interface BackupHistoryRecord {
  id: string;
  backupType: 'full_encrypted' | 'cloud_only' | 'pg_cron' | 'restore';
  exportedBy: string;
  fileCount: number;
  recordCount: number;
  totalBytes: number;
  sha256Manifest: string;
  encrypted: boolean;
  encryptionMode: 'passphrase' | 'server_key';
  status: 'completed' | 'verified' | 'failed';
  notes: string;
  createdAt: string;
}

export interface PostgresHealthStatus {
  configured: boolean;
  connected: boolean;
  sslEnabled: boolean;
  latencyMs: number | null;
  serverVersion: string | null;
  tableCounts: Record<string, number>;
  error: string | null;
}

export interface MigrationSnapshotInput {
  users: Record<string, unknown>[];
  auditLogs: Record<string, unknown>[];
  publicRegistrations: Record<string, unknown>[];
  vault: Record<string, unknown> | null;
  uploadsMeta: Record<string, unknown>[];
  cloudFolders: Record<string, unknown>[];
  cloudFiles: Record<string, unknown>[];
  encryptSecret: (plain: string) => EncryptedEnvelopeLike;
}

const OPERATIONS_KEYS = [
  'clientBranches',
  'clientContacts',
  'suppliers',
  'scopes',
  'folders',
  'spareParts',
  'partInboundLogs',
  'partReplacementLogs',
  'stockOpnames',
  'maintenanceRecords',
  'serviceProjects',
  'serviceReports',
  'deviceHandovers',
  'vendorContracts',
  'managedServiceContracts',
  'thirdPartyPartners',
  'thirdPartyWorkOrders',
  'helpdeskTickets',
  'knowledgeArticles',
  'kpiPointTransactions',
  'kpiCashbackClaims',
] as const;

const FINANCE_KEYS = [
  'financeTransactions',
  'financeAccounts',
  'financeTransfers',
  'supplierPayables',
  'invoicePaymentConfirmations',
  'productCatalog',
  'clientInvoices',
  'clientQuotations',
  'purchaseRequests',
  'chartOfAccounts',
  'journalEntries',
  'taxFilings',
  'accountingPeriods',
  'bankStatementLines',
  'fixedAssets',
  'recurringJournals',
  'accountBudgets',
  'currencyRates',
] as const;

const HRIS_KEYS = [
  'employeeProfiles',
  'attendanceRecords',
  'leaveRequests',
  'attendanceCorrections',
  'overtimeRequests',
  'employeeContracts',
  'payrollSlips',
  'hrAnnouncements',
] as const;

const SETTINGS_KEYS = [
  'companySignatureConfig',
  'hrShiftSettings',
  'kpiQuestConfig',
  'accountingMapping',
  'userSignatures',
] as const;

const TRACKED_TABLES = [
  'users',
  'audit_logs',
  'companies',
  'vault_entries',
  'operations_records',
  'finance_records',
  'hris_records',
  'cloud_folders',
  'cloud_files',
  'backup_history',
] as const;

let poolInstance: Pool | null = null;

export function isPostgresConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getPgSslEnabled(): boolean {
  return process.env.PG_SSL?.trim().toLowerCase() === 'true';
}

export function getPgPool(): Pool | null {
  if (!isPostgresConfigured()) return null;
  if (poolInstance) return poolInstance;

  const sslEnabled = getPgSslEnabled();
  const rejectUnauthorized =
    process.env.PG_SSL_REJECT_UNAUTHORIZED?.trim().toLowerCase() !== 'false';

  poolInstance = new Pool({
    connectionString: process.env.DATABASE_URL!.trim(),
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    ...(sslEnabled ? { ssl: { rejectUnauthorized } } : {}),
  });

  poolInstance.on('error', (err) => {
    console.error('[AIVA SKT] PostgreSQL pool error:', err.message);
  });

  return poolInstance;
}

export async function initPostgresSchema(): Promise<boolean> {
  const pool = getPgPool();
  if (!pool) return false;
  const schemaPath = path.resolve(process.cwd(), 'db', 'schema.sql');
  if (!fs.existsSync(schemaPath)) {
    throw new Error('File db/schema.sql tidak ditemukan.');
  }
  const sql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(sql);
  return true;
}

export async function checkPostgresHealth(): Promise<PostgresHealthStatus> {
  const configured = isPostgresConfigured();
  const sslEnabled = getPgSslEnabled();
  if (!configured) {
    return {
      configured: false,
      connected: false,
      sslEnabled,
      latencyMs: null,
      serverVersion: null,
      tableCounts: {},
      error: null,
    };
  }

  const pool = getPgPool();
  if (!pool) {
    return {
      configured: true,
      connected: false,
      sslEnabled,
      latencyMs: null,
      serverVersion: null,
      tableCounts: {},
      error: 'Pool PostgreSQL tidak tersedia.',
    };
  }

  const started = Date.now();
  try {
    const verRes = await pool.query<{ version: string }>('SELECT version() AS version');
    const latencyMs = Date.now() - started;
    const rawVer = verRes.rows[0]?.version ?? '';
    const shortVer = rawVer.split(' on ')[0] || rawVer.slice(0, 48);

    const tableCounts: Record<string, number> = {};
    for (const tbl of TRACKED_TABLES) {
      try {
        // Table name comes strictly from the hardcoded TRACKED_TABLES allowlist
        const countRes = await pool.query<{ cnt: string }>(`SELECT COUNT(*)::text AS cnt FROM ${tbl}`);
        tableCounts[tbl] = Number(countRes.rows[0]?.cnt ?? 0);
      } catch {
        tableCounts[tbl] = 0;
      }
    }

    return {
      configured: true,
      connected: true,
      sslEnabled,
      latencyMs,
      serverVersion: shortVer,
      tableCounts,
      error: null,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      sslEnabled,
      latencyMs: null,
      serverVersion: null,
      tableCounts: {},
      error: err instanceof Error ? err.message : 'Gagal terhubung ke PostgreSQL.',
    };
  }
}

export async function migrateJsonSnapshotToPostgres(
  snapshot: MigrationSnapshotInput
): Promise<Record<string, number>> {
  const pool = getPgPool();
  if (!pool) {
    throw new Error('DATABASE_URL belum dikonfigurasi pada environment server.');
  }
  await initPostgresSchema();

  const client = await pool.connect();
  const counts: Record<string, number> = {};

  try {
    await client.query('BEGIN');

    // 1. Users (parameterized upsert)
    for (const u of snapshot.users) {
      await client.query(
        `INSERT INTO users (
          id, name, email, role, company_id, company_name, is_active,
          must_change_password, password_salt, password_hash, pin_salt, pin_hash,
          idle_timeout_minutes, pin_failed_attempts,
          totp_enabled, totp_secret_enc, totp_pending_secret_enc, totp_recovery_codes, totp_failed_attempts,
          created_at, updated_at, last_login_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,$17::jsonb,$18::jsonb,$19,$20,$21,$22)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          email = EXCLUDED.email,
          role = EXCLUDED.role,
          company_id = EXCLUDED.company_id,
          company_name = EXCLUDED.company_name,
          is_active = EXCLUDED.is_active,
          must_change_password = EXCLUDED.must_change_password,
          password_salt = EXCLUDED.password_salt,
          password_hash = EXCLUDED.password_hash,
          pin_salt = EXCLUDED.pin_salt,
          pin_hash = EXCLUDED.pin_hash,
          idle_timeout_minutes = EXCLUDED.idle_timeout_minutes,
          pin_failed_attempts = EXCLUDED.pin_failed_attempts,
          totp_enabled = EXCLUDED.totp_enabled,
          totp_secret_enc = EXCLUDED.totp_secret_enc,
          totp_pending_secret_enc = EXCLUDED.totp_pending_secret_enc,
          totp_recovery_codes = EXCLUDED.totp_recovery_codes,
          totp_failed_attempts = EXCLUDED.totp_failed_attempts,
          updated_at = EXCLUDED.updated_at,
          last_login_at = EXCLUDED.last_login_at`,
        [
          String(u.id),
          String(u.name ?? 'Pengguna'),
          String(u.email ?? ''),
          String(u.role ?? 'employee'),
          u.companyId ? String(u.companyId) : null,
          u.companyName ? String(u.companyName) : null,
          Boolean(u.isActive ?? true),
          Boolean(u.mustChangePassword ?? false),
          String(u.salt ?? ''),
          String(u.passwordHash ?? ''),
          u.pinSalt ? String(u.pinSalt) : null,
          u.pinHash ? String(u.pinHash) : null,
          Number(u.idleTimeoutMinutes ?? 10),
          Number(u.pinFailedAttempts ?? 0),
          Boolean(u.totpEnabled ?? false),
          u.totpSecretEnc ? JSON.stringify(u.totpSecretEnc) : null,
          u.totpPendingSecretEnc ? JSON.stringify(u.totpPendingSecretEnc) : null,
          u.totpRecoveryCodes ? JSON.stringify(u.totpRecoveryCodes) : null,
          Number(u.totpFailedAttempts ?? 0),
          u.createdAt ? String(u.createdAt) : new Date().toISOString(),
          u.updatedAt ? String(u.updatedAt) : new Date().toISOString(),
          u.lastLoginAt ? String(u.lastLoginAt) : null,
        ]
      );
    }
    counts.users = snapshot.users.length;

    // 2. Audit logs (append-only)
    for (const log of snapshot.auditLogs) {
      await client.query(
        `INSERT INTO audit_logs (
          id, timestamp, actor_id, actor_name, actor_email, actor_role,
          actor_company_id, action, module, target_label, detail, company_id
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
        ON CONFLICT (id) DO NOTHING`,
        [
          String(log.id),
          log.timestamp ? String(log.timestamp) : new Date().toISOString(),
          String(log.actorId ?? 'system'),
          String(log.actorName ?? 'System'),
          String(log.actorEmail ?? ''),
          String(log.actorRole ?? 'system'),
          log.actorCompanyId ? String(log.actorCompanyId) : null,
          String(log.action ?? 'UPDATE'),
          String(log.module ?? 'Sistem'),
          String(log.targetLabel ?? '-'),
          String(log.detail ?? ''),
          log.companyId ? String(log.companyId) : null,
        ]
      );
    }
    counts.audit_logs = snapshot.auditLogs.length;

    // 3. Public registrations
    for (const reg of snapshot.publicRegistrations) {
      await client.query(
        `INSERT INTO public_registrations (
          id, registration_number, customer_type, entity_name, industry_or_sector,
          pic_name, email, phone, city, address, service_interest, notes, status,
          submitted_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
        ON CONFLICT (id) DO UPDATE SET
          status = EXCLUDED.status,
          updated_at = EXCLUDED.updated_at`,
        [
          String(reg.id),
          String(reg.registrationNumber ?? reg.id),
          String(reg.customerType ?? 'Perusahaan'),
          String(reg.entityName ?? ''),
          String(reg.industryOrSector ?? ''),
          String(reg.picName ?? ''),
          String(reg.email ?? ''),
          String(reg.phone ?? ''),
          String(reg.city ?? ''),
          String(reg.address ?? ''),
          String(reg.serviceInterest ?? ''),
          String(reg.notes ?? ''),
          String(reg.status ?? 'Baru'),
          reg.submittedAt ? String(reg.submittedAt) : new Date().toISOString(),
          reg.updatedAt ? String(reg.updatedAt) : new Date().toISOString(),
        ]
      );
    }
    counts.public_registrations = snapshot.publicRegistrations.length;

    // 4. Vault data (companies, encrypted RDM entries, operations, finance, encrypted HRIS PII, settings)
    const v = snapshot.vault;
    if (v) {
      const companies = Array.isArray(v.companies) ? (v.companies as Record<string, unknown>[]) : [];
      for (const c of companies) {
        await client.query(
          `INSERT INTO companies (id, name, payload, updated_at)
           VALUES ($1,$2,$3::jsonb,NOW())
           ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, payload = EXCLUDED.payload, updated_at = NOW()`,
          [String(c.id), String(c.name ?? 'Perusahaan'), JSON.stringify(c)]
        );
      }
      counts.companies = companies.length;

      const entries = Array.isArray(v.entries) ? (v.entries as Record<string, unknown>[]) : [];
      for (const entry of entries) {
        const cleanPayload: Record<string, unknown> = { ...entry };
        let hasEnc = false;
        for (const field of ['password', 'privateKeyOrToken', 'mfaNote'] as const) {
          const val = cleanPayload[field];
          if (typeof val === 'string' && val.length > 0) {
            cleanPayload[`${field}Enc`] = snapshot.encryptSecret(val);
            cleanPayload[field] = '';
            hasEnc = true;
          }
        }
        await client.query(
          `INSERT INTO vault_entries (id, category, company_id, name, has_encrypted_secrets, payload, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6::jsonb,NOW())
           ON CONFLICT (id) DO UPDATE SET
             category = EXCLUDED.category,
             company_id = EXCLUDED.company_id,
             name = EXCLUDED.name,
             has_encrypted_secrets = EXCLUDED.has_encrypted_secrets,
             payload = EXCLUDED.payload,
             updated_at = NOW()`,
          [
            String(entry.id),
            String(entry.category ?? 'asset'),
            entry.companyId ? String(entry.companyId) : null,
            String(entry.name ?? 'Entri'),
            hasEnc,
            JSON.stringify(cleanPayload),
          ]
        );
      }
      counts.vault_entries = entries.length;

      let opsCount = 0;
      for (const key of OPERATIONS_KEYS) {
        const list = Array.isArray(v[key]) ? (v[key] as Record<string, unknown>[]) : [];
        for (let i = 0; i < list.length; i++) {
          const item = list[i] ?? {};
          const docId = `${key}__${String(item.id ?? i)}`;
          await client.query(
            `INSERT INTO operations_records (id, entity_type, company_id, owner_uid, payload, updated_at)
             VALUES ($1,$2,$3,$4,$5::jsonb,NOW())
             ON CONFLICT (id) DO UPDATE SET company_id = EXCLUDED.company_id, payload = EXCLUDED.payload, updated_at = NOW()`,
            [
              docId,
              key,
              item.companyId ? String(item.companyId) : null,
              item.userId ? String(item.userId) : null,
              JSON.stringify(item),
            ]
          );
          opsCount++;
        }
      }
      counts.operations_records = opsCount;

      let finCount = 0;
      for (const key of FINANCE_KEYS) {
        const list = Array.isArray(v[key]) ? (v[key] as Record<string, unknown>[]) : [];
        for (let i = 0; i < list.length; i++) {
          const item = list[i] ?? {};
          const docId = `${key}__${String(item.id ?? i)}`;
          await client.query(
            `INSERT INTO finance_records (id, entity_type, company_id, owner_uid, payload, updated_at)
             VALUES ($1,$2,$3,$4,$5::jsonb,NOW())
             ON CONFLICT (id) DO UPDATE SET company_id = EXCLUDED.company_id, payload = EXCLUDED.payload, updated_at = NOW()`,
            [
              docId,
              key,
              item.companyId ? String(item.companyId) : null,
              item.userId ? String(item.userId) : null,
              JSON.stringify(item),
            ]
          );
          finCount++;
        }
      }
      counts.finance_records = finCount;

      let hrisCount = 0;
      for (const key of HRIS_KEYS) {
        const list = Array.isArray(v[key]) ? (v[key] as Record<string, unknown>[]) : [];
        for (let i = 0; i < list.length; i++) {
          const item = list[i] ?? {};
          const docId = `${key}__${String(item.id ?? i)}`;
          const cleanPayload: Record<string, unknown> = { ...item };
          let hasEncPii = false;
          if (key === 'employeeProfiles') {
            for (const f of ['ktpNumber', 'npwp', 'bankAccountNumber', 'bankInfo'] as const) {
              const val = cleanPayload[f];
              if (typeof val === 'string' && val.length > 0) {
                cleanPayload[`${f}Enc`] = snapshot.encryptSecret(val);
                cleanPayload[f] = '';
                hasEncPii = true;
              }
            }
          }
          await client.query(
            `INSERT INTO hris_records (id, entity_type, owner_uid, app_user_id, is_encrypted_pii, payload, updated_at)
             VALUES ($1,$2,$3,$4,$5,$6::jsonb,NOW())
             ON CONFLICT (id) DO UPDATE SET
               app_user_id = EXCLUDED.app_user_id,
               is_encrypted_pii = EXCLUDED.is_encrypted_pii,
               payload = EXCLUDED.payload,
               updated_at = NOW()`,
            [
              docId,
              key,
              item.userId ? String(item.userId) : null,
              item.authUserId ? String(item.authUserId) : null,
              hasEncPii,
              JSON.stringify(cleanPayload),
            ]
          );
          hrisCount++;
        }
      }
      counts.hris_records = hrisCount;

      let settingsCount = 0;
      for (const key of SETTINGS_KEYS) {
        const val = v[key];
        if (val === undefined || val === null) continue;
        await client.query(
          `INSERT INTO system_settings (id, payload, updated_at)
           VALUES ($1,$2::jsonb,NOW())
           ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
          [key, JSON.stringify(Array.isArray(val) ? { items: val } : val)]
        );
        settingsCount++;
      }
      counts.system_settings = settingsCount;
    }

    // 5. Uploads metadata
    for (const um of snapshot.uploadsMeta) {
      await client.query(
        `INSERT INTO uploads_meta (id, file_name, mime_type, ext, size_bytes, category, uploaded_by, uploaded_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (id) DO UPDATE SET file_name = EXCLUDED.file_name, size_bytes = EXCLUDED.size_bytes`,
        [
          String(um.id),
          String(um.fileName ?? 'lampiran'),
          String(um.mimeType ?? 'application/octet-stream'),
          String(um.ext ?? ''),
          Number(um.sizeBytes ?? 0),
          String(um.category ?? 'general'),
          String(um.uploadedBy ?? 'system'),
          um.uploadedAt ? String(um.uploadedAt) : new Date().toISOString(),
        ]
      );
    }
    counts.uploads_meta = snapshot.uploadsMeta.length;

    // 6. Cloud folders (insert parents before children using two-pass: first with null parent, then update parent)
    for (const f of snapshot.cloudFolders) {
      await client.query(
        `INSERT INTO cloud_folders (
          id, name, parent_id, visibility, company_id, created_by, created_by_name, created_at, updated_at
        ) VALUES ($1,$2,NULL,$3,$4,$5,$6,$7,$8)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          visibility = EXCLUDED.visibility,
          company_id = EXCLUDED.company_id,
          updated_at = EXCLUDED.updated_at`,
        [
          String(f.id),
          String(f.name ?? 'Folder'),
          String(f.visibility ?? 'internal_all'),
          f.companyId ? String(f.companyId) : null,
          String(f.createdBy ?? 'system'),
          String(f.createdByName ?? 'System'),
          f.createdAt ? String(f.createdAt) : new Date().toISOString(),
          f.updatedAt ? String(f.updatedAt) : new Date().toISOString(),
        ]
      );
    }
    const folderIdSet = new Set(snapshot.cloudFolders.map((f) => String(f.id)));
    for (const f of snapshot.cloudFolders) {
      const parentId = f.parentId && folderIdSet.has(String(f.parentId)) ? String(f.parentId) : null;
      if (parentId) {
        await client.query(`UPDATE cloud_folders SET parent_id = $1 WHERE id = $2`, [
          parentId,
          String(f.id),
        ]);
      }
    }
    counts.cloud_folders = snapshot.cloudFolders.length;

    // 7. Cloud files metadata
    for (const cf of snapshot.cloudFiles) {
      const folderId = cf.folderId && folderIdSet.has(String(cf.folderId)) ? String(cf.folderId) : null;
      await client.query(
        `INSERT INTO cloud_files (
          id, original_name, folder_id, mime_type, ext, size_bytes, sha256,
          description, tags, starred, visibility, company_id, encrypted_at_rest,
          uploaded_by, uploaded_by_name, uploaded_at, updated_at, trashed_at, trashed_by
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
        ON CONFLICT (id) DO UPDATE SET
          original_name = EXCLUDED.original_name,
          folder_id = EXCLUDED.folder_id,
          description = EXCLUDED.description,
          tags = EXCLUDED.tags,
          starred = EXCLUDED.starred,
          visibility = EXCLUDED.visibility,
          company_id = EXCLUDED.company_id,
          updated_at = EXCLUDED.updated_at,
          trashed_at = EXCLUDED.trashed_at,
          trashed_by = EXCLUDED.trashed_by`,
        [
          String(cf.id),
          String(cf.originalName ?? 'dokumen'),
          folderId,
          String(cf.mimeType ?? 'application/octet-stream'),
          String(cf.ext ?? ''),
          Number(cf.sizeBytes ?? 0),
          String(cf.sha256 ?? ''),
          String(cf.description ?? ''),
          JSON.stringify(Array.isArray(cf.tags) ? cf.tags : []),
          Boolean(cf.starred),
          String(cf.visibility ?? 'internal_all'),
          cf.companyId ? String(cf.companyId) : null,
          Boolean(cf.encryptedAtRest ?? true),
          String(cf.uploadedBy ?? 'system'),
          String(cf.uploadedByName ?? 'System'),
          cf.uploadedAt ? String(cf.uploadedAt) : new Date().toISOString(),
          cf.updatedAt ? String(cf.updatedAt) : new Date().toISOString(),
          cf.trashedAt ? String(cf.trashedAt) : null,
          cf.trashedBy ? String(cf.trashedBy) : null,
        ]
      );
    }
    counts.cloud_files = snapshot.cloudFiles.length;

    await client.query('COMMIT');
    return counts;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function recordBackupHistoryPg(entry: BackupHistoryRecord): Promise<void> {
  const pool = getPgPool();
  if (!pool) return;
  await pool.query(
    `INSERT INTO backup_history (
      id, backup_type, exported_by, file_count, record_count, total_bytes,
      sha256_manifest, encrypted, encryption_mode, status, notes, created_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
    ON CONFLICT (id) DO NOTHING`,
    [
      entry.id,
      entry.backupType,
      entry.exportedBy,
      entry.fileCount,
      entry.recordCount,
      entry.totalBytes,
      entry.sha256Manifest,
      entry.encrypted,
      entry.encryptionMode,
      entry.status,
      entry.notes,
      entry.createdAt,
    ]
  );
}

export async function listBackupHistoryPg(limit = 20): Promise<BackupHistoryRecord[]> {
  const pool = getPgPool();
  if (!pool) return [];
  const safeLimit = Math.min(Math.max(1, limit), 100);
  const res = await pool.query(
    `SELECT id, backup_type, exported_by, file_count, record_count, total_bytes,
            sha256_manifest, encrypted, encryption_mode, status, notes, created_at
     FROM backup_history
     ORDER BY created_at DESC
     LIMIT $1`,
    [safeLimit]
  );
  return res.rows.map((r) => ({
    id: String(r.id),
    backupType: r.backup_type,
    exportedBy: String(r.exported_by),
    fileCount: Number(r.file_count ?? 0),
    recordCount: Number(r.record_count ?? 0),
    totalBytes: Number(r.total_bytes ?? 0),
    sha256Manifest: String(r.sha256_manifest ?? ''),
    encrypted: Boolean(r.encrypted),
    encryptionMode: r.encryption_mode === 'passphrase' ? 'passphrase' : 'server_key',
    status: r.status === 'failed' ? 'failed' : r.status === 'verified' ? 'verified' : 'completed',
    notes: String(r.notes ?? ''),
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

export async function closePgPool(): Promise<void> {
  if (poolInstance) {
    const p = poolInstance;
    poolInstance = null;
    await p.end();
  }
}

export interface AuthStorePgPayload {
  users: Record<string, unknown>[];
  auditLogs: Record<string, unknown>[];
  publicRegistrations: Record<string, unknown>[];
  sessions: Record<string, unknown>[];
  loginRateLimits: Record<string, number[]>;
}

export async function loadAuthStoreFromPg(): Promise<AuthStorePgPayload> {
  const pool = getPgPool();
  if (!pool) {
    throw new Error('PostgreSQL pool tidak tersedia.');
  }

  const [usersRes, logsRes, regsRes, sessRes, rlRes] = await Promise.all([
    pool.query(`SELECT * FROM users ORDER BY created_at ASC`),
    pool.query(`SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 2500`),
    pool.query(`SELECT * FROM public_registrations ORDER BY submitted_at DESC LIMIT 500`),
    pool.query(`SELECT * FROM user_sessions WHERE expires_at > NOW() ORDER BY created_at ASC`),
    pool.query(`SELECT rate_key, attempts FROM login_rate_limits`),
  ]);

  const users = usersRes.rows.map((r) => {
    const u: Record<string, unknown> = {
      id: String(r.id),
      name: String(r.name),
      email: String(r.email),
      role: String(r.role),
      companyId: r.company_id ? String(r.company_id) : null,
      companyName: r.company_name ? String(r.company_name) : null,
      isActive: Boolean(r.is_active),
      mustChangePassword: Boolean(r.must_change_password),
      salt: String(r.password_salt ?? ''),
      passwordHash: String(r.password_hash ?? ''),
      idleTimeoutMinutes: Number(r.idle_timeout_minutes ?? 10),
      pinFailedAttempts: Number(r.pin_failed_attempts ?? 0),
      totpEnabled: Boolean(r.totp_enabled ?? false),
      totpFailedAttempts: Number(r.totp_failed_attempts ?? 0),
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: new Date(r.updated_at).toISOString(),
      lastLoginAt: r.last_login_at ? new Date(r.last_login_at).toISOString() : null,
    };
    if (r.pin_salt) u.pinSalt = String(r.pin_salt);
    if (r.pin_hash) u.pinHash = String(r.pin_hash);
    if (r.totp_secret_enc) u.totpSecretEnc = r.totp_secret_enc;
    if (r.totp_pending_secret_enc) u.totpPendingSecretEnc = r.totp_pending_secret_enc;
    if (r.totp_recovery_codes) u.totpRecoveryCodes = r.totp_recovery_codes;
    return u;
  });

  const auditLogs = logsRes.rows.map((r) => ({
    id: String(r.id),
    timestamp: new Date(r.timestamp).toISOString(),
    actorId: String(r.actor_id),
    actorName: String(r.actor_name),
    actorEmail: String(r.actor_email),
    actorRole: String(r.actor_role),
    actorCompanyId: r.actor_company_id ? String(r.actor_company_id) : null,
    action: String(r.action),
    module: String(r.module),
    targetLabel: String(r.target_label),
    detail: String(r.detail),
    companyId: r.company_id ? String(r.company_id) : null,
  }));

  const publicRegistrations = regsRes.rows.map((r) => ({
    id: String(r.id),
    registrationNumber: String(r.registration_number),
    customerType: String(r.customer_type),
    entityName: String(r.entity_name),
    industryOrSector: String(r.industry_or_sector ?? ''),
    picName: String(r.pic_name ?? ''),
    email: String(r.email),
    phone: String(r.phone ?? ''),
    city: String(r.city ?? ''),
    address: String(r.address ?? ''),
    serviceInterest: String(r.service_interest ?? ''),
    notes: String(r.notes ?? ''),
    status: String(r.status ?? 'Baru'),
    submittedAt: new Date(r.submitted_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
  }));

  const sessions = sessRes.rows.map((r) => {
    const s: Record<string, unknown> = {
      id: String(r.id),
      userId: String(r.user_id),
      deviceLabel: String(r.device_label),
      ipAddress: String(r.ip_address),
      createdAt: new Date(r.created_at).toISOString(),
      lastSeenAt: new Date(r.last_seen_at).toISOString(),
      expiresAt: new Date(r.expires_at).toISOString(),
    };
    if (r.revoked_at) s.revokedAt = new Date(r.revoked_at).toISOString();
    return s;
  });

  const loginRateLimits: Record<string, number[]> = {};
  for (const r of rlRes.rows) {
    if (Array.isArray(r.attempts)) {
      loginRateLimits[String(r.rate_key)] = r.attempts.map((n: unknown) => Number(n)).filter(Number.isFinite);
    }
  }

  return { users, auditLogs, publicRegistrations, sessions, loginRateLimits };
}

export async function syncAuthStoreToPg(auth: AuthStorePgPayload): Promise<void> {
  const pool = getPgPool();
  if (!pool) return;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const userIds = auth.users.map((u) => String(u.id));
    if (userIds.length > 0) {
      await client.query(`DELETE FROM users WHERE NOT (id = ANY($1::text[]))`, [userIds]);
    } else {
      await client.query(`DELETE FROM users`);
    }

    for (const u of auth.users) {
      await client.query(
        `INSERT INTO users (
          id, name, email, role, company_id, company_name, is_active,
          must_change_password, password_salt, password_hash, pin_salt, pin_hash,
          idle_timeout_minutes, pin_failed_attempts,
          totp_enabled, totp_secret_enc, totp_pending_secret_enc, totp_recovery_codes, totp_failed_attempts,
          created_at, updated_at, last_login_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,$17::jsonb,$18::jsonb,$19,$20,$21,$22)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          email = EXCLUDED.email,
          role = EXCLUDED.role,
          company_id = EXCLUDED.company_id,
          company_name = EXCLUDED.company_name,
          is_active = EXCLUDED.is_active,
          must_change_password = EXCLUDED.must_change_password,
          password_salt = EXCLUDED.password_salt,
          password_hash = EXCLUDED.password_hash,
          pin_salt = EXCLUDED.pin_salt,
          pin_hash = EXCLUDED.pin_hash,
          idle_timeout_minutes = EXCLUDED.idle_timeout_minutes,
          pin_failed_attempts = EXCLUDED.pin_failed_attempts,
          totp_enabled = EXCLUDED.totp_enabled,
          totp_secret_enc = EXCLUDED.totp_secret_enc,
          totp_pending_secret_enc = EXCLUDED.totp_pending_secret_enc,
          totp_recovery_codes = EXCLUDED.totp_recovery_codes,
          totp_failed_attempts = EXCLUDED.totp_failed_attempts,
          updated_at = EXCLUDED.updated_at,
          last_login_at = EXCLUDED.last_login_at`,
        [
          String(u.id),
          String(u.name ?? 'Pengguna'),
          String(u.email ?? ''),
          String(u.role ?? 'employee'),
          u.companyId ? String(u.companyId) : null,
          u.companyName ? String(u.companyName) : null,
          Boolean(u.isActive ?? true),
          Boolean(u.mustChangePassword ?? false),
          String(u.salt ?? ''),
          String(u.passwordHash ?? ''),
          u.pinSalt ? String(u.pinSalt) : null,
          u.pinHash ? String(u.pinHash) : null,
          Number(u.idleTimeoutMinutes ?? 10),
          Number(u.pinFailedAttempts ?? 0),
          Boolean(u.totpEnabled ?? false),
          u.totpSecretEnc ? JSON.stringify(u.totpSecretEnc) : null,
          u.totpPendingSecretEnc ? JSON.stringify(u.totpPendingSecretEnc) : null,
          u.totpRecoveryCodes ? JSON.stringify(u.totpRecoveryCodes) : null,
          Number(u.totpFailedAttempts ?? 0),
          u.createdAt ? String(u.createdAt) : new Date().toISOString(),
          u.updatedAt ? String(u.updatedAt) : new Date().toISOString(),
          u.lastLoginAt ? String(u.lastLoginAt) : null,
        ]
      );
    }

    for (const log of auth.auditLogs) {
      await client.query(
        `INSERT INTO audit_logs (
          id, timestamp, actor_id, actor_name, actor_email, actor_role,
          actor_company_id, action, module, target_label, detail, company_id
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
        ON CONFLICT (id) DO NOTHING`,
        [
          String(log.id),
          log.timestamp ? String(log.timestamp) : new Date().toISOString(),
          String(log.actorId ?? 'system'),
          String(log.actorName ?? 'System'),
          String(log.actorEmail ?? ''),
          String(log.actorRole ?? 'system'),
          log.actorCompanyId ? String(log.actorCompanyId) : null,
          String(log.action ?? 'UPDATE'),
          String(log.module ?? 'Sistem'),
          String(log.targetLabel ?? '-'),
          String(log.detail ?? ''),
          log.companyId ? String(log.companyId) : null,
        ]
      );
    }

    const regIds = auth.publicRegistrations.map((r) => String(r.id));
    if (regIds.length > 0) {
      await client.query(`DELETE FROM public_registrations WHERE NOT (id = ANY($1::text[]))`, [regIds]);
    } else {
      await client.query(`DELETE FROM public_registrations`);
    }
    for (const reg of auth.publicRegistrations) {
      await client.query(
        `INSERT INTO public_registrations (
          id, registration_number, customer_type, entity_name, industry_or_sector,
          pic_name, email, phone, city, address, service_interest, notes, status,
          submitted_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
        ON CONFLICT (id) DO UPDATE SET
          status = EXCLUDED.status,
          updated_at = EXCLUDED.updated_at`,
        [
          String(reg.id),
          String(reg.registrationNumber ?? reg.id),
          String(reg.customerType ?? 'Perusahaan'),
          String(reg.entityName ?? ''),
          String(reg.industryOrSector ?? ''),
          String(reg.picName ?? ''),
          String(reg.email ?? ''),
          String(reg.phone ?? ''),
          String(reg.city ?? ''),
          String(reg.address ?? ''),
          String(reg.serviceInterest ?? ''),
          String(reg.notes ?? ''),
          String(reg.status ?? 'Baru'),
          reg.submittedAt ? String(reg.submittedAt) : new Date().toISOString(),
          reg.updatedAt ? String(reg.updatedAt) : new Date().toISOString(),
        ]
      );
    }

    const sessIds = auth.sessions.map((s) => String(s.id));
    if (sessIds.length > 0) {
      await client.query(`DELETE FROM user_sessions WHERE NOT (id = ANY($1::text[]))`, [sessIds]);
    } else {
      await client.query(`DELETE FROM user_sessions`);
    }
    for (const s of auth.sessions) {
      await client.query(
        `INSERT INTO user_sessions (
          id, user_id, device_label, ip_address, created_at, last_seen_at, expires_at, revoked_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        ON CONFLICT (id) DO UPDATE SET
          last_seen_at = EXCLUDED.last_seen_at,
          expires_at = EXCLUDED.expires_at,
          revoked_at = EXCLUDED.revoked_at`,
        [
          String(s.id),
          String(s.userId),
          String(s.deviceLabel ?? 'Perangkat'),
          String(s.ipAddress ?? '-'),
          s.createdAt ? String(s.createdAt) : new Date().toISOString(),
          s.lastSeenAt ? String(s.lastSeenAt) : new Date().toISOString(),
          s.expiresAt ? String(s.expiresAt) : new Date().toISOString(),
          s.revokedAt ? String(s.revokedAt) : null,
        ]
      );
    }

    const rlKeys = Object.keys(auth.loginRateLimits);
    if (rlKeys.length > 0) {
      await client.query(`DELETE FROM login_rate_limits WHERE NOT (rate_key = ANY($1::text[]))`, [rlKeys]);
    } else {
      await client.query(`DELETE FROM login_rate_limits`);
    }
    for (const [key, attempts] of Object.entries(auth.loginRateLimits)) {
      await client.query(
        `INSERT INTO login_rate_limits (rate_key, attempts, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (rate_key) DO UPDATE SET attempts = EXCLUDED.attempts, updated_at = NOW()`,
        [key, JSON.stringify(attempts)]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function loadVaultFromPg(
  decryptSecret: (env: EncryptedEnvelopeLike) => string
): Promise<Record<string, unknown> | null> {
  const pool = getPgPool();
  if (!pool) return null;

  const [compRes, entriesRes, opsRes, finRes, hrisRes, settingsRes] = await Promise.all([
    pool.query(`SELECT payload FROM companies ORDER BY created_at ASC`),
    pool.query(`SELECT payload FROM vault_entries ORDER BY created_at ASC`),
    pool.query(`SELECT entity_type, payload FROM operations_records ORDER BY created_at ASC`),
    pool.query(`SELECT entity_type, payload FROM finance_records ORDER BY created_at ASC`),
    pool.query(`SELECT entity_type, payload FROM hris_records ORDER BY created_at ASC`),
    pool.query(`SELECT id, payload FROM system_settings`),
  ]);

  const totalRows =
    compRes.rows.length +
    entriesRes.rows.length +
    opsRes.rows.length +
    finRes.rows.length +
    hrisRes.rows.length +
    settingsRes.rows.length;

  if (totalRows === 0) return null;

  const vault: Record<string, unknown> = {
    companies: compRes.rows.map((r) => r.payload),
    entries: entriesRes.rows.map((r) => {
      const item = { ...(r.payload as Record<string, unknown>) };
      for (const field of ['password', 'privateKeyOrToken', 'mfaNote'] as const) {
        const encVal = item[`${field}Enc`];
        if ((!item[field] || item[field] === '') && encVal && typeof encVal === 'object') {
          try {
            item[field] = decryptSecret(encVal as EncryptedEnvelopeLike);
          } catch {
            // Keep empty if decryption fails
          }
        }
        delete item[`${field}Enc`];
      }
      return item;
    }),
  };

  for (const key of OPERATIONS_KEYS) vault[key] = [];
  for (const r of opsRes.rows) {
    const key = String(r.entity_type);
    if (!Array.isArray(vault[key])) vault[key] = [];
    (vault[key] as unknown[]).push(r.payload);
  }

  for (const key of FINANCE_KEYS) vault[key] = [];
  for (const r of finRes.rows) {
    const key = String(r.entity_type);
    if (!Array.isArray(vault[key])) vault[key] = [];
    (vault[key] as unknown[]).push(r.payload);
  }

  for (const key of HRIS_KEYS) vault[key] = [];
  for (const r of hrisRes.rows) {
    const key = String(r.entity_type);
    if (!Array.isArray(vault[key])) vault[key] = [];
    const item = { ...(r.payload as Record<string, unknown>) };
    if (key === 'employeeProfiles') {
      for (const f of ['ktpNumber', 'npwp', 'bankAccountNumber', 'bankInfo'] as const) {
        const encVal = item[`${f}Enc`];
        if ((!item[f] || item[f] === '') && encVal && typeof encVal === 'object') {
          try {
            item[f] = decryptSecret(encVal as EncryptedEnvelopeLike);
          } catch {
            // Keep empty if decryption fails
          }
        }
        delete item[`${f}Enc`];
      }
    }
    (vault[key] as unknown[]).push(item);
  }

  for (const r of settingsRes.rows) {
    const id = String(r.id);
    const payload = r.payload as Record<string, unknown>;
    if (id === '_vault_meta' && payload && typeof payload === 'object') {
      for (const [k, v] of Object.entries(payload)) {
        if (!(k in vault)) vault[k] = v;
      }
    } else if (id === 'userSignatures' && payload && Array.isArray(payload.items)) {
      vault[id] = payload.items;
    } else {
      vault[id] = payload;
    }
  }

  return vault;
}

export async function syncVaultToPg(
  vault: Record<string, unknown>,
  encryptSecret: (plain: string) => EncryptedEnvelopeLike
): Promise<void> {
  const pool = getPgPool();
  if (!pool) return;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const companies = Array.isArray(vault.companies) ? (vault.companies as Record<string, unknown>[]) : [];
    const companyIds = companies.map((c) => String(c.id));
    if (companyIds.length > 0) {
      await client.query(`DELETE FROM companies WHERE NOT (id = ANY($1::text[]))`, [companyIds]);
    } else {
      await client.query(`DELETE FROM companies`);
    }
    for (const c of companies) {
      await client.query(
        `INSERT INTO companies (id, name, payload, updated_at)
         VALUES ($1,$2,$3::jsonb,NOW())
         ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, payload = EXCLUDED.payload, updated_at = NOW()`,
        [String(c.id), String(c.name ?? 'Perusahaan'), JSON.stringify(c)]
      );
    }

    const entries = Array.isArray(vault.entries) ? (vault.entries as Record<string, unknown>[]) : [];
    const entryIds = entries.map((e) => String(e.id));
    if (entryIds.length > 0) {
      await client.query(`DELETE FROM vault_entries WHERE NOT (id = ANY($1::text[]))`, [entryIds]);
    } else {
      await client.query(`DELETE FROM vault_entries`);
    }
    for (const entry of entries) {
      const cleanPayload: Record<string, unknown> = { ...entry };
      let hasEnc = false;
      for (const field of ['password', 'privateKeyOrToken', 'mfaNote'] as const) {
        const val = cleanPayload[field];
        if (typeof val === 'string' && val.length > 0) {
          cleanPayload[`${field}Enc`] = encryptSecret(val);
          cleanPayload[field] = '';
          hasEnc = true;
        }
      }
      await client.query(
        `INSERT INTO vault_entries (id, category, company_id, name, has_encrypted_secrets, payload, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb,NOW())
         ON CONFLICT (id) DO UPDATE SET
           category = EXCLUDED.category,
           company_id = EXCLUDED.company_id,
           name = EXCLUDED.name,
           has_encrypted_secrets = EXCLUDED.has_encrypted_secrets,
           payload = EXCLUDED.payload,
           updated_at = NOW()`,
        [
          String(entry.id),
          String(entry.category ?? 'asset'),
          entry.companyId ? String(entry.companyId) : null,
          String(entry.name ?? 'Entri'),
          hasEnc,
          JSON.stringify(cleanPayload),
        ]
      );
    }

    const opsIds: string[] = [];
    for (const key of OPERATIONS_KEYS) {
      const list = Array.isArray(vault[key]) ? (vault[key] as Record<string, unknown>[]) : [];
      for (let i = 0; i < list.length; i++) {
        const item = list[i] ?? {};
        const docId = `${key}__${String(item.id ?? i)}`;
        opsIds.push(docId);
        await client.query(
          `INSERT INTO operations_records (id, entity_type, company_id, owner_uid, payload, updated_at)
           VALUES ($1,$2,$3,$4,$5::jsonb,NOW())
           ON CONFLICT (id) DO UPDATE SET company_id = EXCLUDED.company_id, payload = EXCLUDED.payload, updated_at = NOW()`,
          [docId, key, item.companyId ? String(item.companyId) : null, item.userId ? String(item.userId) : null, JSON.stringify(item)]
        );
      }
    }
    if (opsIds.length > 0) {
      await client.query(`DELETE FROM operations_records WHERE NOT (id = ANY($1::text[]))`, [opsIds]);
    } else {
      await client.query(`DELETE FROM operations_records`);
    }

    const finIds: string[] = [];
    for (const key of FINANCE_KEYS) {
      const list = Array.isArray(vault[key]) ? (vault[key] as Record<string, unknown>[]) : [];
      for (let i = 0; i < list.length; i++) {
        const item = list[i] ?? {};
        const docId = `${key}__${String(item.id ?? i)}`;
        finIds.push(docId);
        await client.query(
          `INSERT INTO finance_records (id, entity_type, company_id, owner_uid, payload, updated_at)
           VALUES ($1,$2,$3,$4,$5::jsonb,NOW())
           ON CONFLICT (id) DO UPDATE SET company_id = EXCLUDED.company_id, payload = EXCLUDED.payload, updated_at = NOW()`,
          [docId, key, item.companyId ? String(item.companyId) : null, item.userId ? String(item.userId) : null, JSON.stringify(item)]
        );
      }
    }
    if (finIds.length > 0) {
      await client.query(`DELETE FROM finance_records WHERE NOT (id = ANY($1::text[]))`, [finIds]);
    } else {
      await client.query(`DELETE FROM finance_records`);
    }

    const hrisIds: string[] = [];
    for (const key of HRIS_KEYS) {
      const list = Array.isArray(vault[key]) ? (vault[key] as Record<string, unknown>[]) : [];
      for (let i = 0; i < list.length; i++) {
        const item = list[i] ?? {};
        const docId = `${key}__${String(item.id ?? i)}`;
        hrisIds.push(docId);
        const cleanPayload: Record<string, unknown> = { ...item };
        let hasEncPii = false;
        if (key === 'employeeProfiles') {
          for (const f of ['ktpNumber', 'npwp', 'bankAccountNumber', 'bankInfo'] as const) {
            const val = cleanPayload[f];
            if (typeof val === 'string' && val.length > 0) {
              cleanPayload[`${f}Enc`] = encryptSecret(val);
              cleanPayload[f] = '';
              hasEncPii = true;
            }
          }
        }
        await client.query(
          `INSERT INTO hris_records (id, entity_type, owner_uid, app_user_id, is_encrypted_pii, payload, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6::jsonb,NOW())
           ON CONFLICT (id) DO UPDATE SET
             app_user_id = EXCLUDED.app_user_id,
             is_encrypted_pii = EXCLUDED.is_encrypted_pii,
             payload = EXCLUDED.payload,
             updated_at = NOW()`,
          [docId, key, item.userId ? String(item.userId) : null, item.authUserId ? String(item.authUserId) : null, hasEncPii, JSON.stringify(cleanPayload)]
        );
      }
    }
    if (hrisIds.length > 0) {
      await client.query(`DELETE FROM hris_records WHERE NOT (id = ANY($1::text[]))`, [hrisIds]);
    } else {
      await client.query(`DELETE FROM hris_records`);
    }

    const knownKeys = new Set<string>([
      'companies',
      'entries',
      ...OPERATIONS_KEYS,
      ...FINANCE_KEYS,
      ...HRIS_KEYS,
      ...SETTINGS_KEYS,
    ]);
    const extraMeta: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(vault)) {
      if (!knownKeys.has(k) && v !== undefined) {
        extraMeta[k] = v;
      }
    }
    const settingIds: string[] = [];
    for (const key of SETTINGS_KEYS) {
      const val = vault[key];
      if (val === undefined || val === null) continue;
      settingIds.push(key);
      await client.query(
        `INSERT INTO system_settings (id, payload, updated_at)
         VALUES ($1,$2::jsonb,NOW())
         ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
        [key, JSON.stringify(Array.isArray(val) ? { items: val } : val)]
      );
    }
    if (Object.keys(extraMeta).length > 0) {
      settingIds.push('_vault_meta');
      await client.query(
        `INSERT INTO system_settings (id, payload, updated_at)
         VALUES ('_vault_meta', $1::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
        [JSON.stringify(extraMeta)]
      );
    }
    if (settingIds.length > 0) {
      await client.query(`DELETE FROM system_settings WHERE NOT (id = ANY($1::text[]))`, [settingIds]);
    } else {
      await client.query(`DELETE FROM system_settings`);
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function loadUploadsMetaFromPg(): Promise<Record<string, unknown>[]> {
  const pool = getPgPool();
  if (!pool) return [];
  const res = await pool.query(`SELECT * FROM uploads_meta ORDER BY uploaded_at DESC`);
  return res.rows.map((r) => ({
    id: String(r.id),
    fileName: String(r.file_name),
    mimeType: String(r.mime_type),
    ext: String(r.ext),
    sizeBytes: Number(r.size_bytes ?? 0),
    category: String(r.category ?? 'general'),
    uploadedBy: String(r.uploaded_by),
    uploadedAt: new Date(r.uploaded_at).toISOString(),
  }));
}

export async function syncUploadsMetaToPg(list: Record<string, unknown>[]): Promise<void> {
  const pool = getPgPool();
  if (!pool) return;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ids = list.map((u) => String(u.id));
    if (ids.length > 0) {
      await client.query(`DELETE FROM uploads_meta WHERE NOT (id = ANY($1::text[]))`, [ids]);
    } else {
      await client.query(`DELETE FROM uploads_meta`);
    }
    for (const um of list) {
      await client.query(
        `INSERT INTO uploads_meta (id, file_name, mime_type, ext, size_bytes, category, uploaded_by, uploaded_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (id) DO UPDATE SET file_name = EXCLUDED.file_name, size_bytes = EXCLUDED.size_bytes`,
        [
          String(um.id),
          String(um.fileName ?? 'lampiran'),
          String(um.mimeType ?? 'application/octet-stream'),
          String(um.ext ?? ''),
          Number(um.sizeBytes ?? 0),
          String(um.category ?? 'general'),
          String(um.uploadedBy ?? 'system'),
          um.uploadedAt ? String(um.uploadedAt) : new Date().toISOString(),
        ]
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function loadCloudMetaFromPg(): Promise<{
  folders: Record<string, unknown>[];
  files: Record<string, unknown>[];
}> {
  const pool = getPgPool();
  if (!pool) return { folders: [], files: [] };

  const [foldersRes, filesRes] = await Promise.all([
    pool.query(`SELECT * FROM cloud_folders ORDER BY created_at ASC`),
    pool.query(`SELECT * FROM cloud_files ORDER BY uploaded_at DESC`),
  ]);

  const folders = foldersRes.rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    parentId: r.parent_id ? String(r.parent_id) : null,
    visibility: String(r.visibility ?? 'internal_all'),
    companyId: r.company_id ? String(r.company_id) : null,
    createdBy: String(r.created_by),
    createdByName: String(r.created_by_name),
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
  }));

  const files = filesRes.rows.map((r) => ({
    id: String(r.id),
    originalName: String(r.original_name),
    folderId: r.folder_id ? String(r.folder_id) : null,
    mimeType: String(r.mime_type),
    ext: String(r.ext),
    sizeBytes: Number(r.size_bytes ?? 0),
    sha256: String(r.sha256),
    description: String(r.description ?? ''),
    tags: Array.isArray(r.tags) ? r.tags : [],
    starred: Boolean(r.starred),
    visibility: String(r.visibility ?? 'internal_all'),
    companyId: r.company_id ? String(r.company_id) : null,
    encryptedAtRest: Boolean(r.encrypted_at_rest ?? true),
    uploadedBy: String(r.uploaded_by),
    uploadedByName: String(r.uploaded_by_name),
    uploadedAt: new Date(r.uploaded_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
    trashedAt: r.trashed_at ? new Date(r.trashed_at).toISOString() : null,
    trashedBy: r.trashed_by ? String(r.trashed_by) : null,
  }));

  return { folders, files };
}

export async function syncCloudMetaToPg(meta: {
  folders: Record<string, unknown>[];
  files: Record<string, unknown>[];
}): Promise<void> {
  const pool = getPgPool();
  if (!pool) return;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const fileIds = meta.files.map((f) => String(f.id));
    if (fileIds.length > 0) {
      await client.query(`DELETE FROM cloud_files WHERE NOT (id = ANY($1::text[]))`, [fileIds]);
    } else {
      await client.query(`DELETE FROM cloud_files`);
    }

    const folderIds = meta.folders.map((f) => String(f.id));
    if (folderIds.length > 0) {
      await client.query(`DELETE FROM cloud_folders WHERE NOT (id = ANY($1::text[]))`, [folderIds]);
    } else {
      await client.query(`DELETE FROM cloud_folders`);
    }

    const folderIdSet = new Set(folderIds);
    for (const f of meta.folders) {
      await client.query(
        `INSERT INTO cloud_folders (
          id, name, parent_id, visibility, company_id, created_by, created_by_name, created_at, updated_at
        ) VALUES ($1,$2,NULL,$3,$4,$5,$6,$7,$8)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          visibility = EXCLUDED.visibility,
          company_id = EXCLUDED.company_id,
          updated_at = EXCLUDED.updated_at`,
        [
          String(f.id),
          String(f.name ?? 'Folder'),
          String(f.visibility ?? 'internal_all'),
          f.companyId ? String(f.companyId) : null,
          String(f.createdBy ?? 'system'),
          String(f.createdByName ?? 'System'),
          f.createdAt ? String(f.createdAt) : new Date().toISOString(),
          f.updatedAt ? String(f.updatedAt) : new Date().toISOString(),
        ]
      );
    }
    for (const f of meta.folders) {
      const parentId = f.parentId && folderIdSet.has(String(f.parentId)) ? String(f.parentId) : null;
      await client.query(`UPDATE cloud_folders SET parent_id = $1 WHERE id = $2`, [parentId, String(f.id)]);
    }

    for (const cf of meta.files) {
      const folderId = cf.folderId && folderIdSet.has(String(cf.folderId)) ? String(cf.folderId) : null;
      await client.query(
        `INSERT INTO cloud_files (
          id, original_name, folder_id, mime_type, ext, size_bytes, sha256,
          description, tags, starred, visibility, company_id, encrypted_at_rest,
          uploaded_by, uploaded_by_name, uploaded_at, updated_at, trashed_at, trashed_by
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
        ON CONFLICT (id) DO UPDATE SET
          original_name = EXCLUDED.original_name,
          folder_id = EXCLUDED.folder_id,
          description = EXCLUDED.description,
          tags = EXCLUDED.tags,
          starred = EXCLUDED.starred,
          visibility = EXCLUDED.visibility,
          company_id = EXCLUDED.company_id,
          updated_at = EXCLUDED.updated_at,
          trashed_at = EXCLUDED.trashed_at,
          trashed_by = EXCLUDED.trashed_by`,
        [
          String(cf.id),
          String(cf.originalName ?? 'dokumen'),
          folderId,
          String(cf.mimeType ?? 'application/octet-stream'),
          String(cf.ext ?? ''),
          Number(cf.sizeBytes ?? 0),
          String(cf.sha256 ?? ''),
          String(cf.description ?? ''),
          JSON.stringify(Array.isArray(cf.tags) ? cf.tags : []),
          Boolean(cf.starred),
          String(cf.visibility ?? 'internal_all'),
          cf.companyId ? String(cf.companyId) : null,
          Boolean(cf.encryptedAtRest ?? true),
          String(cf.uploadedBy ?? 'system'),
          String(cf.uploadedByName ?? 'System'),
          cf.uploadedAt ? String(cf.uploadedAt) : new Date().toISOString(),
          cf.updatedAt ? String(cf.updatedAt) : new Date().toISOString(),
          cf.trashedAt ? String(cf.trashedAt) : null,
          cf.trashedBy ? String(cf.trashedBy) : null,
        ]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
