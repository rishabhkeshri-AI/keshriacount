import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Mic,
  Send,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { SpeechLanguage, VoiceAssistantMessage } from '../types/store';

export type VoicePhase =
  | 'idle'
  | 'recording'
  | 'transcribing'
  | 'thinking'
  | 'error';

interface VoiceDockProps {
  languageHint: 'auto' | SpeechLanguage;
  onChangeLanguageHint: (lang: 'auto' | SpeechLanguage) => void;
  speakBackEnabled: boolean;
  onToggleSpeakBack: () => void;
  phase: VoicePhase;
  statusMessage: string;
  errorMessage: string | null;
  messages: VoiceAssistantMessage[];
  onStartRecording: () => void;
  onStopRecording: () => void;
  onRunSpokenCommand: (transcript: string, lang?: 'auto' | SpeechLanguage) => void;
  liveTranscriptPreview: string;
  isSpeakingAudio: boolean;
  onStopSpeaking: () => void;
}

const SAMPLE_VOICE_COMMANDS: Array<{ label: string; text: string; lang: 'hi' | 'en' }> = [
  {
    label: 'Hindi sale',
    text: 'Aaj 2 Banarasi Silk Saree 5300 rupaye mein UPI se biki',
    lang: 'hi',
  },
  {
    label: 'Personal expense',
    text: 'Ghar ke ration ka 1800 rupaye cash kharch likh do',
    lang: 'hi',
  },
  {
    label: 'Make spreadsheet',
    text: 'Make a spreadsheet of low stock cloth items with reorder cost',
    lang: 'en',
  },
  {
    label: 'P&L summary',
    text: 'Show my profit and loss graph and tell me net profit',
    lang: 'en',
  },
];

export function VoiceDock({
  languageHint,
  onChangeLanguageHint,
  speakBackEnabled,
  onToggleSpeakBack,
  phase,
  statusMessage,
  errorMessage,
  messages,
  onStartRecording,
  onStopRecording,
  onRunSpokenCommand,
  liveTranscriptPreview,
  isSpeakingAudio,
  onStopSpeaking,
}: VoiceDockProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [typedCommand, setTypedCommand] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (phase !== 'recording') {
      setElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (messages.length > 0 && drawerOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, drawerOpen]);

  const busy = phase === 'transcribing' || phase === 'thinking';
  const latestAssistant = [...messages].reverse().find((m) => m.role === 'assistant');

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = typedCommand.trim();
    if (!cleaned || busy || phase === 'recording') return;
    setTypedCommand('');
    onRunSpokenCommand(cleaned, languageHint);
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 lg:left-[256px] z-30 no-print">
      {/* Expandable Voice Conversation History */}
      {drawerOpen && (
        <div className="mx-3 sm:mx-6 mb-2 rounded-xl bg-[#faf7f1] border border-[#d6c7ac] shadow-lg overflow-hidden max-h-[340px] flex flex-col">
          <div className="flex items-center justify-between px-4 py-2.5 bg-[#f2eadc] border-b border-[#e2d7c3]">
            <span className="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#4c453b]">
              Voice Log · Hindi & English
            </span>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="text-[12px] font-medium text-[#5c1220] hover:underline cursor-pointer"
            >
              Collapse
            </button>
          </div>
          <div className="p-4 space-y-3 overflow-y-auto flex-1">
            {messages.length === 0 ? (
              <p className="text-[13px] text-[#7a7265]">
                Tap the microphone button below and speak in Hindi or English to record sales, create spreadsheets, check profit & loss, or update cloth inventory.
              </p>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-[13.5px] leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#5c1220] text-[#faf7f1]'
                        : 'bg-[#f2eadc] text-[#0b0a08] border border-[#e2d7c3]'
                    }`}
                  >
                    <p>{msg.text}</p>
                    {msg.actionsApplied && msg.actionsApplied.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-[#d6c7ac] space-y-1">
                        {msg.actionsApplied.map((summary, idx) => (
                          <div
                            key={`${msg.id}-act-${idx}`}
                            className="flex items-center gap-1.5 text-[11.5px] font-mono-num text-[#4c453b]"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#5c1220] shrink-0" />
                            <span>{summary}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
            <div ref={endRef} />
          </div>
          {/* Quick one-tap voice examples inside drawer */}
          <div className="px-4 py-2.5 border-t border-[#e2d7c3] bg-[#f5efe3] flex items-center gap-2 overflow-x-auto">
            <span className="text-[11px] font-mono-num text-[#7a7265] whitespace-nowrap shrink-0">
              Try saying:
            </span>
            {SAMPLE_VOICE_COMMANDS.map((cmd) => (
              <button
                key={cmd.label}
                type="button"
                disabled={busy || phase === 'recording'}
                onClick={() => onRunSpokenCommand(cmd.text, cmd.lang)}
                className="px-2.5 py-1 text-[11.5px] rounded-md bg-[#faf7f1] border border-[#d6c7ac] text-[#4c453b] hover:border-[#5c1220] hover:text-[#0b0a08] whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
              >
                {cmd.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Persistent Hands-Free Voice & Typed Command Control Bar */}
      <div className="bg-[#faf7f1]/95 backdrop-blur-md border-t border-[#d6c7ac] px-3 sm:px-6 py-2.5">
        <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {/* Left: Primary Voice Talk Button + Hand-Typed Command Input */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {phase === 'recording' ? (
              <button
                type="button"
                onClick={onStopRecording}
                aria-label="Stop listening and process speech"
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#991b1b] text-[#faf7f1] font-medium text-[13px] hover:bg-[#7f1d1d] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Square className="w-4 h-4 fill-current" />
                <span className="font-mono-num">Stop · {formatTimer(elapsedSec)}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={onStartRecording}
                aria-label="Talk to AI in Hindi or English"
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#5c1220] text-[#faf7f1] font-medium text-[13px] hover:bg-[#430c17] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-65"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Mic className="w-4 h-4 text-[#e8d5a8]" />
                )}
                <span>
                  {phase === 'transcribing'
                    ? 'Listening...'
                    : phase === 'thinking'
                      ? 'Updating...'
                      : 'Talk to AI'}
                </span>
              </button>
            )}

            {/* Inline Typing Input OR Live Recording / Status Indicator */}
            <div className="min-w-0 flex-1">
              {phase === 'recording' ? (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[#d6c7ac] bg-[#f2eadc]/60">
                  <div className="flex items-end gap-0.5 h-4 shrink-0" aria-hidden="true">
                    <span className="w-1 h-2 bg-[#5c1220] rounded-sm animate-bounce" />
                    <span className="w-1 h-4 bg-[#9a7b3f] rounded-sm animate-bounce [animation-delay:120ms]" />
                    <span className="w-1 h-3 bg-[#5c1220] rounded-sm animate-bounce [animation-delay:240ms]" />
                    <span className="w-1 h-2.5 bg-[#9a7b3f] rounded-sm animate-bounce [animation-delay:360ms]" />
                  </div>
                  <p className="text-[13px] text-[#0b0a08] truncate">
                    {liveTranscriptPreview || 'Speak naturally in Hindi or English...'}
                  </p>
                </div>
              ) : (
                <form onSubmit={handleTypedSubmit} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    aria-label="Type a command for the AI in Hindi or English"
                    value={typedCommand}
                    onChange={(e) => setTypedCommand(e.target.value)}
                    disabled={busy}
                    placeholder={
                      busy
                        ? statusMessage || 'Updating books...'
                        : errorMessage
                          ? errorMessage
                          : 'Or type a command in Hindi / English...'
                    }
                    className={`min-w-0 flex-1 rounded-lg border px-3 py-2 text-[13px] text-[#0b0a08] placeholder:text-[#7a7265] focus:border-[#5c1220] focus:outline-none ${
                      errorMessage
                        ? 'border-[#b43c3c]/50 bg-[#fef2f2]'
                        : 'border-[#d6c7ac] bg-white'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={!typedCommand.trim() || busy}
                    aria-label="Send typed command to AI"
                    className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg border border-[#5c1220] bg-[#f2eadc] text-[#5c1220] hover:bg-[#5c1220] hover:text-[#faf7f1] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              )}
              {!errorMessage && !busy && phase !== 'recording' && latestAssistant && (
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="mt-1 hidden sm:block max-w-full truncate text-left text-[11.5px] text-[#7a7265] hover:text-[#5c1220] cursor-pointer"
                >
                  AI: {latestAssistant.text}
                </button>
              )}
            </div>
          </div>

          {/* Right: Language & Voice Reply Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Speech language mode"
              className="flex items-center bg-[#f2eadc] p-0.5 rounded-lg border border-[#e2d7c3]"
            >
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'hi', label: 'हिन्दी' },
                  { id: 'en', label: 'EN' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeLanguageHint(opt.id)}
                  className={`px-2.5 py-1 text-[11.5px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    languageHint === opt.id
                      ? 'bg-[#faf7f1] text-[#0b0a08]'
                      : 'text-[#7a7265] hover:text-[#0b0a08]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={isSpeakingAudio ? onStopSpeaking : onToggleSpeakBack}
              aria-label={
                isSpeakingAudio
                  ? 'Stop spoken reply'
                  : speakBackEnabled
                    ? 'Disable spoken AI replies'
                    : 'Enable spoken AI replies'
              }
              title={speakBackEnabled ? 'Voice reply on' : 'Voice reply muted'}
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                speakBackEnabled || isSpeakingAudio
                  ? 'bg-[#faf7f1] border-[#9a7b3f] text-[#5c1220]'
                  : 'bg-[#faf7f1] border-[#e2d7c3] text-[#7a7265] hover:text-[#0b0a08]'
              }`}
            >
              {speakBackEnabled || isSpeakingAudio ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen((o) => !o)}
              aria-expanded={drawerOpen}
              aria-label={drawerOpen ? 'Hide voice history' : 'Open voice history'}
              className="flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#e2d7c3] bg-[#faf7f1] text-[12px] font-medium text-[#4c453b] hover:text-[#0b0a08] cursor-pointer whitespace-nowrap"
            >
              <span>Log</span>
              {drawerOpen ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
