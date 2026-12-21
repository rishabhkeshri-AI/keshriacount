import { useMemo, useState } from 'react';
import { Download, Plus, Printer, Search, Trash2 } from 'lucide-react';
import type { CustomSheet, TransactionRecord, TransactionType } from '../types/store';
import { CATEGORY_LABELS } from '../types/store';
import {
  buildSpreadsheetCsv,
  formatDateShort,
  formatINR,
} from '../utils/finance';

interface SpreadsheetViewProps {
  transactions: TransactionRecord[];
  sheets: CustomSheet[];
  onRequestDeleteTransaction: (tx: TransactionRecord) => void;
  onUpdateSheetCell: (
    sheetId: string,
    rowIndex: number,
    column: string,
    value: string
  ) => void;
  onAddSheetRow: (sheetId: string) => void;
  onRequestDeleteSheet: (sheet: CustomSheet, onAfterDelete: () => void) => void;
  onOpenManualEntry: () => void;
  onAskVoiceSpreadsheet: () => void;
}

function downloadCsv(filename: string, csvText: string) {
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function SpreadsheetView({
  transactions,
  sheets,
  onRequestDeleteTransaction,
  onUpdateSheetCell,
  onAddSheetRow,
  onRequestDeleteSheet,
  onOpenManualEntry,
  onAskVoiceSpreadsheet,
}: SpreadsheetViewProps) {
  const [selectedTab, setSelectedTab] = useState<string>('master-ledger');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');

  const activeSheet = useMemo(
    () => sheets.find((s) => s.id === selectedTab),
    [sheets, selectedTab]
  );

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (!q) return true;
      return (
        tx.itemName.toLowerCase().includes(q) ||
        (tx.company || '').toLowerCase().includes(q) ||
        tx.partyName.toLowerCase().includes(q) ||
        (tx.customerAddress || '').toLowerCase().includes(q) ||
        (tx.customerPhone || '').toLowerCase().includes(q) ||
        CATEGORY_LABELS[tx.category].toLowerCase().includes(q)
      );
    });
  }, [transactions, search, typeFilter]);

  const masterTotal = useMemo(
    () =>
      filteredTx.reduce((sum, tx) => {
        const sign = tx.type === 'sale' || tx.type === 'udhar_payment' ? 1 : -1;
        return sum + sign * tx.amount;
      }, 0),
    [filteredTx]
  );

  const handleExportMasterCsv = () => {
    const columns = [
      'Date',
      'Type',
      'Category',
      'Company',
      'Item',
      'Qty',
      'Unit',
      'Unit Price',
      'GST %',
      'Total (INR)',
      'Payment Mode',
      'Party',
      'Customer Address',
      'Customer Phone',
      'Source',
    ];
    const rows = filteredTx.map((t) => ({
      Date: t.date,
      Type: t.type,
      Category: CATEGORY_LABELS[t.category],
      Company: t.company || '',
      Item: t.itemName,
      Qty: t.quantity,
      Unit: t.unit,
      'Unit Price': t.unitPrice,
      'GST %': t.gstRate,
      'Total (INR)': t.amount,
      'Payment Mode': t.paymentMode,
      Party: t.partyName,
      'Customer Address': t.customerAddress || '',
      'Customer Phone': t.customerPhone || '',
      Source: t.source,
    }));
    downloadCsv('keshri-synthetics-ledger.csv', buildSpreadsheetCsv(columns, rows));
  };

  const handleExportCustomSheet = (sheet: CustomSheet) => {
    const slug = sheet.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadCsv(`${slug}.csv`, buildSpreadsheetCsv(sheet.columns, sheet.rows));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] font-semibold text-[#0b0a08] leading-tight">
            Spreadsheets <span className="italic text-[#5c1220]">& Master Ledger</span>
          </h1>
          <p className="text-[14px] text-[#7a7265] mt-1">
            Inspect every accounting entry or edit custom sheets created by talking to the AI.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={onAskVoiceSpreadsheet}
            className="px-3.5 py-2 rounded-lg border border-[#9a7b3f] bg-[#f2eadc] text-[13px] font-medium text-[#0b0a08] hover:bg-[#e9decb] cursor-pointer whitespace-nowrap"
          >
            Create Sheet by Voice
          </button>
          <button
            type="button"
            onClick={onOpenManualEntry}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#5c1220] text-[#faf7f1] text-[13px] font-medium hover:bg-[#430c17] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Entry</span>
          </button>
        </div>
      </div>

      {/* Sheet Switcher Tabs */}
      <div
        role="tablist"
        aria-label="Available spreadsheets"
        className="flex items-center gap-1.5 border-b border-[#e2d7c3] overflow-x-auto no-print"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedTab === 'master-ledger'}
          onClick={() => setSelectedTab('master-ledger')}
          className={`px-4 py-2.5 text-[13px] font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            selectedTab === 'master-ledger'
              ? 'border-[#5c1220] text-[#5c1220]'
              : 'border-transparent text-[#7a7265] hover:text-[#0b0a08]'
          }`}
        >
          Master Store Ledger ({transactions.length})
        </button>
        {sheets.map((sheet) => (
          <button
            key={sheet.id}
            type="button"
            role="tab"
            aria-selected={selectedTab === sheet.id}
            onClick={() => setSelectedTab(sheet.id)}
            className={`px-4 py-2.5 text-[13px] font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedTab === sheet.id
                ? 'border-[#5c1220] text-[#5c1220]'
                : 'border-transparent text-[#7a7265] hover:text-[#0b0a08]'
            }`}
          >
            {sheet.title}
          </button>
        ))}
      </div>

      {/* Master Ledger Grid */}
      {!activeSheet ? (
        <div className="bg-[#faf7f1] border border-[#e2d7c3] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#f5efe3] border-b border-[#e2d7c3] flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#7a7265] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  aria-label="Search ledger entries"
                  placeholder="Search item, party, category..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 w-60 rounded-lg border border-[#d6c7ac] bg-[#faf7f1] text-[13px] text-[#0b0a08] focus:outline-none focus:border-[#5c1220]"
                />
              </div>
              <select
                aria-label="Filter by entry type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | TransactionType)}
                className="px-3 py-1.5 rounded-lg border border-[#d6c7ac] bg-[#faf7f1] text-[13px] text-[#0b0a08]"
              >
                <option value="all">All Types</option>
                <option value="sale">Sales</option>
                <option value="purchase">Purchases</option>
                <option value="shop_expense">Shop Expenses</option>
                <option value="personal_expense">Personal Expenses</option>
                <option value="savings">Savings Added</option>
                <option value="savings_withdrawal">Savings Withdrawn</option>
                <option value="udhar_payment">Udhar Collected</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportMasterCsv}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d6c7ac] bg-[#faf7f1] text-[12.5px] font-medium text-[#0b0a08] hover:border-[#5c1220] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d6c7ac] bg-[#faf7f1] text-[12.5px] font-medium text-[#0b0a08] hover:border-[#5c1220] cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1160px] text-left border-collapse">
              <thead>
                <tr className="bg-[#f2eadc]/60 border-b border-[#e2d7c3] font-mono-num text-[11px] uppercase tracking-[0.06em] text-[#7a7265]">
                  <th className="py-2.5 px-4 font-medium">Date</th>
                  <th className="py-2.5 px-3 font-medium">Type</th>
                  <th className="py-2.5 px-3 font-medium">Category</th>
                  <th className="py-2.5 px-3 font-medium">Company</th>
                  <th className="py-2.5 px-3 font-medium">Item / Description</th>
                  <th className="py-2.5 px-3 font-medium text-right">Qty</th>
                  <th className="py-2.5 px-3 font-medium text-right">Rate</th>
                  <th className="py-2.5 px-3 font-medium text-right">GST</th>
                  <th className="py-2.5 px-3 font-medium text-right">Amount</th>
                  <th className="py-2.5 px-3 font-medium">Party</th>
                  <th className="py-2.5 px-3 font-medium">Address</th>
                  <th className="py-2.5 px-3 font-medium">Phone</th>
                  <th className="py-2.5 px-3 font-medium">Mode</th>
                  <th className="py-2.5 px-3 font-medium text-center no-print">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ece3d2] text-[12.5px]">
                {filteredTx.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="py-10 text-center text-[#7a7265]">
                      No matching accounting records found.
                    </td>
                  </tr>
                ) : (
                  filteredTx.map((tx) => {
                    const isIn =
                      tx.type === 'sale' ||
                      tx.type === 'udhar_payment' ||
                      tx.type === 'savings';
                    return (
                      <tr key={tx.id} className="hover:bg-[#f5efe3]/60">
                        <td className="py-2.5 px-4 font-mono-num text-[12px] text-[#4c453b] whitespace-nowrap">
                          {formatDateShort(tx.date)}
                        </td>
                        <td className="py-2.5 px-3 text-[#4c453b] capitalize whitespace-nowrap">
                          {tx.type.replace('_', ' ')}
                        </td>
                        <td className="py-2.5 px-3 text-[#4c453b] whitespace-nowrap">
                          {CATEGORY_LABELS[tx.category]}
                        </td>
                        <td className="py-2.5 px-3 text-[#4c453b] whitespace-nowrap">
                          {tx.company || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-[#0b0a08]">
                          {tx.itemName}
                          {tx.source === 'voice' && (
                            <span className="ml-1.5 font-mono-num text-[10px] text-[#9a7b3f] font-normal">
                              Voice
                            </span>
                          )}
                          {tx.source === 'bill_scan' && (
                            <span className="ml-1.5 font-mono-num text-[10px] text-[#5c1220] font-normal">
                              Bill Scan
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono-num text-right whitespace-nowrap">
                          {tx.quantity} {tx.unit}
                        </td>
                        <td className="py-2.5 px-3 font-mono-num text-right whitespace-nowrap">
                          {formatINR(tx.unitPrice)}
                        </td>
                        <td className="py-2.5 px-3 font-mono-num text-right text-[#7a7265] whitespace-nowrap">
                          {tx.gstRate}%
                        </td>
                        <td
                          className={`py-2.5 px-3 font-mono-num text-right font-semibold whitespace-nowrap ${
                            isIn ? 'text-[#166534]' : 'text-[#0b0a08]'
                          }`}
                        >
                          {isIn ? '+' : '-'}
                          {formatINR(tx.amount)}
                        </td>
                        <td className="py-2.5 px-3 text-[#4c453b] whitespace-nowrap">
                          {tx.partyName}
                        </td>
                        <td className="py-2.5 px-3 text-[#4c453b] max-w-[180px] truncate" title={tx.customerAddress || ''}>
                          {tx.customerAddress || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-mono-num text-[11.5px] text-[#4c453b] whitespace-nowrap">
                          {tx.customerPhone || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-mono-num text-[11px] uppercase text-[#7a7265] whitespace-nowrap">
                          {tx.paymentMode}
                        </td>
                        <td className="py-2.5 px-3 text-center no-print">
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
              <tfoot>
                <tr className="bg-[#f2eadc] border-t border-[#d6c7ac] font-mono-num text-[13px] font-semibold">
                  <td colSpan={8} className="py-3 px-4 text-right text-[#4c453b]">
                    Filtered Net Cash Flow ({filteredTx.length} rows)
                  </td>
                  <td
                    className={`py-3 px-3 text-right ${
                      masterTotal >= 0 ? 'text-[#166534]' : 'text-[#991b1b]'
                    }`}
                  >
                    {formatINR(masterTotal, true)}
                  </td>
                  <td colSpan={5} />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        /* Editable Voice-Created Custom Spreadsheet */
        <div className="bg-[#faf7f1] border border-[#e2d7c3] rounded-xl overflow-hidden">
          <div className="px-5 py-4 bg-[#f5efe3] border-b border-[#e2d7c3] flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-[22px] font-semibold text-[#0b0a08]">
                {activeSheet.title}
              </h2>
              <p className="text-[12.5px] text-[#7a7265] mt-0.5">
                {activeSheet.description}
                {activeSheet.createdByVoice ? ' · Created via Voice AI' : ''}
              </p>
            </div>
            <div className="flex items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => onAddSheetRow(activeSheet.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d6c7ac] bg-[#faf7f1] text-[12.5px] font-medium text-[#0b0a08] hover:border-[#5c1220] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Row</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportCustomSheet(activeSheet)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5c1220] text-[#faf7f1] text-[12.5px] font-medium hover:bg-[#430c17] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onRequestDeleteSheet(activeSheet, () =>
                    setSelectedTab('master-ledger')
                  )
                }
                aria-label={`Delete spreadsheet ${activeSheet.title}`}
                className="p-2 rounded-lg border border-[#d6c7ac] bg-[#faf7f1] text-[#7a7265] hover:bg-[#991b1b]/10 hover:text-[#991b1b] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f2eadc]/60 border-b border-[#e2d7c3] font-mono-num text-[11px] uppercase tracking-[0.06em] text-[#7a7265]">
                  <th className="py-2.5 px-3 w-10 text-center">#</th>
                  {activeSheet.columns.map((col) => (
                    <th key={col} className="py-2.5 px-3 font-medium border-l border-[#e2d7c3]">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2d7c3] text-[13px]">
                {activeSheet.rows.map((row, rowIndex) => (
                  <tr key={`${activeSheet.id}-row-${rowIndex}`}>
                    <td className="py-2 px-3 text-center font-mono-num text-[11px] text-[#7a7265] bg-[#f5efe3]/50">
                      {rowIndex + 1}
                    </td>
                    {activeSheet.columns.map((col) => (
                      <td key={col} className="p-0 border-l border-[#e2d7c3]">
                        <input
                          type="text"
                          aria-label={`${col} row ${rowIndex + 1}`}
                          value={String(row[col] ?? '')}
                          onChange={(e) =>
                            onUpdateSheetCell(
                              activeSheet.id,
                              rowIndex,
                              col,
                              e.target.value
                            )
                          }
                          className="w-full px-3 py-2.5 bg-transparent focus:bg-[#fffdf9] focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#5c1220] text-[#0b0a08] font-mono-num text-[12.5px]"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
