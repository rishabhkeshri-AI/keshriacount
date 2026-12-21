import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { InventoryItem, TransactionRecord } from '../types/store';
import {
  calculateCategoryBreakdown,
  calculateMarketSeries,
  calculatePnLSummary,
  formatINR,
} from '../utils/finance';
import {
  MarketLineChart,
  type MarketLineSeriesConfig,
} from './MarketLineChart';

interface PnLViewProps {
  transactions: TransactionRecord[];
  inventory: InventoryItem[];
}

export function PnLView({ transactions, inventory }: PnLViewProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>('all');

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    transactions.forEach((t) => {
      if (t.date.length >= 7) set.add(t.date.slice(0, 7));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const pnl = useMemo(
    () =>
      calculatePnLSummary(
        transactions,
        selectedMonth === 'all' ? undefined : selectedMonth
      ),
    [transactions, selectedMonth]
  );

  const [trendMode, setTrendMode] = useState<'netProfit' | 'sales' | 'personal' | 'all'>('netProfit');

  const marketSeries = useMemo(
    () => calculateMarketSeries(transactions),
    [transactions]
  );

  const trendSeries: MarketLineSeriesConfig[] = useMemo(() => {
    if (trendMode === 'sales') {
      return [{ key: 'sales', label: 'Sales', color: '#2b4999' }];
    }
    if (trendMode === 'personal') {
      return [{ key: 'personal', label: 'Personal Drawings', color: '#9a7b3f' }];
    }
    if (trendMode === 'all') {
      return [
        { key: 'sales', label: 'Sales', color: '#2b4999' },
        { key: 'netProfit', label: 'Net Profit', color: '#166534' },
        { key: 'personal', label: 'Personal Drawings', color: '#9a7b3f', dashed: true },
      ];
    }
    return [{ key: 'netProfit', label: 'Net Profit', color: '#2b4999' }];
  }, [trendMode]);

  const categoryRows = useMemo(
    () =>
      calculateCategoryBreakdown(
        selectedMonth === 'all'
          ? transactions
          : transactions.filter((t) => t.date.startsWith(selectedMonth)),
        inventory
      ).filter((c) => c.sales > 0 || c.stockValue > 0),
    [transactions, inventory, selectedMonth]
  );

  const monthLabel = (ym: string) => {
    const d = new Date(`${ym}-01T00:00:00`);
    return Number.isNaN(d.getTime())
      ? ym
      : d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  };

  return (
    <div className="space-y-7">
      {/* Header & Period Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] font-semibold text-[#0b0a08] leading-tight">
            Profit <span className="italic text-[#5c1220]">& Loss Statement</span>
          </h1>
          <p className="text-[14px] text-[#7a7265] mt-1">
            True cloth store earnings with personal home expenses kept strictly separate.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-[#f2eadc] p-1 rounded-lg border border-[#e2d7c3] self-start">
          <button
            type="button"
            onClick={() => setSelectedMonth('all')}
            className={`px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              selectedMonth === 'all'
                ? 'bg-[#faf7f1] text-[#0b0a08]'
                : 'text-[#7a7265] hover:text-[#0b0a08]'
            }`}
          >
            All Time
          </button>
          {availableMonths.slice(0, 3).map((ym) => (
            <button
              key={ym}
              type="button"
              onClick={() => setSelectedMonth(ym)}
              className={`px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                selectedMonth === ym
                  ? 'bg-[#faf7f1] text-[#0b0a08]'
                  : 'text-[#7a7265] hover:text-[#0b0a08]'
              }`}
            >
              {monthLabel(ym).split(' ')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Top Statement & Revenue Trend Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-5 bg-[#faf7f1] border border-[#e2d7c3] rounded-xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 bg-[#f5efe3] border-b border-[#e2d7c3]">
            <h2 className="font-display text-[20px] font-semibold text-[#0b0a08]">
              Income Summary
            </h2>
            <p className="text-[12px] text-[#7a7265]">
              {selectedMonth === 'all' ? 'All recorded months' : monthLabel(selectedMonth)}
            </p>
          </div>
          <dl className="divide-y divide-[#ece3d2] text-[13.5px] flex-1">
            <div className="px-6 py-3 flex justify-between">
              <dt className="text-[#0b0a08] font-medium">Gross Cloth Sales</dt>
              <dd className="font-mono-num font-semibold text-[#0b0a08]">
                {formatINR(pnl.totalSales)}
              </dd>
            </div>
            <div className="px-6 py-3 flex justify-between">
              <dt className="text-[#4c453b]">Less: Cost of Goods Sold (Est.)</dt>
              <dd className="font-mono-num text-[#4c453b]">
                -{formatINR(pnl.estimatedCogs)}
              </dd>
            </div>
            <div className="px-6 py-3 flex justify-between bg-[#f5efe3]/60">
              <dt className="text-[#0b0a08] font-medium">
                Gross Profit ({pnl.grossMarginPct}%)
              </dt>
              <dd className="font-mono-num font-semibold text-[#0b0a08]">
                {formatINR(pnl.grossProfit)}
              </dd>
            </div>
            <div className="px-6 py-3 flex justify-between">
              <dt className="text-[#4c453b]">Less: Shop Overheads & Wages</dt>
              <dd className="font-mono-num text-[#4c453b]">
                -{formatINR(pnl.shopExpenses)}
              </dd>
            </div>
            <div className="px-6 py-4 flex justify-between bg-[#f2eadc]">
              <dt className="font-display text-[17px] font-semibold text-[#0b0a08]">
                Net Shop Profit ({pnl.netMarginPct}%)
              </dt>
              <dd
                className={`font-mono-num text-[18px] font-semibold ${
                  pnl.netProfit >= 0 ? 'text-[#166534]' : 'text-[#991b1b]'
                }`}
              >
                {formatINR(pnl.netProfit)}
              </dd>
            </div>
            <div className="px-6 py-3 flex justify-between">
              <dt className="text-[#7a7265]">Owner Personal Expenses (Excluded)</dt>
              <dd className="font-mono-num text-[#5c1220]">
                {formatINR(pnl.personalExpenses)}
              </dd>
            </div>
            <div className="px-6 py-3 flex justify-between">
              <dt className="text-[#7a7265]">Net GST Estimate Payable</dt>
              <dd className="font-mono-num text-[#4c453b]">
                {formatINR(pnl.netGstPayable)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="xl:col-span-7 bg-[#faf7f1] border border-[#e2d7c3] rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-[20px] font-semibold text-[#0b0a08]">
                Sales &amp; Profit Trend
              </h2>
              <p className="text-[12.5px] text-[#7a7265] mt-0.5">
                Running cumulative performance across every recorded transaction date
              </p>
            </div>
            <div className="flex items-center gap-0.5 rounded-md border border-[#d6c7ac] bg-[#f2eadc] p-0.5 text-[11.5px]">
              {(
                [
                  { id: 'netProfit', label: 'Profit' },
                  { id: 'sales', label: 'Sales' },
                  { id: 'personal', label: 'Personal' },
                  { id: 'all', label: 'All' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTrendMode(tab.id)}
                  className={`px-2.5 py-1 rounded text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    trendMode === tab.id
                      ? 'bg-[#2b4999] text-white'
                      : 'text-[#4c453b] hover:text-[#0b0a08]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          <MarketLineChart
            data={marketSeries}
            series={trendSeries}
            height={295}
            highlightKey={trendMode === 'all' ? 'netProfit' : trendMode}
          />
          {trendMode === 'all' && (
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
                Personal Drawings
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Category Margin Breakdown */}
      <div className="bg-[#faf7f1] border border-[#e2d7c3] rounded-xl p-6">
        <div className="mb-5">
          <h2 className="font-display text-[21px] font-semibold text-[#0b0a08]">
            Profit by Cloth Category
          </h2>
          <p className="text-[12.5px] text-[#7a7265] mt-0.5">
            Sales vs gross profit across sarees, suitings, kids cloth, readymades, and essentials
          </p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
          <div className="xl:col-span-7 h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryRows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e8dfd0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#4c453b', fontSize: 11 }}
                  axisLine={{ stroke: '#e2d7c3' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                  tick={{ fill: '#7a7265', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v) => formatINR(Number(v))}
                  contentStyle={{
                    backgroundColor: '#faf7f1',
                    borderColor: '#d6c7ac',
                    borderRadius: '8px',
                    fontSize: '12.5px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="sales" name="Sales" fill="#5c1220" radius={[4, 4, 0, 0]} />
                <Bar dataKey="profit" name="Gross Profit" fill="#9a7b3f" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="xl:col-span-5 overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-[#e2d7c3] font-mono-num text-[11px] uppercase text-[#7a7265]">
                  <th className="py-2 font-medium">Category</th>
                  <th className="py-2 font-medium text-right">Sales</th>
                  <th className="py-2 font-medium text-right">Profit</th>
                  <th className="py-2 font-medium text-right">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ece3d2]">
                {categoryRows.map((row) => (
                  <tr key={row.category}>
                    <td className="py-2.5 font-medium text-[#0b0a08]">{row.label}</td>
                    <td className="py-2.5 font-mono-num text-right text-[#4c453b]">
                      {formatINR(row.sales)}
                    </td>
                    <td className="py-2.5 font-mono-num text-right text-[#166534] font-medium">
                      {formatINR(row.profit)}
                    </td>
                    <td className="py-2.5 font-mono-num text-right text-[#7a7265]">
                      {row.marginPct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
