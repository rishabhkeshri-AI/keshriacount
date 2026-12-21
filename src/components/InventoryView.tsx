import { useMemo, useState, type FormEvent } from 'react';
import { Camera, Minus, Plus, Search, Trash2, X } from 'lucide-react';
import type { InventoryItem, StockUnit, StoreCategory } from '../types/store';
import { CATEGORY_LABELS, STORE_CATEGORIES } from '../types/store';
import { calculateInventoryValuation, formatINR } from '../utils/finance';

interface InventoryViewProps {
  inventory: InventoryItem[];
  onAdjustQuantity: (itemId: string, delta: number) => void;
  onSetQuantity: (itemId: string, quantity: number) => void;
  onAddItem: (item: InventoryItem) => void;
  onRequestDeleteItem: (item: InventoryItem) => void;
  onOpenBillScanner: () => void;
}

export function InventoryView({
  inventory,
  onAdjustQuantity,
  onSetQuantity,
  onAddItem,
  onRequestDeleteItem,
  onOpenBillScanner,
}: InventoryViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [lowOnly, setLowOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  // Add item form state
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [category, setCategory] =
    useState<Exclude<StoreCategory, 'personal' | 'shop_overhead' | 'savings'>>('sarees');
  const [unit, setUnit] = useState<StockUnit>('pcs');
  const [quantity, setQuantity] = useState('10');
  const [reorderLevel, setReorderLevel] = useState('5');
  const [costPrice, setCostPrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [supplier, setSupplier] = useState('');
  const [shelfLocation, setShelfLocation] = useState('');
  const [formError, setFormError] = useState('');

  const valuation = useMemo(() => calculateInventoryValuation(inventory), [inventory]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (lowOnly && item.quantity > item.reorderLevel) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.company || '').toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.supplier.toLowerCase().includes(q)
      );
    });
  }, [inventory, categoryFilter, lowOnly, search]);

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cost = Number(costPrice);
    const sell = Number(sellingPrice);
    const qty = Number(quantity);
    if (!name.trim() || !Number.isFinite(cost) || cost <= 0 || !Number.isFinite(sell) || sell <= 0) {
      setFormError('Enter item name, valid cost price, and selling price.');
      return;
    }
    onAddItem({
      id: `inv-${Date.now().toString(36)}`,
      sku: `SKS-${category.slice(0, 3).toUpperCase()}-${inventory.length + 101}`,
      name: name.trim(),
      ...(company.trim() ? { company: company.trim() } : {}),
      category,
      subType: CATEGORY_LABELS[category],
      unit,
      quantity: Math.max(0, qty || 0),
      reorderLevel: Math.max(1, Number(reorderLevel) || 5),
      costPrice: Math.round(cost),
      sellingPrice: Math.round(sell),
      supplier: supplier.trim() || 'Direct Wholesale',
      shelfLocation: shelfLocation.trim() || 'Main Shelf',
      updatedAt: new Date().toISOString(),
    });
    setName('');
    setCompany('');
    setCostPrice('');
    setSellingPrice('');
    setSupplier('');
    setShelfLocation('');
    setFormError('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] font-semibold text-[#0b0a08] leading-tight">
            Cloth <span className="italic text-[#5c1220]">Stock Inventory</span>
          </h1>
          <p className="text-[14px] text-[#7a7265] mt-1">
            Pieces, sets, and fabric metres update automatically on every sale — or adjust quantities directly below.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            onClick={onOpenBillScanner}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#5c1220] bg-[#f2eadc] text-[#5c1220] text-[13px] font-medium hover:bg-[#5c1220] hover:text-[#faf7f1] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Camera className="w-4 h-4" />
            <span>Scan Bill Photo</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#5c1220] text-[#faf7f1] text-[13px] font-medium hover:bg-[#430c17] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Stock Item</span>
          </button>
        </div>
      </div>

      {/* Valuation Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 border border-[#e2d7c3] rounded-xl bg-[#faf7f1] divide-y sm:divide-y-0 sm:divide-x divide-[#e2d7c3]">
        <div className="p-4">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.1em] text-[#7a7265]">
            Cost Stock Value
          </div>
          <div className="font-mono-num text-[22px] font-semibold text-[#0b0a08] mt-1">
            {formatINR(valuation.totalCostValue)}
          </div>
        </div>
        <div className="p-4">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.1em] text-[#7a7265]">
            Retail Value
          </div>
          <div className="font-mono-num text-[22px] font-semibold text-[#0b0a08] mt-1">
            {formatINR(valuation.totalRetailValue)}
          </div>
        </div>
        <div className="p-4">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.1em] text-[#7a7265]">
            Pieces & Sets
          </div>
          <div className="font-mono-num text-[22px] font-semibold text-[#0b0a08] mt-1">
            {valuation.totalPieces} pcs
          </div>
        </div>
        <div className="p-4">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.1em] text-[#7a7265]">
            Fabric Bolts
          </div>
          <div className="font-mono-num text-[22px] font-semibold text-[#0b0a08] mt-1">
            {valuation.totalMetres} m
          </div>
        </div>
      </div>

      {/* Filters & Table */}
      <div className="bg-[#faf7f1] border border-[#e2d7c3] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 bg-[#f5efe3] border-b border-[#e2d7c3] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#7a7265] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                aria-label="Search cloth inventory"
                placeholder="Search saree, suiting, supplier..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 w-60 rounded-lg border border-[#d6c7ac] bg-[#faf7f1] text-[13px] text-[#0b0a08]"
              />
            </div>

            <select
              aria-label="Filter stock by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-[34px] px-3 rounded-lg border border-[#d6c7ac] bg-[#faf7f1] text-[13px] text-[#0b0a08] focus:outline-none focus:border-[#5c1220]"
            >
              <option value="all">All Categories</option>
              {STORE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setLowOnly((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              lowOnly
                ? 'bg-[#5c1220] border-[#5c1220] text-[#faf7f1]'
                : 'bg-[#faf7f1] border-[#d6c7ac] text-[#4c453b] hover:text-[#0b0a08]'
            }`}
          >
            Low Stock Only ({valuation.lowStockItems.length})
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#f2eadc]/60 border-b border-[#e2d7c3] font-mono-num text-[11px] uppercase tracking-[0.06em] text-[#7a7265]">
                <th className="py-2.5 px-5 font-medium">SKU / Item</th>
                <th className="py-2.5 px-4 font-medium">Category</th>
                <th className="py-2.5 px-4 font-medium">Company</th>
                <th className="py-2.5 px-4 font-medium">Shelf & Supplier</th>
                <th className="py-2.5 px-4 font-medium text-right">Cost</th>
                <th className="py-2.5 px-4 font-medium text-right">Sell</th>
                <th className="py-2.5 px-4 font-medium text-center">Stock & Quick Edit</th>
                <th className="py-2.5 px-4 font-medium text-center">Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ece3d2]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#7a7265]">
                    No stock items found.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const isLow = item.quantity <= item.reorderLevel;
                return (
                  <tr key={item.id} className="hover:bg-[#f5efe3]/60">
                    <td className="py-3 px-5">
                      <div className="font-medium text-[#0b0a08]">{item.name}</div>
                      <div className="font-mono-num text-[11px] text-[#7a7265]">
                        {item.sku}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#4c453b] whitespace-nowrap">
                      {CATEGORY_LABELS[item.category]}
                    </td>
                    <td className="py-3 px-4 text-[#4c453b] whitespace-nowrap">
                      {item.company || '—'}
                    </td>
                    <td className="py-3 px-4 text-[12px] text-[#4c453b]">
                      <div>{item.shelfLocation}</div>
                      <div className="text-[#7a7265]">{item.supplier}</div>
                    </td>
                    <td className="py-3 px-4 font-mono-num text-right text-[#4c453b] whitespace-nowrap">
                      {formatINR(item.costPrice)}
                    </td>
                    <td className="py-3 px-4 font-mono-num text-right font-medium text-[#0b0a08] whitespace-nowrap">
                      {formatINR(item.sellingPrice)}
                    </td>
                    <td className="py-3 px-5">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => onAdjustQuantity(item.id, -5)}
                          aria-label={`Decrease stock by 5 for ${item.name}`}
                          className="px-1.5 py-1 rounded border border-[#d6c7ac] bg-[#faf7f1] font-mono-num text-[11px] hover:border-[#5c1220] text-[#4c453b] cursor-pointer"
                        >
                          -5
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdjustQuantity(item.id, -1)}
                          aria-label={`Decrease stock for ${item.name}`}
                          className="p-1.5 rounded border border-[#d6c7ac] bg-[#faf7f1] hover:border-[#5c1220] text-[#0b0a08] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <div className="flex items-center gap-1 mx-1">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            aria-label={`Set exact stock for ${item.name}`}
                            value={item.quantity}
                            onChange={(e) => {
                              const next = Number(e.target.value);
                              if (Number.isFinite(next) && next >= 0) {
                                onSetQuantity(item.id, next);
                              }
                            }}
                            className={`w-16 rounded border px-1.5 py-1 text-center font-mono-num text-[12.5px] font-semibold bg-white focus:outline-none focus:border-[#5c1220] ${
                              isLow
                                ? 'border-[#991b1b]/50 text-[#991b1b]'
                                : 'border-[#d6c7ac] text-[#0b0a08]'
                            }`}
                          />
                          <span className="text-[11px] text-[#7a7265] w-10">
                            {item.unit}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onAdjustQuantity(item.id, 1)}
                          aria-label={`Increase stock for ${item.name}`}
                          className="p-1.5 rounded border border-[#d6c7ac] bg-[#faf7f1] hover:border-[#5c1220] text-[#0b0a08] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdjustQuantity(item.id, 5)}
                          aria-label={`Increase stock by 5 for ${item.name}`}
                          className="px-1.5 py-1 rounded border border-[#d6c7ac] bg-[#faf7f1] font-mono-num text-[11px] hover:border-[#5c1220] text-[#4c453b] cursor-pointer"
                        >
                          +5
                        </button>
                      </div>
                      {isLow && (
                        <div className="mt-1 text-center text-[10.5px] text-[#991b1b]">
                          Reorder (min {item.reorderLevel})
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => onRequestDeleteItem(item)}
                        aria-label={`Delete stock item ${item.name}`}
                        className="p-1.5 rounded text-[#7a7265] hover:bg-[#991b1b]/10 hover:text-[#991b1b] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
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

      {/* Add Stock Modal */}
      {showAdd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0a08]/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-stock-title"
        >
          <div className="w-full max-w-md rounded-xl bg-[#faf7f1] border border-[#d6c7ac] shadow-xl overflow-hidden">
            <div className="px-6 py-4 bg-[#f2eadc] border-b border-[#e2d7c3] flex items-center justify-between">
              <h2 id="add-stock-title" className="font-display text-[20px] font-semibold">
                Add New Stock SKU
              </h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                aria-label="Close dialog"
                className="p-1 text-[#7a7265] hover:text-[#0b0a08] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddSubmit} className="p-6 space-y-3.5">
              {formError && (
                <div className="px-3 py-2 rounded bg-[#fef2f2] text-[#991b1b] text-[12.5px]">
                  {formError}
                </div>
              )}
              <label className="block">
                <span className="text-[12px] font-medium text-[#4c453b]">Item Name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Tussar Silk Saree (Gold Border)"
                  className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-medium text-[#4c453b]">Company / Brand</span>
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="e.g. Raymond, Surat Silk Mill, Nalli"
                  className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px]"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[12px] font-medium text-[#4c453b]">Category</span>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(
                        e.target.value as Exclude<
                          StoreCategory,
                          'personal' | 'shop_overhead' | 'savings'
                        >
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px]"
                  >
                    {STORE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[12px] font-medium text-[#4c453b]">Unit</span>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as StockUnit)}
                    className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px]"
                  >
                    <option value="pcs">pcs</option>
                    <option value="metres">metres</option>
                    <option value="sets">sets</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[12px] font-medium text-[#4c453b]">Opening Stock</span>
                  <input
                    type="number"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px] font-mono-num"
                  />
                </label>
                <label className="block">
                  <span className="text-[12px] font-medium text-[#4c453b]">Reorder Level</span>
                  <input
                    type="number"
                    value={reorderLevel}
                    onChange={(e) => setReorderLevel(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px] font-mono-num"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[12px] font-medium text-[#4c453b]">Cost Price (₹)</span>
                  <input
                    type="number"
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px] font-mono-num"
                  />
                </label>
                <label className="block">
                  <span className="text-[12px] font-medium text-[#4c453b]">Selling Price (₹)</span>
                  <input
                    type="number"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px] font-mono-num"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[12px] font-medium text-[#4c453b]">Supplier</span>
                  <input
                    type="text"
                    value={supplier}
                    onChange={(e) => setSupplier(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px]"
                  />
                </label>
                <label className="block">
                  <span className="text-[12px] font-medium text-[#4c453b]">Shelf</span>
                  <input
                    type="text"
                    value={shelfLocation}
                    onChange={(e) => setShelfLocation(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px]"
                  />
                </label>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 rounded-lg border border-[#d6c7ac] text-[13px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#5c1220] text-[#faf7f1] text-[13px] font-medium cursor-pointer"
                >
                  Add Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
