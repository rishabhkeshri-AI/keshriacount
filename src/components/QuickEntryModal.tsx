import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type {
  PaymentMode,
  StockUnit,
  StoreCategory,
  TransactionRecord,
  TransactionType,
} from '../types/store';
import { CATEGORY_LABELS } from '../types/store';
import { todayISO } from '../utils/finance';

interface QuickEntryModalProps {
  open: boolean;
  defaultType?: TransactionType;
  onClose: () => void;
  onSubmit: (tx: TransactionRecord) => void;
}

export function QuickEntryModal({
  open,
  defaultType = 'sale',
  onClose,
  onSubmit,
}: QuickEntryModalProps) {
  const [txType, setTxType] = useState<TransactionType>(defaultType);
  const [date, setDate] = useState(todayISO());
  const [category, setCategory] = useState<StoreCategory>(
    defaultType === 'personal_expense'
      ? 'personal'
      : defaultType === 'shop_expense'
        ? 'shop_overhead'
        : 'sarees'
  );
  const [itemName, setItemName] = useState('');
  const [company, setCompany] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState<StockUnit>('pcs');
  const [unitPrice, setUnitPrice] = useState('');
  const [gstRate, setGstRate] = useState(defaultType === 'personal_expense' ? '0' : '5');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('cash');
  const [partyName, setPartyName] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setTxType(defaultType);
    setDate(todayISO());
    setError('');
    if (defaultType === 'personal_expense') {
      setCategory('personal');
      setGstRate('0');
    } else if (defaultType === 'shop_expense') {
      setCategory('shop_overhead');
      setGstRate('0');
    } else if (defaultType === 'savings' || defaultType === 'savings_withdrawal') {
      setCategory('savings');
      setGstRate('0');
      setItemName(
        defaultType === 'savings' ? 'Daily Savings' : 'Savings Withdrawal'
      );
      setQuantity('1');
    } else {
      setCategory('sarees');
      setGstRate('5');
      setItemName('');
    }
  }, [open, defaultType]);

  if (!open) return null;

  const handleTypeChange = (next: TransactionType) => {
    setTxType(next);
    if (next === 'personal_expense') {
      setCategory('personal');
      setGstRate('0');
    } else if (next === 'shop_expense') {
      setCategory('shop_overhead');
      setGstRate('0');
    } else if (next === 'savings' || next === 'savings_withdrawal') {
      setCategory('savings');
      setGstRate('0');
      if (!itemName.trim()) {
        setItemName(next === 'savings' ? 'Daily Savings' : 'Savings Withdrawal');
      }
    } else if (
      category === 'personal' ||
      category === 'shop_overhead' ||
      category === 'savings'
    ) {
      setCategory('sarees');
      setGstRate('5');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const qty = Number(quantity);
    const price = Number(unitPrice);
    if (!itemName.trim()) {
      setError('Please enter an item or description.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setError('Quantity must be greater than zero.');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setError('Please enter a valid price or amount.');
      return;
    }

    const total = Math.round(qty * price);
    onSubmit({
      id: `tx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      date,
      type: txType,
      category,
      itemName: itemName.trim(),
      ...(company.trim() ? { company: company.trim() } : {}),
      quantity: qty,
      unit,
      unitPrice: Math.round(price),
      gstRate: Number(gstRate) || 0,
      amount: total,
      paymentMode,
      partyName:
        partyName.trim() ||
        (txType === 'personal_expense'
          ? 'Home Expense'
          : txType === 'shop_expense'
            ? 'Shop Overhead'
            : 'Walk-in Customer'),
      ...(customerAddress.trim() ? { customerAddress: customerAddress.trim() } : {}),
      ...(customerPhone.trim() ? { customerPhone: customerPhone.trim() } : {}),
      source: 'manual',
      createdAt: new Date().toISOString(),
    });
    setItemName('');
    setCompany('');
    setQuantity('1');
    setUnitPrice('');
    setPartyName('');
    setCustomerAddress('');
    setCustomerPhone('');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0a08]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-entry-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-[#faf7f1] border border-[#d6c7ac] shadow-xl overflow-hidden">
        <div className="px-6 py-4 bg-[#f2eadc] border-b border-[#e2d7c3] flex items-center justify-between">
          <h2 id="quick-entry-title" className="font-display text-[20px] font-semibold text-[#0b0a08]">
            Record Accounting Entry
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1 text-[#7a7265] hover:text-[#0b0a08] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="px-3 py-2 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-[12.5px] text-[#991b1b]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[12px] font-medium text-[#4c453b]">Entry Type</span>
              <select
                value={txType}
                onChange={(e) => handleTypeChange(e.target.value as TransactionType)}
                className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px] text-[#0b0a08]"
              >
                <option value="sale">Sale (Income)</option>
                <option value="purchase">Wholesale Purchase</option>
                <option value="shop_expense">Shop Expense</option>
                <option value="personal_expense">Personal / Home Expense</option>
                <option value="savings">Savings Deposit (Bachat)</option>
                <option value="savings_withdrawal">Savings Withdrawal</option>
                <option value="udhar_payment">Udhar Payment Received</option>
              </select>
            </label>

            <label className="block">
              <span className="text-[12px] font-medium text-[#4c453b]">Date</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px] font-mono-num text-[#0b0a08]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[12px] font-medium text-[#4c453b]">Item or Description</span>
              <input
                type="text"
                placeholder="e.g. Banarasi Silk Saree"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px] text-[#0b0a08]"
              />
            </label>
            <label className="block">
              <span className="text-[12px] font-medium text-[#4c453b]">Stock Company / Brand</span>
              <input
                type="text"
                placeholder="e.g. Raymond, Nalli, Surat Loom"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px] text-[#0b0a08]"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="text-[12px] font-medium text-[#4c453b]">Qty</span>
              <input
                type="number"
                step="any"
                min="0.1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px] font-mono-num text-[#0b0a08]"
              />
            </label>

            <label className="block">
              <span className="text-[12px] font-medium text-[#4c453b]">Unit</span>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as StockUnit)}
                className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px] text-[#0b0a08]"
              >
                <option value="pcs">pcs</option>
                <option value="metres">metres</option>
                <option value="sets">sets</option>
              </select>
            </label>

            <label className="block">
              <span className="text-[12px] font-medium text-[#4c453b]">Unit Rate (₹)</span>
              <input
                type="number"
                min="0"
                placeholder="2650"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px] font-mono-num text-[#0b0a08]"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="text-[12px] font-medium text-[#4c453b]">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as StoreCategory)}
                className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px] text-[#0b0a08]"
              >
                {(Object.keys(CATEGORY_LABELS) as StoreCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[12px] font-medium text-[#4c453b]">Payment</span>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px] text-[#0b0a08]"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank">Bank</option>
                <option value="card">Card</option>
                <option value="credit">Credit (Udhar)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-[12px] font-medium text-[#4c453b]">GST %</span>
              <select
                value={gstRate}
                onChange={(e) => setGstRate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px] font-mono-num text-[#0b0a08]"
              >
                <option value="0">0%</option>
                <option value="5">5%</option>
                <option value="12">12%</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[12px] font-medium text-[#4c453b]">Party / Customer Name</span>
              <input
                type="text"
                placeholder="Optional"
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px] text-[#0b0a08]"
              />
            </label>
            <label className="block">
              <span className="text-[12px] font-medium text-[#4c453b]">Customer Phone</span>
              <input
                type="tel"
                placeholder="e.g. +91 98765 43210"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 font-mono-num text-[13px] text-[#0b0a08]"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-[12px] font-medium text-[#4c453b]">Customer Address</span>
            <input
              type="text"
              placeholder="e.g. Station Road, Simri Bakhtiyarpur"
              value={customerAddress}
              onChange={(e) => setCustomerAddress(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px] text-[#0b0a08]"
            />
          </label>

          {txType === 'sale' && (
            <p className="text-[11.5px] text-[#5c1220]">
              Saving a sale automatically deducts matching quantity from Stock Inventory.
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#d6c7ac] text-[13px] font-medium text-[#4c453b] hover:text-[#0b0a08] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-[#5c1220] text-[#faf7f1] text-[13px] font-medium hover:bg-[#430c17] cursor-pointer"
            >
              Save Entry
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
