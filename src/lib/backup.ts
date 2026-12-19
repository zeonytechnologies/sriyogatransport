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
  if (!window.electronAPI) {
    throw new Error('Desktop backup API is only available inside the Electron app.');
  }

  const tables: Record<string, Record<string, unknown>[]> = {};
  const expectedCounts: Record<string, number> = {};

  for (const table of BACKUP_TABLES) {
    onProgress?.(`Backing up ${table}...`);
    const { rows, exactCount } = await fetchAllRowsPaginated(table);
    tables[table] = rows;
    expectedCounts[table] = exactCount;
  }

  onProgress?.('Writing JSON & Excel files and verifying row counts...');
  const result = await window.electronAPI.saveBackup({ tables, expectedCounts });

  // Also record last_backup_at in Supabase settings if user is admin (best-effort)
  try {
    const supabase = getSupabaseClient();
    await supabase
      .from('settings')
      .update({ last_backup_at: result.timestamp })
      .eq('id', 1);
  } catch {
    // Staff users don't have update permission on settings; laptop local backup-meta.json is authoritative
  }

  return result;
}

export async function restoreFromBackup(
  backup: BackupReadResult,
  onProgress?: (message: string) => void
): Promise<Record<string, number>> {
  const supabase = getSupabaseClient();
  const restoredCounts: Record<string, number> = {};

  // Restore in dependency order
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

    // Upsert in chunks of 500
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
