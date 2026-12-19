import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';

let mainWindow: BrowserWindow | null = null;

function getBackupMetaPath(): string {
  return path.join(app.getPath('userData'), 'backup-meta.json');
}

function formatDateTimeFolder(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `${yyyy}-${mm}-${dd}_${hh}-${min}-${ss}`;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 1100,
    minHeight: 720,
    title: 'Sri Yoga Transport — Hosur',
    icon: path.join(__dirname, '../dist/logo.png'),
    backgroundColor: '#0d1b38',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Get this laptop's last backup timestamp
ipcMain.handle('backup:get-last', async () => {
  try {
    const metaPath = getBackupMetaPath();
    if (!fs.existsSync(metaPath)) {
      return { lastBackupAt: null, lastFolder: null };
    }
    const raw = fs.readFileSync(metaPath, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      lastBackupAt: parsed.lastBackupAt ?? null,
      lastFolder: parsed.lastFolder ?? null,
    };
  } catch {
    return { lastBackupAt: null, lastFolder: null };
  }
});

// Save all tables as JSON + Excel to Documents\SriYogaBackups\<date_time>\
ipcMain.handle(
  'backup:save',
  async (
    _event,
    payload: {
      tables: Record<string, Record<string, unknown>[]>;
      expectedCounts: Record<string, number>;
    }
  ) => {
    const now = new Date();
    const folderName = formatDateTimeFolder(now);
    const docsDir = app.getPath('documents');
    const backupDir = path.join(docsDir, 'SriYogaBackups', folderName);

    fs.mkdirSync(backupDir, { recursive: true });

    const wb = XLSX.utils.book_new();
    const writtenCounts: Record<string, number> = {};

    for (const [tableName, rows] of Object.entries(payload.tables)) {
      const expected = payload.expectedCounts[tableName] ?? 0;
      if (rows.length !== expected) {
        throw new Error(
          `Row count mismatch for ${tableName}: expected ${expected}, got ${rows.length}`
        );
      }

      // 1. Write JSON file per table
      const jsonPath = path.join(backupDir, `${tableName}.json`);
      fs.writeFileSync(jsonPath, JSON.stringify(rows, null, 2), 'utf-8');

      // Verify JSON on disk
      const readBack = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
      if (!Array.isArray(readBack) || readBack.length !== expected) {
        throw new Error(`Disk verification failed for ${tableName}.json`);
      }
      writtenCounts[tableName] = readBack.length;

      // 2. Add sheet to Excel workbook
      const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{}]);
      const sheetName = tableName.slice(0, 31);
      XLSX.utils.book_append_sheet(wb, ws, sheetName);
    }

    // Write combined JSON manifest
    const manifestPath = path.join(backupDir, 'backup_manifest.json');
    const timestamp = now.toISOString();
    fs.writeFileSync(
      manifestPath,
      JSON.stringify(
        {
          app: 'Sri Yoga Transport',
          createdAt: timestamp,
          counts: writtenCounts,
        },
        null,
        2
      ),
      'utf-8'
    );

    // Write Excel workbook
    const xlsxPath = path.join(backupDir, `SriYogaBackup_${folderName}.xlsx`);
    XLSX.writeFile(wb, xlsxPath);
    if (!fs.existsSync(xlsxPath)) {
      throw new Error('Excel backup file was not created on disk');
    }

    // Save last backup metadata for this laptop
    fs.writeFileSync(
      getBackupMetaPath(),
      JSON.stringify({ lastBackupAt: timestamp, lastFolder: backupDir }, null, 2),
      'utf-8'
    );

    return {
      folderPath: backupDir,
      xlsxPath,
      timestamp,
      counts: writtenCounts,
    };
  }
);

// Pick and read a backup folder for Admin Restore
ipcMain.handle('backup:pick-and-read', async () => {
  const docsDir = app.getPath('documents');
  const defaultDir = path.join(docsDir, 'SriYogaBackups');
  const result = await dialog.showOpenDialog({
    title: 'Select Sri Yoga Backup Folder to Restore',
    defaultPath: fs.existsSync(defaultDir) ? defaultDir : docsDir,
    properties: ['openDirectory'],
  });

  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }

  const folderPath = result.filePaths[0];
  const tableNames = [
    'settings',
    'profiles',
    'parties',
    'vehicles',
    'drivers',
    'loading_advices',
    'commission_bills',
    'payments',
  ];

  const tables: Record<string, Record<string, unknown>[]> = {};
  const counts: Record<string, number> = {};

  for (const name of tableNames) {
    const filePath = path.join(folderPath, `${name}.json`);
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      if (Array.isArray(parsed)) {
        tables[name] = parsed;
        counts[name] = parsed.length;
      }
    }
  }

  return { folderPath, tables, counts };
});

// Print current window in A5 portrait, A4 landscape (2-up side by side), or A4 portrait (2-up top & bottom)
ipcMain.handle(
  'print:a5',
  async (
    _event,
    layout: 'a5' | 'a4-2up' | 'a4-2up-portrait' = 'a4-2up-portrait'
  ) => {
    const win = BrowserWindow.getFocusedWindow() ?? mainWindow;
    if (!win) return { success: false, error: 'No active window' };

    return new Promise((resolve) => {
      win.webContents.print(
        {
          silent: false,
          printBackground: true,
          pageSize: layout === 'a5' ? 'A5' : 'A4',
          landscape: layout === 'a4-2up',
        },
        (success, failureReason) => {
          resolve({ success, error: failureReason || null });
        }
      );
    });
  }
);

// Save exported file (Excel or PDF bytes) with Save Dialog
ipcMain.handle(
  'file:save-bytes',
  async (
    _event,
    payload: { defaultName: string; filters: { name: string; extensions: string[] }[]; bytes: number[] }
  ) => {
    const result = await dialog.showSaveDialog({
      defaultPath: payload.defaultName,
      filters: payload.filters,
    });
    if (result.canceled || !result.filePath) {
      return { saved: false, filePath: null };
    }
    fs.writeFileSync(result.filePath, Buffer.from(payload.bytes));
    return { saved: true, filePath: result.filePath };
  }
);
