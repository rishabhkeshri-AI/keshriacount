import { useMemo } from 'react';
import { Minus, PiggyBank, Plus, Trash2 } from 'lucide-react';
import type { PnLSummary, TransactionRecord } from '../types/store';
import {
  calculateMarketSeries,
  formatDateShort,
  formatINR,
} from '../utils/finance';
import { MarketLineChart } from './MarketLineChart';

interface SavingsViewProps {
  transactions: TransactionRecord[];
  pnl: PnLSummary;
  onAddSavings: () => void;
  onWithdrawSavings: () => void;
  onRequestDeleteTransaction: (tx: TransactionRecord) => void;
}

export function SavingsView({
  transactions,
  pnl,
  onAddSavings,
  onWithdrawSavings,
  onRequestDeleteTransaction,
}: SavingsViewProps) {
  const savingsEntries = useMemo(
    () =>
      transactions.filter(
        (t) => t.type === 'savings' || t.type === 'savings_withdrawal'
      ),
    [transactions]
  );

  const marketSeries = useMemo(
    () => calculateMarketSeries(transactions),
    [transactions]
  );

  const savingsPctOfProfit =
    pnl.netProfit > 0
      ? Math.max(0, Math.round((pnl.totalSavings / pnl.netProfit) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] font-semibold text-[#0b0a08] leading-tight">
            Savings <span className="italic text-[#5c1220]">&amp; Bachat Reserve</span>
          </h1>
          <p className="text-[14px] text-[#7a7265] mt-1">
            Set aside money from your overall profit anytime — kept safely separate from shop Profit &amp; Loss.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            onClick={onWithdrawSavings}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#d6c7ac] bg-[#faf7f1] text-[#0b0a08] text-[13px] font-medium hover:border-[#5c1220] cursor-pointer whitespace-nowrap"
          >
            <Minus className="w-4 h-4 text-[#991b1b]" />
            <span>Withdraw</span>
          </button>
          <button
            type="button"
            onClick={onAddSavings}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#5c1220] text-[#faf7f1] text-[13px] font-medium hover:bg-[#430c17] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Savings</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border border-[#e2d7c3] rounded-xl bg-[#faf7f1] divide-y sm:divide-y-0 sm:divide-x divide-[#e2d7c3]">
        <div className="p-5">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#7a7265]">
            Total Savings
          </div>
          <div className="font-mono-num text-[28px] font-semibold text-[#166534] mt-1.5">
            {formatINR(pnl.totalSavings)}
          </div>
          <div className="text-[12px] text-[#4c453b] mt-1">
            {savingsEntries.length} recorded savings {savingsEntries.length === 1 ? 'entry' : 'entries'}
          </div>
        </div>

        <div className="p-5">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#7a7265]">
            Overall Shop Profit
          </div>
          <div
            className={`font-mono-num text-[28px] font-semibold mt-1.5 ${
              pnl.netProfit >= 0 ? 'text-[#0b0a08]' : 'text-[#991b1b]'
            }`}
          >
            {formatINR(pnl.netProfit)}
          </div>
          <div className="text-[12px] text-[#4c453b] mt-1">
            {pnl.netMarginPct}% net margin
          </div>
        </div>

        <div className="p-5">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#7a7265]">
            Total Deposited
          </div>
          <div className="font-mono-num text-[28px] font-semibold text-[#2b4999] mt-1.5">
            {formatINR(pnl.savingsDeposits)}
          </div>
          <div className="text-[12px] text-[#4c453b] mt-1">
            Withdrawn {formatINR(pnl.savingsWithdrawals)}
          </div>
        </div>

        <div className="p-5">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#7a7265]">
            Saved Share of Profit
          </div>
          <div className="font-mono-num text-[28px] font-semibold text-[#5c1220] mt-1.5">
            {savingsPctOfProfit}%
          </div>
          <div className="text-[12px] text-[#4c453b] mt-1">
            Unsaved profit {formatINR(pnl.netProfit - pnl.totalSavings)}
          </div>
        </div>
      </div>

      {/* Savings Growth Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-4 bg-[#f2eadc] border border-[#e2d7c3] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#5c1220]/10 text-[#5c1220] mb-3">
              <PiggyBank className="h-5 w-5" />
            </div>
            <h2 className="font-display text-[22px] font-semibold text-[#0b0a08]">
              Talk to save money
            </h2>
            <p className="text-[13.5px] text-[#4c453b] mt-2 leading-relaxed">
              Just tell the AI: <strong className="text-[#0b0a08]">&ldquo;I saved ₹5,000 today&rdquo;</strong> or{' '}
              <strong className="text-[#0b0a08]">&ldquo;Aaj 2000 rupaye bachat mein daal do&rdquo;</strong>. It updates your savings balance right away without changing shop profit.
            </p>
          </div>
          <div className="pt-4 mt-4 border-t border-[#d6c7ac] text-[12px] text-[#4c453b]">
            You can also say &ldquo;Withdraw 1500 from savings&rdquo; or &ldquo;Delete daily savings&rdquo;.
          </div>
        </div>

        <div className="xl:col-span-8 bg-[#faf7f1] border border-[#e2d7c3] rounded-xl p-5 sm:p-6">
          <h2 className="font-display text-[20px] font-semibold text-[#0b0a08] mb-3">
            Cumulative Savings Growth
          </h2>
          <MarketLineChart
            data={marketSeries}
            series={[{ key: 'savings', label: 'Savings', color: '#2b4999' }]}
            height={240}
            highlightKey="savings"
          />
        </div>
      </div>

      {/* Savings Register */}
      <div className="bg-[#faf7f1] border border-[#e2d7c3] rounded-xl overflow-hidden">
        <div className="px-6 py-4 bg-[#f5efe3] border-b border-[#e2d7c3]">
          <h2 className="font-display text-[20px] font-semibold text-[#0b0a08]">
            Savings Register
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#e2d7c3] font-mono-num text-[11px] uppercase text-[#7a7265]">
                <th className="py-2.5 px-5 font-medium">Date</th>
                <th className="py-2.5 px-4 font-medium">Description</th>
                <th className="py-2.5 px-4 font-medium">Type</th>
                <th className="py-2.5 px-4 font-medium">Mode</th>
                <th className="py-2.5 px-5 font-medium text-right">Amount</th>
                <th className="py-2.5 px-4 font-medium text-center">Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ece3d2]">
              {savingsEntries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#7a7265]">
                    No savings recorded yet. Tap &ldquo;Add Savings&rdquo; or say &ldquo;I saved ₹5,000 today&rdquo;.
                  </td>
                </tr>
              ) : (
                savingsEntries.map((tx) => {
                  const isDeposit = tx.type === 'savings';
                  return (
                    <tr key={tx.id} className="hover:bg-[#f5efe3]/60">
                      <td className="py-3 px-5 font-mono-num text-[12px] text-[#4c453b] whitespace-nowrap">
                        {formatDateShort(tx.date)}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#0b0a08]">
                        {tx.itemName}
                        {tx.source === 'voice' && (
                          <span className="ml-2 font-mono-num text-[10.5px] text-[#9a7b3f] font-normal">
                            Voice
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#4c453b] whitespace-nowrap">
                        {isDeposit ? 'Saved' : 'Withdrawn'}
                      </td>
                      <td className="py-3 px-4 font-mono-num text-[11.5px] uppercase text-[#7a7265] whitespace-nowrap">
                        {tx.paymentMode}
                      </td>
                      <td
                        className={`py-3 px-5 font-mono-num text-right font-semibold whitespace-nowrap ${
                          isDeposit ? 'text-[#166534]' : 'text-[#991b1b]'
                        }`}
                      >
                        {isDeposit ? '+' : '-'}
                        {formatINR(tx.amount)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => onRequestDeleteTransaction(tx)}
                          aria-label={`Delete ${tx.itemName}`}
                          className="p-1.5 rounded text-[#7a7265] hover:bg-[#991b1b]/10 hover:text-[#991b1b] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
