import * as XLSX from 'xlsx';
import { getSupabaseClient } from './supabase';
import type { BackupReadResult, BackupSaveResult } from '../types/electron';

export const BACKUP_TABLES = [
  'settings',
  'profiles',
  'parties',
  'vehicles',
  'drivers',
  'loading_advices',
  'commission_bills',
  'payments',
] as const;

const PAGE_SIZE = 1000;
const LOCAL_BACKUP_KEY = 'sri_yoga_last_backup_at';

export function getBrowserLastBackupAt(): string | null {
  try {
    return localStorage.getItem(LOCAL_BACKUP_KEY);
  } catch {
    return null;
  }
}

function formatDateTimeTag(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}_${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(
    date.getSeconds()
  )}`;
}

function triggerBrowserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function fetchAllRowsPaginated(
  table: string
): Promise<{ rows: Record<string, unknown>[]; exactCount: number }> {
  const supabase = getSupabaseClient();

  const { count, error: countError } = await supabase
    .from(table)
    .select('*', { count: 'exact', head: true });

  if (countError) {
    throw new Error(`Count check failed for ${table}: ${countError.message}`);
  }

  const exactCount = count ?? 0;
  const rows: Record<string, unknown>[] = [];
  let from = 0;

  while (true) {
    const to = from + PAGE_SIZE - 1;
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .range(from, to);

    if (error) {
      throw new Error(`Failed to fetch ${table} (${from}-${to}): ${error.message}`);
    }

    if (!data || data.length === 0) break;
    rows.push(...(data as Record<string, unknown>[]));

    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  if (rows.length !== exactCount) {
    throw new Error(
      `Verification failed for ${table}: expected ${exactCount} rows, fetched ${rows.length}`
    );
  }

  return { rows, exactCount };
}

export async function runFullBackup(
  onProgress?: (message: string) => void
): Promise<BackupSaveResult> {
  const tables: Record<string, Record<string, unknown>[]> = {};
  const expectedCounts: Record<string, number> = {};

  for (const table of BACKUP_TABLES) {
    onProgress?.(`Backing up ${table}...`);
    const { rows, exactCount } = await fetchAllRowsPaginated(table);
    tables[table] = rows;
    expectedCounts[table] = exactCount;
  }

  let result: BackupSaveResult;

  if (window.electronAPI) {
    onProgress?.('Writing JSON & Excel files and verifying row counts...');
    result = await window.electronAPI.saveBackup({ tables, expectedCounts });
  } else {
    // Web / other device fallback: download verified JSON bundle + Excel workbook
    onProgress?.('Preparing verified JSON & Excel download...');
    const now = new Date();
    const tag = formatDateTimeTag(now);
    const timestamp = now.toISOString();

    const wb = XLSX.utils.book_new();
    for (const [tableName, rows] of Object.entries(tables)) {
      const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{}]);
      XLSX.utils.book_append_sheet(wb, ws, tableName.slice(0, 31));
    }
    const xlsxBytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const xlsxName = `SriYogaBackup_${tag}.xlsx`;
    triggerBrowserDownload(
      new Blob([xlsxBytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      xlsxName
    );

    const jsonBundle = {
      app: 'Sri Yoga Transport',
      createdAt: timestamp,
      counts: expectedCounts,
      tables,
    };
    const jsonName = `SriYogaBackup_${tag}.json`;
    triggerBrowserDownload(
      new Blob([JSON.stringify(jsonBundle, null, 2)], {
        type: 'application/json',
      }),
      jsonName
    );

    try {
      localStorage.setItem(LOCAL_BACKUP_KEY, timestamp);
    } catch {
      // ignore storage quota errors
    }

    result = {
      folderPath: `Downloads (${xlsxName} + ${jsonName})`,
      xlsxPath: xlsxName,
      timestamp,
      counts: expectedCounts,
    };
  }

  // Record last_backup_at in Supabase settings if user is admin (best-effort)
  try {
    const supabase = getSupabaseClient();
    await supabase
      .from('settings')
      .update({ last_backup_at: result.timestamp })
      .eq('id', 1);
  } catch {
    // Staff users don't have update permission on settings
  }

  return result;
}

export function parseBackupJsonFile(rawText: string): BackupReadResult {
  const parsed = JSON.parse(rawText);
  if (parsed && typeof parsed === 'object' && parsed.tables) {
    const counts: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed.tables)) {
      if (Array.isArray(v)) counts[k] = v.length;
    }
    return {
      folderPath: 'Uploaded JSON Backup',
      tables: parsed.tables as Record<string, Record<string, unknown>[]>,
      counts,
    };
  }
  throw new Error(
    'Invalid backup JSON file. Expected a SriYogaBackup_*.json file.'
  );
}

export async function restoreFromBackup(
  backup: BackupReadResult,
  onProgress?: (message: string) => void
): Promise<Record<string, number>> {
  const supabase = getSupabaseClient();
  const restoredCounts: Record<string, number> = {};

  const orderedTables = [
    'settings',
    'parties',
    'vehicles',
    'drivers',
    'loading_advices',
    'commission_bills',
    'payments',
  ];

  for (const table of orderedTables) {
    const rows = backup.tables[table];
    if (!rows || rows.length === 0) {
      restoredCounts[table] = 0;
      continue;
    }

    onProgress?.(`Restoring ${table} (${rows.length} rows)...`);

    for (let i = 0; i < rows.length; i += 500) {
      const chunk = rows.slice(i, i + 500);
      const { error } = await supabase
        .from(table)
        .upsert(chunk, { onConflict: 'id' });

      if (error) {
        throw new Error(`Restore failed on ${table}: ${error.message}`);
      }
    }

    restoredCounts[table] = rows.length;
  }

  return restoredCounts;
}
