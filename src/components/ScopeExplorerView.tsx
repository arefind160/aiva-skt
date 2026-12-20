import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Layers, Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import { CATEGORY_LABELS, CompanyEntity, EntryCategory, VaultEntry, VaultScope } from '../types/vault';
import { EntryTypeIcon } from './EntryTypeIcon';
import { InlineClientFilter } from './InlineClientFilter';

interface ScopeExplorerViewProps {
  scopes: VaultScope[];
  entries: VaultEntry[];
  companies?: CompanyEntity[];
  activeCompanyId?: string;
  onChangeActiveCompany?: (companyId: string) => void;
  onCreateScope: (name: string, owner: string, description: string) => string;
  onUpdateScope: (scopeId: string, name: string, owner: string, description: string) => void;
  onDeleteScope: (scopeId: string) => void;
  onViewEntry: (entry: VaultEntry) => void;
  onAddEntryInScope: (scopeId: string, scopeName: string) => void;
}

export function ScopeExplorerView({
  scopes,
  entries,
  companies,
  activeCompanyId = 'all',
  onChangeActiveCompany,
  onCreateScope,
  onUpdateScope,
  onDeleteScope,
  onViewEntry,
  onAddEntryInScope,
}: ScopeExplorerViewProps) {
  const [selectedScopeId, setSelectedScopeId] = useState<string>(() => scopes[0]?.id ?? 'unscoped');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newOwner, setNewOwner] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editOwner, setEditOwner] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const unscopedEntries = useMemo(
    () => entries.filter((e) => !e.scopeId && !e.scope.trim()),
    [entries]
  );

  const activeScope = useMemo(
    () => scopes.find((s) => s.id === selectedScopeId) ?? null,
    [scopes, selectedScopeId]
  );

  const effectiveScopeId = activeScope ? activeScope.id : 'unscoped';

  const rawScopeEntries = useMemo(() => {
    if (effectiveScopeId === 'unscoped') return unscopedEntries;
    return entries.filter((e) => e.scopeId === effectiveScopeId);
  }, [entries, effectiveScopeId, unscopedEntries]);

  const tagsInActiveScope = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of rawScopeEntries) {
      for (const t of e.tags) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [rawScopeEntries]);

  const filteredScopeEntries = useMemo(() => {
    if (!selectedTag) return rawScopeEntries;
    return rawScopeEntries.filter((e) =>
      e.tags.some((t) => t.toLowerCase() === selectedTag.toLowerCase())
    );
  }, [rawScopeEntries, selectedTag]);

  const groupedByCategory = useMemo(() => {
    const groups: { category: EntryCategory; items: VaultEntry[] }[] = [];
    for (const cat of Object.keys(CATEGORY_LABELS) as EntryCategory[]) {
      const items = filteredScopeEntries.filter((e) => e.category === cat);
      if (items.length > 0) {
        groups.push({ category: cat, items });
      }
    }
    return groups;
  }, [filteredScopeEntries]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const createdId = onCreateScope(newName.trim(), newOwner.trim(), newDesc.trim());
    setSelectedScopeId(createdId);
    setSelectedTag(null);
    setIsCreating(false);
    setNewName('');
    setNewOwner('');
    setNewDesc('');
  };

  const handleStartEdit = (scope: VaultScope) => {
    setEditName(scope.name);
    setEditOwner(scope.owner ?? '');
    setEditDesc(scope.description ?? '');
    setIsEditing(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeScope || !editName.trim()) return;
    onUpdateScope(activeScope.id, editName.trim(), editOwner.trim(), editDesc.trim());
    setIsEditing(false);
  };

  const inputCls =
    'h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100';

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Struktur &amp; Relasi · {scopes.length} Ruang Lingkup
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Ruang Lingkup &amp; Relasi Lintas Kategori
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Kelola entitas ruang lingkup dan lihat keterhubungan aset hardware, sesi remote, kredensial, jaringan, serta lisensi dalam satu lingkup kerja.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {companies && (
              <InlineClientFilter
                companies={companies}
                value={activeCompanyId}
                onChange={onChangeActiveCompany}
              />
            )}
            <button
              type="button"
              onClick={() => setIsCreating((v) => !v)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Ruang Lingkup Baru
            </button>
          </div>
        </div>

        {isCreating && (
          <form
            onSubmit={handleCreateSubmit}
            className="rounded-2xl border border-brand-200 bg-white p-5 dark:border-brand-900/60 dark:bg-zinc-900"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Buat Ruang Lingkup Baru
              </h2>
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="rounded p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nama Ruang Lingkup * (mis. Gudang Cikarang)"
                className={inputCls}
                required
              />
              <input
                type="text"
                value={newOwner}
                onChange={(e) => setNewOwner(e.target.value)}
                placeholder="Penanggung Jawab / Tim"
                className={inputCls}
              />
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Deskripsi singkat ruang lingkup"
                className={inputCls}
              />
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="h-9 rounded-xl border border-zinc-200 px-3 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                Simpan Ruang Lingkup
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 4 Cols: Scope Directory */}
          <aside className="rounded-2xl border border-zinc-200/90 bg-white p-4 lg:col-span-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-3 px-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
              Tabel Ruang Lingkup
            </div>

            <div className="space-y-1">
              {scopes.map((sc) => {
                const count = entries.filter((e) => e.scopeId === sc.id).length;
                const isActive = effectiveScopeId === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      setSelectedScopeId(sc.id);
                      setSelectedTag(null);
                      setIsEditing(false);
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      isActive
                        ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/50 dark:text-brand-300'
                        : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{sc.name}</div>
                      <div className="truncate text-xs text-slate-600 dark:text-slate-400">
                        {sc.owner || 'Belum ada PIC'}
                      </div>
                    </div>
                    <span className="text-xs font-semibold tabular-nums">
                      {count}
                    </span>
                  </button>
                );
              })}

              {unscopedEntries.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedScopeId('unscoped');
                    setSelectedTag(null);
                    setIsEditing(false);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                    effectiveScopeId === 'unscoped'
                      ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/50 dark:text-brand-300'
                      : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800/70'
                  }`}
                >
                  <span className="text-sm font-medium">Tanpa Ruang Lingkup</span>
                  <span className="text-xs font-semibold tabular-nums">
                    {unscopedEntries.length}
                  </span>
                </button>
              )}
            </div>
          </aside>

          {/* Right 8 Cols: Scope Detail + Cross-Category Entries */}
          <div className="space-y-5 lg:col-span-8">
            <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              {isEditing && activeScope ? (
                <form onSubmit={handleSaveEdit} className="space-y-3">
                  <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Edit Ruang Lingkup
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Nama Ruang Lingkup *"
                      className={inputCls}
                      required
                    />
                    <input
                      type="text"
                      value={editOwner}
                      onChange={(e) => setEditOwner(e.target.value)}
                      placeholder="Penanggung Jawab / Tim"
                      className={inputCls}
                    />
                    <input
                      type="text"
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      placeholder="Deskripsi"
                      className={`${inputCls} sm:col-span-2`}
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="h-8 rounded-lg border border-zinc-200 px-3 text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Simpan
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                      {activeScope ? activeScope.name : 'Entri Tanpa Ruang Lingkup'}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      {activeScope?.description ||
                        'Entri yang belum dikaitkan ke ruang lingkup tertentu.'}
                    </p>
                    {activeScope?.owner && (
                      <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                        PIC: <span className="font-medium text-zinc-700 dark:text-zinc-300">{activeScope.owner}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {activeScope && (
                      <>
                        <button
                          type="button"
                          onClick={() => onAddEntryInScope(activeScope.id, activeScope.name)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Tambah Entri
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(activeScope)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        {confirmDeleteId === activeScope.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteScope(activeScope.id);
                                setConfirmDeleteId(null);
                              }}
                              className="h-8 rounded-lg bg-red-600 px-2.5 text-xs font-medium text-white"
                            >
                              Konfirmasi Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-8 rounded-lg border border-zinc-200 px-2 text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(activeScope.id)}
                            aria-label="Hapus ruang lingkup"
                            className="inline-flex h-8 items-center rounded-lg border border-zinc-200 px-2 text-xs text-red-600 hover:bg-red-50 dark:border-zinc-700 dark:text-red-400 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}

              {tagsInActiveScope.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  <span className="mr-1 inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400">
                    <Tag className="h-3.5 w-3.5" />
                    Tag Ruang Lingkup:
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedTag(null)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                      selectedTag === null
                        ? 'border-brand-500 bg-brand-500 text-zinc-950'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                    }`}
                  >
                    Semua
                  </button>
                  {tagsInActiveScope.map(([tag, count]) => {
                    const active = selectedTag?.toLowerCase() === tag.toLowerCase();
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setSelectedTag(active ? null : tag)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          active
                            ? 'border-brand-500 bg-brand-500 text-zinc-950'
                            : 'border-zinc-200 bg-white text-zinc-600 hover:border-brand-400 hover:text-brand-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                        }`}
                      >
                        {tag} ({count})
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {groupedByCategory.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-200 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-900">
                <Layers className="mx-auto h-6 w-6 text-slate-500" />
                <p className="mt-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Belum ada data di ruang lingkup ini
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Tambahkan entri baru atau kaitkan entri yang sudah ada ke ruang lingkup ini.
                </p>
              </div>
            ) : (
              groupedByCategory.map((group) => (
                <section
                  key={group.category}
                  className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="mb-3 flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
                    <div className="flex items-center gap-2">
                      <EntryTypeIcon
                        category={group.category}
                        className="h-4 w-4 text-brand-700 dark:text-brand-400"
                      />
                      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {CATEGORY_LABELS[group.category]}
                      </h3>
                    </div>
                    <span className="text-xs tabular-nums text-slate-500">
                      {group.items.length} entri
                    </span>
                  </div>

                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {group.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onViewEntry(item)}
                        className="flex w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            {item.name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                            <span>{item.subType}</span>
                            {item.host && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono">{item.host}</span>
                              </>
                            )}
                            {item.tags.length > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.tags.join(', ')}</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                            {item.status}
                          </span>
                          <ArrowUpRight className="h-4 w-4 text-slate-500" />
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
