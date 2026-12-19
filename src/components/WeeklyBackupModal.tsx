import React, { useState } from 'react';
import { HardDriveDownload, RefreshCw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { runFullBackup } from '../lib/backup';
import type { BackupSaveResult } from '../types/electron';

interface WeeklyBackupModalProps {
  lastBackupAt: string | null;
  onBackupComplete: (result: BackupSaveResult) => void;
}

export const WeeklyBackupModal: React.FC<WeeklyBackupModalProps> = ({
  lastBackupAt,
  onBackupComplete,
}) => {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleBackup = async () => {
    setRunning(true);
    setError(null);
    setProgress('Starting full backup...');
    try {
      const result = await runFullBackup((msg) => setProgress(msg));
      onBackupComplete(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Backup failed unexpectedly.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-navy-950/90 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border-2 border-navy-800 overflow-hidden">
        <div className="bg-navy-900 text-white px-6 py-4 flex items-center gap-3">
          <HardDriveDownload className="w-7 h-7 text-amber-300" />
          <div>
            <h2 className="text-xl font-bold">Weekly Backup Required</h2>
            <p className="text-sm text-navy-200">
              Data safety check before opening Sri Yoga Transport
            </p>
          </div>
        </div>

        <div className="p-6 space-y-4 text-slate-800">
          <p className="text-base leading-relaxed">
            {lastBackupAt ? (
              <>
                It has been more than <strong>7 days</strong> since this laptop&apos;s last
                backup (
                <span className="font-semibold">
                  {new Date(lastBackupAt).toLocaleString('en-IN')}
                </span>
                ).
              </>
            ) : (
              <>
                No backup has been saved on this laptop yet. You must take a full
                backup before continuing.
              </>
            )}
          </p>

          <div className="bg-navy-50 border border-navy-200 rounded-lg p-3.5 text-sm text-navy-900">
            All database tables will be downloaded (paginated), verified for exact
            row counts, and saved as <strong>JSON + Excel</strong> in{' '}
            <code className="font-mono bg-white px-1.5 py-0.5 rounded">
              Documents\SriYogaBackups\&lt;date_time&gt;\
            </code>
            .
          </div>

          {progress && running && (
            <div className="flex items-center gap-2 text-navy-800 font-medium text-base">
              <RefreshCw className="w-5 h-5 animate-spin" />
              <span>{progress}</span>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-300 text-red-800 rounded-lg p-3.5 flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
              <div className="text-sm">
                <div className="font-bold">Backup Failed</div>
                <div>{error}</div>
              </div>
            </div>
          )}
        </div>

        <div className="bg-slate-50 px-6 py-4 flex justify-end border-t border-slate-200">
          <button
            type="button"
            disabled={running}
            onClick={handleBackup}
            className="bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white font-bold text-base px-6 py-3 rounded-lg flex items-center gap-2 shadow"
          >
            {error ? (
              <>
                <RefreshCw className="w-5 h-5" />
                Retry Backup Now
              </>
            ) : (
              <>
                <CheckCircle2 className="w-5 h-5" />
                {running ? 'Backing Up...' : 'Backup Now'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
