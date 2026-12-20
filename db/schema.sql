-- =============================================================================
-- AIVA SKT — Self-Hosted PostgreSQL 16 Relational Schema
-- Encrypted sensitive fields (RDM credentials & Employee PII) are stored strictly
-- as AES-256-GCM envelopes (alg, kv, iv, tag, ct). Binary files in Cloud File
-- Manager live encrypted at rest (*.enc) in a dedicated volume/object store.
-- =============================================================================

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL,
  company_id TEXT NULL,
  company_name TEXT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  pin_salt TEXT NULL,
  pin_hash TEXT NULL,
  idle_timeout_minutes INTEGER NOT NULL DEFAULT 10,
  pin_failed_attempts INTEGER NOT NULL DEFAULT 0,
  totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  totp_secret_enc JSONB NULL,
  totp_pending_secret_enc JSONB NULL,
  totp_recovery_codes JSONB NULL,
  totp_failed_attempts INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ NULL
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret_enc JSONB NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_pending_secret_enc JSONB NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_recovery_codes JSONB NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_failed_attempts INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);
CREATE INDEX IF NOT EXISTS idx_users_company_id ON users (company_id);

CREATE TABLE IF NOT EXISTS user_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device_label TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions (expires_at);

CREATE TABLE IF NOT EXISTS login_rate_limits (
  rate_key TEXT PRIMARY KEY,
  attempts JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  actor_company_id TEXT NULL,
  action TEXT NOT NULL,
  module TEXT NOT NULL,
  target_label TEXT NOT NULL,
  detail TEXT NOT NULL,
  company_id TEXT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs (timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_module ON audit_logs (module);
CREATE INDEX IF NOT EXISTS idx_audit_logs_company_id ON audit_logs (company_id);

CREATE TABLE IF NOT EXISTS public_registrations (
  id TEXT PRIMARY KEY,
  registration_number TEXT NOT NULL UNIQUE,
  customer_type TEXT NOT NULL,
  entity_name TEXT NOT NULL,
  industry_or_sector TEXT NOT NULL DEFAULT '',
  pic_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  service_interest TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Baru',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS companies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_companies_name ON companies (name);

CREATE TABLE IF NOT EXISTS vault_entries (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  company_id TEXT NULL,
  name TEXT NOT NULL,
  has_encrypted_secrets BOOLEAN NOT NULL DEFAULT FALSE,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vault_entries_category ON vault_entries (category);
CREATE INDEX IF NOT EXISTS idx_vault_entries_company_id ON vault_entries (company_id);

CREATE TABLE IF NOT EXISTS operations_records (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  company_id TEXT NULL,
  owner_uid TEXT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_operations_entity_type ON operations_records (entity_type);
CREATE INDEX IF NOT EXISTS idx_operations_company_id ON operations_records (company_id);

CREATE TABLE IF NOT EXISTS finance_records (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  company_id TEXT NULL,
  owner_uid TEXT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_finance_entity_type ON finance_records (entity_type);
CREATE INDEX IF NOT EXISTS idx_finance_company_id ON finance_records (company_id);

CREATE TABLE IF NOT EXISTS hris_records (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  owner_uid TEXT NULL,
  app_user_id TEXT NULL,
  is_encrypted_pii BOOLEAN NOT NULL DEFAULT FALSE,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hris_entity_type ON hris_records (entity_type);
CREATE INDEX IF NOT EXISTS idx_hris_app_user_id ON hris_records (app_user_id);

CREATE TABLE IF NOT EXISTS system_settings (
  id TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS uploads_meta (
  id TEXT PRIMARY KEY,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  ext TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  uploaded_by TEXT NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cloud_folders (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  parent_id TEXT NULL REFERENCES cloud_folders (id) ON DELETE SET NULL,
  visibility TEXT NOT NULL DEFAULT 'internal_all',
  company_id TEXT NULL,
  created_by TEXT NOT NULL,
  created_by_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cloud_folders_parent_id ON cloud_folders (parent_id);
CREATE INDEX IF NOT EXISTS idx_cloud_folders_company_id ON cloud_folders (company_id);

CREATE TABLE IF NOT EXISTS cloud_files (
  id TEXT PRIMARY KEY,
  original_name TEXT NOT NULL,
  folder_id TEXT NULL REFERENCES cloud_folders (id) ON DELETE SET NULL,
  mime_type TEXT NOT NULL,
  ext TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  sha256 TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  starred BOOLEAN NOT NULL DEFAULT FALSE,
  visibility TEXT NOT NULL DEFAULT 'internal_all',
  company_id TEXT NULL,
  encrypted_at_rest BOOLEAN NOT NULL DEFAULT TRUE,
  uploaded_by TEXT NOT NULL,
  uploaded_by_name TEXT NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  trashed_at TIMESTAMPTZ NULL,
  trashed_by TEXT NULL
);

CREATE INDEX IF NOT EXISTS idx_cloud_files_folder_id ON cloud_files (folder_id);
CREATE INDEX IF NOT EXISTS idx_cloud_files_visibility ON cloud_files (visibility);
CREATE INDEX IF NOT EXISTS idx_cloud_files_company_id ON cloud_files (company_id);
CREATE INDEX IF NOT EXISTS idx_cloud_files_trashed_at ON cloud_files (trashed_at);

CREATE TABLE IF NOT EXISTS backup_history (
  id TEXT PRIMARY KEY,
  backup_type TEXT NOT NULL,
  exported_by TEXT NOT NULL,
  file_count INTEGER NOT NULL DEFAULT 0,
  record_count INTEGER NOT NULL DEFAULT 0,
  total_bytes BIGINT NOT NULL DEFAULT 0,
  sha256_manifest TEXT NOT NULL,
  encrypted BOOLEAN NOT NULL DEFAULT TRUE,
  encryption_mode TEXT NOT NULL DEFAULT 'server_key',
  status TEXT NOT NULL DEFAULT 'completed',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_backup_history_created_at ON backup_history (created_at DESC);
