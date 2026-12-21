import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'compact' | 'settings';
}

export function PWAInstallButton({ variant = 'sidebar' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'settings') {
      return (
        <div className="flex items-center gap-2 rounded-lg border border-[#e2d7c3] bg-[#f2eadc]/50 px-3.5 py-2.5 text-xs text-[#4c453b]">
          <Smartphone className="h-4 w-4 text-[#5c1220] shrink-0" />
          <span>Installed on this phone — opens full-screen and works offline.</span>
        </div>
      );
    }
    return null;
  }

  const label =
    variant === 'compact' ? 'Install' : 'Install on Phone';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className={
          variant === 'compact'
            ? 'inline-flex items-center gap-1.5 rounded-lg border border-[#d6c7ac] bg-[#faf7f1] px-2.5 py-1.5 text-[12px] font-medium text-[#5c1220] hover:border-[#9a7b3f] hover:bg-[#fffdf9] transition-colors cursor-pointer whitespace-nowrap shrink-0'
            : variant === 'settings'
              ? 'inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#5c1220] px-4 py-2.5 text-sm font-medium text-[#faf7f1] hover:bg-[#470d18] transition-colors cursor-pointer'
              : 'w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#5c1220] text-[#faf7f1] text-[12.5px] font-medium hover:bg-[#470d18] transition-colors cursor-pointer whitespace-nowrap'
        }
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>{label}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={
            variant === 'compact'
              ? 'inline-flex items-center gap-1.5 rounded-lg border border-[#d6c7ac] bg-[#faf7f1] px-2.5 py-1.5 text-[12px] font-medium text-[#5c1220] hover:border-[#9a7b3f] cursor-pointer whitespace-nowrap shrink-0'
              : 'w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg border border-[#d6c7ac] bg-[#faf7f1] text-[12.5px] font-medium text-[#0b0a08] hover:border-[#9a7b3f] cursor-pointer whitespace-nowrap'
          }
        >
          <Smartphone className="h-3.5 w-3.5 text-[#5c1220] shrink-0" />
          <span>{label}</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0a08]/50 p-4">
            <div className="w-full max-w-sm rounded-xl border border-[#e2d7c3] bg-[#faf7f1] p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-[#0b0a08]">
                  Add to Home Screen
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install instructions"
                  className="p-1 text-[#7a7265] hover:text-[#0b0a08] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-[#4c453b] list-decimal pl-5">
                <li>Tap the <strong>Share</strong> button in your browser toolbar.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Open <strong>Keshri Shop</strong> directly from your home screen — works offline.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#5c1220] py-2 text-sm font-medium text-[#faf7f1] hover:bg-[#470d18] cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (variant === 'settings') {
    return (
      <div className="rounded-lg border border-[#e2d7c3] bg-[#f2eadc]/40 px-3.5 py-3 text-xs text-[#4c453b] space-y-1">
        <div className="flex items-center gap-1.5 font-semibold text-[#0b0a08]">
          <Smartphone className="h-3.5 w-3.5 text-[#5c1220]" />
          Install on Android Chrome
        </div>
        <p className="leading-relaxed">
          Open this app in <strong>Chrome on Android</strong>, tap the three-dot menu (<strong>⋮</strong>), and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>. After opening once, your ledger, stock, khata, and PDF backups work without internet.
        </p>
      </div>
    );
  }

  return null;
}
