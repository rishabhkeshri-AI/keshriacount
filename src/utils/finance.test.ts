import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAiActionsToState,
  buildSpreadsheetCsv,
  calculateCategoryBreakdown,
  calculateInventoryValuation,
  calculateMarketSeries,
  calculateMonthlySeries,
  calculatePnLSummary,
  formatINR,
  installScannedBillItems,
  isBackupDue,
  recordTransactionWithStockSync,
} from './finance';
import type { BackupSettings, StoreState, TransactionRecord } from '../types/store';

const sampleState: StoreState = {
  transactions: [
    {
      id: 't1',
      date: '2026-11-12',
      type: 'sale',
      category: 'sarees',
      itemName: 'Banarasi Silk Saree',
      company: 'Kashi Looms',
      quantity: 2,
      unit: 'pcs',
      unitPrice: 2500,
      costPrice: 1600,
      gstRate: 5,
      amount: 5000,
      paymentMode: 'upi',
      partyName: 'Walk-in Customer',
      customerAddress: 'High School Road, Simri Bakhtiyarpur',
      customerPhone: '+91 98352 11001',
      source: 'manual',
      createdAt: '2026-11-12T10:00:00Z',
    },
    {
      id: 't2',
      date: '2026-11-15',
      type: 'shop_expense',
      category: 'shop_overhead',
      itemName: 'Shop Electricity Bill',
      quantity: 1,
      unit: 'pcs',
      unitPrice: 1000,
      gstRate: 0,
      amount: 1000,
      paymentMode: 'cash',
      partyName: 'SBPDCL',
      source: 'manual',
      createdAt: '2026-11-15T10:00:00Z',
    },
    {
      id: 't3',
      date: '2026-11-18',
      type: 'personal_expense',
      category: 'personal',
      itemName: 'Family Grocery',
      quantity: 1,
      unit: 'pcs',
      unitPrice: 1500,
      gstRate: 0,
      amount: 1500,
      paymentMode: 'cash',
      partyName: 'Home',
      source: 'manual',
      createdAt: '2026-11-18T10:00:00Z',
    },
  ],
  inventory: [
    {
      id: 'i1',
      sku: 'SKS-SAR-01',
      name: 'Banarasi Silk Saree',
      company: 'Kashi Looms',
      category: 'sarees',
      subType: 'Silk',
      unit: 'pcs',
      quantity: 12,
      reorderLevel: 5,
      costPrice: 1600,
      sellingPrice: 2500,
      supplier: 'Varanasi Looms',
      shelfLocation: 'A-1',
      updatedAt: '2026-11-12T10:00:00Z',
    },
    {
      id: 'i2',
      sku: 'SKS-SUI-01',
      name: 'Raymond Suiting',
      company: 'Raymond',
      category: 'suitings',
      subType: 'Suiting',
      unit: 'metres',
      quantity: 8,
      reorderLevel: 15,
      costPrice: 450,
      sellingPrice: 720,
      supplier: 'Bhagalpur Textiles',
      shelfLocation: 'B-2',
      updatedAt: '2026-11-12T10:00:00Z',
    },
  ],
  khata: [
    {
      id: 'k1',
      name: 'Suresh Verma',
      role: 'customer',
      phone: '9876543210',
      balance: 2000,
      lastActivityDate: '2026-11-10',
    },
  ],
  sheets: [],
};

test('formatINR formats Indian currency grouping properly', () => {
  assert.equal(formatINR(124500), '₹1,24,500');
  assert.equal(formatINR(-4200), '-₹4,200');
  assert.equal(formatINR(500, true), '+₹500');
});

test('calculatePnLSummary isolates personal expenses from shop net profit', () => {
  const pnl = calculatePnLSummary(sampleState.transactions);
  assert.equal(pnl.totalSales, 5000);
  assert.equal(pnl.estimatedCogs, 3200);
  assert.equal(pnl.grossProfit, 1800);
  assert.equal(pnl.shopExpenses, 1000);
  assert.equal(pnl.netProfit, 800);
  assert.equal(pnl.personalExpenses, 1500);
  assert.equal(pnl.upiCollected, 5000);
});

test('recordTransactionWithStockSync mandatorily deducts stock on manual sale and preserves company/address/phone', () => {
  const outcome = recordTransactionWithStockSync(sampleState, {
    id: 't-manual',
    date: '2026-12-20',
    type: 'sale',
    category: 'sarees',
    itemName: 'Banarasi Silk Saree',
    quantity: 3,
    unit: 'pcs',
    unitPrice: 2600,
    gstRate: 5,
    amount: 7800,
    paymentMode: 'credit',
    partyName: 'Suresh Verma',
    customerAddress: 'Ward 4, Saharsa',
    customerPhone: '9876543210',
    source: 'manual',
    createdAt: '2026-12-20T12:00:00Z',
  });
  assert.equal(outcome.nextState.inventory[0].quantity, 9);
  assert.equal(outcome.nextState.transactions[0].company, 'Kashi Looms');
  assert.equal(outcome.nextState.transactions[0].customerAddress, 'Ward 4, Saharsa');
  assert.equal(outcome.nextState.khata[0].balance, 9800);
});

test('installScannedBillItems installs new stock SKUs, restocks existing ones, and records credit khata', () => {
  const res = installScannedBillItems(sampleState, {
    supplierName: 'Surat Silk Syndicate',
    invoiceNo: 'SSS-9012',
    billDate: '2026-12-20',
    totalAmount: 19600,
    gstAmount: 980,
    paymentMode: 'credit',
    items: [
      {
        id: 'b1',
        selected: true,
        name: 'Banarasi Silk Saree',
        company: 'Kashi Looms',
        category: 'sarees',
        subType: 'Silk',
        unit: 'pcs',
        quantity: 6,
        costPrice: 1600,
        sellingPrice: 2650,
        gstRate: 5,
      },
      {
        id: 'b2',
        selected: true,
        name: 'Vimal Cotton Shirting',
        company: 'Vimal',
        category: 'suitings',
        subType: 'Shirting',
        unit: 'metres',
        quantity: 25,
        costPrice: 400,
        sellingPrice: 650,
        gstRate: 5,
      },
    ],
  });
  assert.equal(res.updatedCount, 1);
  assert.equal(res.addedCount, 1);
  const banarasi = res.nextState.inventory.find((i) => i.name === 'Banarasi Silk Saree');
  const vimal = res.nextState.inventory.find((i) => i.name === 'Vimal Cotton Shirting');
  assert.equal(banarasi?.quantity, 18);
  assert.equal(vimal?.quantity, 25);
  assert.equal(vimal?.company, 'Vimal');
  assert.equal(res.nextState.khata.find((k) => k.name === 'Surat Silk Syndicate')?.balance, 19600);
});

test('isBackupDue honors 1 week, 4 weeks, 5 weeks, and off schedules', () => {
  const now = Date.parse('2026-12-20T00:00:00Z');
  const base: BackupSettings = {
    intervalWeeks: 1,
    autoDownloadEnabled: true,
    lastBackupAt: '2026-12-10T00:00:00Z',
    watermarkText: 'SHREE KESHRI SYNTHETICS',
    storeName: 'Shree Keshri Synthetics',
    storeAddress: 'High School Road',
    storePhone: '+91 75628 86262',
  };
  assert.equal(isBackupDue(base, now), true); // 10 days >= 7 days
  assert.equal(isBackupDue({ ...base, intervalWeeks: 4 }, now), false); // 10 < 28 days
  assert.equal(isBackupDue({ ...base, intervalWeeks: 5, lastBackupAt: '2026-11-10T00:00:00Z' }, now), true); // 40 >= 35
  assert.equal(isBackupDue({ ...base, intervalWeeks: 0 }, now), false);
});

test('calculateInventoryValuation counts low stock, pieces, and metres accurately', () => {
  const val = calculateInventoryValuation(sampleState.inventory);
  assert.equal(val.totalSkus, 2);
  assert.equal(val.totalPieces, 12);
  assert.equal(val.totalMetres, 8);
  assert.equal(val.totalCostValue, 12 * 1600 + 8 * 450);
  assert.equal(val.lowStockItems.length, 1);
  assert.equal(val.lowStockItems[0].name, 'Raymond Suiting');
});

test('applyAiActionsToState records voice credit sale, deducts stock, and prevents double deduction', () => {
  const res = applyAiActionsToState(
    sampleState,
    [
      {
        type: 'add_transaction',
        payload: {
          txType: 'sale',
          category: 'sarees',
          itemName: 'Banarasi Silk Saree',
          quantity: 2,
          unit: 'pcs',
          unitPrice: 2500,
          paymentMode: 'credit',
          partyName: 'Suresh Verma',
          customerAddress: 'Simri Bazar',
          customerPhone: '9876543210',
        },
      },
      {
        type: 'update_stock',
        payload: {
          itemName: 'Banarasi Silk Saree',
          deltaQuantity: -2,
        },
      },
    ],
    'hi'
  );
  assert.equal(res.nextState.transactions.length, 4);
  assert.equal(res.nextState.inventory[0].quantity, 10);
  assert.equal(res.nextState.khata[0].balance, 7000);
  assert.equal(res.nextState.transactions[0].customerAddress, 'Simri Bazar');
});

test('applyAiActionsToState handles delete_transaction_by_query and download_pdf_backup', () => {
  const res = applyAiActionsToState(
    sampleState,
    [
      {
        type: 'delete_transaction_by_query',
        payload: { query: 'grocery' },
      },
      {
        type: 'download_pdf_backup',
        payload: {},
      },
    ],
    'en'
  );
  assert.equal(res.nextState.transactions.length, 2);
  assert.equal(
    res.nextState.transactions.some((t) => t.itemName === 'Family Grocery'),
    false
  );
  assert.equal(res.shouldDownloadPdf, true);
});

test('savings stay separate from P&L and AI can delete stock items by query', () => {
  const afterSave = applyAiActionsToState(
    sampleState,
    [
      {
        type: 'add_transaction',
        payload: {
          txType: 'savings',
          category: 'savings',
          itemName: 'Daily Savings',
          quantity: 1,
          unit: 'pcs',
          unitPrice: 5000,
          amount: 5000,
          paymentMode: 'cash',
        },
      },
      {
        type: 'add_transaction',
        payload: {
          txType: 'savings_withdrawal',
          category: 'savings',
          itemName: 'Festival Withdrawal',
          quantity: 1,
          unit: 'pcs',
          unitPrice: 1200,
          amount: 1200,
          paymentMode: 'cash',
        },
      },
      {
        type: 'delete_stock_item_by_query',
        payload: { query: 'Banarasi Silk Saree' },
      },
    ],
    'en'
  );

  const summary = calculatePnLSummary(afterSave.nextState.transactions);
  assert.equal(summary.totalSavings, 3800);
  assert.equal(summary.savingsDeposits, 5000);
  assert.equal(summary.savingsWithdrawals, 1200);
  // Shop net profit stays untouched by savings movements
  assert.equal(summary.netProfit, 800);
  assert.equal(
    afterSave.nextState.inventory.some((i) => i.name.includes('Banarasi')),
    false
  );
});

test('calculateMonthlySeries and calculateCategoryBreakdown aggregate cleanly', () => {
  const series = calculateMonthlySeries(sampleState.transactions);
  assert.equal(series.length, 1);
  assert.equal(series[0].sales, 5000);
  assert.equal(series[0].netProfit, 800);

  const extraTx: TransactionRecord = {
    ...sampleState.transactions[0],
    id: 't4',
    date: '2026-12-02',
    amount: 3000,
    quantity: 1,
    costPrice: 1800,
  };
  const breakdown = calculateCategoryBreakdown(
    [...sampleState.transactions, extraTx],
    sampleState.inventory
  );
  const sareeRow = breakdown.find((b) => b.category === 'sarees');
  assert.ok(sareeRow);
  assert.equal(sareeRow.sales, 8000);
  assert.equal(sareeRow.profit, 3000);
});

test('buildSpreadsheetCsv properly escapes quotes and commas', () => {
  const csv = buildSpreadsheetCsv(
    ['Item', 'Notes', 'Amount'],
    [{ Item: 'Silk "Royal", Red', Notes: 'Festival order', Amount: 4500 }]
  );
  assert.equal(
    csv,
    'Item,Notes,Amount\n"Silk ""Royal"", Red",Festival order,4500'
  );
});

test('calculateMarketSeries computes chronological cumulative sales, profit, and personal totals', () => {
  const points = calculateMarketSeries(sampleState.transactions);
  assert.equal(points.length, 3);
  assert.equal(points[0].date, '2026-11-12');
  assert.equal(points[0].sales, 5000);
  assert.equal(points[0].netProfit, 1800);
  assert.equal(points[1].date, '2026-11-15');
  assert.equal(points[1].expenses, 1000);
  assert.equal(points[1].netProfit, 800); // dipped by shop overhead
  assert.equal(points[2].date, '2026-11-18');
  assert.equal(points[2].personal, 1500);
  assert.equal(points[2].netProfit, 800); // personal expense isolated
});
