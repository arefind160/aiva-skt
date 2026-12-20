import { useMemo, useState } from 'react';
import { Building2, Cpu, Folder, KeyRound, Layers, Link2, Server, Tag } from 'lucide-react';
import {
  CATEGORY_LABELS,
  CompanyEntity,
  EntryCategory,
  VaultEntry,
  VaultFolder,
  VaultScope,
} from '../types/vault';
import { EntryTypeIcon } from './EntryTypeIcon';

interface EntryIntegrationPanelProps {
  category: EntryCategory;
  currentEntryId?: string;
  companyId: string | null;
  companies: CompanyEntity[];
  scopeId: string | null;
  scopeName: string;
  folderId: string | null;
  linkedAssetId: string | null;
  linkedCredentialId: string | null;
  relatedEntryIds: string[];
  tags: string[];
  scopes: VaultScope[];
  folders: VaultFolder[];
  existingEntries: VaultEntry[];
  onCompanyChange: (companyId: string | null) => void;
  onScopeChange: (scopeId: string | null, scopeName: string) => void;
  onCreateInlineScope: (name: string) => VaultScope;
  onFolderChange: (folderId: string | null) => void;
  onLinkedAssetChange: (assetId: string | null) => void;
  onPullFromAsset: (asset: VaultEntry) => void;
  onLinkedCredentialChange: (credId: string | null) => void;
  onToggleRelatedEntry: (entryId: string) => void;
  onToggleTag: (tag: string) => void;
  onAddTag: (tag: string) => void;
}

export function EntryIntegrationPanel({
  category,
  currentEntryId,
  companyId,
  companies,
  scopeId,
  scopeName,
  folderId,
  linkedAssetId,
  linkedCredentialId,
  relatedEntryIds,
  tags,
  scopes,
  folders,
  existingEntries,
  onCompanyChange,
  onScopeChange,
  onCreateInlineScope,
  onFolderChange,
  onLinkedAssetChange,
  onPullFromAsset,
  onLinkedCredentialChange,
  onToggleRelatedEntry,
  onToggleTag,
  onAddTag,
}: EntryIntegrationPanelProps) {
  const [customScopeMode, setCustomScopeMode] = useState(false);
  const [newScopeInput, setNewScopeInput] = useState('');
  const [newTagInput, setNewTagInput] = useState('');
  const [showAllScopeLinks, setShowAllScopeLinks] = useState(false);
  const [pulledNotice, setPulledNotice] = useState(false);

  const assetCandidates = useMemo(() => {
    const assets = existingEntries.filter(
      (e) => e.category === 'asset' && (!currentEntryId || e.id !== currentEntryId)
    );
    return assets.sort((a, b) => {
      const aMatch = scopeId && a.scopeId === scopeId ? 0 : 1;
      const bMatch = scopeId && b.scopeId === scopeId ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return a.name.localeCompare(b.name);
    });
  }, [existingEntries, currentEntryId, scopeId]);

  const credentialCandidates = useMemo(() => {
    const creds = existingEntries.filter(
      (e) => e.category === 'credential' && (!currentEntryId || e.id !== currentEntryId)
    );
    return creds.sort((a, b) => {
      const aMatch = scopeId && a.scopeId === scopeId ? 0 : 1;
      const bMatch = scopeId && b.scopeId === scopeId ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return a.name.localeCompare(b.name);
    });
  }, [existingEntries, currentEntryId, scopeId]);

  const selectedLinkedAsset = useMemo(
    () => existingEntries.find((e) => e.id === linkedAssetId) ?? null,
    [existingEntries, linkedAssetId]
  );

  const selectedLinkedCredential = useMemo(
    () => existingEntries.find((e) => e.id === linkedCredentialId) ?? null,
    [existingEntries, linkedCredentialId]
  );

  const scopeSuggestedTags = useMemo(() => {
    const tagSet = new Set<string>();
    for (const e of existingEntries) {
      if (!scopeId || e.scopeId === scopeId) {
        for (const t of e.tags) {
          if (t.trim()) tagSet.add(t.trim());
        }
      }
    }
    return Array.from(tagSet).sort((a, b) => a.localeCompare(b));
  }, [existingEntries, scopeId]);

  const linkableEntries = useMemo(() => {
    return existingEntries.filter((e) => {
      if (currentEntryId && e.id === currentEntryId) return false;
      if (e.id === linkedAssetId || e.id === linkedCredentialId) return false;
      if (showAllScopeLinks || !scopeId) return true;
      return e.scopeId === scopeId;
    });
  }, [existingEntries, currentEntryId, scopeId, linkedAssetId, linkedCredentialId, showAllScopeLinks]);

  const handleCreateScope = () => {
    const trimmed = newScopeInput.trim();
    if (!trimmed) return;
    const created = onCreateInlineScope(trimmed);
    onScopeChange(created.id, created.name);
    setNewScopeInput('');
    setCustomScopeMode(false);
  };

  const handleAddTagSubmit = () => {
    const trimmed = newTagInput.trim();
    if (!trimmed) return;
    onAddTag(trimmed);
    setNewTagInput('');
  };

  const inputCls =
    'h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100 dark:placeholder-zinc-500';

  return (
    <div className="space-y-4">
      {/* Ruang Lingkup & Folder */}
      <section className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-brand-700 dark:text-brand-400" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Ruang Lingkup &amp; Folder
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCustomScopeMode((m) => !m)}
            className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
          >
            {customScopeMode ? 'Pilih yang ada' : '+ Lingkup baru'}
          </button>
        </div>

        <div className="mt-3 space-y-3">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 shrink-0 text-slate-500" />
            <select
              value={companyId ?? ''}
              onChange={(e) => onCompanyChange(e.target.value || null)}
              aria-label="Perusahaan Klien"
              className={inputCls}
            >
              <option value="">Umum / Tanpa Klien</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code ? `[${c.code}] ` : ''}{c.name}
                </option>
              ))}
            </select>
          </div>

          {customScopeMode ? (
            <div className="flex gap-2">
              <input
                type="text"
                value={newScopeInput}
                onChange={(e) => setNewScopeInput(e.target.value)}
                placeholder="Nama ruang lingkup baru..."
                className={inputCls}
              />
              <button
                type="button"
                onClick={handleCreateScope}
                className="h-10 rounded-xl bg-brand-500 px-3 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
              >
                Pakai
              </button>
            </div>
          ) : (
            <select
              value={scopeId ?? ''}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) {
                  onScopeChange(null, '');
                } else {
                  const found = scopes.find((s) => s.id === val);
                  onScopeChange(val, found?.name ?? '');
                }
              }}
              aria-label="Ruang lingkup"
              className={inputCls}
            >
              <option value="">Umum / Tanpa Ruang Lingkup</option>
              {scopes.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-2">
            <Folder className="h-4 w-4 shrink-0 text-slate-500" />
            <select
              value={folderId ?? ''}
              onChange={(e) => onFolderChange(e.target.value || null)}
              aria-label="Folder penyimpanan"
              className={inputCls}
            >
              <option value="">Root (Tanpa Folder)</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Integrasi Perangkat Hardware */}
      <section className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-2">
          <Server className="h-4 w-4 text-brand-700 dark:text-brand-400" />
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {category === 'asset' ? 'Perangkat Induk (Opsional)' : 'Integrasikan ke Aset Hardware'}
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          {category === 'asset'
            ? 'Isi jika aset ini berupa VM atau unit yang menempel pada server/rak lain.'
            : 'Hubungkan ke perangkat fisik yang sudah ada agar lokasi, PIC, dan IP dapat ditarik otomatis.'}
        </p>

        <div className="mt-3">
          <select
            value={linkedAssetId ?? ''}
            onChange={(e) => onLinkedAssetChange(e.target.value || null)}
            aria-label="Perangkat hardware tertaut"
            className={inputCls}
          >
            <option value="">Tidak ditautkan ke aset hardware</option>
            {assetCandidates.map((asset) => (
              <option key={asset.id} value={asset.id}>
                {asset.name} {asset.scope ? `(${asset.scope})` : ''}
              </option>
            ))}
          </select>
        </div>

        {selectedLinkedAsset && (
          <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50/80 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                {selectedLinkedAsset.name}
              </span>
              <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
                {selectedLinkedAsset.assetTag || selectedLinkedAsset.host || '—'}
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {selectedLinkedAsset.location || 'Lokasi belum diisi'} ·{' '}
              {selectedLinkedAsset.assignedTo || 'Tanpa PIC'}
            </div>
            <button
              type="button"
              onClick={() => {
                onPullFromAsset(selectedLinkedAsset);
                setPulledNotice(true);
                setTimeout(() => setPulledNotice(false), 1800);
              }}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-white px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50 dark:border-brand-800 dark:bg-zinc-900 dark:text-brand-300 dark:hover:bg-brand-950/50"
            >
              <Cpu className="h-3.5 w-3.5" />
              {pulledNotice
                ? 'Host, lokasi & ruang lingkup ditarik!'
                : 'Tarik Host / Lokasi dari Perangkat Ini'}
            </button>
          </div>
        )}
      </section>

      {/* Integrasi Kredensial (selain halaman Kredensial) */}
      {category !== 'credential' && (
        <section className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-brand-700 dark:text-brand-400" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Integrasikan ke Kredensial
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Pakai ulang akun dari brankas kredensial tanpa mengetik password berulang kali.
          </p>

          <div className="mt-3">
            <select
              value={linkedCredentialId ?? ''}
              onChange={(e) => onLinkedCredentialChange(e.target.value || null)}
              aria-label="Kredensial tertaut"
              className={inputCls}
            >
              <option value="">Tidak menautkan kredensial</option>
              {credentialCandidates.map((cred) => (
                <option key={cred.id} value={cred.id}>
                  {cred.name} {cred.username ? `(${cred.username})` : ''}
                </option>
              ))}
            </select>
          </div>

          {selectedLinkedCredential && (
            <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50/80 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="font-medium text-zinc-900 dark:text-zinc-100">
                {selectedLinkedCredential.name}
              </div>
              <div className="mt-1 font-mono text-xs text-zinc-600 dark:text-zinc-300">
                Username: {selectedLinkedCredential.username || '—'}
              </div>
              {selectedLinkedCredential.mfaNote && (
                <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  MFA: {selectedLinkedCredential.mfaNote}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Tag Satu Ruang Lingkup */}
      <section className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-2">
          <Tag className="h-4 w-4 text-brand-700 dark:text-brand-400" />
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Tag Ruang Lingkup
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          {scopeName
            ? `Tag aktif dalam "${scopeName}".`
            : 'Kelompokkan data lintas kategori dengan tag.'}
        </p>

        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={newTagInput}
            onChange={(e) => setNewTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddTagSubmit();
              }
            }}
            placeholder="Ketik tag lalu Enter..."
            className="h-9 min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
          />
          <button
            type="button"
            onClick={handleAddTagSubmit}
            className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
          >
            Tambah
          </button>
        </div>

        {tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onToggleTag(tag)}
                className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-950/60 dark:text-brand-300"
              >
                <span>{tag}</span>
                <span aria-hidden="true">×</span>
              </button>
            ))}
          </div>
        )}

        {scopeSuggestedTags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-zinc-100 pt-3 dark:border-zinc-800">
            {scopeSuggestedTags.map((tag) => {
              if (tags.some((t) => t.toLowerCase() === tag.toLowerCase())) return null;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onToggleTag(tag)}
                  className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs text-zinc-600 hover:border-brand-400 hover:text-brand-700 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-400"
                >
                  + {tag}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Relasi Lintas Kategori */}
      <section className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-brand-700 dark:text-brand-400" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Relasi Data Lainnya
            </h2>
          </div>
          {scopeId && (
            <button
              type="button"
              onClick={() => setShowAllScopeLinks((v) => !v)}
              className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
            >
              {showAllScopeLinks ? 'Hanya lingkup ini' : 'Semua data'}
            </button>
          )}
        </div>

        <div className="mt-3 max-h-44 space-y-1.5 overflow-y-auto pr-1">
          {linkableEntries.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-200 p-3 text-center text-xs text-slate-500 dark:border-zinc-800 dark:text-zinc-500">
              Belum ada data lain pada ruang lingkup ini.
            </p>
          ) : (
            linkableEntries.map((item) => {
              const checked = relatedEntryIds.includes(item.id);
              return (
                <label
                  key={item.id}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs transition-colors ${
                    checked
                      ? 'border-brand-300 bg-brand-50/80 dark:border-brand-700 dark:bg-brand-950/30'
                      : 'border-zinc-200/80 bg-zinc-50/40 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950/40 dark:hover:bg-zinc-800/40'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleRelatedEntry(item.id)}
                    className="h-3.5 w-3.5 shrink-0 rounded border-zinc-300 accent-brand-500 text-brand-500"
                  />
                  <EntryTypeIcon
                    category={item.category}
                    subType={item.subType}
                    className="h-3.5 w-3.5 shrink-0 text-slate-600 dark:text-slate-400"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                      {item.name}
                    </div>
                    <div className="truncate text-xs text-slate-600 dark:text-slate-400">
                      {CATEGORY_LABELS[item.category]} · {item.scope || 'Umum'}
                    </div>
                  </div>
                </label>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
