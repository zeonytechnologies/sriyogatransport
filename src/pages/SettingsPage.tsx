import React, { useEffect, useState } from 'react';
import {
  HardDriveDownload,
  RotateCcw,
  Save,
  CheckCircle2,
  AlertCircle,
  Shield,
  Monitor,
  Globe,
  Upload,
} from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase';
import {
  parseBackupJsonFile,
  restoreFromBackup,
  runFullBackup,
} from '../lib/backup';
import type { Profile, Settings, UserRole } from '../types/database';
import type { BackupSaveResult } from '../types/electron';

interface SettingsPageProps {
  role: UserRole;
  settings: Settings | null;
  lastBackupAt: string | null;
  onSettingsUpdated: () => void;
  onBackupDone: (res: BackupSaveResult) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  role,
  settings,
  lastBackupAt,
  onSettingsUpdated,
  onBackupDone,
}) => {
  const [defaultPct, setDefaultPct] = useState(
    String(settings?.default_commission_pct ?? 6)
  );
  const [overdueDays, setOverdueDays] = useState(
    String(settings?.receipt_overdue_days ?? 5)
  );
  const [adviceStart, setAdviceStart] = useState(
    String(settings?.loading_advice_start_no ?? 1924)
  );
  const [billStart, setBillStart] = useState(
    String(settings?.commission_bill_start_no ?? 1867)
  );
  const [profiles, setProfiles] = useState<Profile[]>([]);

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const isDesktop = Boolean(window.electronAPI);

  useEffect(() => {
    if (settings) {
      setDefaultPct(String(settings.default_commission_pct));
      setOverdueDays(String(settings.receipt_overdue_days));
      setAdviceStart(String(settings.loading_advice_start_no));
      setBillStart(String(settings.commission_bill_start_no));
    }
  }, [settings]);

  const loadProfiles = async () => {
    const supabase = getSupabaseClient();
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at');
    if (data) setProfiles(data as Profile[]);
  };

  useEffect(() => {
    loadProfiles();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (role !== 'admin') return;
    setStatusMsg(null);
    setErrorMsg(null);
    setBusy(true);
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from('settings')
        .update({
          default_commission_pct: parseFloat(defaultPct) || 6,
          receipt_overdue_days: parseInt(overdueDays, 10) || 5,
        })
        .eq('id', 1);
      if (error) throw error;

      const advNum = parseInt(adviceStart, 10);
      const billNum = parseInt(billStart, 10);
      if (
        advNum !== settings?.loading_advice_start_no ||
        billNum !== settings?.commission_bill_start_no
      ) {
        const { error: seqErr } = await supabase.rpc(
          'configure_sequence_starts',
          {
            p_advice_start: advNum,
            p_bill_start: billNum,
          }
        );
        if (seqErr) throw seqErr;
      }

      setStatusMsg('Settings & sequence numbers updated!');
      onSettingsUpdated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setBusy(false);
    }
  };

  const handleManualBackup = async () => {
    setStatusMsg(null);
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await runFullBackup((m) => setStatusMsg(m));
      onBackupDone(res);
      setStatusMsg(`Backup verified & saved to ${res.folderPath}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Backup failed');
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async () => {
    if (role !== 'admin') return;

    if (!window.electronAPI) {
      // Web / other device: open file picker for SriYogaBackup_*.json
      fileInputRef.current?.click();
      return;
    }

    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const picked = await window.electronAPI.pickAndReadBackup();
      if (!picked) return;

      const summary = Object.entries(picked.counts)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ');
      const ok = window.confirm(
        `Restore backup from:\n${picked.folderPath}\n\nRow counts: ${summary}\n\nThis will upsert all records into Supabase. Continue?`
      );
      if (!ok) return;

      setBusy(true);
      await restoreFromBackup(picked, (m) => setStatusMsg(m));
      setStatusMsg('Database restored successfully from backup!');
      onSettingsUpdated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Restore failed');
    } finally {
      setBusy(false);
    }
  };

  const handleBrowserRestoreFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || role !== 'admin') return;

    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const text = await file.text();
      const parsed = parseBackupJsonFile(text);
      const summary = Object.entries(parsed.counts)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ');
      const ok = window.confirm(
        `Restore backup from "${file.name}"?\n\nRow counts: ${summary}\n\nThis will upsert all records into Supabase. Continue?`
      );
      if (!ok) return;

      setBusy(true);
      await restoreFromBackup(parsed, (m) => setStatusMsg(m));
      setStatusMsg(`Database restored successfully from ${file.name}!`);
      onSettingsUpdated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Restore failed');
    } finally {
      setBusy(false);
    }
  };

  const toggleUserRole = async (p: Profile) => {
    if (role !== 'admin') return;
    const nextRole = p.role === 'admin' ? 'staff' : 'admin';
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from('profiles')
      .update({ role: nextRole })
      .eq('id', p.id);
    if (error) setErrorMsg(error.message);
    else loadProfiles();
  };

  return (
    <div className="space-y-6">

      {statusMsg && (
        <div className="bg-emerald-50 border-2 border-emerald-500 text-emerald-900 px-5 py-3 rounded-xl font-bold flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="bg-red-50 border-2 border-red-500 text-red-900 px-5 py-3 rounded-xl font-bold flex items-center gap-2">
          <AlertCircle className="w-5 h-5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Backup & Restore */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-navy-900">
            Backup &amp; Restore
          </h2>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-navy-50 text-navy-900 border border-navy-200">
            {isDesktop ? (
              <>
                <Monitor className="w-3.5 h-3.5" />
                Windows Desktop App (Auto-saves to Documents\SriYogaBackups)
              </>
            ) : (
              <>
                <Globe className="w-3.5 h-3.5" />
                Web Browser Mode (Downloads JSON + Excel to Downloads)
              </>
            )}
          </span>
        </div>

        <p className="text-base text-slate-600">
          Last backup on this device:{' '}
          <strong>
            {lastBackupAt
              ? new Date(lastBackupAt).toLocaleString('en-IN')
              : 'Never'}
          </strong>
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleBrowserRestoreFile}
          className="hidden"
        />

        <div className="flex flex-wrap gap-4">
          <button
            type="button"
            disabled={busy}
            onClick={handleManualBackup}
            className="bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white font-bold px-6 py-3 rounded-lg flex items-center gap-2 text-base shadow-sm"
          >
            <HardDriveDownload className="w-5 h-5" />
            Backup Now (JSON + Excel)
          </button>

          {role === 'admin' && (
            <button
              type="button"
              disabled={busy}
              onClick={handleRestore}
              className="bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-bold px-6 py-3 rounded-lg flex items-center gap-2 text-base shadow-sm"
            >
              {isDesktop ? (
                <RotateCcw className="w-5 h-5" />
              ) : (
                <Upload className="w-5 h-5" />
              )}
              {isDesktop
                ? 'Admin Restore from Folder'
                : 'Admin Restore from JSON File'}
            </button>
          )}
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm text-slate-700 space-y-1.5">
          <div className="font-bold text-navy-950">
            Desktop App &amp; Multi-Device Setup Guide (Admin)
          </div>
          <div>
            1. <strong>On Windows Desktop App:</strong> Backups save
            automatically to{' '}
            <code className="bg-white px-1.5 py-0.5 rounded border">
              Documents\SriYogaBackups\&lt;date_time&gt;\
            </code>{' '}
            (both JSON and Excel).
          </div>
          <div>
            2. <strong>On Other Laptops / Web Browser:</strong> Clicking{' '}
            <strong>Backup Now</strong> downloads{' '}
            <code className="bg-white px-1.5 py-0.5 rounded border">
              SriYogaBackup_&lt;date_time&gt;.xlsx
            </code>{' '}
            and{' '}
            <code className="bg-white px-1.5 py-0.5 rounded border">
              SriYogaBackup_&lt;date_time&gt;.json
            </code>{' '}
            to your Downloads folder.
          </div>
          <div>
            3. <strong>Install Desktop App on a New PC:</strong> Run{' '}
            <code className="bg-white px-1.5 py-0.5 rounded border">
              Sri Yoga Transport Setup 1.0.0.exe
            </code>{' '}
            (built via <code className="bg-white px-1 py-0.5 rounded border">npm run build</code>{' '}
            into <code className="bg-white px-1 py-0.5 rounded border">release\</code>).
          </div>
        </div>
      </div>

      {/* Sequences & Defaults (Admin Only) */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4"
      >
        <h2 className="text-xl font-bold text-navy-900">
          Sequence Numbers &amp; Defaults{' '}
          {role !== 'admin' && (
            <span className="text-sm font-normal text-slate-500">
              (Admin only)
            </span>
          )}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Default Commission %
            </label>
            <input
              type="number"
              step="0.01"
              disabled={role !== 'admin'}
              value={defaultPct}
              onChange={(e) => setDefaultPct(e.target.value)}
              className="w-full border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Receipt Overdue Days
            </label>
            <input
              type="number"
              disabled={role !== 'admin'}
              value={overdueDays}
              onChange={(e) => setOverdueDays(e.target.value)}
              className="w-full border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Loading Advice Start No
            </label>
            <input
              type="number"
              disabled={role !== 'admin'}
              value={adviceStart}
              onChange={(e) => setAdviceStart(e.target.value)}
              className="w-full border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Commission Bill Start No
            </label>
            <input
              type="number"
              disabled={role !== 'admin'}
              value={billStart}
              onChange={(e) => setBillStart(e.target.value)}
              className="w-full border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
            />
          </div>
        </div>
        {role === 'admin' && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="bg-navy-900 hover:bg-navy-800 text-white font-bold px-6 py-2.5 rounded-lg flex items-center gap-2 text-base"
            >
              <Save className="w-5 h-5" />
              Save Settings
            </button>
          </div>
        )}
      </form>

      {/* Users */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="bg-navy-50 text-navy-950 border-b border-navy-200 px-5 py-3 font-bold text-lg flex items-center gap-2">
          <Shield className="w-5 h-5" />
          User Accounts
        </div>
        <table className="w-full text-left text-base">
          <thead className="bg-slate-100 text-navy-900 text-sm uppercase">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              {role === 'admin' && <th className="px-4 py-3 text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {profiles.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-semibold">{p.full_name || '-'}</td>
                <td className="px-4 py-3">{p.email}</td>
                <td className="px-4 py-3 uppercase font-bold text-navy-900">
                  {p.role}
                </td>
                {role === 'admin' && (
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => toggleUserRole(p)}
                      className="border border-navy-800 text-navy-900 hover:bg-navy-50 px-3 py-1 rounded text-sm font-bold"
                    >
                      Make {p.role === 'admin' ? 'Staff' : 'Admin'}
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
