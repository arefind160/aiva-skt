# AIVA SKT Security Specification & Data Invariants

## 1. Data Invariants
1. **Default Deny**: Any path not explicitly listed in `firestore.rules` rejects all reads and writes.
2. **Identity & Privilege Integrity**: Users cannot self-assign `admin` or escalate their own `role`, `isActive`, or `companyId` fields in `/users/{uid}`.
3. **Verified Authentication**: Every protected read/write requires `request.auth != null` and `request.auth.token.email_verified == true`.
4. **Bootstrapped Admin**: Runtime owner email (`230401010169.aripin@mhs.unsia.ac.id`) with verified email or presence in `/admins/{uid}` is recognized as Admin.
5. **PII Isolation**: `/users/{uid}/private/{docId}` is readable/writable strictly by `uid == request.auth.uid`, Admin, or HR. Blanket reads are forbidden.
6. **Client Company Scoping**: Users with role `client` or `client_finance` can only read or list records where `resource.data.companyId == callerCompanyId()`, and cannot access `vault_entries` of category `credential`, `finance_records` internal cash/AP/accounting items, or `hris_records`.
7. **Credential Encryption & Access**: `vault_entries` of category `credential` are strictly readable by `admin` and `technician`, and plaintext secrets are encrypted server-side using AES-256-GCM before storage.
8. **Immutable Fields & Server Timestamps**: `createdAt` is immutable on update and validated against `request.time` on create; `updatedAt` equals `request.time` on create/update; document IDs must match `^[a-zA-Z0-9_\-]+$` (<= 128 chars).
9. **Append-Only Audit Logs**: `/audit_logs/{logId}` allows `create` by verified signed-in users whose `actorUid == request.auth.uid`, prohibits `update`/`delete` for non-admins, and restricts `read`/`list` strictly to Admin.
10. **Strict Key Allowlists**: Every `create` validates `hasAll` + `hasOnly` and every `update` wraps `isValid[Entity](incoming())` and `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Admin Escalation**: Client creates `/users/u1` with `{ role: "admin" }` -> `PERMISSION_DENIED`.
2. **Role Tampering on Update**: Non-admin updates `/users/u1` with `{ role: "finance" }` -> `PERMISSION_DENIED`.
3. **Unverified Admin Email Spoof**: Request with `email: "230401010169.aripin@mhs.unsia.ac.id"` and `email_verified: false` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Create `/companies/c1` with extra key `{ isVerified: true }` -> `PERMISSION_DENIED`.
5. **ID Poisoning**: Create `/vault_entries/` with a 500-char ID or invalid characters (`../evil`) -> `PERMISSION_DENIED`.
6. **Cross-Company Read**: Client user scoped to `company_A` reads `/operations_records/op1` with `companyId: "company_B"` -> `PERMISSION_DENIED`.
7. **Client Credential Theft**: Client user reads `/vault_entries/cred_1` with `category: "credential"` -> `PERMISSION_DENIED`.
8. **Cross-User PII Leak**: Regular employee reads `/users/other_uid/private/info` -> `PERMISSION_DENIED`.
9. **Audit Log Forgery**: User creates `/audit_logs/log1` with `actorUid: "someone_else"` -> `PERMISSION_DENIED`.
10. **Audit Log Tampering**: Non-admin updates or deletes `/audit_logs/log1` -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Create `/companies/c1` with client-forged `createdAt: "2020-01-01T00:00:00Z"` -> `PERMISSION_DENIED`.
12. **Blanket List Query**: Unscoped user lists `/hris_records` without ownership or HR/Admin role -> `PERMISSION_DENIED`.
