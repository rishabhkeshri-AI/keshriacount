import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  CATEGORY_LABELS,
  type BackupSettings,
  type StoreState,
} from '../types/store';
import {
  calculateInventoryValuation,
  calculatePnLSummary,
} from './finance';

function formatPdfRs(value: number): string {
  const abs = Math.abs(Math.round(value));
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(abs);
  return `${value < 0 ? '-' : ''}Rs. ${formatted}`;
}

function drawWatermarkOnAllPages(doc: jsPDF, watermarkText: string, storeName: string) {
  const totalPages = doc.getNumberOfPages();
  const label = (watermarkText || storeName || 'SHREE KESHRI SYNTHETICS').toUpperCase();

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    // Diagonal tiled/centered watermark using GState transparency
    doc.saveGraphicsState();
    const GStateCtor = (doc as unknown as { GState?: new (opts: { opacity: number }) => unknown }).GState;
    if (GStateCtor) {
      doc.setGState(new GStateCtor({ opacity: 0.08 }) as never);
    }
    doc.setTextColor(92, 18, 32); // brand maroon
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(34);

    // Center watermark
    doc.text(label, pageWidth / 2, pageHeight / 2, {
      align: 'center',
      angle: 35,
    });

    // Subtle secondary diagonal stamps
    doc.setFontSize(18);
    doc.text(label, pageWidth * 0.25, pageHeight * 0.24, {
      align: 'center',
      angle: 35,
    });
    doc.text(label, pageWidth * 0.75, pageHeight * 0.78, {
      align: 'center',
      angle: 35,
    });
    doc.restoreGraphicsState();

    // Running footer
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(122, 114, 101);
    doc.text(
      `${storeName} · Complete Database Backup`,
      14,
      pageHeight - 8
    );
    doc.text(
      `Page ${i} of ${totalPages}`,
      pageWidth - 14,
      pageHeight - 8,
      { align: 'right' }
    );
  }
}

export interface PdfGenerationMeta {
  filename: string;
  generatedAt: string;
  pageCount: number;
}

export function generateFullDatabasePdf(
  state: StoreState,
  settings: BackupSettings,
  triggerDownload = true
): PdfGenerationMeta {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const generatedAt = new Date().toISOString();
  const readableDate = new Date(generatedAt).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const pnl = calculatePnLSummary(state.transactions);
  const invVal = calculateInventoryValuation(state.inventory);

  // Header band
  doc.setFillColor(92, 18, 32); // #5c1220 maroon
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setFillColor(154, 123, 63); // #9a7b3f gold hairline
  doc.rect(0, 24, pageWidth, 1.2, 'F');

  doc.setTextColor(250, 247, 241);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(settings.storeName || 'Shree Keshri Synthetics', 14, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `${settings.storeAddress}  |  Phone: ${settings.storePhone}`,
    14,
    18
  );
  doc.text(
    `Full Database Report · ${readableDate}`,
    pageWidth - 14,
    14,
    { align: 'right' }
  );

  // Section 1: Profit & Loss Executive Summary
  doc.setTextColor(11, 10, 8);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('1. Financial Summary & Profit / Loss Snapshot', 14, 34);

  autoTable(doc, {
    startY: 37,
    theme: 'grid',
    head: [['Metric', 'Amount', 'Metric', 'Amount', 'Inventory & GST', 'Value']],
    body: [
      [
        'Total Sales',
        formatPdfRs(pnl.totalSales),
        'Total Purchases',
        formatPdfRs(pnl.totalPurchases),
        'Stock Cost Value',
        formatPdfRs(invVal.totalCostValue),
      ],
      [
        'Gross Profit',
        formatPdfRs(pnl.grossProfit),
        'Shop Expenses',
        formatPdfRs(pnl.shopExpenses),
        'Stock Retail Value',
        formatPdfRs(invVal.totalRetailValue),
      ],
      [
        'Net Shop Profit',
        formatPdfRs(pnl.netProfit),
        'Personal / Home (Isolated)',
        formatPdfRs(pnl.personalExpenses),
        'Net GST Payable',
        formatPdfRs(pnl.netGstPayable),
      ],
      [
        'Cash Collected',
        formatPdfRs(pnl.cashCollected),
        'UPI Collected',
        formatPdfRs(pnl.upiCollected),
        'Credit (Udhar) Sales',
        formatPdfRs(pnl.creditSales),
      ],
    ],
    styles: { fontSize: 8.5, cellPadding: 3, textColor: [20, 18, 15] },
    headStyles: { fillColor: [242, 234, 220], textColor: [92, 18, 32], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [252, 250, 246] },
    margin: { left: 14, right: 14 },
  });

  // Section 2: All Accounting Entries (with Company, Customer Name, Address, Phone)
  let nextY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 76;
  nextY += 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(11, 10, 8);
  doc.text(
    `2. Complete Accounting Entries & Customer Directory (${state.transactions.length} records)`,
    14,
    nextY
  );

  const txRows = [...state.transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((tx) => [
      tx.date,
      tx.type.replace('_', ' ').toUpperCase(),
      CATEGORY_LABELS[tx.category] || tx.category,
      tx.company || '-',
      tx.itemName,
      `${tx.quantity} ${tx.unit}`,
      formatPdfRs(tx.amount),
      tx.paymentMode.toUpperCase(),
      tx.partyName || '-',
      tx.customerAddress || '-',
      tx.customerPhone || '-',
      tx.source === 'bill_scan' ? 'Bill Scan' : tx.source === 'voice' ? 'Voice' : 'Manual',
    ]);

  autoTable(doc, {
    startY: nextY + 3,
    head: [[
      'Date',
      'Type',
      'Category',
      'Company',
      'Item',
      'Qty',
      'Amount',
      'Mode',
      'Customer / Party',
      'Address',
      'Phone',
      'Source',
    ]],
    body: txRows.length > 0 ? txRows : [['-', '-', '-', '-', 'No entries recorded', '-', '-', '-', '-', '-', '-', '-']],
    styles: { fontSize: 7, cellPadding: 2, overflow: 'linebreak', textColor: [20, 18, 15] },
    headStyles: { fillColor: [92, 18, 32], textColor: [250, 247, 241], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250, 247, 241] },
    margin: { left: 14, right: 14, bottom: 14 },
  });

  // Section 3: Full Stock Inventory Database
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(11, 10, 8);
  doc.text(
    `3. Stock Inventory Database (${state.inventory.length} SKUs · ${invVal.lowStockItems.length} low stock)`,
    14,
    18
  );

  const invRows = state.inventory.map((item) => [
    item.sku,
    item.name,
    item.company || '-',
    CATEGORY_LABELS[item.category] || item.category,
    item.subType || '-',
    `${item.quantity} ${item.unit}`,
    `${item.reorderLevel}`,
    formatPdfRs(item.costPrice),
    formatPdfRs(item.sellingPrice),
    formatPdfRs(item.quantity * item.costPrice),
    item.supplier || '-',
    item.shelfLocation || '-',
  ]);

  autoTable(doc, {
    startY: 22,
    head: [[
      'SKU',
      'Item Name',
      'Company',
      'Category',
      'Type',
      'In Stock',
      'Reorder',
      'Cost',
      'Sell',
      'Stock Value',
      'Supplier',
      'Shelf',
    ]],
    body: invRows.length > 0 ? invRows : [['-', 'No stock items', '-', '-', '-', '-', '-', '-', '-', '-', '-', '-']],
    styles: { fontSize: 7.3, cellPadding: 2.2, textColor: [20, 18, 15] },
    headStyles: { fillColor: [92, 18, 32], textColor: [250, 247, 241], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250, 247, 241] },
    margin: { left: 14, right: 14, bottom: 14 },
  });

  // Section 4: Customer & Supplier Khata Accounts
  nextY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 80;
  nextY += 10;
  if (nextY > 165) {
    doc.addPage();
    nextY = 18;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(11, 10, 8);
  doc.text(`4. Khata (Udhar) Accounts (${state.khata.length} parties)`, 14, nextY);

  const khataRows = state.khata.map((k) => [
    k.name,
    k.role === 'customer' ? 'Customer (Receivable)' : 'Supplier (Payable)',
    k.phone || '-',
    k.address || '-',
    formatPdfRs(k.balance),
    k.lastActivityDate,
    k.notes || '-',
  ]);

  autoTable(doc, {
    startY: nextY + 3,
    head: [['Party Name', 'Role', 'Phone', 'Address', 'Balance', 'Last Activity', 'Notes']],
    body: khataRows.length > 0 ? khataRows : [['No khata accounts', '-', '-', '-', '-', '-', '-']],
    styles: { fontSize: 7.8, cellPadding: 2.4, textColor: [20, 18, 15] },
    headStyles: { fillColor: [154, 123, 63], textColor: [250, 247, 241], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250, 247, 241] },
    margin: { left: 14, right: 14, bottom: 14 },
  });

  // Section 5: Custom Spreadsheets
  for (const sheet of state.sheets) {
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(11, 10, 8);
    doc.text(`Spreadsheet: ${sheet.title}`, 14, 18);
    if (sheet.description) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(76, 69, 59);
      doc.text(sheet.description, 14, 24);
    }

    autoTable(doc, {
      startY: sheet.description ? 28 : 22,
      head: [sheet.columns],
      body:
        sheet.rows.length > 0
          ? sheet.rows.map((r) => sheet.columns.map((c) => String(r[c] ?? '')))
          : [sheet.columns.map(() => '-')],
      styles: { fontSize: 8, cellPadding: 2.4, textColor: [20, 18, 15] },
      headStyles: { fillColor: [92, 18, 32], textColor: [250, 247, 241], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [250, 247, 241] },
      margin: { left: 14, right: 14, bottom: 14 },
    });
  }

  // Apply watermark & page numbers on EVERY page
  drawWatermarkOnAllPages(doc, settings.watermarkText, settings.storeName);

  const dateStamp = generatedAt.slice(0, 10);
  const slug = (settings.storeName || 'shree-keshri-synthetics')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const filename = `${slug}-full-database-${dateStamp}.pdf`;

  if (triggerDownload) {
    doc.save(filename);
  }

  return {
    filename,
    generatedAt,
    pageCount: doc.getNumberOfPages(),
  };
}
