import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Mic,
  Plus,
  Square,
  TrendingUp,
} from 'lucide-react';
import type {
  AppView,
  InventoryValuation,
  MonthlyPnLPoint,
  PnLSummary,
  TransactionRecord,
} from '../types/store';
import { CATEGORY_LABELS } from '../types/store';
import {
  calculateMarketSeries,
  formatDateShort,
  formatINR,
} from '../utils/finance';
import {
  MarketLineChart,
  type MarketLineSeriesConfig,
} from './MarketLineChart';
import type { VoicePhase } from './VoiceDock';

interface OverviewViewProps {
  pnl: PnLSummary;
  monthlySeries: MonthlyPnLPoint[];
  inventoryVal: InventoryValuation;
  receivableTotal: number;
  recentTransactions: TransactionRecord[];
  voicePhase: VoicePhase;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onRunSpokenCommand: (text: string, lang?: 'hi' | 'en') => void;
  onNavigate: (view: AppView) => void;
  onOpenManualEntry: () => void;
}

const VOICE_PROMPTS: Array<{
  title: string;
  spoken: string;
  lang: 'hi' | 'en';
}> = [
  {
    title: 'Record Saree Sale',
    spoken: 'Aaj 2 Banarasi Silk Saree 5300 rupaye mein UPI se biki',
    lang: 'hi',
  },
  {
    title: 'Log Personal Expense',
    spoken: 'Ghar ke ration ka 1800 rupaye cash kharch likh do',
    lang: 'hi',
  },
  {
    title: 'Build Spreadsheet',
    spoken: 'Make a spreadsheet of low stock cloth items with reorder cost',
    lang: 'en',
  },
  {
    title: 'Check Profit & Loss',
    spoken: 'Show my profit and loss graph and tell me net profit',
    lang: 'en',
  },
];

export function OverviewView({
  pnl,
  monthlySeries,
  inventoryVal,
  receivableTotal,
  recentTransactions,
  voicePhase,
  onStartRecording,
  onStopRecording,
  onRunSpokenCommand,
  onNavigate,
  onOpenManualEntry,
}: OverviewViewProps) {
  const isRecording = voicePhase === 'recording';
  const busy = voicePhase === 'transcribing' || voicePhase === 'thinking';
  const [chartMode, setChartMode] = useState<'netProfit' | 'sales' | 'expenses' | 'all'>('netProfit');
  const marketSeries = useMemo(
    () => calculateMarketSeries(recentTransactions),
    [recentTransactions]
  );
  const chartSeries: MarketLineSeriesConfig[] = useMemo(() => {
    if (chartMode === 'sales') {
      return [{ key: 'sales', label: 'Sales', color: '#2b4999' }];
    }
    if (chartMode === 'expenses') {
      return [{ key: 'expenses', label: 'Shop Overhead', color: '#9a7b3f' }];
    }
    if (chartMode === 'all') {
      return [
        { key: 'sales', label: 'Sales', color: '#2b4999' },
        { key: 'netProfit', label: 'Net Profit', color: '#166534' },
        { key: 'expenses', label: 'Overhead', color: '#9a7b3f', dashed: true },
      ];
    }
    return [{ key: 'netProfit', label: 'Net Profit', color: '#2b4999' }];
  }, [chartMode]);
  void monthlySeries;

  return (
    <div className="space-y-8">
      {/* Editorial Brand Header + Primary Voice Anchor */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-7 flex flex-col justify-between bg-[#f2eadc] border border-[#e2d7c3] rounded-xl p-5 sm:p-6">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono-num text-[11px] tracking-[0.14em] uppercase text-[#7a7265]">
              <span className="whitespace-nowrap">Simri Bakhtiyarpur · Saharsa</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="whitespace-nowrap">Voice Accounting Desk</span>
            </div>
            <h1 className="font-display text-[30px] sm:text-[38px] leading-[1.08] font-semibold text-[#0b0a08] [text-wrap:balance]">
              Run the entire shop{' '}
              <span className="italic text-[#5c1220]">by just speaking.</span>
            </h1>
            <p className="text-[14px] leading-relaxed text-[#4c453b] max-w-[60ch]">
              Speak naturally in Hindi, Hinglish, or English. Record saree and suiting sales, generate spreadsheets, inspect Profit & Loss graphs, separate home expenses, and manage cloth stock without typing.
            </p>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={isRecording ? onStopRecording : onStartRecording}
              className={`flex items-center gap-2.5 px-6 py-3 rounded-lg text-[14px] font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                isRecording
                  ? 'bg-[#991b1b] text-[#faf7f1] hover:bg-[#7f1d1d]'
                  : 'bg-[#5c1220] text-[#faf7f1] hover:bg-[#430c17]'
              }`}
            >
              {isRecording ? (
                <>
                  <Square className="w-4 h-4 fill-current" />
                  <span>Stop & Execute</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4 text-[#e8d5a8]" />
                  <span>Start Speaking (Hindi / EN)</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenManualEntry}
              className="flex items-center gap-2 px-4 py-3 rounded-lg bg-[#faf7f1] border border-[#d6c7ac] text-[13.5px] font-medium text-[#0b0a08] hover:border-[#9a7b3f] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-[#5c1220]" />
              <span>Add Entry</span>
            </button>
          </div>
        </div>

        {/* Spoken Prompt Shortcuts */}
        <div className="xl:col-span-5 bg-[#faf7f1] border border-[#e2d7c3] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-[20px] font-semibold text-[#0b0a08]">
              Try a voice command
            </h2>
            <p className="text-[12.5px] text-[#7a7265] mt-1">
              Click any spoken phrase below to test the AI accountant immediately.
            </p>
          </div>
          <div className="mt-4 divide-y divide-[#e2d7c3]">
            {VOICE_PROMPTS.map((item) => (
              <button
                key={item.title}
                type="button"
                disabled={busy || isRecording}
                onClick={() => onRunSpokenCommand(item.spoken, item.lang)}
                className="w-full py-3 flex items-center justify-between gap-3 text-left group cursor-pointer disabled:opacity-50"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-[#0b0a08] group-hover:text-[#5c1220] transition-colors">
                    {item.title}
                    <span className="ml-2 font-mono-num text-[10.5px] font-normal text-[#9a7b3f]">
                      {item.lang === 'hi' ? 'Hindi' : 'English'}
                    </span>
                  </div>
                  <div className="text-[12px] text-[#7a7265] truncate mt-0.5">
                    “{item.spoken}”
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#9a7b3f] shrink-0 group-hover:translate-x-0.5 transition-transform" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4-Column KPI Row — Tabular Numerals & Clean Unboxed Metadata */}
      <section
        aria-label="Key financial metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border border-[#e2d7c3] rounded-xl bg-[#faf7f1] divide-y sm:divide-y-0 sm:divide-x divide-[#e2d7c3]"
      >
        <div className="p-5">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#7a7265]">
            Total Sales
          </div>
          <div className="font-mono-num text-[28px] font-semibold text-[#0b0a08] mt-1.5">
            {formatINR(pnl.totalSales)}
          </div>
          <div className="text-[12px] text-[#4c453b] mt-1.5 flex items-center gap-1.5">
            <span>UPI {formatINR(pnl.upiCollected)}</span>
            <span aria-hidden="true">·</span>
            <span>Cash {formatINR(pnl.cashCollected)}</span>
          </div>
        </div>

        <div className="p-5">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#7a7265]">
            Net Shop Profit
          </div>
          <div
            className={`font-mono-num text-[28px] font-semibold mt-1.5 ${
              pnl.netProfit >= 0 ? 'text-[#166534]' : 'text-[#991b1b]'
            }`}
          >
            {formatINR(pnl.netProfit)}
          </div>
          <div className="text-[12px] text-[#4c453b] mt-1.5 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-[#166534]" />
            <span>{pnl.netMarginPct}% net margin</span>
          </div>
        </div>

        <div className="p-5">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#7a7265]">
            Stock Cost Value
          </div>
          <div className="font-mono-num text-[28px] font-semibold text-[#0b0a08] mt-1.5">
            {formatINR(inventoryVal.totalCostValue)}
          </div>
          <div className="text-[12px] text-[#4c453b] mt-1.5 flex items-center gap-1.5">
            <span>{inventoryVal.totalSkus} items</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#5c1220] font-medium">
              {inventoryVal.lowStockItems.length} low stock
            </span>
          </div>
        </div>

        <div className="p-5">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#7a7265]">
            Personal Expenses
          </div>
          <div className="font-mono-num text-[28px] font-semibold text-[#5c1220] mt-1.5">
            {formatINR(pnl.personalExpenses)}
          </div>
          <div className="text-[12px] text-[#4c453b] mt-1.5 flex items-center gap-1.5">
            <span>Excluded from P&L</span>
            <span aria-hidden="true">·</span>
            <span>Udhar {formatINR(receivableTotal)}</span>
          </div>
        </div>
      </section>

      {/* Chart + Low Stock Alerts */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-8 bg-[#faf7f1] border border-[#e2d7c3] rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-[21px] font-semibold text-[#0b0a08]">
                Monthly Profit &amp; Loss
              </h2>
              <p className="text-[12.5px] text-[#7a7265] mt-0.5">
                Cumulative profit, sales, and overhead trend across recorded dates
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-0.5 rounded-md border border-[#d6c7ac] bg-[#f2eadc] p-0.5 text-[11.5px]">
                {(
                  [
                    { id: 'netProfit', label: 'Profit' },
                    { id: 'sales', label: 'Sales' },
                    { id: 'expenses', label: 'Overhead' },
                    { id: 'all', label: 'All' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setChartMode(tab.id)}
                    className={`px-2.5 py-1 rounded text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      chartMode === tab.id
                        ? 'bg-[#2b4999] text-white'
                        : 'text-[#4c453b] hover:text-[#0b0a08]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onNavigate('pnl')}
                className="text-[12.5px] font-medium text-[#5c1220] hover:underline whitespace-nowrap cursor-pointer"
              >
                Full report →
              </button>
            </div>
          </div>
          <MarketLineChart
            data={marketSeries}
            series={chartSeries}
            height={285}
            highlightKey={chartMode === 'all' ? 'netProfit' : chartMode}
          />
          {chartMode === 'all' && (
            <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[11.5px] text-[#4c453b]">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 bg-[#2b4999]" />
                Sales
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 bg-[#166534]" />
                Net Profit
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 border-t border-dashed border-[#9a7b3f]" />
                Shop Overhead
              </span>
            </div>
          )}
        </div>

        <div className="xl:col-span-4 bg-[#faf7f1] border border-[#e2d7c3] rounded-xl p-6 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-[21px] font-semibold text-[#0b0a08]">
                Low Stock Alerts
              </h2>
              <p className="text-[12.5px] text-[#7a7265] mt-0.5">
                Items at or below reorder threshold
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-[12.5px] font-medium text-[#5c1220] hover:underline whitespace-nowrap cursor-pointer"
            >
              All stock →
            </button>
          </div>
          {inventoryVal.lowStockItems.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-[13px] text-[#7a7265] py-8">
              Every cloth shelf is well stocked.
            </div>
          ) : (
            <div className="divide-y divide-[#e2d7c3] flex-1">
              {inventoryVal.lowStockItems.slice(0, 5).map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-medium text-[#0b0a08] truncate">
                      {item.name}
                    </div>
                    <div className="text-[11.5px] text-[#7a7265] truncate">
                      {item.supplier} · Min {item.reorderLevel} {item.unit}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-num text-[13.5px] font-semibold text-[#991b1b]">
                      {item.quantity} {item.unit}
                    </div>
                    <div className="text-[11px] text-[#7a7265]">Reorder</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recent Ledger Table */}
      <section className="bg-[#faf7f1] border border-[#e2d7c3] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#e2d7c3] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-[20px] font-semibold text-[#0b0a08]">
              Recent Accounting Entries
            </h2>
            <p className="text-[12px] text-[#7a7265] mt-0.5">
              Voice and manual sales, purchases, and expenses
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('spreadsheet')}
            className="text-[12.5px] font-medium text-[#5c1220] hover:underline whitespace-nowrap cursor-pointer"
          >
            Open spreadsheet →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e2d7c3] bg-[#f5efe3] font-mono-num text-[11px] uppercase tracking-[0.08em] text-[#7a7265]">
                <th className="py-2.5 px-5 font-medium">Date</th>
                <th className="py-2.5 px-4 font-medium">Item / Entry</th>
                <th className="py-2.5 px-4 font-medium">Category</th>
                <th className="py-2.5 px-4 font-medium">Company</th>
                <th className="py-2.5 px-4 font-medium">Customer Address</th>
                <th className="py-2.5 px-4 font-medium">Phone</th>
                <th className="py-2.5 px-4 font-medium">Party</th>
                <th className="py-2.5 px-4 font-medium">Payment</th>
                <th className="py-2.5 px-5 font-medium text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ece3d2] text-[13px]">
              {recentTransactions.slice(0, 7).map((tx) => {
                const isIncome = tx.type === 'sale' || tx.type === 'udhar_payment';
                return (
                  <tr key={tx.id} className="hover:bg-[#f5efe3]/60 transition-colors">
                    <td className="py-3 px-5 font-mono-num text-[12px] text-[#4c453b] whitespace-nowrap">
                      {formatDateShort(tx.date)}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#0b0a08]">
                      <span>{tx.itemName}</span>
                      {tx.source === 'voice' && (
                        <span className="ml-2 font-mono-num text-[10.5px] text-[#9a7b3f] font-normal">
                          Voice
                        </span>
                      )}
                      {tx.source === 'bill_scan' && (
                        <span className="ml-2 font-mono-num text-[10.5px] text-[#5c1220] font-normal">
                          Bill Scan
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[#4c453b] whitespace-nowrap">
                      {CATEGORY_LABELS[tx.category]}
                    </td>
                    <td className="py-3 px-4 text-[#4c453b] whitespace-nowrap">
                      {tx.company || '—'}
                    </td>
                    <td className="py-3 px-4 text-[#4c453b] max-w-[200px] truncate" title={tx.customerAddress || ''}>
                      {tx.customerAddress || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono-num text-[12px] text-[#4c453b] whitespace-nowrap">
                      {tx.customerPhone || '—'}
                    </td>
                    <td className="py-3 px-4 text-[#4c453b] whitespace-nowrap">
                      {tx.partyName}
                    </td>
                    <td className="py-3 px-4 font-mono-num text-[11.5px] uppercase text-[#7a7265] whitespace-nowrap">
                      {tx.paymentMode}
                    </td>
                    <td
                      className={`py-3 px-5 font-mono-num font-medium text-right whitespace-nowrap ${
                        isIncome ? 'text-[#166534]' : 'text-[#0b0a08]'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {formatINR(tx.amount)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
