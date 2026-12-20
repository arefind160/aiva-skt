import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  AssetStatus,
  CATEGORY_LABELS,
  CompanyEntity,
  CustomField,
  EntryCategory,
  STATUS_OPTIONS,
  SUBTYPE_OPTIONS,
  VaultEntry,
  VaultFolder,
  VaultScope,
} from '../types/vault';
import { createEmptyEntry, generateId } from '../utils/storage';
import { EntryIntegrationPanel } from './EntryIntegrationPanel';
import { EntryTypeIcon } from './EntryTypeIcon';

export interface DedicatedEntryPageProps {
  initialEntry: VaultEntry | null;
  defaultFolderId: string | null;
  defaultScopeId?: string | null;
  defaultCompanyId?: string | null;
  defaultLinkedAssetId?: string | null;
  defaultLinkedCredentialId?: string | null;
  defaultRelatedEntryIds?: string[];
  chainedFromName?: string | null;
  companies: CompanyEntity[];
  folders: VaultFolder[];
  scopes: VaultScope[];
  existingEntries: VaultEntry[];
  onCreateInlineScope: (name: string) => VaultScope;
  onSave: (
    data: Omit<VaultEntry, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
    chainNextCategory?: EntryCategory
  ) => void;
  onCancel: () => void;
}

interface InternalShellProps extends DedicatedEntryPageProps {
  category: EntryCategory;
  pageTitleCreate: string;
  pageTitleEdit: string;
  pageSubtitle: string;
  defaultChainNext: EntryCategory;
}

function DedicatedEntryPageShell({
  category,
  pageTitleCreate,
  pageTitleEdit,
  pageSubtitle,
  defaultChainNext,
  initialEntry,
  defaultFolderId,
  defaultScopeId = null,
  defaultCompanyId = null,
  defaultLinkedAssetId = null,
  defaultLinkedCredentialId = null,
  defaultRelatedEntryIds = [],
  chainedFromName = null,
  companies,
  folders,
  scopes,
  existingEntries,
  onCreateInlineScope,
  onSave,
  onCancel,
}: InternalShellProps) {
  const [form, setForm] = useState<Omit<VaultEntry, 'id' | 'createdAt' | 'updatedAt'>>(() => {
    if (initialEntry) {
      const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = initialEntry;
      return { ...rest, category };
    }
    const resolvedScope = defaultScopeId
      ? scopes.find((s) => s.id === defaultScopeId)?.name ?? ''
      : '';
    const base = createEmptyEntry(
      defaultFolderId,
      defaultScopeId,
      resolvedScope,
      category,
      defaultCompanyId
    );
    return {
      ...base,
      linkedAssetId: defaultLinkedAssetId,
      linkedCredentialId: defaultLinkedCredentialId,
      relatedEntryIds: defaultRelatedEntryIds,
    };
  });

  const [showOptionalDetails, setShowOptionalDetails] = useState(false);
  const [chainCategory, setChainCategory] = useState<EntryCategory>(defaultChainNext);
  const [errorMsg, setErrorMsg] = useState('');

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubtypeChange = (sub: string) => {
    let port = form.port;
    let protocol = form.protocol;
    const lower = sub.toLowerCase();
    if (lower.includes('rdp')) {
      port = '3389';
      protocol = 'RDP';
    } else if (lower.includes('ssh')) {
      port = '22';
      protocol = 'SSH';
    } else if (lower.includes('vnc')) {
      port = '5900';
      protocol = 'VNC';
    } else if (lower.includes('https') || lower.includes('web')) {
      port = '443';
      protocol = 'HTTPS';
    } else if (lower.includes('winbox')) {
      port = '8291';
      protocol = 'WinBox';
    }
    setForm((prev) => ({ ...prev, subType: sub, port, protocol }));
  };

  const handlePullFromAsset = (asset: VaultEntry) => {
    setForm((prev) => ({
      ...prev,
      host: prev.host || asset.host,
      location: prev.location || asset.location,
      assignedTo: prev.assignedTo || asset.assignedTo,
      scopeId: prev.scopeId || asset.scopeId,
      scope: prev.scope || asset.scope,
      folderId: prev.folderId ?? asset.folderId,
    }));
  };

  const toggleTag = (tag: string) => {
    const exists = form.tags.some((t) => t.toLowerCase() === tag.toLowerCase());
    if (exists) {
      updateField(
        'tags',
        form.tags.filter((t) => t.toLowerCase() !== tag.toLowerCase())
      );
    } else {
      updateField('tags', [...form.tags, tag]);
    }
  };

  const addTag = (tag: string) => {
    if (!form.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
      updateField('tags', [...form.tags, tag]);
    }
  };

  const toggleRelatedEntry = (entryId: string) => {
    const exists = form.relatedEntryIds.includes(entryId);
    if (exists) {
      updateField(
        'relatedEntryIds',
        form.relatedEntryIds.filter((id) => id !== entryId)
      );
    } else {
      updateField('relatedEntryIds', [...form.relatedEntryIds, entryId]);
    }
  };

  const addCustomField = () => {
    const newField: CustomField = {
      id: generateId('cf'),
      label: '',
      value: '',
      isSecret: false,
    };
    updateField('customFields', [...form.customFields, newField]);
  };

  const updateCustomField = (id: string, patch: Partial<CustomField>) => {
    updateField(
      'customFields',
      form.customFields.map((cf) => (cf.id === id ? { ...cf, ...patch } : cf))
    );
  };

  const removeCustomField = (id: string) => {
    updateField(
      'customFields',
      form.customFields.filter((cf) => cf.id !== id)
    );
  };

  const handleSubmit = (e?: React.FormEvent, chainNext?: EntryCategory) => {
    e?.preventDefault();
    if (!form.name.trim()) {
      setErrorMsg('Nama entri wajib diisi terlebih dahulu.');
      return;
    }

    const cleanedCustom = form.customFields.filter((cf) => cf.label.trim() || cf.value.trim());

    onSave(
      {
        ...form,
        category,
        name: form.name.trim(),
        scope: form.scope.trim(),
        customFields: cleanedCustom,
      },
      initialEntry?.id,
      chainNext
    );
  };

  const inputCls =
    'h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100 dark:placeholder-zinc-500';
  const labelCls = 'mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400';

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form
        onSubmit={(e) => handleSubmit(e)}
        className="mx-auto max-w-[1320px] space-y-6 p-5 sm:p-6 lg:p-8"
      >
        {/* Page Header */}
        <div className="flex flex-col gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={onCancel}
              aria-label="Kembali"
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-900/60 dark:bg-brand-950/50 dark:text-brand-400">
                <EntryTypeIcon category={category} className="h-4 w-4" />
              </div>
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-50">
                  {initialEntry ? `${pageTitleEdit}: ${initialEntry.name}` : pageTitleCreate}
                </h1>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{pageSubtitle}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={onCancel}
              className="h-10 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap"
            >
              <Check className="h-4 w-4" />
              {initialEntry ? 'Simpan Perubahan' : `Simpan ${CATEGORY_LABELS[category]}`}
            </button>
          </div>
        </div>

        {/* Chained Creation Banner */}
        {chainedFromName && !initialEntry && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-xs text-brand-900 dark:border-brand-900/60 dark:bg-brand-950/30 dark:text-brand-200">
            <Sparkles className="h-4 w-4 shrink-0 text-brand-700 dark:text-brand-400" />
            <span>
              Terintegrasi otomatis dengan <strong>{chainedFromName}</strong> — ruang lingkup, folder, dan relasi sudah tertaut.
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 7 Cols: Focused Core Form for THIS Category Only */}
          <div className="space-y-5 lg:col-span-7">
            <div className="space-y-5 rounded-2xl border border-zinc-200/90 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Data Utama {CATEGORY_LABELS[category]}
                </h2>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  <input
                    type="checkbox"
                    checked={form.favorite}
                    onChange={(e) => updateField('favorite', e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-300 accent-brand-500 text-brand-500 focus:ring-brand-500"
                  />
                  Tandai prioritas
                </label>
              </div>

              {/* 1. SESSION FORM */}
              {category === 'session' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Nama Koneksi / Sesi *</label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => {
                        updateField('name', e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="Contoh: ERP-APP-01 (Windows Server)"
                      className={inputCls}
                      required
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Tipe Sesi</label>
                    <select
                      value={form.subType}
                      onChange={(e) => handleSubtypeChange(e.target.value)}
                      className={inputCls}
                    >
                      {SUBTYPE_OPTIONS.session.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Status</label>
                    <select
                      value={form.status}
                      onChange={(e) => updateField('status', e.target.value as AssetStatus)}
                      className={inputCls}
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Host / IP Address</label>
                    <input
                      type="text"
                      value={form.host}
                      onChange={(e) => updateField('host', e.target.value)}
                      placeholder="10.10.20.14 atau host.domain.id"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Port</label>
                      <input
                        type="text"
                        value={form.port}
                        onChange={(e) => updateField('port', e.target.value)}
                        placeholder="3389 / 22"
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Protokol</label>
                      <input
                        type="text"
                        value={form.protocol}
                        onChange={(e) => updateField('protocol', e.target.value)}
                        placeholder="RDP / SSH"
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Username Cepat (Opsional)</label>
                    <input
                      type="text"
                      value={form.username}
                      onChange={(e) => updateField('username', e.target.value)}
                      placeholder="Kosongkan jika memilih Kredensial di kanan"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Domain / Gateway</label>
                    <input
                      type="text"
                      value={form.domain}
                      onChange={(e) => updateField('domain', e.target.value)}
                      placeholder="CORP.LOCAL"
                      className={inputCls}
                    />
                  </div>
                </div>
              )}

              {/* 2. ASSET FORM */}
              {category === 'asset' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Nama Perangkat / Aset Hardware *</label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => {
                        updateField('name', e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="Contoh: Node Fisik HPE ProLiant DL380"
                      className={inputCls}
                      required
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Jenis Perangkat</label>
                    <select
                      value={form.subType}
                      onChange={(e) => handleSubtypeChange(e.target.value)}
                      className={inputCls}
                    >
                      {SUBTYPE_OPTIONS.asset.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Status</label>
                    <select
                      value={form.status}
                      onChange={(e) => updateField('status', e.target.value as AssetStatus)}
                      className={inputCls}
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Asset Tag / Kode Inventaris</label>
                    <input
                      type="text"
                      value={form.assetTag}
                      onChange={(e) => updateField('assetTag', e.target.value)}
                      placeholder="AST-HW-0010"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Serial Number (S/N)</label>
                    <input
                      type="text"
                      value={form.serialNumber}
                      onChange={(e) => updateField('serialNumber', e.target.value)}
                      placeholder="S/N perangkat keras"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Pabrikan &amp; Model</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={form.manufacturer}
                        onChange={(e) => updateField('manufacturer', e.target.value)}
                        placeholder="Merek"
                        className={inputCls}
                      />
                      <input
                        type="text"
                        value={form.model}
                        onChange={(e) => updateField('model', e.target.value)}
                        placeholder="Model"
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>IP Manajemen (Opsional)</label>
                    <input
                      type="text"
                      value={form.host}
                      onChange={(e) => updateField('host', e.target.value)}
                      placeholder="10.10.99.14"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Lokasi Fisik / Rak</label>
                    <input
                      type="text"
                      value={form.location}
                      onChange={(e) => updateField('location', e.target.value)}
                      placeholder="DC Cyber 1 Lt. 4 / Cabang Bandung"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Penanggung Jawab (PIC)</label>
                    <input
                      type="text"
                      value={form.assignedTo}
                      onChange={(e) => updateField('assignedTo', e.target.value)}
                      placeholder="Divisi / nama staf"
                      className={inputCls}
                    />
                  </div>
                </div>
              )}

              {/* 3. CREDENTIAL FORM */}
              {category === 'credential' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Nama Akun / Kredensial *</label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => {
                        updateField('name', e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="Contoh: Akun Root Database ERP"
                      className={inputCls}
                      required
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Tipe Kredensial</label>
                    <select
                      value={form.subType}
                      onChange={(e) => handleSubtypeChange(e.target.value)}
                      className={inputCls}
                    >
                      {SUBTYPE_OPTIONS.credential.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Status</label>
                    <select
                      value={form.status}
                      onChange={(e) => updateField('status', e.target.value as AssetStatus)}
                      className={inputCls}
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Username / Email Login</label>
                    <input
                      type="text"
                      value={form.username}
                      onChange={(e) => updateField('username', e.target.value)}
                      placeholder="sysadmin atau root"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Password</label>
                    <input
                      type="text"
                      value={form.password}
                      onChange={(e) => updateField('password', e.target.value)}
                      placeholder="Kata sandi"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Host / Layanan Target</label>
                    <input
                      type="text"
                      value={form.host}
                      onChange={(e) => updateField('host', e.target.value)}
                      placeholder="10.10.20.22 atau portal admin"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Catatan MFA / 2FA</label>
                    <input
                      type="text"
                      value={form.mfaNote}
                      onChange={(e) => updateField('mfaNote', e.target.value)}
                      placeholder="Authenticator Tim Infrastruktur / YubiKey"
                      className={inputCls}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls}>SSH Private Key / Token API (Opsional)</label>
                    <textarea
                      rows={3}
                      value={form.privateKeyOrToken}
                      onChange={(e) => updateField('privateKeyOrToken', e.target.value)}
                      placeholder="Tempel kunci SSH, bearer token, atau secret lainnya..."
                      className="w-full rounded-xl border border-zinc-200 bg-white p-3 font-mono text-xs text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                    />
                  </div>
                </div>
              )}

              {/* 4. NETWORK FORM */}
              {category === 'network' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Nama Tunnel / Jaringan *</label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => {
                        updateField('name', e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="Contoh: VPN WireGuard Site-to-Site"
                      className={inputCls}
                      required
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Tipe Jaringan</label>
                    <select
                      value={form.subType}
                      onChange={(e) => handleSubtypeChange(e.target.value)}
                      className={inputCls}
                    >
                      {SUBTYPE_OPTIONS.network.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Status</label>
                    <select
                      value={form.status}
                      onChange={(e) => updateField('status', e.target.value as AssetStatus)}
                      className={inputCls}
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Endpoint / Host</label>
                    <input
                      type="text"
                      value={form.host}
                      onChange={(e) => updateField('host', e.target.value)}
                      placeholder="vpn.perusahaan.co.id"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Port</label>
                      <input
                        type="text"
                        value={form.port}
                        onChange={(e) => updateField('port', e.target.value)}
                        placeholder="51820"
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Protokol</label>
                      <input
                        type="text"
                        value={form.protocol}
                        onChange={(e) => updateField('protocol', e.target.value)}
                        placeholder="WireGuard"
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Subnet / Gateway</label>
                    <input
                      type="text"
                      value={form.gateway}
                      onChange={(e) => updateField('gateway', e.target.value)}
                      placeholder="10.250.0.1/24"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                </div>
              )}

              {/* 5. LICENSE FORM */}
              {category === 'license' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Nama Software / Langganan *</label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => {
                        updateField('name', e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="Contoh: Microsoft 365 Business Standard"
                      className={inputCls}
                      required
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Jenis Lisensi</label>
                    <select
                      value={form.subType}
                      onChange={(e) => handleSubtypeChange(e.target.value)}
                      className={inputCls}
                    >
                      {SUBTYPE_OPTIONS.license.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Status</label>
                    <select
                      value={form.status}
                      onChange={(e) => updateField('status', e.target.value as AssetStatus)}
                      className={inputCls}
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Product Key / Kode Lisensi</label>
                    <input
                      type="text"
                      value={form.licenseKey}
                      onChange={(e) => updateField('licenseKey', e.target.value)}
                      placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Kuota / Jumlah Seat</label>
                    <input
                      type="text"
                      value={form.seatCount}
                      onChange={(e) => updateField('seatCount', e.target.value)}
                      placeholder="45 Lisensi"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Masa Berlaku / Berakhir</label>
                    <input
                      type="date"
                      value={form.warrantyExpiry}
                      onChange={(e) => updateField('warrantyExpiry', e.target.value)}
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                </div>
              )}

              {/* Collapsed Optional Details & Notes */}
              <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowOptionalDetails((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
                >
                  {showOptionalDetails ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                  {showOptionalDetails
                    ? 'Sembunyikan Detail Tambahan & Catatan'
                    : '+ Tambah Detail Tambahan, Catatan & Atribut Kustom (Opsional)'}
                </button>

                {showOptionalDetails && (
                  <div className="mt-4 space-y-4 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
                    {(category === 'asset' || category === 'session') && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <label className={labelCls}>OS / Firmware</label>
                          <input
                            type="text"
                            value={form.osVersion}
                            onChange={(e) => updateField('osVersion', e.target.value)}
                            placeholder="Windows Server / Ubuntu"
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>CPU</label>
                          <input
                            type="text"
                            value={form.cpu}
                            onChange={(e) => updateField('cpu', e.target.value)}
                            placeholder="Intel Xeon / Core i5"
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>RAM &amp; Storage</label>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={form.ram}
                              onChange={(e) => updateField('ram', e.target.value)}
                              placeholder="RAM"
                              className={inputCls}
                            />
                            <input
                              type="text"
                              value={form.storage}
                              onChange={(e) => updateField('storage', e.target.value)}
                              placeholder="Storage"
                              className={inputCls}
                            />
                          </div>
                        </div>
                        <div>
                          <label className={labelCls}>MAC Address</label>
                          <input
                            type="text"
                            value={form.macAddress}
                            onChange={(e) => updateField('macAddress', e.target.value)}
                            placeholder="00:1B:44:11:3A:B7"
                            className={`${inputCls} font-mono`}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Tanggal Pembelian</label>
                          <input
                            type="date"
                            value={form.purchaseDate}
                            onChange={(e) => updateField('purchaseDate', e.target.value)}
                            className={`${inputCls} font-mono`}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Garansi Berakhir</label>
                          <input
                            type="date"
                            value={form.warrantyExpiry}
                            onChange={(e) => updateField('warrantyExpiry', e.target.value)}
                            className={`${inputCls} font-mono`}
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className={labelCls}>Catatan Teknis &amp; Prosedur</label>
                      <textarea
                        rows={3}
                        value={form.notes}
                        onChange={(e) => updateField('notes', e.target.value)}
                        placeholder="Catatan penting, kontak vendor, atau prosedur akses..."
                        className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                      />
                    </div>

                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                          Atribut Kustom
                        </span>
                        <button
                          type="button"
                          onClick={addCustomField}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-950/50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Tambah Atribut
                        </button>
                      </div>
                      {form.customFields.length > 0 && (
                        <div className="space-y-2">
                          {form.customFields.map((cf) => (
                            <div key={cf.id} className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={cf.label}
                                onChange={(e) => updateCustomField(cf.id, { label: e.target.value })}
                                placeholder="Nama atribut"
                                className="h-9 min-w-[130px] flex-1 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                              />
                              <input
                                type="text"
                                value={cf.value}
                                onChange={(e) => updateCustomField(cf.id, { value: e.target.value })}
                                placeholder="Nilai"
                                className="h-9 min-w-[150px] flex-1 rounded-xl border border-zinc-200 bg-white px-2.5 font-mono text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                              />
                              <label className="inline-flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-400">
                                <input
                                  type="checkbox"
                                  checked={Boolean(cf.isSecret)}
                                  onChange={(e) =>
                                    updateCustomField(cf.id, { isSecret: e.target.checked })
                                  }
                                  className="h-3.5 w-3.5 rounded border-zinc-300 accent-brand-500 text-brand-500"
                                />
                                Rahasia
                              </label>
                              <button
                                type="button"
                                onClick={() => removeCustomField(cf.id)}
                                aria-label="Hapus atribut"
                                className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Chained Save Bar to Jump to Another Separate Add Page */}
            {!initialEntry && (
              <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200/90 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-900">
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  Setelah menyimpan ini, lanjut buka halaman tambah data lain yang terhubung:
                </div>
                <div className="flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-700 dark:bg-zinc-950/60">
                  <select
                    value={chainCategory}
                    onChange={(e) => setChainCategory(e.target.value as EntryCategory)}
                    aria-label="Halaman tambah data berikutnya"
                    className="h-8 rounded-lg bg-transparent px-2 text-xs font-medium text-zinc-700 focus:outline-none dark:text-zinc-200"
                  >
                    {(Object.keys(CATEGORY_LABELS) as EntryCategory[]).map((cat) => (
                      <option key={cat} value={cat} className="dark:bg-zinc-900">
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleSubmit(undefined, chainCategory)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Simpan &amp; Lanjut
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right 5 Cols: Dedicated Relational Integration Sidebar */}
          <div className="lg:col-span-5">
            <EntryIntegrationPanel
              category={category}
              currentEntryId={initialEntry?.id}
              companyId={form.companyId}
              companies={companies}
              scopeId={form.scopeId}
              scopeName={form.scope}
              folderId={form.folderId}
              linkedAssetId={form.linkedAssetId}
              linkedCredentialId={form.linkedCredentialId}
              relatedEntryIds={form.relatedEntryIds}
              tags={form.tags}
              scopes={scopes}
              folders={folders}
              existingEntries={existingEntries}
              onCompanyChange={(cid) => updateField('companyId', cid)}
              onScopeChange={(sid, sname) =>
                setForm((prev) => ({ ...prev, scopeId: sid, scope: sname }))
              }
              onCreateInlineScope={onCreateInlineScope}
              onFolderChange={(fid) => updateField('folderId', fid)}
              onLinkedAssetChange={(aid) => updateField('linkedAssetId', aid)}
              onPullFromAsset={handlePullFromAsset}
              onLinkedCredentialChange={(cid) => updateField('linkedCredentialId', cid)}
              onToggleRelatedEntry={toggleRelatedEntry}
              onToggleTag={toggleTag}
              onAddTag={addTag}
            />
          </div>
        </div>
      </form>
    </div>
  );
}

export function AddSessionPage(props: DedicatedEntryPageProps) {
  return (
    <DedicatedEntryPageShell
      {...props}
      category="session"
      pageTitleCreate="Tambah Sesi Remote"
      pageTitleEdit="Edit Sesi Remote"
      pageSubtitle="Catat koneksi RDP, SSH, VNC, atau WinBox lalu integrasikan dengan perangkat hardware dan kredensial."
      defaultChainNext="credential"
    />
  );
}

export function AddAssetPage(props: DedicatedEntryPageProps) {
  return (
    <DedicatedEntryPageShell
      {...props}
      category="asset"
      pageTitleCreate="Tambah Aset Hardware"
      pageTitleEdit="Edit Aset Hardware"
      pageSubtitle="Simpan inventaris server, komputer, atau perangkat jaringan beserta lokasi dan penanggung jawab."
      defaultChainNext="session"
    />
  );
}

export function AddCredentialPage(props: DedicatedEntryPageProps) {
  return (
    <DedicatedEntryPageShell
      {...props}
      category="credential"
      pageTitleCreate="Tambah Kredensial"
      pageTitleEdit="Edit Kredensial"
      pageSubtitle="Simpan akun login, password, kunci SSH, atau token agar bisa dipakai ulang di berbagai sesi."
      defaultChainNext="session"
    />
  );
}

export function AddNetworkPage(props: DedicatedEntryPageProps) {
  return (
    <DedicatedEntryPageShell
      {...props}
      category="network"
      pageTitleCreate="Tambah Jaringan & VPN"
      pageTitleEdit="Edit Jaringan & VPN"
      pageSubtitle="Kelola endpoint VPN, tunnel antar cabang, subnet, serta integrasi ke router atau firewall."
      defaultChainNext="asset"
    />
  );
}

export function AddLicensePage(props: DedicatedEntryPageProps) {
  return (
    <DedicatedEntryPageShell
      {...props}
      category="license"
      pageTitleCreate="Tambah Lisensi Software"
      pageTitleEdit="Edit Lisensi Software"
      pageSubtitle="Catat kunci lisensi, jumlah seat, dan masa berlaku lalu tautkan ke perangkat atau akun admin."
      defaultChainNext="credential"
    />
  );
}
