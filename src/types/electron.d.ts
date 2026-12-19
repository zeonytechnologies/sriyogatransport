export interface BackupMeta {
  lastBackupAt: string | null;
  lastFolder: string | null;
}

export interface BackupSaveResult {
  folderPath: string;
  xlsxPath: string;
  timestamp: string;
  counts: Record<string, number>;
}

export interface BackupReadResult {
  folderPath: string;
  tables: Record<string, Record<string, unknown>[]>;
  counts: Record<string, number>;
}

export interface ElectronAPI {
  getLastBackup: () => Promise<BackupMeta>;
  saveBackup: (payload: {
    tables: Record<string, Record<string, unknown>[]>;
    expectedCounts: Record<string, number>;
  }) => Promise<BackupSaveResult>;
  pickAndReadBackup: () => Promise<BackupReadResult | null>;
  printA5: (layout?: 'a5' | 'a4-2up' | 'a4-2up-portrait') => Promise<{
    success: boolean;
    error: string | null;
  }>;
  saveBytes: (payload: {
    defaultName: string;
    filters: { name: string; extensions: string[] }[];
    bytes: number[];
  }) => Promise<{ saved: boolean; filePath: string | null }>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
