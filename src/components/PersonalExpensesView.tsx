import { useMemo } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { TransactionRecord } from '../types/store';
import {
  calculateMarketSeries,
  formatDateShort,
  formatINR,
} from '../utils/finance';
import { MarketLineChart } from './MarketLineChart';

interface PersonalExpensesViewProps {
  transactions: TransactionRecord[];
  onOpenAddPersonal: () => void;
  onRequestDeleteTransaction: (tx: TransactionRecord) => void;
}

export function PersonalExpensesView({
  transactions,
  onOpenAddPersonal,
  onRequestDeleteTransaction,
}: PersonalExpensesViewProps) {
  const personalList = useMemo(
    () => transactions.filter((t) => t.type === 'personal_expense'),
    [transactions]
  );

  const totalPersonal = useMemo(
    () => personalList.reduce((acc, t) => acc + t.amount, 0),
    [personalList]
  );

  const marketSeries = useMemo(
    () => calculateMarketSeries(transactions),
    [transactions]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] font-semibold text-[#0b0a08] leading-tight">
            Personal <span className="italic text-[#5c1220]">& Family Expenses</span>
          </h1>
          <p className="text-[14px] text-[#7a7265] mt-1">
            Household drawings kept cleanly outside shop Profit & Loss so your business margins stay accurate.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAddPersonal}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#5c1220] text-[#faf7f1] text-[13px] font-medium hover:bg-[#430c17] cursor-pointer whitespace-nowrap self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Add Personal Expense</span>
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-4 bg-[#f2eadc] border border-[#e2d7c3] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#7a7265]">
              Total Home Drawings
            </div>
            <div className="font-mono-num text-[34px] font-semibold text-[#5c1220] mt-2">
              {formatINR(totalPersonal)}
            </div>
            <p className="text-[13px] text-[#4c453b] mt-2 leading-relaxed">
              Say “Ghar ke ration ka 1800 kharch likh do” or “Log 2500 school fees personal expense” anytime to keep home spending separate from Shree Keshri Synthetics accounts.
            </p>
          </div>
          <div className="pt-4 mt-4 border-t border-[#d6c7ac] font-mono-num text-[12px] text-[#4c453b]">
            {personalList.length} recorded personal entries
          </div>
        </div>

        <div className="xl:col-span-8 bg-[#faf7f1] border border-[#e2d7c3] rounded-xl p-5 sm:p-6">
          <h2 className="font-display text-[20px] font-semibold text-[#0b0a08] mb-3">
            Personal Drawings Trend
          </h2>
          <MarketLineChart
            data={marketSeries}
            series={[{ key: 'personal', label: 'Personal Drawings', color: '#2b4999' }]}
            height={235}
            highlightKey="personal"
          />
        </div>
      </div>

      <div className="bg-[#faf7f1] border border-[#e2d7c3] rounded-xl overflow-hidden">
        <div className="px-6 py-4 bg-[#f5efe3] border-b border-[#e2d7c3]">
          <h2 className="font-display text-[20px] font-semibold text-[#0b0a08]">
            Personal Expense Register
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#e2d7c3] font-mono-num text-[11px] uppercase text-[#7a7265]">
                <th className="py-2.5 px-5 font-medium">Date</th>
                <th className="py-2.5 px-4 font-medium">Description</th>
                <th className="py-2.5 px-4 font-medium">Head</th>
                <th className="py-2.5 px-4 font-medium">Mode</th>
                <th className="py-2.5 px-5 font-medium text-right">Amount</th>
                <th className="py-2.5 px-4 font-medium text-center">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ece3d2]">
              {personalList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#7a7265]">
                    No personal expenses recorded yet.
                  </td>
                </tr>
              ) : (
                personalList.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#f5efe3]/60">
                    <td className="py-3 px-5 font-mono-num text-[12px] text-[#4c453b]">
                      {formatDateShort(tx.date)}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#0b0a08]">
                      {tx.itemName}
                    </td>
                    <td className="py-3 px-4 text-[#4c453b]">{tx.partyName}</td>
                    <td className="py-3 px-4 font-mono-num text-[11.5px] uppercase text-[#7a7265]">
                      {tx.paymentMode}
                    </td>
                    <td className="py-3 px-5 font-mono-num text-right font-semibold text-[#5c1220]">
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
