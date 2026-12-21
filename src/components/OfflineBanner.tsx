import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="bg-[#5c1220] text-[#faf7f1] px-4 sm:px-8 py-2 text-[12px] flex items-center gap-2 no-print"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#f4d794]" />
      <span>
        <strong>Offline mode</strong> — entries, stock, khata, spreadsheets, P&amp;L, and PDF backups are saved directly on this phone. Voice AI &amp; Bill Scanner need internet.
      </span>
    </div>
  );
}
