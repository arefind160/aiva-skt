export type CloudVisibility =
  | 'internal_all'
  | 'management_only'
  | 'admin_only'
  | 'company_shared';

export interface CloudFolder {
  id: string;
  name: string;
  parentId: string | null;
  visibility: CloudVisibility;
  companyId: string | null;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface CloudFileRecord {
  id: string;
  originalName: string;
  folderId: string | null;
  mimeType: string;
  ext: string;
  sizeBytes: number;
  sha256: string;
  description: string;
  tags: string[];
  starred: boolean;
  visibility: CloudVisibility;
  companyId: string | null;
  encryptedAtRest: boolean;
  uploadedBy: string;
  uploadedByName: string;
  uploadedAt: string;
  updatedAt: string;
  trashedAt: string | null;
  trashedBy: string | null;
}

export interface CloudWorkspaceStats {
  totalFiles: number;
  totalBytes: number;
  trashedCount: number;
  foldersCount: number;
  encryptedFilesCount: number;
  encryptionKeyConfigured: boolean;
  maxUploadBytes: number;
}

export interface CloudItemsResponse {
  folders: CloudFolder[];
  files: CloudFileRecord[];
  stats: CloudWorkspaceStats;
}
