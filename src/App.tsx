import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Plus } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { SpreadsheetView } from './components/SpreadsheetView';
import { PnLView } from './components/PnLView';
import { InventoryView } from './components/InventoryView';
import { PersonalExpensesView } from './components/PersonalExpensesView';
import { KhataView } from './components/KhataView';
import { QuickEntryModal } from './components/QuickEntryModal';
import { BillScannerModal } from './components/BillScannerModal';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { SavingsView } from './components/SavingsView';
import { SettingsView } from './components/SettingsView';
import { OfflineBanner } from './components/OfflineBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import { VoiceDock, type VoicePhase } from './components/VoiceDock';
import { useStoreData } from './hooks/useStoreData';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  DEFAULT_BACKUP_SETTINGS,
  type AiAction,
  type AppView,
  type BackupSettings,
  type BillScanResult,
  type InventoryItem,
  type KhataParty,
  type SpeechLanguage,
  type StoreState,
  type TransactionRecord,
  type TransactionType,
  type VoiceAssistantMessage,
} from './types/store';
import {
  applyAiActionsToState,
  calculateInventoryValuation,
  calculateMonthlySeries,
  calculatePnLSummary,
  installScannedBillItems,
  isBackupDue,
  recordTransactionWithStockSync,
  todayISO,
} from './utils/finance';
import { generateFullDatabasePdf } from './utils/pdfReport';
import { clearStoredBiometricCredential } from './utils/biometric';

const BACKUP_SETTINGS_KEY = 'sks_backup_settings_v1';

const VIEW_TITLES: Record<AppView, string> = {
  overview: 'Overview',
  spreadsheet: 'Spreadsheets & Ledger',
  pnl: 'Profit & Loss',
  inventory: 'Stock Inventory',
  savings: 'Savings & Bachat',
  personal: 'Personal Expenses',
  khata: 'Khata & Udhar',
  settings: 'Settings & PDF Backup',
};

function loadBackupSettings(): BackupSettings {
  try {
    const raw = window.localStorage.getItem(BACKUP_SETTINGS_KEY);
    if (!raw) {
      return {
        ...DEFAULT_BACKUP_SETTINGS,
        lastBackupAt: new Date().toISOString(),
      };
    }
    const parsed = JSON.parse(raw) as Partial<BackupSettings>;
    return {
      ...DEFAULT_BACKUP_SETTINGS,
      ...parsed,
    };
  } catch {
    return {
      ...DEFAULT_BACKUP_SETTINGS,
      lastBackupAt: new Date().toISOString(),
    };
  }
}


function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function KeshriSyntheticsWorkspace() {
  const {
    state,
    commitState,
    importState,
    eraseAllData,
    storageInfo,
    requestPersist,
  } = useStoreData();
  const isOnline = useOnlineStatus();
  const [activeView, setActiveView] = useState<AppView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualDefaultType, setManualDefaultType] = useState<TransactionType>('sale');
  const [billScannerOpen, setBillScannerOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{
    itemLabel: string;
    description?: string;
    onConfirm: () => void;
  } | null>(null);

  // Backup Settings & Auto PDF Download State
  const [backupSettings, setBackupSettings] = useState<BackupSettings>(() =>
    loadBackupSettings()
  );

  const autoBackupCheckedRef = useRef(false);

  // Voice AI State
  const [languageHint, setLanguageHint] = useState<'auto' | SpeechLanguage>('auto');
  const [speakBackEnabled, setSpeakBackEnabled] = useState(true);
  const [voicePhase, setVoicePhase] = useState<VoicePhase>('idle');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [liveTranscriptPreview, setLiveTranscriptPreview] = useState('');
  const [messages, setMessages] = useState<VoiceAssistantMessage[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [isSpeakingAudio, setIsSpeakingAudio] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const speechRecRef = useRef<{ stop: () => void; abort: () => void } | null>(null);
  const downloadPdfRef = useRef<(() => void) | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const pnl = useMemo(() => calculatePnLSummary(state.transactions), [state.transactions]);
  const monthlySeries = useMemo(
    () => calculateMonthlySeries(state.transactions),
    [state.transactions]
  );
  const inventoryVal = useMemo(
    () => calculateInventoryValuation(state.inventory),
    [state.inventory]
  );
  const receivableTotal = useMemo(
    () =>
      state.khata
        .filter((k) => k.role === 'customer')
        .reduce((sum, k) => sum + k.balance, 0),
    [state.khata]
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  }, []);

  const stopSpeaking = useCallback(() => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current = null;
    }
    setIsSpeakingAudio(false);
  }, []);

  const speakReply = useCallback(
    async (text: string, language: SpeechLanguage) => {
      if (!speakBackEnabled || !text.trim()) return;
      try {
        stopSpeaking();
        setIsSpeakingAudio(true);
        const resp = await fetch('/api/ai/speak', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: text.slice(0, 500), language }),
        });
        if (!resp.ok) {
          setIsSpeakingAudio(false);
          return;
        }
        const data = (await resp.json()) as {
          audioBase64?: string;
          mimeType?: string;
        };
        if (!data.audioBase64) {
          setIsSpeakingAudio(false);
          return;
        }
        const audio = new Audio(
          `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`
        );
        audioElRef.current = audio;
        audio.onended = () => setIsSpeakingAudio(false);
        audio.onerror = () => setIsSpeakingAudio(false);
        await audio.play();
      } catch {
        setIsSpeakingAudio(false);
      }
    },
    [speakBackEnabled, stopSpeaking]
  );

  const buildStoreContext = useCallback(() => {
    const current = stateRef.current;
    const currPnL = calculatePnLSummary(current.transactions);
    return {
      pnl: {
        totalSales: currPnL.totalSales,
        grossProfit: currPnL.grossProfit,
        shopExpenses: currPnL.shopExpenses,
        netProfit: currPnL.netProfit,
        personalExpenses: currPnL.personalExpenses,
        totalSavings: currPnL.totalSavings,
        netGstPayable: currPnL.netGstPayable,
        cashCollected: currPnL.cashCollected,
        upiCollected: currPnL.upiCollected,
        creditSales: currPnL.creditSales,
      },
      inventory: current.inventory.slice(0, 50).map((i) => ({
        name: i.name,
        company: i.company,
        category: i.category,
        quantity: i.quantity,
        unit: i.unit,
        costPrice: i.costPrice,
        sellingPrice: i.sellingPrice,
        reorderLevel: i.reorderLevel,
      })),
      khata: current.khata.slice(0, 30).map((k) => ({
        name: k.name,
        role: k.role,
        balance: k.balance,
      })),
      recentTx: current.transactions.slice(0, 12).map((t) => ({
        d: t.date,
        t: t.type,
        item: t.itemName,
        amt: t.amount,
        party: t.partyName,
        mode: t.paymentMode,
      })),
      sheetTitles: current.sheets.map((s) => s.title),
    };
  }, []);

  const applyAiOutcome = useCallback(
    (
      payload: {
        detectedLanguage?: SpeechLanguage;
        replyText?: string;
        actions?: AiAction[];
      },
      transcriptText: string,
      includeUserMessage: boolean
    ) => {
      const detectedLang = payload.detectedLanguage || 'en';
      const actions = Array.isArray(payload.actions) ? payload.actions : [];
      let appliedSummaries: string[] = [];
      let navTarget: AppView | undefined;
      let shouldDownloadPdf = false;

      if (actions.length > 0) {
        const outcome = applyAiActionsToState(
          stateRef.current,
          actions,
          detectedLang
        );
        appliedSummaries = outcome.summaries;
        navTarget = outcome.targetView;
        shouldDownloadPdf = Boolean(outcome.shouldDownloadPdf);
        commitState(() => outcome.nextState);
        if (navTarget) {
          setActiveView(navTarget);
        }
        if (shouldDownloadPdf) {
          window.setTimeout(() => downloadPdfRef.current?.(), 60);
        }
        if (appliedSummaries.length > 0) {
          showToast(appliedSummaries[0]);
        }
      }

      const replyText = payload.replyText || 'Updated your books.';
      setMessages((prev) => {
        const base = includeUserMessage
          ? [
              ...prev.slice(-17),
              {
                id: `vm-${Date.now().toString(36)}-u`,
                role: 'user' as const,
                text: transcriptText,
                language: detectedLang,
                timestamp: new Date().toISOString(),
              },
            ]
          : prev;
        return [
          ...base,
          {
            id: `vm-${Date.now().toString(36)}-a`,
            role: 'assistant' as const,
            text: replyText,
            language: detectedLang,
            actionsApplied: appliedSummaries,
            timestamp: new Date().toISOString(),
          },
        ];
      });
      setVoicePhase('idle');
      setStatusMessage('');
      void speakReply(replyText, detectedLang);
    },
    [commitState, showToast, speakReply]
  );

  const executeSpokenCommand = useCallback(
    async (transcript: string, explicitLang?: 'auto' | SpeechLanguage) => {
      const clean = transcript.trim();
      if (!clean) {
        setVoicePhase('idle');
        return;
      }

      if (!navigator.onLine) {
        setErrorMessage(
          'You are offline. Voice AI needs internet, but Quick Entry, stock edits, khata, spreadsheets, and PDF backups work offline.'
        );
        setVoicePhase('error');
        return;
      }

      setErrorMessage(null);
      setVoicePhase('thinking');
      setStatusMessage('Understanding command and updating accounts...');

      const userMsg: VoiceAssistantMessage = {
        id: `vm-${Date.now().toString(36)}-u`,
        role: 'user',
        text: clean,
        language: explicitLang && explicitLang !== 'auto' ? explicitLang : 'en',
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev.slice(-18), userMsg]);

      try {
        const resp = await fetch('/api/ai/command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            transcript: clean,
            languageHint: explicitLang || languageHint,
            todayDate: todayISO(),
            storeContext: buildStoreContext(),
          }),
        });

        const payload = (await resp.json()) as {
          error?: string;
          detectedLanguage?: SpeechLanguage;
          replyText?: string;
          actions?: AiAction[];
        };

        if (!resp.ok) {
          throw new Error(payload.error || 'Could not process voice command.');
        }

        applyAiOutcome(payload, clean, false);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Voice command failed. Please retry.';
        setErrorMessage(msg);
        setVoicePhase('error');
        setStatusMessage('');
      }
    },
    [applyAiOutcome, buildStoreContext, languageHint]
  );

  const stopSpeechRecognition = useCallback(() => {
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // Ignore already-stopped recognition errors
      }
      speechRecRef.current = null;
    }
  }, []);

  const stopTracks = useCallback(() => {
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  }, []);

  const handleStartRecording = useCallback(async () => {
    stopSpeaking();
    stopSpeechRecognition();
    setErrorMessage(null);
    setLiveTranscriptPreview('');

    if (!navigator.onLine) {
      setErrorMessage(
        'You are offline. Voice AI needs internet, while manual entries, stock, khata, and PDF backups work offline.'
      );
      setVoicePhase('error');
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMessage(
        'Microphone access is unavailable in this browser. Type your command or tap a quick example.'
      );
      setVoicePhase('error');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, {
          mimeType,
          audioBitsPerSecond: 32000,
        });
      } catch {
        recorder = new MediaRecorder(stream, { mimeType });
      }
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      // Optional live interim transcript preview while speaking (zero lag, graceful fallback)
      try {
        const win = window as unknown as {
          SpeechRecognition?: new () => {
            lang: string;
            continuous: boolean;
            interimResults: boolean;
            onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
            onerror: (() => void) | null;
            start: () => void;
            stop: () => void;
            abort: () => void;
          };
          webkitSpeechRecognition?: new () => {
            lang: string;
            continuous: boolean;
            interimResults: boolean;
            onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
            onerror: (() => void) | null;
            start: () => void;
            stop: () => void;
            abort: () => void;
          };
        };
        const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
        if (SpeechCtor) {
          const rec = new SpeechCtor();
          rec.lang = languageHint === 'hi' ? 'hi-IN' : 'en-IN';
          rec.continuous = true;
          rec.interimResults = true;
          rec.onresult = (ev) => {
            let text = '';
            for (let i = 0; i < ev.results.length; i += 1) {
              text += ev.results[i]?.[0]?.transcript || '';
            }
            if (text.trim()) {
              setLiveTranscriptPreview(text.trim());
            }
          };
          rec.onerror = () => {
            // Silently ignore preview recognition failures; server audio path is authoritative
          };
          rec.start();
          speechRecRef.current = rec;
        }
      } catch {
        // Ignore unsupported SpeechRecognition
      }

      recorder.onstop = async () => {
        stopSpeechRecognition();
        stopTracks();
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        if (blob.size < 400) {
          setVoicePhase('idle');
          return;
        }
        setVoicePhase('thinking');
        setStatusMessage('Understanding speech and updating books...');
        try {
          const audioBase64 = await blobToBase64(blob);
          const resp = await fetch('/api/ai/voice-command', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64,
              mimeType,
              languageHint,
              todayDate: todayISO(),
              storeContext: buildStoreContext(),
            }),
          });
          const data = (await resp.json()) as {
            transcript?: string;
            detectedLanguage?: SpeechLanguage;
            replyText?: string;
            actions?: AiAction[];
            error?: string;
          };
          if (!resp.ok) {
            throw new Error(data.error || 'Could not process voice command.');
          }
          const transcript = (data.transcript || '').trim();
          if (!transcript) {
            setErrorMessage('Did not catch any speech. Please speak clearly and retry.');
            setVoicePhase('idle');
            setStatusMessage('');
            return;
          }
          setLiveTranscriptPreview(transcript);
          applyAiOutcome(data, transcript, true);
        } catch (err) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Voice processing failed.'
          );
          setVoicePhase('error');
          setStatusMessage('');
        }
      };

      recorder.start();
      setVoicePhase('recording');
    } catch {
      stopSpeechRecognition();
      setErrorMessage(
        'Microphone permission denied. Allow mic access, type below, or tap a sample command.'
      );
      setVoicePhase('error');
    }
  }, [
    applyAiOutcome,
    buildStoreContext,
    languageHint,
    stopSpeaking,
    stopSpeechRecognition,
    stopTracks,
  ]);

  const handleStopRecording = useCallback(() => {
    stopSpeechRecognition();
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    } else {
      stopTracks();
      setVoicePhase('idle');
    }
  }, [stopSpeechRecognition, stopTracks]);

  useEffect(() => {
    return () => {
      stopSpeechRecognition();
      stopTracks();
      stopSpeaking();
    };
  }, [stopSpeaking, stopSpeechRecognition, stopTracks]);

  // Persist backup settings
  useEffect(() => {
    try {
      window.localStorage.setItem(BACKUP_SETTINGS_KEY, JSON.stringify(backupSettings));
    } catch {
      // Ignore storage quota errors
    }
  }, [backupSettings]);

  const handleDownloadPdfNow = useCallback(() => {
    const meta = generateFullDatabasePdf(stateRef.current, backupSettings, true);
    setBackupSettings((prev) => ({
      ...prev,
      lastBackupAt: meta.generatedAt,
    }));
    showToast(`Downloaded full PDF (${meta.pageCount} pages)`);
  }, [backupSettings, showToast]);
  downloadPdfRef.current = handleDownloadPdfNow;

  const handleUpdateBackupSettings = useCallback((patch: Partial<BackupSettings>) => {
    setBackupSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  // Auto-download full database PDF when scheduled interval (1w / 4w / 5w) has elapsed
  useEffect(() => {
    if (autoBackupCheckedRef.current) return;
    autoBackupCheckedRef.current = true;
    try {
      const hasSaved = window.localStorage.getItem(BACKUP_SETTINGS_KEY);
      if (!hasSaved) {
        // First visit: record baseline date so user isn't hit with an unsolicited download on frame 1
        setBackupSettings((prev) => ({
          ...prev,
          lastBackupAt: new Date().toISOString(),
        }));
        return;
      }
      if (isBackupDue(backupSettings)) {
        const meta = generateFullDatabasePdf(stateRef.current, backupSettings, true);
        setBackupSettings((prev) => ({
          ...prev,
          lastBackupAt: meta.generatedAt,
        }));
        showToast('Scheduled full-database PDF backup downloaded');
      }
    } catch {
      // Ignore PDF auto-download errors in restricted environments
    }
  }, [backupSettings, showToast]);

  // Manual CRUD Handlers (with MANDATORY automatic stock deduction & Khata sync)
  const handleAddTransaction = (tx: TransactionRecord) => {
    let summary = '';
    commitState((prev) => {
      const outcome = recordTransactionWithStockSync(prev, tx);
      summary = outcome.summary || '';
      return outcome.nextState;
    });
    showToast(summary || `Saved: ${tx.itemName}`);
  };

  const handleInstallBill = (bill: BillScanResult) => {
    let summary = '';
    commitState((prev) => {
      const outcome = installScannedBillItems(prev, bill);
      summary = outcome.summary;
      return outcome.nextState;
    });
    showToast(summary || 'Bill stock installed into inventory');
  };

  const handleDeleteTransaction = (id: string) => {
    commitState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
    showToast('Entry removed');
  };

  const handleDeleteInventoryItem = (id: string) => {
    commitState((prev) => ({
      ...prev,
      inventory: prev.inventory.filter((item) => item.id !== id),
    }));
    showToast('Stock item deleted');
  };

  const handleDeleteKhataParty = (id: string) => {
    commitState((prev) => ({
      ...prev,
      khata: prev.khata.filter((p) => p.id !== id),
    }));
    showToast('Khata account deleted');
  };

  const requestDeleteTransaction = (tx: TransactionRecord) => {
    setPendingDelete({
      itemLabel: tx.itemName,
      description: 'This accounting entry will be permanently removed from your ledger.',
      onConfirm: () => {
        handleDeleteTransaction(tx.id);
        setPendingDelete(null);
      },
    });
  };

  const requestDeleteInventoryItem = (item: InventoryItem) => {
    setPendingDelete({
      itemLabel: item.name,
      description: `This removes ${item.quantity} ${item.unit} from your stock inventory.`,
      onConfirm: () => {
        handleDeleteInventoryItem(item.id);
        setPendingDelete(null);
      },
    });
  };

  const requestDeleteKhataParty = (party: KhataParty) => {
    setPendingDelete({
      itemLabel: party.name,
      description: 'This party account will be removed from your Khata & Udhar register.',
      onConfirm: () => {
        handleDeleteKhataParty(party.id);
        setPendingDelete(null);
      },
    });
  };

  const requestDeleteSheet = (sheet: { id: string; title: string }, onAfter: () => void) => {
    setPendingDelete({
      itemLabel: sheet.title,
      description: 'This custom spreadsheet and all its rows will be deleted.',
      onConfirm: () => {
        handleDeleteSheet(sheet.id);
        onAfter();
        setPendingDelete(null);
      },
    });
  };

  const handleAdjustInventory = (itemId: string, delta: number) => {
    commitState((prev) => ({
      ...prev,
      inventory: prev.inventory.map((i) =>
        i.id === itemId
          ? {
              ...i,
              quantity: Math.max(0, Number((i.quantity + delta).toFixed(2))),
              updatedAt: new Date().toISOString(),
            }
          : i
      ),
    }));
  };

  const handleSetInventoryQuantity = (itemId: string, quantity: number) => {
    const safeQty = Math.max(0, Number.isFinite(quantity) ? Number(quantity.toFixed(2)) : 0);
    commitState((prev) => ({
      ...prev,
      inventory: prev.inventory.map((i) =>
        i.id === itemId
          ? {
              ...i,
              quantity: safeQty,
              updatedAt: new Date().toISOString(),
            }
          : i
      ),
    }));
  };

  const handleAddInventoryItem = (item: InventoryItem) => {
    commitState((prev) => ({
      ...prev,
      inventory: [item, ...prev.inventory],
    }));
    showToast(`Added SKU: ${item.name}`);
  };

  const handleUpdateSheetCell = (
    sheetId: string,
    rowIndex: number,
    column: string,
    value: string
  ) => {
    commitState((prev) => ({
      ...prev,
      sheets: prev.sheets.map((sh) => {
        if (sh.id !== sheetId) return sh;
        const rows = sh.rows.map((r, idx) =>
          idx === rowIndex ? { ...r, [column]: value } : r
        );
        return { ...sh, rows, updatedAt: new Date().toISOString() };
      }),
    }));
  };

  const handleAddSheetRow = (sheetId: string) => {
    commitState((prev) => ({
      ...prev,
      sheets: prev.sheets.map((sh) => {
        if (sh.id !== sheetId) return sh;
        const blank: Record<string, string | number> = {};
        sh.columns.forEach((c) => {
          blank[c] = '';
        });
        return { ...sh, rows: [...sh.rows, blank], updatedAt: new Date().toISOString() };
      }),
    }));
  };

  const handleDeleteSheet = (sheetId: string) => {
    commitState((prev) => ({
      ...prev,
      sheets: prev.sheets.filter((s) => s.id !== sheetId),
    }));
    showToast('Spreadsheet removed');
  };

  const handleSettleKhata = (partyId: string, amountPaid: number) => {
    const target = state.khata.find((k) => k.id === partyId);
    if (!target) return;
    commitState((prev) => ({
      ...prev,
      khata: prev.khata.map((k) =>
        k.id === partyId
          ? {
              ...k,
              balance: Math.max(0, Math.round(k.balance - amountPaid)),
              lastActivityDate: todayISO(),
            }
          : k
      ),
      transactions: [
        {
          id: `tx-${Date.now().toString(36)}`,
          date: todayISO(),
          type: target.role === 'customer' ? 'udhar_payment' : 'purchase',
          category: 'shop_overhead',
          itemName:
            target.role === 'customer'
              ? `Udhar Received — ${target.name}`
              : `Supplier Payment — ${target.name}`,
          quantity: 1,
          unit: 'pcs',
          unitPrice: Math.round(amountPaid),
          gstRate: 0,
          amount: Math.round(amountPaid),
          paymentMode: 'cash',
          partyName: target.name,
          source: 'manual',
          createdAt: new Date().toISOString(),
        },
        ...prev.transactions,
      ],
    }));
    showToast(`Settled ${target.name}`);
  };

  const handleAddKhataParty = (party: KhataParty) => {
    commitState((prev) => ({
      ...prev,
      khata: [party, ...prev.khata],
    }));
    showToast(`Added ${party.name}`);
  };

  const openManualModal = (defaultType: TransactionType = 'sale') => {
    setManualDefaultType(defaultType);
    setManualModalOpen(true);
  };

  return (
    <div className="min-h-screen flex bg-[#faf7f1] text-[#0b0a08]">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        lowStockCount={inventoryVal.lowStockItems.length}
        storageEngine={storageInfo.engine}
        storagePersisted={storageInfo.persisted}
        isOnline={isOnline}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Top Header Bar */}
        <header className="sticky top-0 z-20 h-[64px] bg-[#faf7f1]/95 backdrop-blur-sm border-b border-[#e2d7c3] px-4 sm:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 text-[#4c453b] hover:text-[#0b0a08] rounded-md cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-[13px] min-w-0">
              <span className="text-[#7a7265] whitespace-nowrap hidden sm:inline">
                Keshri Synthetics
              </span>
              <span className="text-[#c5b69d] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-[#0b0a08] truncate">
                {VIEW_TITLES[activeView]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={() => openManualModal('sale')}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0b0a08] text-[#faf7f1] text-[12.5px] font-medium hover:bg-[#5c1220] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Quick Entry</span>
            </button>
          </div>
        </header>

        <OfflineBanner />

        {/* Main Scrollable Content Area (extra bottom padding for persistent VoiceDock) */}
        <main className="flex-1 px-4 sm:px-8 py-6 pb-32 max-w-[1320px] w-full mx-auto">
          {toast && (
            <div
              role="status"
              className="fixed top-20 right-6 z-40 px-4 py-2.5 rounded-lg bg-[#0b0a08] text-[#faf7f1] text-[13px] font-medium shadow-lg no-print"
            >
              {toast}
            </div>
          )}

          {activeView === 'overview' && (
            <OverviewView
              pnl={pnl}
              monthlySeries={monthlySeries}
              inventoryVal={inventoryVal}
              receivableTotal={receivableTotal}
              recentTransactions={state.transactions}
              voicePhase={voicePhase}
              onStartRecording={handleStartRecording}
              onStopRecording={handleStopRecording}
              onRunSpokenCommand={(text, lang) => executeSpokenCommand(text, lang)}
              onNavigate={setActiveView}
              onOpenManualEntry={() => openManualModal('sale')}
              onRequestDeleteTransaction={requestDeleteTransaction}
            />
          )}

          {activeView === 'spreadsheet' && (
            <SpreadsheetView
              transactions={state.transactions}
              sheets={state.sheets}
              onRequestDeleteTransaction={requestDeleteTransaction}
              onUpdateSheetCell={handleUpdateSheetCell}
              onAddSheetRow={handleAddSheetRow}
              onRequestDeleteSheet={requestDeleteSheet}
              onOpenManualEntry={() => openManualModal('sale')}
              onAskVoiceSpreadsheet={() =>
                executeSpokenCommand(
                  'Make a spreadsheet summarizing sales and gross profit by cloth category',
                  'en'
                )
              }
            />
          )}

          {activeView === 'pnl' && (
            <PnLView transactions={state.transactions} inventory={state.inventory} />
          )}

          {activeView === 'inventory' && (
            <InventoryView
              inventory={state.inventory}
              onAdjustQuantity={handleAdjustInventory}
              onSetQuantity={handleSetInventoryQuantity}
              onAddItem={handleAddInventoryItem}
              onRequestDeleteItem={requestDeleteInventoryItem}
              onOpenBillScanner={() => setBillScannerOpen(true)}
            />
          )}

          {activeView === 'savings' && (
            <SavingsView
              transactions={state.transactions}
              pnl={pnl}
              onAddSavings={() => openManualModal('savings')}
              onWithdrawSavings={() => openManualModal('savings_withdrawal')}
              onRequestDeleteTransaction={requestDeleteTransaction}
            />
          )}

          {activeView === 'personal' && (
            <PersonalExpensesView
              transactions={state.transactions}
              onOpenAddPersonal={() => openManualModal('personal_expense')}
              onRequestDeleteTransaction={requestDeleteTransaction}
            />
          )}

          {activeView === 'khata' && (
            <KhataView
              parties={state.khata}
              onSettleBalance={handleSettleKhata}
              onAddParty={handleAddKhataParty}
              onRequestDeleteParty={requestDeleteKhataParty}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              settings={backupSettings}
              state={state}
              storageInfo={storageInfo}
              onUpdateSettings={handleUpdateBackupSettings}
              onDownloadPdfNow={handleDownloadPdfNow}
              onImportState={importState}
              onRequestPersist={requestPersist}
              onEraseAllData={async () => {
                clearStoredBiometricCredential();
                await eraseAllData([BACKUP_SETTINGS_KEY]);
                setMessages([]);
                setErrorMessage(null);
                setStatusMessage('');
                setBackupSettings({
                  ...DEFAULT_BACKUP_SETTINGS,
                  lastBackupAt: new Date().toISOString(),
                });
                showToast('All shop data has been permanently erased from this device.');
              }}
              onNotify={showToast}
              stats={{
                transactions: state.transactions.length,
                inventory: state.inventory.length,
                khata: state.khata.length,
                sheets: state.sheets.length,
              }}
            />
          )}
        </main>
      </div>

      <VoiceDock
        languageHint={languageHint}
        onChangeLanguageHint={setLanguageHint}
        speakBackEnabled={speakBackEnabled}
        onToggleSpeakBack={() => setSpeakBackEnabled((v) => !v)}
        phase={voicePhase}
        statusMessage={statusMessage}
        errorMessage={errorMessage}
        messages={messages}
        onStartRecording={handleStartRecording}
        onStopRecording={handleStopRecording}
        onRunSpokenCommand={(text, lang) => executeSpokenCommand(text, lang)}
        liveTranscriptPreview={liveTranscriptPreview}
        isSpeakingAudio={isSpeakingAudio}
        onStopSpeaking={stopSpeaking}
      />

      <QuickEntryModal
        open={manualModalOpen}
        defaultType={manualDefaultType}
        onClose={() => setManualModalOpen(false)}
        onSubmit={handleAddTransaction}
      />

      <BillScannerModal
        open={billScannerOpen}
        onClose={() => setBillScannerOpen(false)}
        onInstallBill={handleInstallBill}
      />

      <ConfirmDeleteModal
        open={pendingDelete !== null}
        title="Are you sure about it?"
        itemLabel={pendingDelete?.itemLabel || ''}
        description={pendingDelete?.description}
        onConfirm={() => pendingDelete?.onConfirm()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <KeshriSyntheticsWorkspace />
    </ErrorBoundary>
  );
}
