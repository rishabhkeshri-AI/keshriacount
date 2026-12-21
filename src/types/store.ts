export type AppView =
  | 'overview'
  | 'spreadsheet'
  | 'pnl'
  | 'inventory'
  | 'savings'
  | 'personal'
  | 'khata'
  | 'settings';

export type StoreCategory =
  | 'sarees'
  | 'suitings'
  | 'kids_cloth'
  | 'readymades'
  | 'essentials'
  | 'fabric_metre'
  | 'personal'
  | 'shop_overhead'
  | 'savings';

export type TransactionType =
  | 'sale'
  | 'purchase'
  | 'shop_expense'
  | 'personal_expense'
  | 'udhar_payment'
  | 'savings'
  | 'savings_withdrawal';

export type PaymentMode = 'cash' | 'upi' | 'bank' | 'card' | 'credit';

export type StockUnit = 'pcs' | 'metres' | 'sets';

export type SpeechLanguage = 'hi' | 'en' | 'hinglish';

export interface TransactionRecord {
  id: string;
  date: string; // YYYY-MM-DD
  type: TransactionType;
  category: StoreCategory;
  itemName: string;
  company?: string; // Brand / textile company e.g. Raymond, Banarasi Looms, Surat Silk
  quantity: number;
  unit: StockUnit;
  unitPrice: number;
  costPrice?: number;
  gstRate: number; // percentage e.g. 5 or 12 or 0
  amount: number; // total bill amount including GST
  paymentMode: PaymentMode;
  partyName: string;
  customerAddress?: string;
  customerPhone?: string;
  invoiceNo?: string;
  notes?: string;
  source: 'voice' | 'manual' | 'bill_scan';
  language?: SpeechLanguage;
  createdAt: string; // ISO string
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  company?: string;
  category: Exclude<StoreCategory, 'personal' | 'shop_overhead' | 'savings'>;
  subType: string;
  unit: StockUnit;
  quantity: number;
  reorderLevel: number;
  costPrice: number;
  sellingPrice: number;
  supplier: string;
  shelfLocation: string;
  updatedAt: string;
}

export interface KhataParty {
  id: string;
  name: string;
  role: 'customer' | 'supplier';
  phone: string;
  address?: string;
  balance: number; // positive = customer owes us (receivable) OR we owe supplier (payable)
  lastActivityDate: string;
  notes?: string;
}

export interface CustomSheet {
  id: string;
  title: string;
  description: string;
  columns: string[];
  rows: Array<Record<string, string | number>>;
  createdByVoice: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VoiceAssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  language: SpeechLanguage;
  actionsApplied?: string[];
  timestamp: string;
}

export interface BackupSettings {
  intervalWeeks: 0 | 1 | 4 | 5; // 0 = off, 1 = 1 week, 4 = 4 weeks (1 month), 5 = 5 weeks
  autoDownloadEnabled: boolean;
  lastBackupAt: string | null; // ISO timestamp
  watermarkText: string;
  storeName: string;
  storeAddress: string;
  storePhone: string;
}

export interface BillScanItem {
  id: string;
  selected: boolean;
  name: string;
  company: string;
  category: Exclude<StoreCategory, 'personal' | 'shop_overhead' | 'savings'>;
  subType: string;
  unit: StockUnit;
  quantity: number;
  costPrice: number;
  sellingPrice: number;
  gstRate: number;
}

export interface BillScanResult {
  supplierName: string;
  invoiceNo: string;
  billDate: string;
  totalAmount: number;
  gstAmount: number;
  paymentMode: PaymentMode;
  items: BillScanItem[];
}

export type AiAction =
  | {
      type: 'add_transaction';
      payload: {
        date?: string;
        txType: TransactionType;
        category: StoreCategory;
        itemName: string;
        company?: string;
        quantity: number;
        unit: StockUnit;
        unitPrice: number;
        costPrice?: number;
        gstRate?: number;
        amount?: number;
        paymentMode: PaymentMode;
        partyName?: string;
        customerAddress?: string;
        customerPhone?: string;
        notes?: string;
      };
    }
  | {
      type: 'update_stock';
      payload: {
        itemName: string;
        company?: string;
        deltaQuantity?: number;
        setQuantity?: number;
        costPrice?: number;
        sellingPrice?: number;
        category?: Exclude<StoreCategory, 'personal' | 'shop_overhead' | 'savings'>;
        unit?: StockUnit;
        supplier?: string;
        shelfLocation?: string;
        reorderLevel?: number;
      };
    }
  | {
      type: 'create_spreadsheet';
      payload: {
        title: string;
        description?: string;
        columns: string[];
        rows: Array<Record<string, string | number>>;
      };
    }
  | {
      type: 'append_spreadsheet_row';
      payload: {
        sheetTitle: string;
        row: Record<string, string | number>;
      };
    }
  | {
      type: 'settle_khata';
      payload: {
        partyName: string;
        role: 'customer' | 'supplier';
        amountPaid: number;
        paymentMode?: PaymentMode;
        notes?: string;
      };
    }
  | {
      type: 'add_khata_entry';
      payload: {
        partyName: string;
        role: 'customer' | 'supplier';
        phone?: string;
        address?: string;
        amount: number;
        notes?: string;
      };
    }
  | {
      type: 'navigate_view';
      payload: {
        view: AppView;
      };
    }
  | {
      type: 'delete_last_transaction';
      payload?: Record<string, never>;
    }
  | {
      type: 'delete_transaction_by_query';
      payload: {
        query: string;
      };
    }
  | {
      type: 'delete_stock_item_by_query';
      payload: {
        query: string;
      };
    }
  | {
      type: 'download_pdf_backup';
      payload?: Record<string, never>;
    };

export interface StoreState {
  transactions: TransactionRecord[];
  inventory: InventoryItem[];
  khata: KhataParty[];
  sheets: CustomSheet[];
}

export interface PnLSummary {
  totalSales: number;
  totalPurchases: number;
  estimatedCogs: number;
  grossProfit: number;
  grossMarginPct: number;
  shopExpenses: number;
  netProfit: number;
  netMarginPct: number;
  personalExpenses: number;
  totalSavings: number;
  savingsDeposits: number;
  savingsWithdrawals: number;
  gstCollected: number;
  gstPaid: number;
  netGstPayable: number;
  cashCollected: number;
  upiCollected: number;
  creditSales: number;
  udharCollected: number;
  transactionCount: number;
}

export interface MonthlyPnLPoint {
  monthKey: string;
  label: string;
  sales: number;
  purchases: number;
  expenses: number;
  netProfit: number;
  personal: number;
}

export interface CategoryBreakdownPoint {
  category: Exclude<StoreCategory, 'personal' | 'shop_overhead' | 'savings'>;
  label: string;
  sales: number;
  profit: number;
  marginPct: number;
  stockValue: number;
  itemCount: number;
  lowStockCount: number;
}

export interface InventoryValuation {
  totalCostValue: number;
  totalRetailValue: number;
  potentialProfit: number;
  totalSkus: number;
  lowStockItems: InventoryItem[];
  totalPieces: number;
  totalMetres: number;
}

export const DEFAULT_BACKUP_SETTINGS: BackupSettings = {
  intervalWeeks: 4, // 4 weeks (~1 month) default
  autoDownloadEnabled: true,
  lastBackupAt: null,
  watermarkText: 'SHREE KESHRI SYNTHETICS',
  storeName: 'Shree Keshri Synthetics',
  storeAddress: 'High School Road, Simri Bakhtiyarpur, Saharsa, Bihar',
  storePhone: '+91 75628 86262',
};

export const CATEGORY_LABELS: Record<StoreCategory, string> = {
  sarees: 'Sarees',
  suitings: 'Suitings & Shirtings',
  kids_cloth: 'Kids Cloth',
  readymades: 'Readymades',
  essentials: 'Dupattas & Essentials',
  fabric_metre: 'Fabric by Metre',
  personal: 'Personal & Home',
  shop_overhead: 'Shop Overhead',
  savings: 'Savings & Bachat',
};

export const STORE_CATEGORIES: Array<
  Exclude<StoreCategory, 'personal' | 'shop_overhead' | 'savings'>
> = [
  'sarees',
  'suitings',
  'kids_cloth',
  'readymades',
  'essentials',
  'fabric_metre',
];
