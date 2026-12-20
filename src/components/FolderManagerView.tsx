import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Folder,
  FolderPlus,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_LABELS, CompanyEntity, VaultEntry, VaultFolder } from '../types/vault';
import { EntryTypeIcon } from './EntryTypeIcon';
import { InlineClientFilter } from './InlineClientFilter';

interface FolderManagerViewProps {
  folders: VaultFolder[];
  entries: VaultEntry[];
  companies?: CompanyEntity[];
  activeCompanyId?: string;
  onChangeActiveCompany?: (companyId: string) => void;
  onCreateFolder: (name: string, parentId: string | null, description: string) => string;
  onUpdateFolder: (folderId: string, name: string, description: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onMoveEntryToFolder: (entryId: string, folderId: string | null) => void;
  onViewEntry: (entry: VaultEntry) => void;
  onAddEntryInFolder: (folderId: string | null) => void;
}

export function FolderManagerView({
  folders,
  entries,
  companies,
  activeCompanyId = 'all',
  onChangeActiveCompany,
  onCreateFolder,
  onUpdateFolder,
  onDeleteFolder,
  onMoveEntryToFolder,
  onViewEntry,
  onAddEntryInFolder,
}: FolderManagerViewProps) {
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(
    () => folders[0]?.id ?? null
  );
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newParentId, setNewParentId] = useState<string>('');
  const [newDesc, setNewDesc] = useState('');

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeFolder = useMemo(
    () => folders.find((f) => f.id === selectedFolderId) ?? null,
    [folders, selectedFolderId]
  );

  const folderEntries = useMemo(() => {
    if (selectedFolderId === null) {
      return entries.filter((e) => e.folderId === null);
    }
    return entries.filter((e) => e.folderId === selectedFolderId);
  }, [entries, selectedFolderId]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const id = onCreateFolder(newName.trim(), newParentId || null, newDesc.trim());
    setSelectedFolderId(id);
    setIsCreating(false);
    setNewName('');
    setNewParentId('');
    setNewDesc('');
  };

  const handleStartEdit = (f: VaultFolder) => {
    setEditName(f.name);
    setEditDesc(f.description ?? '');
    setIsEditing(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFolder || !editName.trim()) return;
    onUpdateFolder(activeFolder.id, editName.trim(), editDesc.trim());
    setIsEditing(false);
  };

  const rootFolders = folders.filter((f) => f.parentId === null);

  const renderFolderButton = (folder: VaultFolder, depth = 0) => {
    const children = folders.filter((f) => f.parentId === folder.id);
    const count = entries.filter((e) => e.folderId === folder.id).length;
    const isActive = selectedFolderId === folder.id;

    return (
      <div key={folder.id}>
        <button
          type="button"
          onClick={() => {
            setSelectedFolderId(folder.id);
            setIsEditing(false);
          }}
          style={{ paddingLeft: `${depth * 14 + 12}px` }}
          className={`flex w-full items-center justify-between gap-2 rounded-xl pr-3 py-2 text-left text-sm transition-colors ${
            isActive
              ? 'bg-brand-50 font-medium text-brand-700 dark:bg-brand-950/50 dark:text-brand-300'
              : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800/70'
          }`}
        >
          <span className="flex min-w-0 items-center gap-2">
            <Folder
              className={`h-4 w-4 shrink-0 ${
                isActive ? 'text-brand-700 dark:text-brand-400' : 'text-slate-500'
              }`}
            />
            <span className="truncate">{folder.name}</span>
          </span>
          <span className="text-xs tabular-nums text-slate-500">{count}</span>
        </button>
        {children.length > 0 && (
          <div className="mt-0.5 space-y-0.5">
            {children.map((c) => renderFolderButton(c, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const inputCls =
    'h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100';

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Struktur &amp; Relasi · {folders.length} Folder
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Direktori Folder &amp; Penempatan Data
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Susun struktur folder bertingkat dan atur penempatan entri data antar folder dengan mudah.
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
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap shrink-0"
            >
              <FolderPlus className="h-4 w-4" />
              Folder Baru
            </button>
          </div>
        </div>

        {isCreating && (
          <form
            onSubmit={handleCreate}
            className="rounded-2xl border border-brand-200 bg-white p-5 dark:border-brand-900/60 dark:bg-zinc-900"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Tambah Folder Baru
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
                placeholder="Nama Folder *"
                className={inputCls}
                required
              />
              <select
                value={newParentId}
                onChange={(e) => setNewParentId(e.target.value)}
                className={inputCls}
              >
                <option value="">Folder Utama (Root)</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    Subfolder dari: {f.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Keterangan lokasi / fungsi folder"
                className={inputCls}
              />
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="h-9 rounded-xl border border-zinc-200 px-3 text-xs font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                Simpan Folder
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 4 Cols: Folder Tree */}
          <aside className="rounded-2xl border border-zinc-200/90 bg-white p-4 lg:col-span-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-3 px-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
              Hierarki Folder
            </div>
            <div className="space-y-1">
              {rootFolders.map((f) => renderFolderButton(f, 0))}

              <button
                type="button"
                onClick={() => {
                  setSelectedFolderId(null);
                  setIsEditing(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                  selectedFolderId === null
                    ? 'bg-brand-50 font-medium text-brand-700 dark:bg-brand-950/50 dark:text-brand-300'
                    : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800/70'
                }`}
              >
                <span>Root (Tanpa Folder)</span>
                <span className="text-xs tabular-nums text-slate-500">
                  {entries.filter((e) => e.folderId === null).length}
                </span>
              </button>
            </div>
          </aside>

          {/* Right 8 Cols: Folder Content + Move Assignment */}
          <div className="space-y-5 lg:col-span-8">
            <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              {isEditing && activeFolder ? (
                <form onSubmit={handleSaveEdit} className="space-y-3">
                  <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Edit Folder
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Nama Folder *"
                      className={inputCls}
                      required
                    />
                    <input
                      type="text"
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      placeholder="Deskripsi"
                      className={inputCls}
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
                      {activeFolder ? activeFolder.name : 'Root (Tanpa Folder)'}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      {activeFolder?.description ||
                        'Entri yang belum dimasukkan ke folder tertentu.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAddEntryInFolder(activeFolder?.id ?? null)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Tambah Entri ke Sini
                    </button>

                    {activeFolder && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(activeFolder)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>

                        {confirmDeleteId === activeFolder.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteFolder(activeFolder.id);
                                setSelectedFolderId(null);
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
                            onClick={() => setConfirmDeleteId(activeFolder.id)}
                            aria-label="Hapus folder"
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
            </div>

            <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              {folderEntries.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-600 dark:text-slate-400">
                  Belum ada data aset yang ditempatkan di folder ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                      <tr>
                        <th className="py-3 pl-5 pr-4">Nama Entri</th>
                        <th className="py-3 pr-4">Kategori</th>
                        <th className="py-3 pr-4">Pindahkan ke Folder</th>
                        <th className="py-3 pr-5 text-right">Detail</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {folderEntries.map((item) => (
                        <tr key={item.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                          <td className="py-3 pl-5 pr-4">
                            <div className="flex items-center gap-2.5">
                              <EntryTypeIcon
                                category={item.category}
                                subType={item.subType}
                                className="h-4 w-4 shrink-0 text-brand-700 dark:text-brand-400"
                              />
                              <div className="min-w-0">
                                <div className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                                  {item.name}
                                </div>
                                <div className="font-mono text-xs text-slate-600 dark:text-slate-400">
                                  {item.host || item.assetTag || '—'}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 pr-4 text-xs text-zinc-600 dark:text-zinc-400">
                            {CATEGORY_LABELS[item.category]}
                          </td>
                          <td className="py-3 pr-4">
                            <select
                              value={item.folderId ?? ''}
                              onChange={(e) =>
                                onMoveEntryToFolder(item.id, e.target.value || null)
                              }
                              aria-label={`Pindahkan ${item.name} ke folder`}
                              className="h-8 rounded-lg border border-zinc-200 bg-white px-2 text-xs text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
                            >
                              <option value="">Root (Tanpa Folder)</option>
                              {folders.map((f) => (
                                <option key={f.id} value={f.id}>
                                  {f.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 pr-5 text-right">
                            <button
                              type="button"
                              onClick={() => onViewEntry(item)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-brand-700 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-950/50"
                            >
                              Buka
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </button>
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
      </div>
    </div>
  );
}
