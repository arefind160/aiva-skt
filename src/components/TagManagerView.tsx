import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Pencil, Tag, Trash2, X } from 'lucide-react';
import { CATEGORY_LABELS, CompanyEntity, VaultEntry } from '../types/vault';
import { EntryTypeIcon } from './EntryTypeIcon';
import { InlineClientFilter } from './InlineClientFilter';

interface TagManagerViewProps {
  entries: VaultEntry[];
  companies?: CompanyEntity[];
  activeCompanyId?: string;
  onChangeActiveCompany?: (companyId: string) => void;
  onRenameTag: (oldTag: string, newTag: string) => void;
  onDeleteTag: (tag: string) => void;
  onViewEntry: (entry: VaultEntry) => void;
}

export function TagManagerView({
  entries,
  companies,
  activeCompanyId = 'all',
  onChangeActiveCompany,
  onRenameTag,
  onDeleteTag,
  onViewEntry,
}: TagManagerViewProps) {
  const tagRecords = useMemo(() => {
    const map = new Map<
      string,
      { tag: string; entries: VaultEntry[]; scopes: Set<string>; categories: Set<string> }
    >();
    for (const entry of entries) {
      for (const t of entry.tags) {
        const key = t.trim();
        if (!key) continue;
        const rec = map.get(key) ?? {
          tag: key,
          entries: [],
          scopes: new Set<string>(),
          categories: new Set<string>(),
        };
        rec.entries.push(entry);
        if (entry.scope) rec.scopes.add(entry.scope);
        rec.categories.add(CATEGORY_LABELS[entry.category]);
        map.set(key, rec);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.entries.length - a.entries.length);
  }, [entries]);

  const [selectedTag, setSelectedTag] = useState<string>(() => tagRecords[0]?.tag ?? '');
  const [editingTag, setEditingTag] = useState<string | null>(null);
  const [renameInput, setRenameInput] = useState('');
  const [confirmDeleteTag, setConfirmDeleteTag] = useState<string | null>(null);

  const activeRecord = useMemo(
    () => tagRecords.find((r) => r.tag === selectedTag) ?? tagRecords[0] ?? null,
    [tagRecords, selectedTag]
  );

  const handleConfirmRename = (e: React.FormEvent, oldTag: string) => {
    e.preventDefault();
    const trimmed = renameInput.trim();
    if (!trimmed) return;
    onRenameTag(oldTag, trimmed);
    setSelectedTag(trimmed);
    setEditingTag(null);
    setRenameInput('');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Struktur &amp; Relasi · {tagRecords.length} Tag Unik
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Manajemen Tag Lintas Kategori
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Kelola tag data, ubah nama tag secara massal, dan lihat seluruh entri lintas kategori yang menggunakan tag tersebut.
            </p>
          </div>
          {companies && (
            <InlineClientFilter
              companies={companies}
              value={activeCompanyId}
              onChange={onChangeActiveCompany}
            />
          )}
        </div>

        {tagRecords.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-200 bg-white p-12 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <Tag className="mx-auto h-7 w-7 text-slate-500" />
            <h2 className="mt-3 text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Belum ada tag data tersimpan
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Tambahkan tag saat membuat atau mengedit entri aset agar mudah dikelompokkan di sini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left 4 Cols: Tag Index */}
            <aside className="rounded-2xl border border-zinc-200/90 bg-white p-4 lg:col-span-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="mb-3 px-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
                Daftar Tag ({tagRecords.length})
              </div>
              <div className="space-y-1">
                {tagRecords.map((rec) => {
                  const isActive = activeRecord?.tag === rec.tag;
                  return (
                    <button
                      key={rec.tag}
                      type="button"
                      onClick={() => {
                        setSelectedTag(rec.tag);
                        setEditingTag(null);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/50 dark:text-brand-300'
                          : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{rec.tag}</div>
                        <div className="truncate text-xs text-slate-600 dark:text-slate-400">
                          {Array.from(rec.scopes).join(', ') || 'Umum'}
                        </div>
                      </div>
                      <span className="text-xs font-semibold tabular-nums">
                        {rec.entries.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right 8 Cols: Active Tag Details & Linked Entries */}
            {activeRecord && (
              <div className="space-y-5 lg:col-span-8">
                <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                  {editingTag === activeRecord.tag ? (
                    <form
                      onSubmit={(e) => handleConfirmRename(e, activeRecord.tag)}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <input
                        type="text"
                        value={renameInput}
                        onChange={(e) => setRenameInput(e.target.value)}
                        autoFocus
                        className="h-9 min-w-[200px] flex-1 rounded-xl border border-brand-500 bg-white px-3 text-sm text-zinc-900 focus:outline-none dark:bg-zinc-950/60 dark:text-zinc-100"
                      />
                      <button
                        type="submit"
                        className="inline-flex h-9 items-center gap-1 rounded-xl bg-brand-500 px-3 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Simpan Nama
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingTag(null)}
                        className="inline-flex h-9 items-center rounded-xl border border-zinc-200 px-3 text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  ) : (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                          Tag: {activeRecord.tag}
                        </h2>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                          <span>{activeRecord.entries.length} entri tertaut</span>
                          <span aria-hidden="true">·</span>
                          <span>Kategori: {Array.from(activeRecord.categories).join(', ')}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTag(activeRecord.tag);
                            setRenameInput(activeRecord.tag);
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Ubah Nama Tag
                        </button>

                        {confirmDeleteTag === activeRecord.tag ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteTag(activeRecord.tag);
                                setConfirmDeleteTag(null);
                              }}
                              className="h-8 rounded-lg bg-red-600 px-2.5 text-xs font-medium text-white"
                            >
                              Hapus dari Semua Entri
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteTag(null)}
                              className="h-8 rounded-lg border border-zinc-200 px-2 text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTag(activeRecord.tag)}
                            aria-label="Hapus tag"
                            className="inline-flex h-8 items-center rounded-lg border border-zinc-200 px-2 text-xs text-red-600 hover:bg-red-50 dark:border-zinc-700 dark:text-red-400 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200/90 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
                  {activeRecord.entries.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onViewEntry(item)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <EntryTypeIcon
                          category={item.category}
                          subType={item.subType}
                          className="h-4 w-4 shrink-0 text-brand-700 dark:text-brand-400"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            {item.name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                            <span>{CATEGORY_LABELS[item.category]}</span>
                            {item.scope && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.scope}</span>
                              </>
                            )}
                            {item.host && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono">{item.host}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-500" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
