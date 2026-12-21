import {
  BarChart3,
  BookOpen,
  HardDrive,
  LayoutDashboard,
  Package,
  PiggyBank,
  Settings,
  Table2,
  Wallet,
  X,
} from 'lucide-react';
import type { AppView } from '../types/store';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  lowStockCount: number;
  storageEngine: 'IndexedDB' | 'LocalStorage';
  storagePersisted: boolean;
  isOnline: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  sub: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', sub: 'Voice desk & summary', icon: LayoutDashboard },
  { id: 'spreadsheet', label: 'Spreadsheets', sub: 'Ledger & custom sheets', icon: Table2 },
  { id: 'pnl', label: 'Profit & Loss', sub: 'Graphs, margins & GST', icon: BarChart3 },
  { id: 'inventory', label: 'Stock Inventory', sub: 'Sarees, suitings & kids', icon: Package },
  { id: 'savings', label: 'Savings', sub: 'Bachat & profit reserve', icon: PiggyBank },
  { id: 'personal', label: 'Personal Expenses', sub: 'Home & owner drawings', icon: Wallet },
  { id: 'khata', label: 'Khata & Udhar', sub: 'Customers & suppliers', icon: BookOpen },
  { id: 'settings', label: 'Settings & Backup', sub: 'On-phone DB & PDF', icon: Settings },
];

export function Sidebar({
  activeView,
  onSelectView,
  lowStockCount,
  storageEngine,
  storagePersisted,
  isOnline,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const content = (
    <div className="flex h-full flex-col bg-[#f5efe3] border-r border-[#e2d7c3]">
      {/* Brand Lockup using authentic logo from shreekeshrisynthetics.vercel.app */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-[#e2d7c3]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-full shrink-0 overflow-hidden bg-[#5c1220] border border-[#9a7b3f]/40 flex items-center justify-center">
            <img
              src="/images/logo-mark.png"
              alt="Shree Keshri Synthetics emblem"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0">
            <div className="font-display text-[17px] font-semibold leading-tight text-[#0b0a08] truncate">
              Shree Keshri
            </div>
            <div className="font-mono-num text-[10px] tracking-[0.18em] text-[#7a7265] uppercase mt-0.5 truncate">
              Synthetics
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-[#4c453b] hover:text-[#0b0a08] rounded-md cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Nav */}
      <nav aria-label="Main navigation" className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectView(item.id);
                onCloseMobile();
              }}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-[#5c1220] text-[#faf7f1]'
                  : 'text-[#4c453b] hover:bg-[#eae0ce] hover:text-[#0b0a08]'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${active ? 'text-[#e8d5a8]' : 'text-[#7a7265]'}`}
              />
              <div className="flex-1 min-w-0">
                <div className="text-[13.5px] font-medium leading-tight whitespace-nowrap truncate">
                  {item.label}
                </div>
                <div
                  className={`text-[11px] mt-0.5 leading-tight truncate ${
                    active ? 'text-[#f2eadc]/75' : 'text-[#7a7265]'
                  }`}
                >
                  {item.sub}
                </div>
              </div>
              {item.id === 'inventory' && lowStockCount > 0 && (
                <span
                  className={`font-mono-num text-[11px] font-medium shrink-0 ${
                    active ? 'text-[#f4d794]' : 'text-[#5c1220]'
                  }`}
                  aria-label={`${lowStockCount} low stock items`}
                >
                  {lowStockCount} low
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* On-Device Storage & Android Install */}
      <div className="p-4 border-t border-[#e2d7c3] space-y-2.5">
        <PWAInstallButton variant="sidebar" />

        <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-[#faf7f1] border border-[#e2d7c3]">
          <HardDrive className="w-4 h-4 text-[#5c1220] shrink-0" />
          <div className="min-w-0">
            <div className="text-[12px] font-medium text-[#0b0a08] truncate">
              Stored on This Device
            </div>
            <div className="font-mono-num text-[10px] text-[#7a7265] truncate">
              {storageEngine} · {isOnline ? (storagePersisted ? 'Protected' : 'Offline Ready') : 'Offline Mode'}
            </div>
          </div>
        </div>

        <div className="px-1 text-[11px] leading-snug text-[#7a7265]">
          High School Road · Simri Bakhtiyarpur
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[256px] shrink-0 h-screen sticky top-0 no-print">
        {content}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Close overlay"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-[#0b0a08]/45"
          />
          <aside className="relative z-10 w-[268px] max-w-[85vw] h-full shadow-2xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
