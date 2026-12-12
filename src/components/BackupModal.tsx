import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import type { PersistedSnapshot } from '../types/placement';
import { validateBackupPayload } from '../utils/placementLogic';

interface BackupModalProps {
  assignedCount: number;
  verifiedCount: number;
  markedCount: number;
  currentSnapshot: PersistedSnapshot;
  onRestoreBackup: (snapshot: PersistedSnapshot) => void;
  onResetAll: () => void;
  onClose: () => void;
}

export function BackupModal({
  assignedCount,
  verifiedCount,
  markedCount,
  currentSnapshot,
  onRestoreBackup,
  onResetAll,
  onClose,
}: BackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleExportJson = () => {
    const payload = {
      app: 'ZeeQue Placement',
      version: 1,
      exportedAt: new Date().toISOString(),
      snapshot: currentSnapshot,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `zeeque-placement-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setRestoreError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const validation = validateBackupPayload(parsed);
      if (!validation.ok) {
        setRestoreError(validation.error);
        return;
      }
      onRestoreBackup(validation.snapshot);
      onClose();
    } catch {
      setRestoreError('Could not parse JSON file. Please select a valid ZeeQue backup.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 id="backup-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
            Workspace Backup
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close backup modal"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Live Snapshot Counts */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-3 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">Assigned</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {assignedCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-3 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">Verified</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {verifiedCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-3 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">Marked</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {markedCount}
              </p>
            </div>
          </div>

          {/* Export & Restore */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleExportJson}
              className="ui-transition w-full flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer shadow-xs"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Export JSON Backup</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Select JSON backup file"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="ui-transition w-full flex items-center justify-center gap-2 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold cursor-pointer"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>Restore Backup</span>
            </button>

            {restoreError && (
              <p
                role="alert"
                className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2"
              >
                {restoreError}
              </p>
            )}
          </div>

          {/* Reset with inline confirmation */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="ui-transition w-full flex items-center justify-center gap-2 h-9 px-3 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset all placement data</span>
              </button>
            ) : (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 p-3 space-y-2.5">
                <div className="flex items-start gap-2 text-xs text-rose-800 dark:text-rose-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    This will clear all assignments, removed divisions, verified schools, and teacher marks back to defaults. You can still Undo right after.
                  </span>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetAll();
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
