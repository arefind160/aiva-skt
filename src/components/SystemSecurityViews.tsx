import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Building2,
  Download,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  ALL_USER_ROLES,
  AuditActionType,
  AuditLogEntry,
  AuditModuleType,
  AuthUser,
  UserRole,
} from '../types/auth';
import { CompanyEntity } from '../types/vault';
import {
  createUserAccount,
  deleteUserAccount,
  fetchAuditLogs,
  fetchPublicRegistrations,
  fetchUsers,
  postAuditEvent,
  PublicClientRegistrationRecord,
  updatePublicRegistrationStatus,
  updateUserAccount,
} from '../utils/authClient';
import { useI18n } from '../utils/i18n';

const ROLE_TEXT_TONES: Record<UserRole | 'system', string> = {
  admin: 'text-brand-700 dark:text-brand-400',
  staff_admin: 'text-indigo-700 dark:text-indigo-400',
  finance: 'text-emerald-700 dark:text-emerald-400',
  technician: 'text-sky-700 dark:text-sky-400',
  hr: 'text-violet-700 dark:text-violet-400',
  employee: 'text-teal-700 dark:text-teal-400',
  client: 'text-amber-700 dark:text-amber-400',
  client_finance: 'text-orange-700 dark:text-orange-400',
  system: 'text-slate-600 dark:text-slate-400',
};

const isClientRole = (r: UserRole) => r === 'client' || r === 'client_finance';

const ACTION_LABELS_ID: Record<AuditActionType, string> = {
  LOGIN: 'Masuk',
  LOGIN_FAILED: 'Gagal Masuk',
  LOGOUT: 'Keluar',
  BOOTSTRAP_ADMIN: 'Aktivasi Admin',
  CREATE: 'Tambah',
  UPDATE: 'Ubah',
  DELETE: 'Hapus',
  ROLE_CHANGE: 'Ubah Role',
  PASSWORD_RESET: 'Reset Sandi',
  APPROVE: 'Setujui',
  EXPORT: 'Ekspor',
};

const ACTION_LABELS_EN: Record<AuditActionType, string> = {
  LOGIN: 'Sign In',
  LOGIN_FAILED: 'Sign In Failed',
  LOGOUT: 'Sign Out',
  BOOTSTRAP_ADMIN: 'Admin Bootstrap',
  CREATE: 'Create',
  UPDATE: 'Update',
  DELETE: 'Delete',
  ROLE_CHANGE: 'Role Change',
  PASSWORD_RESET: 'Password Reset',
  APPROVE: 'Approve',
  EXPORT: 'Export',
};

const ACTION_TONES: Record<string, string> = {
  LOGIN: 'text-emerald-700 dark:text-emerald-400',
  LOGIN_FAILED: 'text-red-600 dark:text-red-400',
  LOGOUT: 'text-slate-600 dark:text-slate-400',
  BOOTSTRAP_ADMIN: 'text-brand-700 dark:text-brand-400',
  CREATE: 'text-emerald-700 dark:text-emerald-400',
  UPDATE: 'text-sky-700 dark:text-sky-400',
  DELETE: 'text-red-600 dark:text-red-400',
  ROLE_CHANGE: 'text-amber-700 dark:text-amber-400',
  PASSWORD_RESET: 'text-amber-700 dark:text-amber-400',
  APPROVE: 'text-brand-700 dark:text-brand-400',
  EXPORT: 'text-slate-700 dark:text-slate-300',
};

const inputCls =
  'h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100 dark:placeholder-zinc-500';

function formatDateTime(iso: string | null, locale: 'id-ID' | 'en-US', neverLabel: string): string {
  if (!iso) return neverLabel;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(locale, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/* ============================================================================
 * 1. MANAJEMEN PENGGUNA & HAK AKSES (sys_users)
 * ========================================================================== */
export function UserManagementView({
  currentUser,
  companies,
}: {
  currentUser: AuthUser;
  companies: CompanyEntity[];
}) {
  const { isEn, locale, t, getRoleLabel, getRoleDescription } = useI18n();
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add / Edit Form State
  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AuthUser | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('technician');
  const [companyId, setCompanyId] = useState<string>('');
  const [password, setPassword] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publicRegs, setPublicRegs] = useState<PublicClientRegistrationRecord[]>([]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [list, regs] = await Promise.all([
        fetchUsers(),
        fetchPublicRegistrations().catch(() => [] as PublicClientRegistrationRecord[]),
      ]);
      setUsers(list);
      setPublicRegs(regs);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t('Gagal memuat daftar pengguna.', 'Failed to load user list.')
      );
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleUpdateRegStatus = async (
    id: string,
    status: PublicClientRegistrationRecord['status']
  ) => {
    try {
      const updated = await updatePublicRegistrationStatus(id, status);
      setPublicRegs((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t('Gagal memperbarui status pendaftaran.', 'Failed to update registration status.')
      );
    }
  };

  const openCreateForm = (presetRole: UserRole = 'technician') => {
    setEditingUser(null);
    setName('');
    setEmail('');
    setRole(presetRole);
    setCompanyId(companies[0]?.id ?? '');
    setPassword('');
    setIsActive(true);
    setErrorMsg(null);
    setFormOpen(true);
  };

  const openEditForm = (u: AuthUser) => {
    setEditingUser(u);
    setName(u.name);
    setEmail(u.email);
    setRole(u.role);
    setCompanyId(u.companyId ?? companies[0]?.id ?? '');
    setPassword('');
    setIsActive(u.isActive);
    setErrorMsg(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (isClientRole(role) && !companyId) {
      setErrorMsg(
        t(
          'Pilih Perusahaan Klien untuk akun User Client / Client Finance.',
          'Select a Client Company for User Client / Client Finance accounts.'
        )
      );
      return;
    }

    const selectedCompany = companies.find((c) => c.id === companyId) ?? null;

    setSaving(true);
    try {
      if (editingUser) {
        const updated = await updateUserAccount(editingUser.id, {
          name: name.trim(),
          role,
          companyId: isClientRole(role) ? companyId : null,
          companyName: isClientRole(role) ? selectedCompany?.name ?? null : null,
          isActive,
          newPassword: password ? password : undefined,
        });
        setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      } else {
        const created = await createUserAccount({
          name: name.trim(),
          email: email.trim(),
          role,
          companyId: isClientRole(role) ? companyId : null,
          companyName: isClientRole(role) ? selectedCompany?.name ?? null : null,
          password,
          isActive,
        });
        setUsers((prev) => [created, ...prev]);
      }
      setFormOpen(false);
      setEditingUser(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t('Gagal menyimpan pengguna.', 'Failed to save user.')
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (u: AuthUser) => {
    setErrorMsg(null);
    try {
      const updated = await updateUserAccount(u.id, { isActive: !u.isActive });
      setUsers((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t('Gagal mengubah status pengguna.', 'Failed to update user status.')
      );
    }
  };

  const handleDelete = async (id: string) => {
    setErrorMsg(null);
    try {
      await deleteUserAccount(id);
      setUsers((prev) => prev.filter((u) => u.id !== id));
      setConfirmDeleteId(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t('Gagal menghapus pengguna.', 'Failed to delete user.')
      );
    }
  };

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (q) {
        const hay = [u.name, u.email, getRoleLabel(u.role), u.companyName ?? '']
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, roleFilter, search, getRoleLabel]);

  const activeCount = users.filter((u) => u.isActive).length;
  const staffCount = users.filter((u) => !isClientRole(u.role)).length;
  const clientUserCount = users.filter((u) => isClientRole(u.role)).length;

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t(
                'Sistem & Keamanan · Kontrol Akses Multi-User (RBAC)',
                'System & Security · Multi-User Access Control (RBAC)'
              )}
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Manajemen Pengguna & Hak Akses', 'User & Access Management')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Kelola akun staf internal serta akun Portal Klien (User Client & User Client Finance) yang terisolasi per perusahaan klien.',
                'Manage internal staff accounts as well as Client Portal accounts (Client User & Client Finance User) isolated per client company.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openCreateForm('client_finance')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Building2 className="h-4 w-4 text-orange-600 dark:text-orange-400" />
              {t('Tambah Client Finance', 'Add Client Finance')}
            </button>
            <button
              type="button"
              onClick={() => openCreateForm('client')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Building2 className="h-4 w-4 text-brand-700 dark:text-brand-400" />
              {t('Tambah User Client', 'Add Client User')}
            </button>
            <button
              type="button"
              onClick={() => openCreateForm('technician')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap"
            >
              <UserPlus className="h-4 w-4" />
              {t('Tambah Pengguna', 'Add User')}
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Total Akun Terdaftar', 'Total Registered Accounts')}
            </div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {users.length}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Akun Aktif', 'Active Accounts')}
            </div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {activeCount}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Staf Internal', 'Internal Staff')}
            </div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {staffCount}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Akun User Client', 'Client Portal Accounts')}
            </div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              {clientUserCount}
            </div>
          </div>
        </div>

        {/* Role Scope Overview */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          {ALL_USER_ROLES.map((r) => (
            <div
              key={r}
              className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className={`text-xs font-semibold ${ROLE_TEXT_TONES[r]}`}>
                {getRoleLabel(r)}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {getRoleDescription(r)}
              </p>
            </div>
          ))}
        </div>

        {errorMsg && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        {/* Create / Edit Form */}
        {formOpen && (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-brand-300 bg-white p-5 dark:border-brand-700/70 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                  {editingUser
                    ? `${t('Edit Pengguna: ', 'Edit User: ')}${editingUser.name}`
                    : t('Tambah Akun Pengguna Baru', 'Add New User Account')}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {role === 'client_finance'
                    ? t(
                        'User Client Finance hanya dapat mengakses Penawaran, Invoice/Kwitansi, Konfirmasi Bayar, dan Progres Project perusahaan yang dipilih.',
                        'Client Finance Users can only access Quotations, Invoices/Receipts, Payment Confirmations, and Project Progress for the selected company.'
                      )
                    : role === 'client'
                      ? t(
                          'User Client hanya dapat mengakses Portal Klien milik perusahaan yang dipilih.',
                          'Client Users can only access the Client Portal belonging to the selected company.'
                        )
                      : t(
                          'Staf internal dapat masuk sesuai batasan menu pada role-nya.',
                          'Internal staff can sign in with access scoped to their assigned role.'
                        )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditingUser(null);
                }}
                aria-label={t('Tutup form pengguna', 'Close user form')}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {t('Nama Lengkap *', 'Full Name *')}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('Contoh: Budi Santoso', 'e.g. John Doe')}
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {t('Email Masuk *', 'Login Email *')}
                </label>
                <input
                  type="email"
                  required
                  disabled={Boolean(editingUser)}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('nama@perusahaan.co.id', 'name@company.com')}
                  className={`${inputCls} disabled:opacity-60`}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {t('Role / Hak Akses *', 'Role / Access Permission *')}
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className={inputCls}
                >
                  {ALL_USER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {getRoleLabel(r)}
                    </option>
                  ))}
                </select>
              </div>

              {isClientRole(role) && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    {t('Perusahaan Klien Terkait *', 'Linked Client Company *')}
                  </label>
                  <select
                    required
                    value={companyId}
                    onChange={(e) => setCompanyId(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">
                      {t('-- Pilih Perusahaan Klien --', '-- Select Client Company --')}
                    </option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code ? `[${c.code}] ` : ''}
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {editingUser
                    ? t('Reset Kata Sandi Sementara (Opsional)', 'Reset Temporary Password (Optional)')
                    : t('Kata Sandi Sementara (Min. 8 karakter) *', 'Temporary Password (Min. 8 chars) *')}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  minLength={editingUser ? 0 : 8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    editingUser
                      ? t('Kosongkan jika tidak diganti', 'Leave blank to keep unchanged')
                      : t('Minimal 8 karakter', 'Minimum 8 characters')
                  }
                  className={inputCls}
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {editingUser
                    ? t(
                        'Jika diisi untuk pengguna lain, pengguna wajib menggantinya saat login berikutnya.',
                        'If set for another user, they must change it on their next sign-in.'
                      )
                    : t(
                        'Pengguna wajib mengganti kata sandi ini saat login pertama.',
                        'The user must change this password on their first sign-in.'
                      )}
                </p>
              </div>

              <div className="flex items-end pb-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-300 accent-brand-500 text-brand-500"
                  />
                  {t('Status Akun Aktif (Bisa Masuk)', 'Active Account Status (Can Sign In)')}
                </label>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditingUser(null);
                }}
                className="inline-flex h-9 items-center rounded-xl border border-zinc-200 px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                {t('Batal', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 disabled:opacity-60"
              >
                <UserCheck className="h-4 w-4" />
                {saving
                  ? t('Menyimpan...', 'Saving...')
                  : editingUser
                    ? t('Simpan Perubahan', 'Save Changes')
                    : t('Buat Akun', 'Create Account')}
              </button>
            </div>
          </form>
        )}

        {/* Filter Bar */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-8">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(
                  'Cari nama pengguna, email, role, atau perusahaan klien...',
                  'Search user name, email, role, or client company...'
                )}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <div className="md:col-span-4">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as UserRole | 'all')}
                aria-label={t('Filter role pengguna', 'Filter user role')}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
              >
                <option value="all">{t('Semua Role Pengguna', 'All User Roles')}</option>
                {ALL_USER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {getRoleLabel(r)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Users Table */}
        <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          {loading ? (
            <div className="px-6 py-16 text-center text-sm text-slate-600 dark:text-slate-400">
              {t('Memuat daftar pengguna...', 'Loading user list...')}
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <Users className="mx-auto h-7 w-7 text-slate-500" />
              <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {t('Tidak ada akun pengguna yang sesuai', 'No matching user accounts')}
              </p>
              <button
                type="button"
                onClick={() => openCreateForm('technician')}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                <Plus className="h-4 w-4" />
                {t('Tambah Pengguna', 'Add User')}
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <tr>
                    <th className="py-3 pl-4 pr-4">{t('Pengguna', 'User')}</th>
                    <th className="py-3 pr-4">{t('Role & Ruang Lingkup', 'Role & Scope')}</th>
                    <th className="py-3 pr-4">{t('Login Terakhir', 'Last Login')}</th>
                    <th className="py-3 pr-4">{t('Status', 'Status')}</th>
                    <th className="py-3 pr-4 text-right">{t('Aksi', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                  {filteredUsers.map((u) => {
                    const isSelf = u.id === currentUser.id;
                    const linkedCompany =
                      isClientRole(u.role)
                        ? companies.find((c) => c.id === u.companyId)?.name ||
                          u.companyName ||
                          t('Klien belum ditentukan', 'Unassigned client')
                        : t('Internal (Seluruh Operasional)', 'Internal (All Operations)');

                    return (
                      <tr key={u.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                        <td className="py-3.5 pl-4 pr-4">
                          <div className="font-medium text-zinc-900 dark:text-zinc-100">
                            {u.name}
                            {isSelf && (
                              <span className="ml-2 text-xs font-semibold text-brand-700 dark:text-brand-400">
                                {t('· Sesi Anda', '· Your Session')}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                            <span>{u.email}</span>
                            {u.mustChangePassword && (
                              <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                                {t('Wajib ganti sandi', 'Password change required')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 text-xs">
                          <div className={`font-semibold ${ROLE_TEXT_TONES[u.role]}`}>
                            {getRoleLabel(u.role)}
                          </div>
                          <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                            {linkedCompany}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 text-xs tabular-nums text-slate-600 dark:text-slate-400">
                          {formatDateTime(u.lastLoginAt, locale, t('Belum pernah', 'Never'))}
                        </td>
                        <td className="py-3.5 pr-4 text-xs">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleToggleActive(u)}
                            title={
                              isSelf
                                ? t('Tidak bisa menonaktifkan akun sendiri', 'Cannot deactivate your own account')
                                : t('Klik untuk ubah status aktif', 'Click to toggle active status')
                            }
                            className={`font-semibold transition-opacity disabled:cursor-not-allowed disabled:opacity-60 ${
                              u.isActive
                                ? 'text-emerald-700 hover:underline dark:text-emerald-400'
                                : 'text-red-600 hover:underline dark:text-red-400'
                            }`}
                          >
                            {u.isActive ? t('Aktif', 'Active') : t('Nonaktif', 'Inactive')}
                          </button>
                        </td>
                        <td className="py-3.5 pr-4 text-right">
                          {confirmDeleteId === u.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDelete(u.id)}
                                className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-medium text-white"
                              >
                                {t('Hapus', 'Delete')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-zinc-200 px-2 py-1 text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                              >
                                {t('Batal', 'Cancel')}
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditForm(u)}
                                title={t('Edit peran atau reset kata sandi', 'Edit role or reset password')}
                                aria-label={t('Edit pengguna', 'Edit user')}
                                className="rounded-lg p-1.5 text-slate-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              {!isSelf && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(u.id)}
                                  title={t('Hapus akun pengguna', 'Delete user account')}
                                  aria-label={t('Hapus pengguna', 'Delete user')}
                                  className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Incoming Public Customer Registrations */}
        <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {t(
                  `Pendaftaran Pelanggan Baru dari Formulir Publik (${publicRegs.length})`,
                  `New Customer Registrations from Public Form (${publicRegs.length})`
                )}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {t(
                  'Calon klien perusahaan maupun individu yang mendaftar melalui halaman login publik.',
                  'Prospective corporate or individual clients who registered via the public login page.'
                )}
              </p>
            </div>
          </div>

          {publicRegs.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {t(
                'Belum ada pendaftaran masuk dari formulir publik.',
                'No incoming registrations from the public form yet.'
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <tr>
                    <th className="py-2.5 pl-4 pr-3">{t('No. Ref & Tanggal', 'Ref No. & Date')}</th>
                    <th className="py-2.5 pr-3">{t('Pelanggan', 'Customer')}</th>
                    <th className="py-2.5 pr-3">{t('Kontak & Wilayah', 'Contact & Region')}</th>
                    <th className="py-2.5 pr-3">{t('Kebutuhan Layanan', 'Service Interest')}</th>
                    <th className="py-2.5 pr-4 text-right">{t('Status Tindak Lanjut', 'Follow-up Status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                  {publicRegs.map((reg) => (
                    <tr key={reg.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                      <td className="py-3 pl-4 pr-3 align-top tabular-nums">
                        <div className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                          {reg.registrationNumber}
                        </div>
                        <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                          {formatDateTime(reg.submittedAt, locale, isEn ? 'Never' : 'Belum pernah')}
                        </div>
                      </td>
                      <td className="py-3 pr-3 align-top">
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {reg.entityName}
                        </div>
                        <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                          {reg.customerType}
                          {reg.industryOrSector ? ` · ${reg.industryOrSector}` : ''} · PIC: {reg.picName}
                        </div>
                      </td>
                      <td className="py-3 pr-3 align-top">
                        <div className="text-zinc-800 dark:text-zinc-200">{reg.email}</div>
                        <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                          {reg.phone}
                          {reg.city ? ` · ${reg.city}` : ''}
                        </div>
                      </td>
                      <td className="py-3 pr-3 align-top">
                        <div className="font-medium text-zinc-800 dark:text-zinc-200">
                          {reg.serviceInterest}
                        </div>
                        {reg.notes && (
                          <div className="mt-0.5 max-w-[260px] truncate text-slate-500 dark:text-slate-400" title={reg.notes}>
                            {reg.notes}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-right align-top">
                        <select
                          value={reg.status}
                          onChange={(e) =>
                            handleUpdateRegStatus(
                              reg.id,
                              e.target.value as PublicClientRegistrationRecord['status']
                            )
                          }
                          className="h-8 rounded-lg border border-zinc-200 bg-white px-2 text-xs font-medium text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-100"
                        >
                          <option value="Baru">{t('Baru', 'New')}</option>
                          <option value="Sedang Diproses">{t('Sedang Diproses', 'In Progress')}</option>
                          <option value="Selesai Dihubungi">{t('Selesai Dihubungi', 'Contacted')}</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. AUDIT LOG AKTIVITAS (sys_audit)
 * ========================================================================== */
export function AuditLogView() {
  const { isEn, locale, t, getRoleLabel } = useI18n();
  const ACTION_LABELS = isEn ? ACTION_LABELS_EN : ACTION_LABELS_ID;
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState<AuditModuleType | 'all'>('all');
  const [actionFilter, setActionFilter] = useState<AuditActionType | 'all'>('all');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const items = await fetchAuditLogs(350);
      setLogs(items);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t('Gagal memuat Audit Log.', 'Failed to load Audit Log.')
      );
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (moduleFilter !== 'all' && l.module !== moduleFilter) return false;
      if (actionFilter !== 'all' && l.action !== actionFilter) return false;
      if (q) {
        const hay = [l.actorName, l.actorEmail, l.module, l.targetLabel, l.detail]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, moduleFilter, actionFilter, search]);

  const todayPrefix = new Date().toISOString().slice(0, 10);
  const todayCount = logs.filter((l) => l.timestamp.startsWith(todayPrefix)).length;
  const authSecurityCount = logs.filter(
    (l) => l.module === 'Autentikasi' || l.module === 'Pengguna & Akses'
  ).length;
  const uniqueActorCount = new Set(logs.map((l) => l.actorEmail)).size;

  const handleExportCsv = () => {
    const header = isEn
      ? ['Timestamp', 'Actor Name', 'Email', 'Role', 'Module', 'Action', 'Target', 'Detail']
      : ['Waktu', 'Nama Aktor', 'Email', 'Role', 'Modul', 'Aksi', 'Target', 'Detail'];
    const escapeCell = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filteredLogs.map((l) =>
      [
        l.timestamp,
        l.actorName,
        l.actorEmail,
        l.actorRole,
        l.module,
        l.action,
        l.targetLabel,
        l.detail,
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vaultaset-audit-log-${todayPrefix}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    postAuditEvent({
      action: 'EXPORT',
      module: 'Sistem',
      targetLabel: `Audit Log (${filteredLogs.length} baris)`,
      detail: 'Mengekspor log aktivitas sistem ke berkas CSV.',
    });
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t(
                'Sistem & Keamanan · Jejak Aktivitas Terverifikasi',
                'System & Security · Verified Activity Trail'
              )}
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Audit Log Aktivitas', 'Activity Audit Log')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Catatan kronologis autentikasi, perubahan hak akses, aktivitas User Client, serta mutasi data operasional.',
                'Chronological trail of authentications, access permission changes, Client Portal activities, and operational data mutations.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadLogs}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <RefreshCw className="h-4 w-4" />
              {t('Muat Ulang', 'Reload')}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredLogs.length === 0}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              {t('Ekspor CSV', 'Export CSV')}
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Total Log Tercatat', 'Total Recorded Logs')}
            </div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {logs.length}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Aktivitas Hari Ini', "Today's Activity")}
            </div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              {todayCount}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Log Keamanan & Akses', 'Security & Access Logs')}
            </div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {authSecurityCount}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Aktor Unik', 'Unique Actors')}
            </div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {uniqueActorCount}
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        {/* Filter Bar */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-6">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(
                  'Cari nama aktor, email, objek target, atau keterangan...',
                  'Search actor name, email, target object, or description...'
                )}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <div className="md:col-span-3">
              <select
                value={moduleFilter}
                onChange={(e) => setModuleFilter(e.target.value as AuditModuleType | 'all')}
                aria-label={t('Filter modul audit', 'Filter audit module')}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
              >
                <option value="all">{t('Semua Modul', 'All Modules')}</option>
                {(
                  [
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
                    'Sistem',
                  ] as AuditModuleType[]
                ).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <select
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value as AuditActionType | 'all')}
                aria-label={t('Filter aksi audit', 'Filter audit action')}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
              >
                <option value="all">{t('Semua Jenis Aksi', 'All Action Types')}</option>
                {(Object.keys(ACTION_LABELS) as AuditActionType[]).map((a) => (
                  <option key={a} value={a}>
                    {ACTION_LABELS[a]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Audit Table */}
        <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          {loading ? (
            <div className="px-6 py-16 text-center text-sm text-slate-600 dark:text-slate-400">
              {t('Memuat jejak aktivitas...', 'Loading activity logs...')}
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <Activity className="mx-auto h-7 w-7 text-slate-500" />
              <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {t('Belum ada catatan Audit Log yang sesuai', 'No matching audit log entries')}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <tr>
                    <th className="py-3 pl-4 pr-4">{t('Waktu', 'Timestamp')}</th>
                    <th className="py-3 pr-4">{t('Aktor', 'Actor')}</th>
                    <th className="py-3 pr-4">{t('Aksi & Modul', 'Action & Module')}</th>
                    <th className="py-3 pr-4">{t('Objek & Keterangan', 'Object & Details')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                  {filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                      <td className="py-3 pl-4 pr-4 align-top text-xs tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-400">
                        {formatDateTime(log.timestamp, locale, isEn ? 'Never' : 'Belum pernah')}
                      </td>
                      <td className="py-3 pr-4 align-top text-xs">
                        <div className="font-medium text-zinc-900 dark:text-zinc-100">
                          {log.actorName}
                        </div>
                        <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                          {log.actorEmail} ·{' '}
                          <span className={`font-medium ${ROLE_TEXT_TONES[log.actorRole]}`}>
                            {log.actorRole === 'system'
                              ? t('Sistem', 'System')
                              : getRoleLabel(log.actorRole)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 pr-4 align-top text-xs whitespace-nowrap">
                        <div
                          className={`font-semibold ${
                            ACTION_TONES[log.action] ?? 'text-zinc-800 dark:text-zinc-200'
                          }`}
                        >
                          {ACTION_LABELS[log.action] ?? log.action}
                        </div>
                        <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                          {log.module}
                        </div>
                      </td>
                      <td className="py-3 pr-4 align-top text-xs">
                        <div className="font-medium text-zinc-900 dark:text-zinc-100">
                          {log.targetLabel}
                        </div>
                        <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                          {log.detail}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
