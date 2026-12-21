import {
  type AiAction,
  type AppView,
  type BackupSettings,
  type BillScanResult,
  type CategoryBreakdownPoint,
  CATEGORY_LABELS,
  type InventoryItem,
  type InventoryValuation,
  type MonthlyPnLPoint,
  type PnLSummary,
  STORE_CATEGORIES,
  type StoreCategory,
  type StoreState,
  type TransactionRecord,
} from '../types/store';

export function formatINR(amount: number, showSign = false): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const abs = Math.abs(safe);
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(abs);
  if (safe < 0) return `-₹${formatted}`;
  if (showSign && safe > 0) return `+₹${formatted}`;
  return `₹${formatted}`;
}

export function formatDateShort(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

export function sanitizeIdSegment(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'item'
  );
}

/**
 * Pure P&L computation isolating personal expenses from business net profit.
 */
export function calculatePnLSummary(
  transactions: TransactionRecord[],
  monthFilter?: string // optional YYYY-MM
): PnLSummary {
  const filtered = monthFilter
    ? transactions.filter((t) => t.date.startsWith(monthFilter))
    : transactions;

  let totalSales = 0;
  let totalPurchases = 0;
  let estimatedCogs = 0;
  let shopExpenses = 0;
  let personalExpenses = 0;
  let savingsDeposits = 0;
  let savingsWithdrawals = 0;
  let gstCollected = 0;
  let gstPaid = 0;
  let cashCollected = 0;
  let upiCollected = 0;
  let creditSales = 0;
  let udharCollected = 0;

  for (const tx of filtered) {
    const amount = Number.isFinite(tx.amount) ? tx.amount : 0;
    const gstRate = Number.isFinite(tx.gstRate) ? Math.max(0, tx.gstRate) : 0;
    const gstPortion =
      gstRate > 0 ? amount - amount / (1 + gstRate / 100) : 0;

    if (tx.type === 'sale') {
      totalSales += amount;
      gstCollected += gstPortion;
      if (tx.costPrice !== undefined && Number.isFinite(tx.costPrice)) {
        estimatedCogs += tx.costPrice * Math.max(1, tx.quantity || 1);
      } else {
        estimatedCogs += amount * 0.68;
      }
      if (tx.paymentMode === 'cash') cashCollected += amount;
      if (tx.paymentMode === 'upi' || tx.paymentMode === 'card' || tx.paymentMode === 'bank') {
        upiCollected += amount;
      }
      if (tx.paymentMode === 'credit') creditSales += amount;
    } else if (tx.type === 'purchase') {
      totalPurchases += amount;
      gstPaid += gstPortion;
    } else if (tx.type === 'shop_expense') {
      shopExpenses += amount;
      gstPaid += gstPortion;
    } else if (tx.type === 'personal_expense') {
      personalExpenses += amount;
    } else if (tx.type === 'savings') {
      savingsDeposits += amount;
    } else if (tx.type === 'savings_withdrawal') {
      savingsWithdrawals += amount;
    } else if (tx.type === 'udhar_payment') {
      udharCollected += amount;
      if (tx.paymentMode === 'cash') cashCollected += amount;
      if (tx.paymentMode === 'upi' || tx.paymentMode === 'bank' || tx.paymentMode === 'card') {
        upiCollected += amount;
      }
    }
  }

  const grossProfit = totalSales - estimatedCogs;
  const netProfit = grossProfit - shopExpenses;
  const grossMarginPct = totalSales > 0 ? (grossProfit / totalSales) * 100 : 0;
  const netMarginPct = totalSales > 0 ? (netProfit / totalSales) * 100 : 0;

  return {
    totalSales: Math.round(totalSales),
    totalPurchases: Math.round(totalPurchases),
    estimatedCogs: Math.round(estimatedCogs),
    grossProfit: Math.round(grossProfit),
    grossMarginPct: Number(grossMarginPct.toFixed(1)),
    shopExpenses: Math.round(shopExpenses),
    netProfit: Math.round(netProfit),
    netMarginPct: Number(netMarginPct.toFixed(1)),
    personalExpenses: Math.round(personalExpenses),
    totalSavings: Math.round(savingsDeposits - savingsWithdrawals),
    savingsDeposits: Math.round(savingsDeposits),
    savingsWithdrawals: Math.round(savingsWithdrawals),
    gstCollected: Math.round(gstCollected),
    gstPaid: Math.round(gstPaid),
    netGstPayable: Math.round(Math.max(0, gstCollected - gstPaid)),
    cashCollected: Math.round(cashCollected),
    upiCollected: Math.round(upiCollected),
    creditSales: Math.round(creditSales),
    udharCollected: Math.round(udharCollected),
    transactionCount: filtered.length,
  };
}

export function calculateMonthlySeries(
  transactions: TransactionRecord[]
): MonthlyPnLPoint[] {
  const byMonth = new Map<
    string,
    { sales: number; purchases: number; cogs: number; expenses: number; personal: number }
  >();

  for (const tx of transactions) {
    const key = tx.date.slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(key)) continue;
    const bucket = byMonth.get(key) ?? {
      sales: 0,
      purchases: 0,
      cogs: 0,
      expenses: 0,
      personal: 0,
    };
    if (tx.type === 'sale') {
      bucket.sales += tx.amount;
      bucket.cogs +=
        tx.costPrice !== undefined
          ? tx.costPrice * Math.max(1, tx.quantity || 1)
          : tx.amount * 0.68;
    } else if (tx.type === 'purchase') {
      bucket.purchases += tx.amount;
    } else if (tx.type === 'shop_expense') {
      bucket.expenses += tx.amount;
    } else if (tx.type === 'personal_expense') {
      bucket.personal += tx.amount;
    }
    byMonth.set(key, bucket);
  }

  return Array.from(byMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, v]) => {
      const d = new Date(`${monthKey}-01T00:00:00`);
      const label = Number.isNaN(d.getTime())
        ? monthKey
        : d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const netProfit = Math.round(v.sales - v.cogs - v.expenses);
      return {
        monthKey,
        label,
        sales: Math.round(v.sales),
        purchases: Math.round(v.purchases),
        expenses: Math.round(v.expenses),
        netProfit,
        personal: Math.round(v.personal),
      };
    });
}

export interface MarketSeriesPoint {
  date: string;
  label: string;
  shortLabel: string;
  sales: number;
  expenses: number;
  netProfit: number;
  personal: number;
  savings: number;
  dailySales: number;
  dailyNetProfit: number;
  dailyPersonal: number;
  dailySavings: number;
}

/**
 * Pure date-by-date running financial series built solely from real recorded
 * transactions, formatted for the sharp market-style line graph.
 */
export function calculateMarketSeries(
  transactions: TransactionRecord[]
): MarketSeriesPoint[] {
  const byDate = new Map<
    string,
    { sales: number; cogs: number; expenses: number; personal: number; savingsNet: number }
  >();

  for (const tx of transactions) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tx.date)) continue;
    const bucket = byDate.get(tx.date) ?? {
      sales: 0,
      cogs: 0,
      expenses: 0,
      personal: 0,
      savingsNet: 0,
    };
    const amount = Number.isFinite(tx.amount) ? tx.amount : 0;
    if (tx.type === 'sale') {
      bucket.sales += amount;
      bucket.cogs +=
        tx.costPrice !== undefined && Number.isFinite(tx.costPrice)
          ? tx.costPrice * Math.max(1, tx.quantity || 1)
          : amount * 0.68;
    } else if (tx.type === 'shop_expense') {
      bucket.expenses += amount;
    } else if (tx.type === 'personal_expense') {
      bucket.personal += amount;
    } else if (tx.type === 'savings') {
      bucket.savingsNet += amount;
    } else if (tx.type === 'savings_withdrawal') {
      bucket.savingsNet -= amount;
    }
    byDate.set(tx.date, bucket);
  }

  let runSales = 0;
  let runCogs = 0;
  let runExpenses = 0;
  let runPersonal = 0;
  let runSavings = 0;
  let prevMonth = '';

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => {
      runSales += v.sales;
      runCogs += v.cogs;
      runExpenses += v.expenses;
      runPersonal += v.personal;
      runSavings += v.savingsNet;

      const d = new Date(`${date}T00:00:00`);
      const monthKey = date.slice(0, 7);
      const isNewMonth = monthKey !== prevMonth;
      prevMonth = monthKey;

      const dayNum = Number.isNaN(d.getTime()) ? date.slice(8, 10) : String(d.getDate());
      const monthShort = Number.isNaN(d.getTime())
        ? monthKey
        : d.toLocaleDateString('en-IN', { month: 'short' });
      const label = Number.isNaN(d.getTime())
        ? date
        : d.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          });

      const dailyNetProfit = Math.round(v.sales - v.cogs - v.expenses);

      return {
        date,
        label,
        shortLabel: isNewMonth ? monthShort : dayNum,
        sales: Math.round(runSales),
        expenses: Math.round(runExpenses),
        netProfit: Math.round(runSales - runCogs - runExpenses),
        personal: Math.round(runPersonal),
        savings: Math.round(runSavings),
        dailySales: Math.round(v.sales),
        dailyNetProfit,
        dailyPersonal: Math.round(v.personal),
        dailySavings: Math.round(v.savingsNet),
      };
    });
}

export function calculateCategoryBreakdown(
  transactions: TransactionRecord[],
  inventory: InventoryItem[]
): CategoryBreakdownPoint[] {
  return STORE_CATEGORIES.map((category) => {
    const salesTxs = transactions.filter(
      (t) => t.type === 'sale' && t.category === category
    );
    const sales = salesTxs.reduce((acc, t) => acc + t.amount, 0);
    const cogs = salesTxs.reduce(
      (acc, t) =>
        acc +
        (t.costPrice !== undefined
          ? t.costPrice * Math.max(1, t.quantity || 1)
          : t.amount * 0.68),
      0
    );
    const profit = sales - cogs;
    const marginPct = sales > 0 ? (profit / sales) * 100 : 0;

    const invItems = inventory.filter((i) => i.category === category);
    const stockValue = invItems.reduce(
      (acc, i) => acc + i.quantity * i.costPrice,
      0
    );
    const lowStockCount = invItems.filter(
      (i) => i.quantity <= i.reorderLevel
    ).length;

    return {
      category,
      label: CATEGORY_LABELS[category],
      sales: Math.round(sales),
      profit: Math.round(profit),
      marginPct: Number(marginPct.toFixed(1)),
      stockValue: Math.round(stockValue),
      itemCount: invItems.length,
      lowStockCount,
    };
  });
}

export function calculateInventoryValuation(
  inventory: InventoryItem[]
): InventoryValuation {
  let totalCostValue = 0;
  let totalRetailValue = 0;
  let totalPieces = 0;
  let totalMetres = 0;
  const lowStockItems: InventoryItem[] = [];

  for (const item of inventory) {
    totalCostValue += item.quantity * item.costPrice;
    totalRetailValue += item.quantity * item.sellingPrice;
    if (item.unit === 'metres') {
      totalMetres += item.quantity;
    } else {
      totalPieces += item.quantity;
    }
    if (item.quantity <= item.reorderLevel) {
      lowStockItems.push(item);
    }
  }

  return {
    totalCostValue: Math.round(totalCostValue),
    totalRetailValue: Math.round(totalRetailValue),
    potentialProfit: Math.round(totalRetailValue - totalCostValue),
    totalSkus: inventory.length,
    lowStockItems,
    totalPieces: Math.round(totalPieces),
    totalMetres: Math.round(totalMetres),
  };
}

export function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildSpreadsheetCsv(
  columns: string[],
  rows: Array<Record<string, string | number>>
): string {
  const header = columns.map(escapeCsvCell).join(',');
  const lines = rows.map((row) =>
    columns.map((col) => escapeCsvCell(row[col] ?? '')).join(',')
  );
  return [header, ...lines].join('\n');
}

export function findMatchingInventoryIndex(
  inventory: InventoryItem[],
  queryName: string
): number {
  const q = queryName.toLowerCase().trim();
  if (!q) return -1;
  const exact = inventory.findIndex((i) => i.name.toLowerCase() === q);
  if (exact >= 0) return exact;
  return inventory.findIndex(
    (i) =>
      i.name.toLowerCase().includes(q) ||
      q.includes(i.name.toLowerCase()) ||
      (i.company && q.includes(i.company.toLowerCase()) && q.includes(i.subType.toLowerCase())) ||
      i.subType.toLowerCase().includes(q)
  );
}

/**
 * Mandatory unified transaction recorder:
 * ALWAYS deducts stock on sale, adds stock on purchase, and syncs credit Khata.
 */
export function recordTransactionWithStockSync(
  prev: StoreState,
  txInput: TransactionRecord
): {
  nextState: StoreState;
  adjustedItem?: InventoryItem;
  summary: string;
} {
  let inventory = [...prev.inventory];
  let khata = [...prev.khata];
  const nowIso = new Date().toISOString();
  const qty = Math.max(0.1, Number(txInput.quantity) || 1);
  let adjustedItem: InventoryItem | undefined;

  let derivedCost = txInput.costPrice;
  let derivedCompany = txInput.company;

  const invIdx =
    txInput.type === 'sale' || txInput.type === 'purchase'
      ? findMatchingInventoryIndex(inventory, txInput.itemName)
      : -1;

  if (invIdx >= 0) {
    const current = inventory[invIdx];
    if (derivedCost === undefined) derivedCost = current.costPrice;
    if (!derivedCompany) derivedCompany = current.company || current.supplier;
    const delta = txInput.type === 'sale' ? -qty : qty;
    const updated: InventoryItem = {
      ...current,
      quantity: Math.max(0, Number((current.quantity + delta).toFixed(2))),
      updatedAt: nowIso,
    };
    inventory[invIdx] = updated;
    adjustedItem = updated;
  }

  const finalTx: TransactionRecord = {
    ...txInput,
    company: derivedCompany?.trim() || txInput.company,
    costPrice: derivedCost,
    quantity: qty,
  };

  const transactions = [finalTx, ...prev.transactions];

  // Auto-sync credit sale or purchase to Khata
  if (finalTx.paymentMode === 'credit' && finalTx.partyName.trim()) {
    const role = finalTx.type === 'purchase' ? 'supplier' : 'customer';
    const kIdx = khata.findIndex(
      (k) =>
        k.name.toLowerCase() === finalTx.partyName.trim().toLowerCase() &&
        k.role === role
    );
    if (kIdx >= 0) {
      khata[kIdx] = {
        ...khata[kIdx],
        balance: Math.round(khata[kIdx].balance + finalTx.amount),
        phone: finalTx.customerPhone || khata[kIdx].phone,
        address: finalTx.customerAddress || khata[kIdx].address,
        lastActivityDate: finalTx.date,
      };
    } else {
      khata = [
        {
          id: makeId('kh'),
          name: finalTx.partyName.trim(),
          role,
          phone: finalTx.customerPhone || '',
          address: finalTx.customerAddress,
          balance: Math.round(finalTx.amount),
          lastActivityDate: finalTx.date,
          notes: `Added from entry: ${finalTx.itemName}`,
        },
        ...khata,
      ];
    }
  }

  const label =
    finalTx.type === 'sale'
      ? 'Sale'
      : finalTx.type === 'purchase'
        ? 'Purchase'
        : finalTx.type === 'personal_expense'
          ? 'Personal Expense'
          : finalTx.type === 'shop_expense'
            ? 'Shop Expense'
            : finalTx.type === 'savings'
              ? 'Savings Added'
              : finalTx.type === 'savings_withdrawal'
                ? 'Savings Withdrawal'
                : 'Udhar Payment';

  const stockNote = adjustedItem
    ? ` · Stock ${adjustedItem.name} → ${adjustedItem.quantity} ${adjustedItem.unit}`
    : '';

  return {
    nextState: {
      ...prev,
      transactions,
      inventory,
      khata,
    },
    adjustedItem,
    summary: `${label}: ${finalTx.itemName} (${formatINR(finalTx.amount)})${stockNote}`,
  };
}

/**
 * Install every selected item from a scanned wholesale bill into Stock Inventory
 * AND record the purchase bill voucher in the ledger (+ supplier Khata if credit).
 */
export function installScannedBillItems(
  prev: StoreState,
  bill: BillScanResult
): {
  nextState: StoreState;
  addedCount: number;
  updatedCount: number;
  summary: string;
} {
  let inventory = [...prev.inventory];
  let transactions = [...prev.transactions];
  let khata = [...prev.khata];
  const nowIso = new Date().toISOString();
  const billDate = /^\d{4}-\d{2}-\d{2}$/.test(bill.billDate) ? bill.billDate : todayISO();
  const selectedItems = bill.items.filter((i) => i.selected && i.name.trim());
  let addedCount = 0;
  let updatedCount = 0;

  for (const row of selectedItems) {
    const qty = Math.max(0.1, Number(row.quantity) || 1);
    const cost = Math.max(0, Math.round(Number(row.costPrice) || 0));
    const sell = Math.max(cost, Math.round(Number(row.sellingPrice) || Math.round(cost * 1.4)));
    const companyName = (row.company || bill.supplierName || 'Wholesale Mill').trim();
    const existingIdx = findMatchingInventoryIndex(inventory, row.name);

    if (existingIdx >= 0) {
      const curr = inventory[existingIdx];
      inventory[existingIdx] = {
        ...curr,
        quantity: Number((curr.quantity + qty).toFixed(2)),
        costPrice: cost > 0 ? cost : curr.costPrice,
        sellingPrice: sell > 0 ? sell : curr.sellingPrice,
        company: curr.company || companyName,
        supplier: bill.supplierName || curr.supplier,
        updatedAt: nowIso,
      };
      updatedCount += 1;
    } else {
      inventory = [
        {
          id: makeId('inv'),
          sku: `SKS-${row.category.slice(0, 3).toUpperCase()}-${inventory.length + 101}`,
          name: row.name.trim(),
          company: companyName,
          category: row.category,
          subType: row.subType || CATEGORY_LABELS[row.category],
          unit: row.unit,
          quantity: qty,
          reorderLevel: Math.max(5, Math.round(qty * 0.3)),
          costPrice: cost,
          sellingPrice: sell,
          supplier: bill.supplierName || companyName,
          shelfLocation: 'Main Store · New Lot',
          updatedAt: nowIso,
        },
        ...inventory,
      ];
      addedCount += 1;
    }

    const lineTotal = Math.round(qty * cost);
    transactions = [
      {
        id: makeId('tx'),
        date: billDate,
        type: 'purchase',
        category: row.category,
        itemName: `${row.name.trim()} (Bill ${bill.invoiceNo || 'Scan'})`,
        company: companyName,
        quantity: qty,
        unit: row.unit,
        unitPrice: cost,
        costPrice: cost,
        gstRate: Number.isFinite(row.gstRate) ? row.gstRate : 5,
        amount: lineTotal,
        paymentMode: bill.paymentMode || 'bank',
        partyName: bill.supplierName || companyName,
        invoiceNo: bill.invoiceNo || undefined,
        notes: 'Auto-installed from bill photo scan',
        source: 'bill_scan',
        createdAt: nowIso,
      },
      ...transactions,
    ];
  }

  // Update Supplier Khata if credit bill
  const totalBillAmt =
    bill.totalAmount > 0
      ? Math.round(bill.totalAmount)
      : selectedItems.reduce((s, r) => s + Math.round(r.quantity * r.costPrice), 0);

  if (bill.paymentMode === 'credit' && bill.supplierName.trim() && totalBillAmt > 0) {
    const kIdx = khata.findIndex(
      (k) =>
        k.name.toLowerCase() === bill.supplierName.trim().toLowerCase() &&
        k.role === 'supplier'
    );
    if (kIdx >= 0) {
      khata[kIdx] = {
        ...khata[kIdx],
        balance: Math.round(khata[kIdx].balance + totalBillAmt),
        lastActivityDate: billDate,
      };
    } else {
      khata = [
        {
          id: makeId('kh'),
          name: bill.supplierName.trim(),
          role: 'supplier',
          phone: '',
          balance: totalBillAmt,
          lastActivityDate: billDate,
          notes: `Bill #${bill.invoiceNo || 'Scan'} installed via photo scanner`,
        },
        ...khata,
      ];
    }
  }

  return {
    nextState: { ...prev, inventory, transactions, khata },
    addedCount,
    updatedCount,
    summary: `Bill installed: ${addedCount} new SKU${addedCount === 1 ? '' : 's'}, ${updatedCount} restocked (${formatINR(totalBillAmt)})`,
  };
}

/**
 * Pure helper to determine whether a scheduled PDF full-database backup is due.
 */
export function isBackupDue(
  settings: BackupSettings,
  nowMs: number = Date.now()
): boolean {
  if (!settings.autoDownloadEnabled || settings.intervalWeeks <= 0) {
    return false;
  }
  if (!settings.lastBackupAt) {
    return true;
  }
  const lastMs = new Date(settings.lastBackupAt).getTime();
  if (Number.isNaN(lastMs)) return true;
  const intervalMs = settings.intervalWeeks * 7 * 24 * 60 * 60 * 1000;
  return nowMs - lastMs >= intervalMs;
}

export function getNextBackupDate(settings: BackupSettings): string | null {
  if (settings.intervalWeeks <= 0) return null;
  const baseMs = settings.lastBackupAt
    ? new Date(settings.lastBackupAt).getTime()
    : Date.now();
  if (Number.isNaN(baseMs)) return null;
  const nextMs = baseMs + settings.intervalWeeks * 7 * 24 * 60 * 60 * 1000;
  return new Date(nextMs).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Pure reducer applying structured AI voice/typed commands to store state.
 */
export function applyAiActionsToState(
  prev: StoreState,
  actions: AiAction[],
  language: 'hi' | 'en' | 'hinglish' = 'en'
): {
  nextState: StoreState;
  summaries: string[];
  targetView?: AppView;
  shouldDownloadPdf?: boolean;
} {
  let state: StoreState = {
    transactions: [...prev.transactions],
    inventory: [...prev.inventory],
    khata: [...prev.khata],
    sheets: [...prev.sheets],
  };
  const summaries: string[] = [];
  const stockAdjustedInBatch = new Set<string>();
  let targetView: AppView | undefined;
  let shouldDownloadPdf = false;
  const nowIso = new Date().toISOString();

  for (const action of actions) {
    switch (action.type) {
      case 'add_transaction': {
        const p = action.payload;
        const qty = Math.max(0.1, Number(p.quantity) || 1);
        const computedAmount =
          p.amount && Number.isFinite(p.amount) && p.amount > 0
            ? Math.round(p.amount)
            : Math.round((Number(p.unitPrice) || 0) * qty);
        const unitPrice =
          Number.isFinite(p.unitPrice) && p.unitPrice > 0
            ? Math.round(p.unitPrice)
            : Math.round(computedAmount / qty);

        const newTx: TransactionRecord = {
          id: makeId('tx'),
          date: p.date && /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : todayISO(),
          type: p.txType,
          category: p.category,
          itemName: p.itemName.trim(),
          company: p.company?.trim(),
          quantity: qty,
          unit: p.unit || 'pcs',
          unitPrice,
          costPrice: p.costPrice,
          gstRate:
            p.gstRate ??
            (p.txType === 'personal_expense' ||
            p.txType === 'savings' ||
            p.txType === 'savings_withdrawal'
              ? 0
              : 5),
          amount: computedAmount,
          paymentMode: p.paymentMode || 'cash',
          partyName:
            p.partyName?.trim() ||
            (p.txType === 'savings' || p.txType === 'savings_withdrawal'
              ? 'Shop Savings'
              : 'Walk-in Customer'),
          customerAddress: p.customerAddress?.trim(),
          customerPhone: p.customerPhone?.trim(),
          invoiceNo:
            p.txType === 'sale'
              ? `SKS-${String(state.transactions.length + 101)}`
              : undefined,
          notes: p.notes,
          source: 'voice',
          language,
          createdAt: nowIso,
        };

        const outcome = recordTransactionWithStockSync(state, newTx);
        state = outcome.nextState;
        if (outcome.adjustedItem) {
          stockAdjustedInBatch.add(outcome.adjustedItem.id);
        }
        summaries.push(outcome.summary);
        break;
      }

      case 'update_stock': {
        const p = action.payload;
        const idx = findMatchingInventoryIndex(state.inventory, p.itemName);
        if (idx >= 0) {
          const current = state.inventory[idx];
          if (stockAdjustedInBatch.has(current.id) && p.setQuantity === undefined) {
            break;
          }
          const nextQty =
            p.setQuantity !== undefined
              ? Math.max(0, p.setQuantity)
              : Math.max(0, current.quantity + (p.deltaQuantity ?? 0));
          const updatedInv = [...state.inventory];
          updatedInv[idx] = {
            ...current,
            quantity: Number(nextQty.toFixed(2)),
            company: p.company ?? current.company,
            costPrice: p.costPrice ?? current.costPrice,
            sellingPrice: p.sellingPrice ?? current.sellingPrice,
            supplier: p.supplier ?? current.supplier,
            shelfLocation: p.shelfLocation ?? current.shelfLocation,
            reorderLevel: p.reorderLevel ?? current.reorderLevel,
            updatedAt: nowIso,
          };
          state = { ...state, inventory: updatedInv };
          summaries.push(
            `Updated stock: ${current.name} → ${updatedInv[idx].quantity} ${current.unit}`
          );
        } else {
          const newItem: InventoryItem = {
            id: makeId('inv'),
            sku: `SKS-${sanitizeIdSegment(p.itemName).slice(0, 4).toUpperCase()}-${state.inventory.length + 1}`,
            name: p.itemName.trim(),
            company: p.company?.trim() || p.supplier || 'Direct Wholesale',
            category: p.category || 'sarees',
            subType: 'Voice Entry',
            unit: p.unit || 'pcs',
            quantity: Math.max(0, p.setQuantity ?? p.deltaQuantity ?? 0),
            reorderLevel: p.reorderLevel ?? 10,
            costPrice: Math.max(0, p.costPrice ?? 0),
            sellingPrice: Math.max(0, p.sellingPrice ?? Math.round((p.costPrice ?? 0) * 1.4)),
            supplier: p.supplier || 'Direct Wholesale',
            shelfLocation: p.shelfLocation || 'Main Counter',
            updatedAt: nowIso,
          };
          state = { ...state, inventory: [newItem, ...state.inventory] };
          summaries.push(
            `Added new stock item: ${newItem.name} (${newItem.quantity} ${newItem.unit})`
          );
        }
        break;
      }

      case 'create_spreadsheet': {
        const p = action.payload;
        const safeCols =
          p.columns.length > 0 ? p.columns : ['Item', 'Category', 'Amount'];
        const newSheet = {
          id: makeId('sh'),
          title: p.title.trim() || 'Voice Financial Sheet',
          description: p.description?.trim() || 'Created via Keshri Voice AI',
          columns: safeCols,
          rows: p.rows ?? [],
          createdByVoice: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        state = { ...state, sheets: [newSheet, ...state.sheets] };
        targetView = 'spreadsheet';
        summaries.push(
          `Created spreadsheet "${newSheet.title}" (${newSheet.rows.length} rows)`
        );
        break;
      }

      case 'append_spreadsheet_row': {
        const p = action.payload;
        const idx = state.sheets.findIndex((s) =>
          s.title.toLowerCase().includes(p.sheetTitle.toLowerCase())
        );
        if (idx >= 0) {
          const updatedSheets = [...state.sheets];
          updatedSheets[idx] = {
            ...updatedSheets[idx],
            rows: [...updatedSheets[idx].rows, p.row],
            updatedAt: nowIso,
          };
          state = { ...state, sheets: updatedSheets };
          targetView = 'spreadsheet';
          summaries.push(`Added row to "${updatedSheets[idx].title}"`);
        }
        break;
      }

      case 'settle_khata': {
        const p = action.payload;
        const idx = state.khata.findIndex(
          (k) =>
            k.name.toLowerCase().includes(p.partyName.toLowerCase()) &&
            k.role === p.role
        );
        if (idx >= 0) {
          const updatedBal = Math.max(0, state.khata[idx].balance - p.amountPaid);
          const updatedKhata = [...state.khata];
          updatedKhata[idx] = {
            ...updatedKhata[idx],
            balance: Math.round(updatedBal),
            lastActivityDate: todayISO(),
          };
          state = {
            ...state,
            khata: updatedKhata,
            transactions: [
              {
                id: makeId('tx'),
                date: todayISO(),
                type: p.role === 'customer' ? 'udhar_payment' : 'purchase',
                category: 'shop_overhead',
                itemName:
                  p.role === 'customer'
                    ? `Udhar Received — ${updatedKhata[idx].name}`
                    : `Supplier Paid — ${updatedKhata[idx].name}`,
                quantity: 1,
                unit: 'pcs',
                unitPrice: Math.round(p.amountPaid),
                gstRate: 0,
                amount: Math.round(p.amountPaid),
                paymentMode: p.paymentMode || 'cash',
                partyName: updatedKhata[idx].name,
                customerPhone: updatedKhata[idx].phone,
                customerAddress: updatedKhata[idx].address,
                notes: p.notes || 'Khata settlement via voice',
                source: 'voice',
                language,
                createdAt: nowIso,
              },
              ...state.transactions,
            ],
          };
          summaries.push(
            `Khata updated: ${updatedKhata[idx].name} paid ${formatINR(p.amountPaid)} · Balance ${formatINR(updatedBal)}`
          );
        }
        break;
      }

      case 'add_khata_entry': {
        const p = action.payload;
        const idx = state.khata.findIndex(
          (k) =>
            k.name.toLowerCase() === p.partyName.toLowerCase() &&
            k.role === p.role
        );
        const updatedKhata = [...state.khata];
        if (idx >= 0) {
          updatedKhata[idx] = {
            ...updatedKhata[idx],
            balance: Math.round(updatedKhata[idx].balance + p.amount),
            phone: p.phone || updatedKhata[idx].phone,
            address: p.address || updatedKhata[idx].address,
            lastActivityDate: todayISO(),
          };
        } else {
          updatedKhata.unshift({
            id: makeId('kh'),
            name: p.partyName.trim(),
            role: p.role,
            phone: p.phone || '',
            address: p.address,
            balance: Math.round(p.amount),
            lastActivityDate: todayISO(),
            notes: p.notes || 'Added via voice',
          });
        }
        state = { ...state, khata: updatedKhata };
        summaries.push(
          `Added ${p.role} khata: ${p.partyName} (${formatINR(p.amount)})`
        );
        break;
      }

      case 'navigate_view': {
        targetView = action.payload.view;
        summaries.push(`Opened ${action.payload.view} view`);
        break;
      }

      case 'delete_last_transaction': {
        if (state.transactions.length > 0) {
          const [removed, ...rest] = state.transactions;
          state = { ...state, transactions: rest };
          summaries.push(`Undid last entry: ${removed.itemName}`);
        }
        break;
      }

      case 'delete_transaction_by_query': {
        const q = action.payload.query.trim().toLowerCase();
        if (q) {
          const idx = state.transactions.findIndex(
            (t) =>
              t.itemName.toLowerCase().includes(q) ||
              t.partyName.toLowerCase().includes(q) ||
              (t.company || '').toLowerCase().includes(q)
          );
          if (idx >= 0) {
            const removed = state.transactions[idx];
            state = {
              ...state,
              transactions: state.transactions.filter((_, i) => i !== idx),
            };
            summaries.push(`Deleted entry: ${removed.itemName}`);
          } else {
            // If user said "delete <stock item name>", check stock inventory too
            const sIdx = findMatchingInventoryIndex(state.inventory, q);
            if (sIdx >= 0) {
              const removedStock = state.inventory[sIdx];
              state = {
                ...state,
                inventory: state.inventory.filter((_, i) => i !== sIdx),
              };
              summaries.push(`Deleted stock item: ${removedStock.name}`);
            }
          }
        }
        break;
      }

      case 'delete_stock_item_by_query': {
        const q = action.payload.query.trim().toLowerCase();
        if (q) {
          const idx = findMatchingInventoryIndex(state.inventory, q);
          if (idx >= 0) {
            const removed = state.inventory[idx];
            state = {
              ...state,
              inventory: state.inventory.filter((_, i) => i !== idx),
            };
            summaries.push(`Deleted stock item: ${removed.name}`);
          }
        }
        break;
      }

      case 'download_pdf_backup': {
        shouldDownloadPdf = true;
        summaries.push('Downloaded watermarked full-database PDF backup');
        break;
      }
    }
  }

  return {
    nextState: state,
    summaries,
    targetView,
    shouldDownloadPdf,
  };
}

export function isValidStoreCategory(value: string): value is StoreCategory {
  return value in CATEGORY_LABELS;
}
