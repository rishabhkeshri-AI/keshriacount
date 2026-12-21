import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Download,
  FileDown,
  Fingerprint,
  HardDrive,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { BackupSettings, StoreState } from '../types/store';
import { getNextBackupDate } from '../utils/finance';
import {
  downloadJsonBackup,
  formatStorageBytes,
  parseJsonBackupPayload,
  type StorageInfo,
} from '../utils/localDb';
import { verifyWithFingerprint } from '../utils/biometric';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  settings: BackupSettings;
  state: StoreState;
  storageInfo: StorageInfo;
  onUpdateSettings: (patch: Partial<BackupSettings>) => void;
  onDownloadPdfNow: () => void;
  onImportState: (nextState: StoreState) => void;
  onRequestPersist: () => Promise<boolean>;
  onEraseAllData: () => Promise<void>;
  onNotify: (msg: string) => void;
  stats: {
    transactions: number;
    inventory: number;
    khata: number;
    sheets: number;
  };
}

const INTERVAL_OPTIONS: Array<{
  value: BackupSettings['intervalWeeks'];
  label: string;
  hint: string;
}> = [
  { value: 1, label: '1 Week', hint: 'Every 7 days' },
  { value: 4, label: '4 Weeks (1 Month)', hint: 'Recommended monthly archive' },
  { value: 5, label: '5 Weeks', hint: 'Every 35 days' },
  { value: 0, label: 'Off', hint: 'Manual PDF download only' },
];

export function SettingsView({
  settings,
  state,
  storageInfo,
  onUpdateSettings,
  onDownloadPdfNow,
  onImportState,
  onRequestPersist,
  onEraseAllData,
  onNotify,
  stats,
}: SettingsViewProps) {
  const [downloadedNotice, setDownloadedNotice] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [requestingPersist, setRequestingPersist] = useState(false);
  const [isErasing, setIsErasing] = useState(false);
  const [checkingBiometric, setCheckingBiometric] = useState(false);
  const [confirmStep, setConfirmStep] = useState<0 | 1 | 2>(0);
  const [eraseNotice, setEraseNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (confirmStep === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isErasing) {
        setConfirmStep(0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmStep, isErasing]);

  const nextBackup = getNextBackupDate(settings);

  const handleDownload = () => {
    onDownloadPdfNow();
    setDownloadedNotice(true);
    setTimeout(() => setDownloadedNotice(false), 3000);
  };

  const handleExportJson = () => {
    const filename = downloadJsonBackup(state);
    onNotify(`Saved on-phone backup: ${filename}`);
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const restored = parseJsonBackupPayload(text);
      onImportState(restored);
      onNotify(
        `Restored ${restored.transactions.length} entries & ${restored.inventory.length} stock SKUs`
      );
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Could not read backup file.'
      );
    }
  };

  const handleProtectStorage = async () => {
    setRequestingPersist(true);
    try {
      const granted = await onRequestPersist();
      onNotify(
        granted
          ? 'Device storage is now protected from auto-cleanup'
          : 'Browser keeps data locally; install the app for stronger protection'
      );
    } finally {
      setRequestingPersist(false);
    }
  };

  const executeErase = async () => {
    setIsErasing(true);
    setEraseNotice(null);
    try {
      await onEraseAllData();
      setConfirmStep(0);
    } finally {
      setIsErasing(false);
    }
  };

  const handleEraseClick = async () => {
    setEraseNotice(null);
    setCheckingBiometric(true);
    try {
      const result = await verifyWithFingerprint(
        'Erase all Shree Keshri Synthetics data'
      );
      if (result === 'verified') {
        await executeErase();
      } else if (result === 'cancelled') {
        setEraseNotice('Fingerprint verification cancelled. Your data is safe.');
        onNotify('Fingerprint cancelled — no data was erased.');
      } else {
        // Biometrics not available on this device/browser: require 2 confirmations
        setConfirmStep(1);
      }
    } finally {
      setCheckingBiometric(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl text-[#0b0a08]">
          Settings, <span className="italic text-[#5c1220]">On-Phone Storage</span> &amp; PDF Backup
        </h2>
        <p className="mt-1 text-sm text-[#7a7265]">
          All shop records stay directly on this device with no external database. Export JSON or watermarked PDF backups anytime.
        </p>
      </div>

      {/* On-Device Storage & Android Install Card */}
      <div className="rounded-xl border border-[#e2d7c3] bg-[#faf7f1] p-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#5c1220]/10 text-[#5c1220]">
                <HardDrive className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#0b0a08]">
                  On-Phone Database ({storageInfo.engine})
                </h3>
                <p className="text-xs text-[#7a7265]">
                  Stored directly inside this phone. Works offline for entries, stock, khata, spreadsheets, and P&amp;L reports.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 rounded-xl border border-[#e2d7c3] bg-[#f2eadc]/40 p-3.5 text-xs">
              <div>
                <p className="text-[11px] text-[#7a7265]">Mode</p>
                <p className="mt-0.5 font-mono font-medium text-[#0b0a08]">Local Only</p>
              </div>
              <div>
                <p className="text-[11px] text-[#7a7265]">Used Space</p>
                <p className="mt-0.5 font-mono font-medium text-[#0b0a08]">
                  {formatStorageBytes(storageInfo.usageBytes)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#7a7265]">Protection</p>
                <p className="mt-0.5 font-mono font-medium text-[#5c1220]">
                  {storageInfo.persisted ? 'Protected' : 'Standard'}
                </p>
              </div>
            </div>

            {!storageInfo.persisted && (
              <button
                type="button"
                onClick={() => {
                  void handleProtectStorage();
                }}
                disabled={requestingPersist}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#d6c7ac] bg-white px-3.5 py-2 text-xs font-medium text-[#0b0a08] hover:border-[#5c1220] transition-colors cursor-pointer disabled:opacity-60"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#5c1220]" />
                {requestingPersist
                  ? 'Requesting protection...'
                  : 'Protect Phone Storage from Cleanup'}
              </button>
            )}
          </div>

          <div className="flex flex-col justify-between space-y-4">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#5c1220] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#5c1220] hover:bg-[#5c1220]/5 transition-colors cursor-pointer"
              >
                <Download className="h-4 w-4" />
                Save JSON Backup
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#d6c7ac] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0b0a08] hover:border-[#9a7b3f] transition-colors cursor-pointer"
              >
                <Upload className="h-4 w-4 text-[#5c1220]" />
                Restore Backup File
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  void handleImportFile(e);
                }}
              />
            </div>

            {importError && (
              <p className="text-xs text-[#9c1d18]">{importError}</p>
            )}

            <PWAInstallButton variant="settings" />
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Auto PDF Backup Schedule */}
        <div className="rounded-xl border border-[#e2d7c3] bg-[#faf7f1] p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#5c1220]/10 text-[#5c1220]">
              <CalendarClock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#0b0a08]">
                Automatic Database PDF Schedule
              </h3>
              <p className="text-xs text-[#7a7265]">
                Choose how often the full database PDF automatically downloads to this desktop or phone.
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {INTERVAL_OPTIONS.map((opt) => {
              const active = settings.intervalWeeks === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      intervalWeeks: opt.value,
                      autoDownloadEnabled: opt.value > 0,
                    })
                  }
                  className={`flex flex-col items-start rounded-xl border px-3.5 py-3 text-left transition cursor-pointer ${
                    active
                      ? 'border-[#5c1220] bg-[#5c1220] text-[#faf7f1]'
                      : 'border-[#e2d7c3] bg-[#f2eadc]/35 text-[#0b0a08] hover:border-[#5c1220]/60'
                  }`}
                >
                  <span className="text-sm font-semibold">{opt.label}</span>
                  <span
                    className={`mt-0.5 text-[11px] ${
                      active ? 'text-[#f2eadc]/85' : 'text-[#7a7265]'
                    }`}
                  >
                    {opt.hint}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-[#e2d7c3] pt-4">
            <label
              htmlFor="auto-pdf-toggle"
              className="text-xs font-medium text-[#0b0a08]"
            >
              Automatically download PDF when schedule is due
            </label>
            <input
              id="auto-pdf-toggle"
              type="checkbox"
              checked={settings.autoDownloadEnabled && settings.intervalWeeks > 0}
              disabled={settings.intervalWeeks === 0}
              onChange={(e) =>
                onUpdateSettings({ autoDownloadEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-[#5c1220]"
            />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#e2d7c3] bg-[#f2eadc]/40 p-3.5 text-xs">
            <div>
              <p className="text-[11px] text-[#7a7265]">Last PDF Backup</p>
              <p className="mt-0.5 font-mono font-medium text-[#0b0a08]">
                {settings.lastBackupAt
                  ? new Date(settings.lastBackupAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Not yet downloaded'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#7a7265]">Next Auto Download</p>
              <p className="mt-0.5 font-mono font-medium text-[#5c1220]">
                {settings.autoDownloadEnabled && nextBackup
                  ? nextBackup
                  : 'Manual only'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownload}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#5c1220] px-4 py-2.5 text-sm font-medium text-[#faf7f1] hover:bg-[#470d18] cursor-pointer"
          >
            {downloadedNotice ? (
              <>
                <Check className="h-4 w-4" />
                Watermarked Full Database PDF Downloaded
              </>
            ) : (
              <>
                <FileDown className="h-4 w-4" />
                Download Full Database PDF Now
              </>
            )}
          </button>
        </div>

        {/* Store Identity & Watermark */}
        <div className="flex flex-col justify-between rounded-xl border border-[#e2d7c3] bg-[#faf7f1] p-6">
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#9a7b3f]/15 text-[#9a7b3f]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#0b0a08]">
                  Store Identity &amp; PDF Watermark
                </h3>
                <p className="text-xs text-[#7a7265]">
                  Stamped diagonally across every page of the exported database PDF.
                </p>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[#4c453b]">Store Name</label>
              <input
                type="text"
                value={settings.storeName}
                onChange={(e) => onUpdateSettings({ storeName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#e2d7c3] bg-white px-3 py-2 text-sm text-[#0b0a08] focus:border-[#5c1220] focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#4c453b]">
                PDF Watermark Text
              </label>
              <input
                type="text"
                value={settings.watermarkText}
                onChange={(e) =>
                  onUpdateSettings({ watermarkText: e.target.value.toUpperCase() })
                }
                className="mt-1 w-full rounded-lg border border-[#e2d7c3] bg-white px-3 py-2 font-mono text-xs uppercase tracking-wider text-[#5c1220] focus:border-[#5c1220] focus:outline-none"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-[#4c453b]">Phone</label>
                <input
                  type="text"
                  value={settings.storePhone}
                  onChange={(e) => onUpdateSettings({ storePhone: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#e2d7c3] bg-white px-3 py-2 font-mono text-xs text-[#0b0a08] focus:border-[#5c1220] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[#4c453b]">Address</label>
                <input
                  type="text"
                  value={settings.storeAddress}
                  onChange={(e) => onUpdateSettings({ storeAddress: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#e2d7c3] bg-white px-3 py-2 text-xs text-[#0b0a08] focus:border-[#5c1220] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-[#e2d7c3] bg-[#f2eadc]/40 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0b0a08]">
              <Download className="h-3.5 w-3.5 text-[#5c1220]" />
              Included in every full database PDF
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 font-mono text-[11px] text-[#4c453b] sm:grid-cols-4">
              <div className="whitespace-nowrap">{stats.transactions} Entries</div>
              <div className="whitespace-nowrap">{stats.inventory} Stock SKUs</div>
              <div className="whitespace-nowrap">{stats.khata} Khata</div>
              <div className="whitespace-nowrap">{stats.sheets} Sheets</div>
            </div>
          </div>
        </div>
      </div>

      {/* Danger Zone: Erase All On-Device Data */}
      <div className="rounded-xl border border-[#9c1d18]/35 bg-[#faf7f1] p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#9c1d18]/10 text-[#9c1d18]">
              <Trash2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#9c1d18]">
                Erase All Data
              </h3>
              <p className="mt-0.5 text-xs text-[#7a7265]">
                Permanently deletes all entries, stock items, khata accounts, spreadsheets, voice history, and saved settings from this device. Asks for fingerprint permission first (or asks twice if fingerprint is unavailable).
              </p>
              {eraseNotice && (
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#5c1220]">
                  <Fingerprint className="h-3.5 w-3.5" />
                  {eraseNotice}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              void handleEraseClick();
            }}
            disabled={checkingBiometric || isErasing}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-[#9c1d18] bg-[#9c1d18] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#7d1511] transition-colors cursor-pointer disabled:opacity-60"
          >
            <Trash2 className="h-4 w-4" />
            {checkingBiometric
              ? 'Checking fingerprint...'
              : isErasing
                ? 'Erasing...'
                : 'Erase All Data'}
          </button>
        </div>
      </div>

      {/* 2-Step Fallback Confirmation Modal (when fingerprint is unavailable) */}
      {confirmStep > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="erase-confirm-title"
          onClick={() => {
            if (!isErasing) setConfirmStep(0);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#e2d7c3] bg-[#faf7f1] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#9c1d18]/10 text-[#9c1d18]">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9c1d18]">
                    Confirmation {confirmStep} of 2
                  </p>
                  <h3
                    id="erase-confirm-title"
                    className="font-display text-xl text-[#0b0a08]"
                  >
                    {confirmStep === 1
                      ? 'Erase all shop data?'
                      : 'Are you absolutely sure?'}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close confirmation dialog"
                onClick={() => setConfirmStep(0)}
                disabled={isErasing}
                className="rounded-lg p-1.5 text-[#7a7265] hover:bg-[#e2d7c3]/40 hover:text-[#0b0a08] cursor-pointer disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {confirmStep === 1 ? (
              <div className="mt-4 space-y-3 text-sm text-[#4c453b]">
                <p>
                  Fingerprint verification is not available on this device or browser, so please confirm twice before deleting.
                </p>
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#e2d7c3] bg-[#f2eadc]/50 p-3 font-mono text-xs text-[#0b0a08]">
                  <div>{stats.transactions} Entries</div>
                  <div>{stats.inventory} Stock SKUs</div>
                  <div>{stats.khata} Khata Parties</div>
                  <div>{stats.sheets} Spreadsheets</div>
                </div>
                <p className="text-xs text-[#7a7265]">
                  Tip: Save a JSON or PDF backup first if you may want these records later.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5 text-sm text-[#4c453b]">
                <p className="font-medium text-[#9c1d18]">
                  Final warning: this cannot be undone.
                </p>
                <p>
                  Tapping &ldquo;Yes, Erase Everything&rdquo; will permanently delete all records stored on this device and clear your voice history and settings.
                </p>
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirmStep(0)}
                disabled={isErasing}
                className="rounded-lg border border-[#d6c7ac] bg-white px-4 py-2.5 text-sm font-medium text-[#0b0a08] hover:border-[#5c1220] transition-colors cursor-pointer disabled:opacity-60"
              >
                Cancel (Keep Data)
              </button>

              {confirmStep === 1 ? (
                <button
                  type="button"
                  onClick={() => setConfirmStep(2)}
                  className="rounded-lg bg-[#9c1d18] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#7d1511] transition-colors cursor-pointer"
                >
                  Continue to Final Confirm
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    void executeErase();
                  }}
                  disabled={isErasing}
                  className="rounded-lg bg-[#9c1d18] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#7d1511] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isErasing ? 'Erasing...' : 'Yes, Erase Everything'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
