import React, { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ChevronRight,
  Clock,
  Cloud,
  Download,
  Eye,
  File,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderPlus,
  Grid,
  HardDrive,
  List,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AuthUser } from '../types/auth';
import type {
  CloudFileRecord,
  CloudFolder,
  CloudVisibility,
  CloudWorkspaceStats,
} from '../types/cloud';
import type { CompanyEntity } from '../types/vault';
import {
  createCloudFolder,
  deleteCloudFile,
  deleteCloudFolder,
  downloadEncryptedCloudBackup,
  fetchCloudFileBlob,
  fetchCloudItems,
  restoreCloudFile,
  updateCloudFile,
  uploadCloudFile,
} from '../utils/cloudClient';
import { useI18n } from '../utils/i18n';
import { isAnyClientRole } from '../utils/rbac';

interface CloudFileManagerViewProps {
  currentUser: AuthUser;
  companies: CompanyEntity[];
}

type NavScope = 'all' | 'starred' | 'recent' | 'shared' | 'trash';
type SortMode = 'updated_desc' | 'name_asc' | 'size_desc';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

function getFileIcon(mime: string, ext: string) {
  if (mime.startsWith('image/')) return FileImage;
  if (ext === '.xlsx' || ext === '.xls' || ext === '.csv') return FileSpreadsheet;
  if (ext === '.zip') return FileArchive;
  if (ext === '.pdf' || ext === '.doc' || ext === '.docx' || ext === '.txt' || ext === '.json') {
    return FileText;
  }
  return File;
}

export function CloudFileManagerView({ currentUser, companies }: CloudFileManagerViewProps) {
  const { isEn, locale, t } = useI18n();
  const isClient = isAnyClientRole(currentUser.role);
  const isAdmin = currentUser.role === 'admin';
  const canSetMgmt =
    currentUser.role === 'admin' ||
    currentUser.role === 'staff_admin' ||
    currentUser.role === 'hr' ||
    currentUser.role === 'finance';

  const [folders, setFolders] = useState<CloudFolder[]>([]);
  const [files, setFiles] = useState<CloudFileRecord[]>([]);
  const [stats, setStats] = useState<CloudWorkspaceStats>({
    totalFiles: 0,
    totalBytes: 0,
    trashedCount: 0,
    foldersCount: 0,
    encryptedFilesCount: 0,
    encryptionKeyConfigured: false,
    maxUploadBytes: 7 * 1024 * 1024,
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [navScope, setNavScope] = useState<NavScope>('all');
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [sortMode, setSortMode] = useState<SortMode>('updated_desc');
  const [dragOver, setDragOver] = useState(false);

  // Modals & Preview Drawer
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [pendingUploadFiles, setPendingUploadFiles] = useState<File[]>([]);
  const [uploadVisibility, setUploadVisibility] = useState<CloudVisibility>('internal_all');
  const [uploadCompanyId, setUploadCompanyId] = useState<string>(companies[0]?.id ?? '');
  const [uploadDescription, setUploadDescription] = useState('');
  const [uploadTags, setUploadTags] = useState('');
  const [uploading, setUploading] = useState(false);

  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderVis, setNewFolderVis] = useState<CloudVisibility>('internal_all');
  const [newFolderCompanyId, setNewFolderCompanyId] = useState<string>(companies[0]?.id ?? '');
  const [creatingFolder, setCreatingFolder] = useState(false);

  const [selectedFile, setSelectedFile] = useState<CloudFileRecord | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [editName, setEditName] = useState('');
  const [editFolderId, setEditFolderId] = useState<string>('');
  const [editVisibility, setEditVisibility] = useState<CloudVisibility>('internal_all');
  const [editCompanyId, setEditCompanyId] = useState<string>('');
  const [editDescription, setEditDescription] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);

  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [backupPassword, setBackupPassword] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupError, setBackupError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNoticeMsg(msg);
    window.setTimeout(() => {
      setNoticeMsg((curr) => (curr === msg ? null : curr));
    }, 4500);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchCloudItems();
      setFolders(res.folders);
      setFiles(res.files);
      setStats(res.stats);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('Gagal memuat dokumen.', 'Failed to load documents.'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Revoke object URL when closing or switching preview
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const openFileDrawer = useCallback(async (file: CloudFileRecord) => {
    setSelectedFile(file);
    setEditName(file.originalName);
    setEditFolderId(file.folderId ?? '');
    setEditVisibility(file.visibility);
    setEditCompanyId(file.companyId ?? companies[0]?.id ?? '');
    setEditDescription(file.description ?? '');
    setPreviewText(null);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });

    const canPreview =
      file.mimeType.startsWith('image/') ||
      file.mimeType === 'application/pdf' ||
      file.mimeType === 'text/plain';
    if (!canPreview) return;

    setPreviewLoading(true);
    try {
      const blob = await fetchCloudFileBlob(file.id, false);
      if (file.mimeType === 'text/plain') {
        const text = await blob.text();
        setPreviewText(text.slice(0, 12_000));
      } else {
        setPreviewUrl(URL.createObjectURL(blob));
      }
    } catch {
      setPreviewText(null);
    } finally {
      setPreviewLoading(false);
    }
  }, [companies]);

  const closeDrawer = () => {
    setSelectedFile(null);
    setPreviewText(null);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  };

  const visibilityLabel = useCallback(
    (vis: CloudVisibility, companyId: string | null) => {
      if (vis === 'admin_only') return t('Khusus Admin', 'Admin Only');
      if (vis === 'management_only') return t('Manajemen', 'Management');
      if (vis === 'company_shared') {
        const cmp = companies.find((c) => c.id === companyId);
        return cmp ? cmp.name : t('Dibagikan ke Klien', 'Shared with Client');
      }
      return t('Internal Tim', 'Internal Team');
    },
    [companies, t]
  );

  // Build breadcrumb path from root to currentFolderId
  const breadcrumbs = useMemo(() => {
    const chain: CloudFolder[] = [];
    let curr = currentFolderId;
    const seen = new Set<string>();
    while (curr && !seen.has(curr)) {
      seen.add(curr);
      const found = folders.find((f) => f.id === curr);
      if (!found) break;
      chain.unshift(found);
      curr = found.parentId;
    }
    return chain;
  }, [currentFolderId, folders]);

  const visibleFoldersInView = useMemo(() => {
    if (navScope !== 'all') return [];
    const q = searchQuery.trim().toLowerCase();
    return folders
      .filter((f) => {
        if (q) return f.name.toLowerCase().includes(q);
        return (f.parentId ?? null) === (currentFolderId ?? null);
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [folders, navScope, currentFolderId, searchQuery]);

  const visibleFilesInView = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = files.filter((f) => {
      if (navScope === 'trash') return Boolean(f.trashedAt);
      if (f.trashedAt) return false;
      if (navScope === 'starred' && !f.starred) return false;
      if (navScope === 'shared' && f.visibility !== 'company_shared') return false;
      if (navScope === 'all' && !q && (f.folderId ?? null) !== (currentFolderId ?? null)) {
        return false;
      }
      if (q) {
        const hitName = f.originalName.toLowerCase().includes(q);
        const hitDesc = (f.description || '').toLowerCase().includes(q);
        const hitTag = f.tags.some((tg) => tg.toLowerCase().includes(q));
        if (!hitName && !hitDesc && !hitTag) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortMode === 'name_asc') return a.originalName.localeCompare(b.originalName);
      if (sortMode === 'size_desc') return b.sizeBytes - a.sizeBytes;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    if (navScope === 'recent') return list.slice(0, 25);
    return list;
  }, [files, navScope, currentFolderId, searchQuery, sortMode]);

  const canManageFile = (file: CloudFileRecord) => {
    if (isAdmin) return true;
    if (isClient) return false;
    if (file.uploadedBy === currentUser.id) return true;
    if (currentUser.role === 'staff_admin' && file.visibility !== 'admin_only') return true;
    return false;
  };

  const handleFilesSelected = (incoming: FileList | File[]) => {
    if (isClient) return;
    const arr = Array.from(incoming).slice(0, 10);
    if (arr.length === 0) return;
    setPendingUploadFiles(arr);
    setUploadVisibility('internal_all');
    setUploadCompanyId(companies[0]?.id ?? '');
    setUploadDescription('');
    setUploadTags('');
    setUploadModalOpen(true);
  };

  const handleSubmitUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (pendingUploadFiles.length === 0 || uploading) return;
    setUploading(true);
    setErrorMsg(null);
    const parsedTags = uploadTags
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 8);
    let okCount = 0;
    const errs: string[] = [];

    for (const file of pendingUploadFiles) {
      if (file.size > stats.maxUploadBytes) {
        errs.push(
          `${file.name}: ${t(
            `melebihi batas ${Math.floor(stats.maxUploadBytes / (1024 * 1024))} MB`,
            `exceeds ${Math.floor(stats.maxUploadBytes / (1024 * 1024))} MB limit`
          )}`
        );
        continue;
      }
      try {
        await uploadCloudFile({
          file,
          folderId: navScope === 'all' ? currentFolderId : null,
          visibility: uploadVisibility,
          companyId: uploadVisibility === 'company_shared' ? uploadCompanyId || null : null,
          description: uploadDescription,
          tags: parsedTags,
        });
        okCount++;
      } catch (err) {
        errs.push(`${file.name}: ${err instanceof Error ? err.message : 'Gagal unggah'}`);
      }
    }

    setUploading(false);
    setUploadModalOpen(false);
    setPendingUploadFiles([]);
    await loadData();
    if (okCount > 0) {
      showNotice(
        t(
          `${okCount} berkas berhasil dienkripsi dan disimpan di server.`,
          `${okCount} file(s) encrypted and saved on the server.`
        )
      );
    }
    if (errs.length > 0) {
      setErrorMsg(errs.join(' · '));
    }
  };

  const handleCreateFolder = async (e: FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim() || creatingFolder) return;
    setCreatingFolder(true);
    setErrorMsg(null);
    try {
      await createCloudFolder({
        name: newFolderName.trim(),
        parentId: navScope === 'all' ? currentFolderId : null,
        visibility: newFolderVis,
        companyId: newFolderVis === 'company_shared' ? newFolderCompanyId || null : null,
      });
      setFolderModalOpen(false);
      setNewFolderName('');
      await loadData();
      showNotice(t('Folder baru berhasil dibuat.', 'New folder created.'));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('Gagal membuat folder.', 'Failed to create folder.'));
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleDeleteFolder = async (folder: CloudFolder) => {
    setErrorMsg(null);
    try {
      await deleteCloudFolder(folder.id);
      if (currentFolderId === folder.id) setCurrentFolderId(folder.parentId);
      await loadData();
      showNotice(t('Folder dihapus. Isinya dipindahkan ke folder induk.', 'Folder deleted. Contents moved to parent folder.'));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('Gagal menghapus folder.', 'Failed to delete folder.'));
    }
  };

  const handleToggleStar = async (file: CloudFileRecord) => {
    try {
      const res = await updateCloudFile(file.id, { starred: !file.starred });
      setFiles((prev) => prev.map((f) => (f.id === file.id ? res.file : f)));
      if (selectedFile?.id === file.id) setSelectedFile(res.file);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('Gagal memperbarui status bintang.', 'Failed to update star status.'));
    }
  };

  const handleDownloadFile = async (file: CloudFileRecord) => {
    try {
      const blob = await fetchCloudFileBlob(file.id, true);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.originalName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('Gagal mengunduh berkas.', 'Failed to download file.'));
    }
  };

  const handleSaveMeta = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFile || savingMeta) return;
    setSavingMeta(true);
    setErrorMsg(null);
    try {
      const res = await updateCloudFile(selectedFile.id, {
        originalName: editName.trim() || selectedFile.originalName,
        folderId: editFolderId || null,
        description: editDescription,
        visibility: editVisibility,
        companyId: editVisibility === 'company_shared' ? editCompanyId || null : null,
      });
      setSelectedFile(res.file);
      await loadData();
      showNotice(t('Detail dokumen diperbarui.', 'Document details updated.'));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('Gagal memperbarui dokumen.', 'Failed to update document.'));
    } finally {
      setSavingMeta(false);
    }
  };

  const handleDeleteFile = async (file: CloudFileRecord, permanent: boolean) => {
    setErrorMsg(null);
    try {
      await deleteCloudFile(file.id, permanent);
      if (selectedFile?.id === file.id) closeDrawer();
      await loadData();
      showNotice(
        permanent
          ? t('Dokumen dihapus permanen dari server.', 'Document permanently deleted from server.')
          : t('Dokumen dipindahkan ke Sampah.', 'Document moved to Trash.')
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('Gagal menghapus dokumen.', 'Failed to delete document.'));
    }
  };

  const handleRestoreFile = async (file: CloudFileRecord) => {
    try {
      await restoreCloudFile(file.id);
      if (selectedFile?.id === file.id) closeDrawer();
      await loadData();
      showNotice(t('Dokumen berhasil dipulihkan.', 'Document restored.'));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('Gagal memulihkan dokumen.', 'Failed to restore document.'));
    }
  };

  const handleRunEncryptedBackup = async (e: FormEvent) => {
    e.preventDefault();
    if (!backupPassword || backupBusy) return;
    setBackupBusy(true);
    setBackupError(null);
    try {
      const res = await downloadEncryptedCloudBackup(backupPassword);
      setBackupPassword('');
      setBackupModalOpen(false);
      showNotice(
        t(
          `Cadangan terenkripsi diunduh (${res.fileCount} berkas · SHA-256 ${res.sha256Manifest.slice(0, 10)}...).`,
          `Encrypted backup downloaded (${res.fileCount} files · SHA-256 ${res.sha256Manifest.slice(0, 10)}...).`
        )
      );
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : t('Gagal membuat cadangan.', 'Backup failed.'));
    } finally {
      setBackupBusy(false);
    }
  };

  const navItems: { id: NavScope; label: string; icon: typeof Cloud; count?: number }[] = [
    { id: 'all', label: t('Semua Dokumen', 'All Documents'), icon: HardDrive, count: stats.totalFiles },
    { id: 'starred', label: t('Berbintang', 'Starred'), icon: Star },
    { id: 'recent', label: t('Terbaru', 'Recent'), icon: Clock },
    ...(!isClient
      ? [
          {
            id: 'shared' as const,
            label: t('Dibagikan Klien', 'Shared w/ Clients'),
            icon: Share2,
          },
          {
            id: 'trash' as const,
            label: t('Sampah', 'Trash'),
            icon: Trash2,
            count: stats.trashedCount > 0 ? stats.trashedCount : undefined,
          },
        ]
      : []),
  ];

  const renderFolderTree = (parentId: string | null, depth = 0): React.ReactNode => {
    const children = folders
      .filter((f) => (f.parentId ?? null) === parentId)
      .sort((a, b) => a.name.localeCompare(b.name));
    if (children.length === 0) return null;
    return children.map((folder) => {
      const active = navScope === 'all' && currentFolderId === folder.id;
      return (
        <div key={folder.id}>
          <button
            type="button"
            onClick={() => {
              setNavScope('all');
              setCurrentFolderId(folder.id);
            }}
            style={{ paddingLeft: `${12 + depth * 14}px` }}
            className={`flex min-h-[34px] w-full items-center gap-2 rounded-lg pr-2.5 text-left text-xs transition-colors ${
              active
                ? 'bg-zinc-950 font-semibold text-white dark:bg-brand-500/15 dark:text-brand-300'
                : 'text-slate-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-slate-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100'
            }`}
          >
            <Folder
              className={`h-3.5 w-3.5 shrink-0 ${
                active ? 'text-brand-400' : 'text-amber-600/80 dark:text-brand-400/70'
              }`}
            />
            <span className="truncate">{folder.name}</span>
          </button>
          {depth < 3 && renderFolderTree(folder.id, depth + 1)}
        </div>
      );
    });
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

  return (
    <div className="flex flex-1 overflow-hidden bg-zinc-50 dark:bg-zinc-950">
      {/* Left Cloud Rail */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-zinc-200 bg-white lg:flex dark:border-zinc-800 dark:bg-zinc-900">
        <div className="space-y-4 overflow-y-auto p-4">
          {!isClient && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600"
              >
                <Upload className="h-4 w-4" />
                {t('Unggah Dokumen', 'Upload Document')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewFolderName('');
                  setNewFolderVis('internal_all');
                  setFolderModalOpen(true);
                }}
                className="flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                {t('Folder Baru', 'New Folder')}
              </button>
            </div>
          )}

          <nav className="space-y-0.5" aria-label={t('Navigasi Dokumen', 'Document Navigation')}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = navScope === item.id && (item.id !== 'all' || !currentFolderId);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setNavScope(item.id);
                    if (item.id !== 'all') setCurrentFolderId(null);
                    else setCurrentFolderId(null);
                  }}
                  className={`flex min-h-[36px] w-full items-center justify-between gap-2 rounded-xl px-3 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-zinc-950 font-semibold text-white dark:bg-brand-500/15 dark:text-brand-300'
                      : 'text-slate-700 hover:bg-zinc-100 hover:text-zinc-900 dark:text-slate-300 dark:hover:bg-zinc-800/70'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span className="font-mono text-[11px] tabular-nums opacity-75">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Folder Tree */}
          {folders.length > 0 && (
            <div className="border-t border-zinc-100 pt-3 dark:border-zinc-800">
              <p className="mb-1.5 px-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {t('Direktori Folder', 'Folder Directory')}
              </p>
              <div className="space-y-0.5">{renderFolderTree(null, 0)}</div>
            </div>
          )}
        </div>

        {/* Storage & Security Summary Footer */}
        <div className="mt-auto space-y-3 border-t border-zinc-200 p-4 dark:border-zinc-800">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                {t('Penyimpanan Lokal', 'Local Storage')}
              </span>
              <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                {formatBytes(stats.totalBytes)}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {stats.encryptedFilesCount}/{stats.totalFiles}{' '}
              {t('berkas terenkripsi AES-256-GCM', 'files encrypted AES-256-GCM')}
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setBackupPassword('');
                setBackupError(null);
                setBackupModalOpen(true);
              }}
              className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-900 transition-colors hover:border-brand-500 hover:bg-brand-500/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:border-brand-500/70"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
              {t('Backup Terenkripsi', 'Encrypted Backup')}
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main
        className={`flex flex-1 flex-col overflow-hidden transition-colors ${
          dragOver ? 'bg-brand-500/5 ring-2 ring-inset ring-brand-500/60' : ''
        }`}
        onDragOver={(e) => {
          if (isClient) return;
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          if (isClient) return;
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files?.length) {
            handleFilesSelected(e.dataTransfer.files);
          }
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
        />

        {/* Workspace Toolbar */}
        <div className="flex flex-col gap-3 border-b border-zinc-200 bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              <button
                type="button"
                onClick={() => {
                  setNavScope('all');
                  setCurrentFolderId(null);
                }}
                className="flex items-center gap-1.5 hover:text-brand-700 dark:hover:text-brand-400"
              >
                <Cloud className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                <span>
                  {navScope === 'all'
                    ? t('Portal Dokumen', 'Document Portal')
                    : navScope === 'starred'
                    ? t('Berbintang', 'Starred')
                    : navScope === 'recent'
                    ? t('Terbaru', 'Recent')
                    : navScope === 'shared'
                    ? t('Dibagikan Klien', 'Shared with Clients')
                    : t('Sampah', 'Trash')}
                </span>
              </button>
              {navScope === 'all' &&
                breadcrumbs.map((bc) => (
                  <React.Fragment key={bc.id}>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                    <button
                      type="button"
                      onClick={() => setCurrentFolderId(bc.id)}
                      className="truncate max-w-[180px] hover:text-brand-700 dark:hover:text-brand-400"
                    >
                      {bc.name}
                    </button>
                  </React.Fragment>
                ))}
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {isClient
                ? t(
                    'Dokumen resmi yang dibagikan kepada perusahaan Anda.',
                    'Official documents shared with your company.'
                  )
                : t(
                    `Penyimpanan terenkripsi server lokal · Maks. ${Math.floor(stats.maxUploadBytes / (1024 * 1024))} MB per berkas`,
                    `Encrypted local server storage · Max ${Math.floor(stats.maxUploadBytes / (1024 * 1024))} MB per file`
                  )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('Cari dokumen atau tag...', 'Search documents or tags...')}
                className="h-9 w-48 rounded-lg border border-zinc-200 bg-zinc-50 pl-8 pr-3 text-xs text-zinc-900 placeholder-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none sm:w-56 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label={t('Urutkan dokumen', 'Sort documents')}
              className="h-9 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
            >
              <option value="updated_desc">{t('Terbaru diubah', 'Last modified')}</option>
              <option value="name_asc">{t('Nama A–Z', 'Name A–Z')}</option>
              <option value="size_desc">{t('Ukuran terbesar', 'Largest size')}</option>
            </select>

            <div className="flex items-center rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-700 dark:bg-zinc-950">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label={t('Tampilan daftar', 'List view')}
                className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                  viewMode === 'list'
                    ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-brand-400'
                    : 'text-slate-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label={t('Tampilan grid', 'Grid view')}
                className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-brand-400'
                    : 'text-slate-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Grid className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => void loadData()}
              aria-label={t('Muat ulang', 'Refresh')}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-slate-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-slate-300 dark:hover:bg-zinc-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            {!isClient && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-zinc-950 hover:bg-brand-600 lg:hidden whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                {t('Unggah', 'Upload')}
              </button>
            )}
          </div>
        </div>

        {/* Mobile Scope Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-zinc-200 bg-white px-4 py-2 lg:hidden dark:border-zinc-800 dark:bg-zinc-900">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setNavScope(item.id);
                setCurrentFolderId(null);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                navScope === item.id
                  ? 'bg-zinc-950 text-white dark:bg-brand-500 dark:text-zinc-950'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setBackupPassword('');
                setBackupError(null);
                setBackupModalOpen(true);
              }}
              className="ml-auto rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs font-semibold text-zinc-800 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:text-zinc-200"
            >
              {t('Backup', 'Backup')}
            </button>
          )}
        </div>

        {/* Feedback Banners */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {!isClient && !stats.encryptionKeyConfigured && (
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
              {t(
                'Peringatan: VAULT_ENCRYPTION_KEY belum diatur di environment server. Tetapkan kunci permanen agar berkas terenkripsi tetap dapat dibuka setelah server restart.',
                'Notice: VAULT_ENCRYPTION_KEY is not set in the server environment. Configure a persistent key so encrypted files remain decryptable after server restarts.'
              )}
            </div>
          )}

          {errorMsg && (
            <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="rounded p-0.5 hover:bg-red-100 dark:hover:bg-red-900/40"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {noticeMsg && (
            <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
              <span>{noticeMsg}</span>
              <button
                type="button"
                onClick={() => setNoticeMsg(null)}
                className="rounded p-0.5 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-brand-500" />
              {t('Memuat dokumen terenkripsi...', 'Loading encrypted documents...')}
            </div>
          ) : visibleFoldersInView.length === 0 && visibleFilesInView.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-16 text-center dark:border-zinc-700 dark:bg-zinc-900">
              <Cloud className="h-10 w-10 text-slate-400 dark:text-zinc-600" />
              <h2 className="mt-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {navScope === 'trash'
                  ? t('Sampah kosong', 'Trash is empty')
                  : t('Belum ada dokumen di sini', 'No documents here yet')}
              </h2>
              <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                {isClient
                  ? t(
                      'Dokumen kontrak, berita acara, atau panduan yang dibagikan tim SKT akan muncul di halaman ini.',
                      'Contracts, service reports, or guides shared by the SKT team will appear here.'
                    )
                  : t(
                      'Seret dan lepas berkas ke area ini, atau klik tombol Unggah untuk menyimpan dokumen dengan enkripsi AES-256-GCM.',
                      'Drag and drop files here, or click Upload to store documents with AES-256-GCM encryption.'
                    )}
              </p>
              {!isClient && navScope !== 'trash' && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 inline-flex h-9 items-center gap-2 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {t('Unggah Dokumen Pertama', 'Upload First Document')}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Folders Row */}
              {visibleFoldersInView.length > 0 && (
                <section>
                  <h2 className="mb-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {t('Folder', 'Folders')} · {visibleFoldersInView.length}
                  </h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {visibleFoldersInView.map((folder) => {
                      const childCount =
                        files.filter((f) => !f.trashedAt && f.folderId === folder.id).length +
                        folders.filter((sub) => sub.parentId === folder.id).length;
                      return (
                        <div
                          key={folder.id}
                          className="group flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 py-3 transition-colors hover:border-brand-500/70 dark:border-zinc-800 dark:bg-zinc-900"
                        >
                          <button
                            type="button"
                            onClick={() => setCurrentFolderId(folder.id)}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left"
                          >
                            <Folder className="h-5 w-5 shrink-0 text-amber-600 dark:text-brand-400" />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                {folder.name}
                              </p>
                              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                {childCount} {t('item', 'items')} ·{' '}
                                {visibilityLabel(folder.visibility, folder.companyId)}
                              </p>
                            </div>
                          </button>
                          {(isAdmin || folder.createdBy === currentUser.id) && !isClient && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteFolder(folder)}
                              title={t('Hapus folder', 'Delete folder')}
                              className="rounded-lg p-1.5 text-slate-400 opacity-0 transition-opacity hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Files Section */}
              {visibleFilesInView.length > 0 && (
                <section>
                  <h2 className="mb-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {t('Dokumen', 'Documents')} · {visibleFilesInView.length}
                  </h2>

                  {viewMode === 'list' ? (
                    <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-zinc-200 text-[11px] font-semibold text-slate-500 dark:border-zinc-800 dark:text-slate-400">
                            <th className="px-4 py-2.5">{t('Nama Berkas', 'File Name')}</th>
                            <th className="hidden px-4 py-2.5 md:table-cell">
                              {t('Akses', 'Access')}
                            </th>
                            <th className="hidden px-4 py-2.5 sm:table-cell text-right">
                              {t('Ukuran', 'Size')}
                            </th>
                            <th className="hidden px-4 py-2.5 lg:table-cell">
                              {t('Diperbarui', 'Modified')}
                            </th>
                            <th className="px-4 py-2.5 text-right">{t('Aksi', 'Actions')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                          {visibleFilesInView.map((file) => {
                            const Icon = getFileIcon(file.mimeType, file.ext);
                            return (
                              <tr
                                key={file.id}
                                className="transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                              >
                                <td className="px-4 py-2.5">
                                  <button
                                    type="button"
                                    onClick={() => void openFileDrawer(file)}
                                    className="flex min-w-0 items-center gap-2.5 text-left"
                                  >
                                    <Icon className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                                    <div className="min-w-0">
                                      <p className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                                        {file.originalName}
                                      </p>
                                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                        {file.uploadedByName}
                                        {file.encryptedAtRest && (
                                          <>
                                            <span aria-hidden="true"> · </span>
                                            {t('Terenkripsi', 'Encrypted')}
                                          </>
                                        )}
                                      </p>
                                    </div>
                                  </button>
                                </td>
                                <td className="hidden px-4 py-2.5 text-slate-600 md:table-cell dark:text-slate-400">
                                  {visibilityLabel(file.visibility, file.companyId)}
                                </td>
                                <td className="hidden px-4 py-2.5 text-right font-mono tabular-nums text-slate-600 sm:table-cell dark:text-slate-400">
                                  {formatBytes(file.sizeBytes)}
                                </td>
                                <td className="hidden px-4 py-2.5 font-mono tabular-nums text-slate-500 lg:table-cell dark:text-slate-400">
                                  {formatDate(file.updatedAt)}
                                </td>
                                <td className="px-4 py-2.5">
                                  <div className="flex items-center justify-end gap-1">
                                    {!file.trashedAt ? (
                                      <>
                                        {!isClient && (
                                          <button
                                            type="button"
                                            onClick={() => void handleToggleStar(file)}
                                            aria-label={t('Bintangi', 'Star')}
                                            className={`rounded-lg p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
                                              file.starred
                                                ? 'text-brand-600 dark:text-brand-400'
                                                : 'text-slate-400'
                                            }`}
                                          >
                                            <Star
                                              className="h-3.5 w-3.5"
                                              fill={file.starred ? 'currentColor' : 'none'}
                                            />
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => void openFileDrawer(file)}
                                          aria-label={t('Pratinjau', 'Preview')}
                                          className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-slate-400 dark:hover:bg-zinc-800"
                                        >
                                          <Eye className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void handleDownloadFile(file)}
                                          aria-label={t('Unduh', 'Download')}
                                          className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-slate-400 dark:hover:bg-zinc-800"
                                        >
                                          <Download className="h-3.5 w-3.5" />
                                        </button>
                                        {canManageFile(file) && (
                                          <button
                                            type="button"
                                            onClick={() => void handleDeleteFile(file, false)}
                                            aria-label={t('Pindah ke sampah', 'Move to trash')}
                                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                                          >
                                            <Trash2 className="h-3.5 w-3.5" />
                                          </button>
                                        )}
                                      </>
                                    ) : (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => void handleRestoreFile(file)}
                                          className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 px-2 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                                        >
                                          <RotateCcw className="h-3 w-3" />
                                          {t('Pulihkan', 'Restore')}
                                        </button>
                                        {(isAdmin || file.uploadedBy === currentUser.id) && (
                                          <button
                                            type="button"
                                            onClick={() => void handleDeleteFile(file, true)}
                                            className="inline-flex h-7 items-center gap-1 rounded-lg bg-red-600 px-2 text-[11px] font-medium text-white hover:bg-red-700"
                                          >
                                            {t('Hapus Permanen', 'Delete Forever')}
                                          </button>
                                        )}
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {visibleFilesInView.map((file) => {
                        const Icon = getFileIcon(file.mimeType, file.ext);
                        return (
                          <div
                            key={file.id}
                            className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-4 transition-colors hover:border-brand-500/70 dark:border-zinc-800 dark:bg-zinc-900"
                          >
                            <button
                              type="button"
                              onClick={() => void openFileDrawer(file)}
                              className="text-left"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-brand-400">
                                  <Icon className="h-4 w-4" />
                                </span>
                                {file.encryptedAtRest && (
                                  <Lock className="h-3.5 w-3.5 text-slate-400" />
                                )}
                              </div>
                              <p className="mt-3 truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                {file.originalName}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                                {formatBytes(file.sizeBytes)} · {formatDate(file.updatedAt)}
                              </p>
                              <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">
                                {visibilityLabel(file.visibility, file.companyId)}
                              </p>
                            </button>
                            <div className="mt-3 flex items-center justify-end gap-1 border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
                              {!file.trashedAt ? (
                                <>
                                  {!isClient && (
                                    <button
                                      type="button"
                                      onClick={() => void handleToggleStar(file)}
                                      className={`rounded-lg p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
                                        file.starred
                                          ? 'text-brand-600 dark:text-brand-400'
                                          : 'text-slate-400'
                                      }`}
                                    >
                                      <Star
                                        className="h-3.5 w-3.5"
                                        fill={file.starred ? 'currentColor' : 'none'}
                                      />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => void handleDownloadFile(file)}
                                    className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 dark:text-slate-400 dark:hover:bg-zinc-800"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void handleRestoreFile(file)}
                                  className="text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-400"
                                >
                                  {t('Pulihkan', 'Restore')}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Preview & Details Slide-over Drawer */}
      {selectedFile && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]"
          onClick={closeDrawer}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col border-l border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
              <div className="min-w-0 pr-2">
                <h2 className="truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  {selectedFile.originalName}
                </h2>
                <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  {formatBytes(selectedFile.sizeBytes)} · {formatDate(selectedFile.uploadedAt)} ·{' '}
                  {selectedFile.encryptedAtRest ? 'AES-256-GCM' : t('Biasa', 'Plain')}
                </p>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {/* Safe Preview Area */}
              <div className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
                {previewLoading ? (
                  <div className="flex h-48 items-center justify-center gap-2 text-xs text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-brand-500" />
                    {t('Mendekripsi pratinjau...', 'Decrypting preview...')}
                  </div>
                ) : previewUrl && selectedFile.mimeType.startsWith('image/') ? (
                  <img
                    src={previewUrl}
                    alt={selectedFile.originalName}
                    className="max-h-72 w-full object-contain"
                  />
                ) : previewUrl && selectedFile.mimeType === 'application/pdf' ? (
                  <iframe
                    src={previewUrl}
                    title={selectedFile.originalName}
                    className="h-80 w-full bg-white"
                  />
                ) : previewText !== null ? (
                  <pre className="max-h-72 overflow-auto p-3 font-mono text-[11px] text-zinc-800 dark:text-zinc-200">
                    {previewText}
                  </pre>
                ) : (
                  <div className="flex h-36 flex-col items-center justify-center gap-2 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
                    <File className="h-7 w-7 text-slate-400" />
                    <span>
                      {t(
                        'Pratinjau langsung tidak tersedia untuk format ini. Gunakan tombol Unduh.',
                        'Direct preview is not available for this format. Use the Download button.'
                      )}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadFile(selectedFile)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t('Unduh Berkas', 'Download File')}
                </button>
                {canManageFile(selectedFile) && !selectedFile.trashedAt && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteFile(selectedFile, false)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-200 px-3 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t('Pindah ke Sampah', 'Move to Trash')}
                  </button>
                )}
              </div>

              {/* Metadata */}
              <div className="space-y-1.5 border-t border-zinc-200 pt-4 text-xs dark:border-zinc-800">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">{t('Diunggah oleh', 'Uploaded by')}</span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    {selectedFile.uploadedByName}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">{t('Sidik Jari SHA-256', 'SHA-256 Fingerprint')}</span>
                  <span className="truncate max-w-[220px] font-mono text-[11px] text-slate-600 dark:text-slate-400">
                    {selectedFile.sha256}
                  </span>
                </div>
              </div>

              {/* Editable Details for Internal Authorized Users */}
              {canManageFile(selectedFile) && !selectedFile.trashedAt && (
                <form
                  onSubmit={handleSaveMeta}
                  className="space-y-3 border-t border-zinc-200 pt-4 dark:border-zinc-800"
                >
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {t('Pengaturan Dokumen & Hak Akses', 'Document Settings & Access')}
                  </h3>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      {t('Nama Dokumen', 'Document Name')}
                    </label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        {t('Lokasi Folder', 'Folder')}
                      </label>
                      <select
                        value={editFolderId}
                        onChange={(e) => setEditFolderId(e.target.value)}
                        className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                      >
                        <option value="">{t('Root (Utama)', 'Root')}</option>
                        {folders.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        {t('Tingkat Akses', 'Visibility')}
                      </label>
                      <select
                        value={editVisibility}
                        onChange={(e) => setEditVisibility(e.target.value as CloudVisibility)}
                        className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                      >
                        <option value="internal_all">{t('Internal Tim', 'Internal Team')}</option>
                        {canSetMgmt && (
                          <option value="management_only">{t('Manajemen', 'Management')}</option>
                        )}
                        {isAdmin && (
                          <option value="admin_only">{t('Khusus Admin', 'Admin Only')}</option>
                        )}
                        <option value="company_shared">
                          {t('Bagikan ke Klien', 'Share with Client')}
                        </option>
                      </select>
                    </div>
                  </div>
                  {editVisibility === 'company_shared' && (
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        {t('Perusahaan Klien', 'Client Company')}
                      </label>
                      <select
                        value={editCompanyId}
                        onChange={(e) => setEditCompanyId(e.target.value)}
                        className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                      >
                        {companies.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      {t('Catatan', 'Description')}
                    </label>
                    <textarea
                      rows={2}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      className="w-full rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingMeta}
                    className="h-9 rounded-xl bg-zinc-950 px-4 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-brand-500 dark:text-zinc-950 dark:hover:bg-brand-600"
                  >
                    {savingMeta ? t('Menyimpan...', 'Saving...') : t('Simpan Perubahan', 'Save Changes')}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {uploadModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmitUpload}
            className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                  {t('Unggah & Enkripsi Dokumen', 'Upload & Encrypt Documents')}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {pendingUploadFiles.length} {t('berkas dipilih', 'file(s) selected')} · AES-256-GCM
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-28 space-y-1 overflow-y-auto rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950">
              {pendingUploadFiles.map((f, i) => (
                <div key={`${f.name}-${i}`} className="flex justify-between gap-2">
                  <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                    {f.name}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-slate-500">
                    {formatBytes(f.size)}
                  </span>
                </div>
              ))}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {t('Tingkat Akses Dokumen', 'Document Access Level')}
              </label>
              <select
                value={uploadVisibility}
                onChange={(e) => setUploadVisibility(e.target.value as CloudVisibility)}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="internal_all">{t('Internal Tim (Semua Karyawan)', 'Internal Team (All Staff)')}</option>
                {canSetMgmt && (
                  <option value="management_only">{t('Manajemen (Admin, Staff, HR, Finance)', 'Management Only')}</option>
                )}
                {isAdmin && (
                  <option value="admin_only">{t('Khusus Administrator', 'Administrator Only')}</option>
                )}
                <option value="company_shared">{t('Bagikan ke Perusahaan Klien', 'Share with Client Company')}</option>
              </select>
            </div>

            {uploadVisibility === 'company_shared' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {t('Pilih Perusahaan Klien', 'Select Client Company')}
                </label>
                <select
                  value={uploadCompanyId}
                  onChange={(e) => setUploadCompanyId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {t('Tag (pisahkan dengan koma, opsional)', 'Tags (comma-separated, optional)')}
              </label>
              <input
                type="text"
                value={uploadTags}
                onChange={(e) => setUploadTags(e.target.value)}
                placeholder={isEn ? 'contract, sop, 2026' : 'kontrak, sop, 2026'}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {t('Catatan (opsional)', 'Description (optional)')}
              </label>
              <textarea
                rows={2}
                value={uploadDescription}
                onChange={(e) => setUploadDescription(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-2.5 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                {t('Batal', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 disabled:opacity-50"
              >
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                {uploading ? t('Mengenkripsi...', 'Encrypting...') : t('Unggah Sekarang', 'Upload Now')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Folder Modal */}
      {folderModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateFolder}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                {t('Buat Folder Baru', 'Create New Folder')}
              </h2>
              <button
                type="button"
                onClick={() => setFolderModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {t('Nama Folder', 'Folder Name')}
              </label>
              <input
                type="text"
                autoFocus
                required
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder={isEn ? 'e.g. Client Contracts' : 'mis. Kontrak Klien'}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {t('Akses Folder', 'Folder Visibility')}
              </label>
              <select
                value={newFolderVis}
                onChange={(e) => setNewFolderVis(e.target.value as CloudVisibility)}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="internal_all">{t('Internal Tim', 'Internal Team')}</option>
                {canSetMgmt && <option value="management_only">{t('Manajemen', 'Management')}</option>}
                {isAdmin && <option value="admin_only">{t('Khusus Admin', 'Admin Only')}</option>}
                <option value="company_shared">{t('Bagikan ke Klien', 'Share with Client')}</option>
              </select>
            </div>
            {newFolderVis === 'company_shared' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {t('Perusahaan Klien', 'Client Company')}
                </label>
                <select
                  value={newFolderCompanyId}
                  onChange={(e) => setNewFolderCompanyId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFolderModalOpen(false)}
                className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                {t('Batal', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={creatingFolder}
                className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 disabled:opacity-50"
              >
                {creatingFolder ? t('Membuat...', 'Creating...') : t('Buat Folder', 'Create Folder')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Admin Password-Verified Encrypted Backup Modal */}
      {backupModalOpen && isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleRunEncryptedBackup}
            className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/15 text-brand-700 dark:text-brand-400">
                  <Archive className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                    {t('Ekspor Backup Terenkripsi', 'Export Encrypted Backup')}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t('Verifikasi kata sandi administrator diperlukan.', 'Administrator password verification required.')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBackupModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {t(
                'Paket backup berisi metadata folder serta seluruh isi berkas yang tetap terenkripsi AES-256-GCM lengkap dengan sidik jari SHA-256. Aktivitas ini dicatat di Audit Log.',
                'The backup package contains folder metadata and all file payloads kept encrypted with AES-256-GCM alongside a SHA-256 manifest. This action is recorded in the Audit Log.'
              )}
            </p>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {t('Kata Sandi Administrator', 'Administrator Password')}
              </label>
              <input
                type="password"
                autoFocus
                required
                value={backupPassword}
                onChange={(e) => setBackupPassword(e.target.value)}
                placeholder="••••••••"
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            {backupError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                {backupError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setBackupModalOpen(false)}
                className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                {t('Batal', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={backupBusy || !backupPassword}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 disabled:opacity-50"
              >
                {backupBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                {backupBusy ? t('Menyiapkan...', 'Preparing...') : t('Unduh Paket Backup', 'Download Backup')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
