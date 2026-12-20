import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  type EncryptedEnvelopeLike,
  isPostgresConfigured,
  migrateJsonSnapshotToPostgres,
} from '../server/db/postgres.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');

function readJsonIfExists<T>(fileName: string, fallback: T): T {
  const target = path.resolve(DATA_DIR, fileName);
  if (!target.startsWith(DATA_DIR + path.sep) || !fs.existsSync(target)) {
    return fallback;
  }
  return JSON.parse(fs.readFileSync(target, 'utf8')) as T;
}

function getDerivedKey(): Buffer {
  const raw = process.env.VAULT_ENCRYPTION_KEY?.trim();
  if (!raw || raw.length < 16) {
    throw new Error(
      'VAULT_ENCRYPTION_KEY wajib diatur di environment (minimal 16 karakter, disarankan 32+).'
    );
  }
  return crypto.scryptSync(raw, 'aiva-skt-aes256gcm-v1', 32);
}

function createEncryptor(key: Buffer) {
  return (plain: string): EncryptedEnvelopeLike => {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return {
      alg: 'aes-256-gcm',
      kv: 'v1',
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      ct: ct.toString('base64'),
    };
  };
}

async function main() {
  if (!isPostgresConfigured()) {
    console.error('Error: DATABASE_URL belum diatur di environment (.env).');
    process.exit(1);
  }

  const key = getDerivedKey();
  const auth = readJsonIfExists<{
    users?: Record<string, unknown>[];
    auditLogs?: Record<string, unknown>[];
    publicRegistrations?: Record<string, unknown>[];
  }>('vaultaset_auth.json', {});
  const vault = readJsonIfExists<Record<string, unknown> | null>('vaultaset_vault.json', null);
  const uploadsMeta = readJsonIfExists<Record<string, unknown>[]>('uploads_meta.json', []);
  const cloudMeta = readJsonIfExists<{
    folders?: Record<string, unknown>[];
    files?: Record<string, unknown>[];
  }>('cloud_files_meta.json', {});

  console.log('Memulai migrasi atomik JSON -> PostgreSQL...');
  const counts = await migrateJsonSnapshotToPostgres({
    users: Array.isArray(auth.users) ? auth.users : [],
    auditLogs: Array.isArray(auth.auditLogs) ? auth.auditLogs : [],
    publicRegistrations: Array.isArray(auth.publicRegistrations) ? auth.publicRegistrations : [],
    vault,
    uploadsMeta: Array.isArray(uploadsMeta) ? uploadsMeta : [],
    cloudFolders: Array.isArray(cloudMeta.folders) ? cloudMeta.folders : [],
    cloudFiles: Array.isArray(cloudMeta.files) ? cloudMeta.files : [],
    encryptSecret: createEncryptor(key),
  });

  console.log('Migrasi selesai! Ringkasan baris:');
  for (const [table, count] of Object.entries(counts)) {
    console.log(`  - ${table}: ${count}`);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('Migrasi gagal (transaksi di-rollback):', err instanceof Error ? err.message : err);
  process.exit(1);
});
