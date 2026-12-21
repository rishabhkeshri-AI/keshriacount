import React, { useRef, useState } from 'react';
import {
  Camera,
  Check,
  Loader2,
  PackagePlus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  STORE_CATEGORIES,
  type BillScanItem,
  type BillScanResult,
  type PaymentMode,
  type StockUnit,
  type StoreCategory,
} from '../types/store';
import { formatINR } from '../utils/finance';

interface BillScannerModalProps {
  open: boolean;
  onClose: () => void;
  onInstallBill: (bill: BillScanResult) => void;
}

export function BillScannerModal({
  open,
  onClose,
  onInstallBill,
}: BillScannerModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BillScanResult | null>(null);

  if (!open) return null;

  const resetAll = () => {
    setPreviewUrl(null);
    setImageBase64(null);
    setError(null);
    setResult(null);
    setIsScanning(false);
  };

  const handleClose = () => {
    resetAll();
    onClose();
  };

  const handleFileChosen = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose a JPG, PNG, WEBP, or HEIC photo of the bill.');
      return;
    }
    setError(null);
    setResult(null);

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        setError('Could not read the selected image file.');
        return;
      }
      setPreviewUrl(dataUrl);

      const img = new Image();
      img.onload = () => {
        const maxSide = 1600;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setMimeType(file.type || 'image/jpeg');
          setImageBase64(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.82);
        setMimeType('image/jpeg');
        setImageBase64(compressedUrl);
      };
      img.onerror = () => {
        setMimeType(file.type || 'image/jpeg');
        setImageBase64(dataUrl);
      };
      img.src = dataUrl;
    };
    reader.onerror = () => {
      setError('Could not read the selected image file.');
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzeBill = async () => {
    if (!imageBase64) return;
    setIsScanning(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/scan-bill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType,
          todayDate: new Date().toISOString().slice(0, 10),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not scan this bill photo.');
      }

      const items: BillScanItem[] = (Array.isArray(data.items) ? data.items : []).map(
        (it: Record<string, unknown>, idx: number) => ({
          id: `scan-${Date.now()}-${idx}`,
          selected: true,
          name: String(it.name || 'Stock Item'),
          company: String(it.company || ''),
          category: (STORE_CATEGORIES.includes(
            it.category as Exclude<StoreCategory, 'personal' | 'shop_overhead' | 'savings'>
          )
            ? it.category
            : 'sarees') as Exclude<StoreCategory, 'personal' | 'shop_overhead' | 'savings'>,
          subType: String(it.subType || 'Wholesale'),
          unit: (['pcs', 'metres', 'sets'].includes(String(it.unit))
            ? it.unit
            : 'pcs') as StockUnit,
          quantity: Number(it.quantity) > 0 ? Number(it.quantity) : 1,
          costPrice: Number(it.costPrice) >= 0 ? Number(it.costPrice) : 0,
          sellingPrice: Number(it.sellingPrice) >= 0 ? Number(it.sellingPrice) : 0,
          gstRate: Number(it.gstRate) >= 0 ? Number(it.gstRate) : 5,
        })
      );

      setResult({
        supplierName: String(data.supplierName || 'Wholesale Supplier'),
        invoiceNo: String(data.invoiceNo || `BILL-${Math.floor(1000 + Math.random() * 9000)}`),
        billDate: String(data.billDate || new Date().toISOString().slice(0, 10)),
        totalAmount: Number(data.totalAmount) || 0,
        gstAmount: Number(data.gstAmount) || 0,
        paymentMode: (['cash', 'upi', 'bank', 'card', 'credit'].includes(
          String(data.paymentMode)
        )
          ? data.paymentMode
          : 'credit') as PaymentMode,
        items,
      });

      if (items.length === 0) {
        setError('No line items were detected. Try a clearer, well-lit photo of the bill.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bill analysis failed.');
    } finally {
      setIsScanning(false);
    }
  };

  const updateItem = (id: string, patch: Partial<BillScanItem>) => {
    setResult((prev) =>
      prev
        ? {
            ...prev,
            items: prev.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
          }
        : prev
    );
  };

  const removeItem = (id: string) => {
    setResult((prev) =>
      prev
        ? { ...prev, items: prev.items.filter((it) => it.id !== id) }
        : prev
    );
  };

  const selectedCount = result ? result.items.filter((i) => i.selected).length : 0;
  const computedTotal = result
    ? result.items
        .filter((i) => i.selected)
        .reduce((sum, it) => sum + it.quantity * it.costPrice, 0)
    : 0;

  const handleInstall = () => {
    if (!result || selectedCount === 0) return;
    onInstallBill({
      ...result,
      totalAmount: computedTotal > 0 ? computedTotal : result.totalAmount,
    });
    handleClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0a08]/60 p-3 backdrop-blur-[2px] sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#e2d7c3] bg-[#faf7f1] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e2d7c3] bg-[#f2eadc]/60 px-5 py-4">
          <div>
            <h2 className="font-display text-xl text-[#0b0a08]">
              Scan Supplier Bill Photo
            </h2>
            <p className="text-xs text-[#7a7265]">
              Upload or capture a wholesale bill photo to automatically install stock items &amp; record purchases
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg border border-[#e2d7c3] bg-[#faf7f1] p-2 text-[#4c453b] hover:border-[#5c1220] hover:text-[#5c1220]"
            aria-label="Close bill scanner"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Hidden Inputs */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleFileChosen(e.target.files?.[0])}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => handleFileChosen(e.target.files?.[0])}
          />

          {/* Upload Zone */}
          {!previewUrl ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#c9b99b] bg-[#f2eadc]/40 px-6 py-10 text-center">
              <Upload className="h-8 w-8 text-[#5c1220]" />
              <h3 className="mt-3 text-sm font-semibold text-[#0b0a08]">
                Upload a Wholesale Cloth Bill Photo
              </h3>
              <p className="mt-1 max-w-md text-xs text-[#7a7265]">
                Works with printed GST invoices and handwritten slips in Hindi or English. Extracted items install directly into Stock Inventory and the Purchase Ledger.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#5c1220] px-4 py-2.5 text-sm font-medium text-[#faf7f1] hover:bg-[#470d18]"
                >
                  <Upload className="h-4 w-4" />
                  Choose Bill Photo
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-[#e2d7c3] bg-[#faf7f1] px-4 py-2.5 text-sm font-medium text-[#0b0a08] hover:border-[#5c1220] hover:text-[#5c1220]"
                >
                  <Camera className="h-4 w-4" />
                  Take Photo
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
              <div className="space-y-3">
                <div className="overflow-hidden rounded-xl border border-[#e2d7c3] bg-[#f2eadc]/50">
                  <img
                    src={previewUrl}
                    alt="Uploaded supplier bill preview"
                    className="max-h-64 w-full object-contain"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleAnalyzeBill}
                    disabled={isScanning}
                    className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#5c1220] px-3 py-2 text-xs font-medium text-[#faf7f1] hover:bg-[#470d18] disabled:opacity-60"
                  >
                    {isScanning ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Reading Bill...
                      </>
                    ) : (
                      <>
                        <PackagePlus className="h-3.5 w-3.5" />
                        {result ? 'Re-scan Bill' : 'Analyze Bill & Extract Stock'}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={resetAll}
                    className="rounded-lg border border-[#e2d7c3] bg-[#faf7f1] px-3 py-2 text-xs font-medium text-[#4c453b] hover:border-[#5c1220] hover:text-[#5c1220]"
                  >
                    Change
                  </button>
                </div>
              </div>

              {/* Extracted Details */}
              <div className="min-w-0 space-y-4">
                {!result && !isScanning && (
                  <div className="flex h-full min-h-[180px] flex-col items-center justify-center rounded-xl border border-[#e2d7c3] bg-[#f2eadc]/30 p-6 text-center">
                    <p className="text-sm font-medium text-[#0b0a08]">
                      Bill image ready for analysis
                    </p>
                    <p className="mt-1 text-xs text-[#7a7265]">
                      Click &ldquo;Analyze Bill &amp; Extract Stock&rdquo; to read supplier details, company brands, quantities, and purchase rates.
                    </p>
                  </div>
                )}

                {isScanning && (
                  <div className="flex h-full min-h-[180px] flex-col items-center justify-center rounded-xl border border-[#e2d7c3] bg-[#f2eadc]/30 p-6 text-center">
                    <Loader2 className="h-6 w-6 animate-spin text-[#5c1220]" />
                    <p className="mt-3 text-sm font-medium text-[#0b0a08]">
                      Scanning invoice items and wholesale rates...
                    </p>
                  </div>
                )}

                {result && (
                  <>
                    <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#e2d7c3] bg-[#f2eadc]/40 p-3.5 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <label className="text-[11px] font-medium text-[#7a7265]">
                          Supplier Name
                        </label>
                        <input
                          type="text"
                          value={result.supplierName}
                          onChange={(e) =>
                            setResult({ ...result, supplierName: e.target.value })
                          }
                          className="mt-1 w-full rounded-md border border-[#e2d7c3] bg-[#faf7f1] px-2.5 py-1.5 text-xs text-[#0b0a08] focus:border-[#5c1220] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-medium text-[#7a7265]">
                          Invoice No.
                        </label>
                        <input
                          type="text"
                          value={result.invoiceNo}
                          onChange={(e) =>
                            setResult({ ...result, invoiceNo: e.target.value })
                          }
                          className="mt-1 w-full rounded-md border border-[#e2d7c3] bg-[#faf7f1] px-2.5 py-1.5 font-mono text-xs text-[#0b0a08] focus:border-[#5c1220] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-medium text-[#7a7265]">
                          Bill Date
                        </label>
                        <input
                          type="date"
                          value={result.billDate}
                          onChange={(e) =>
                            setResult({ ...result, billDate: e.target.value })
                          }
                          className="mt-1 w-full rounded-md border border-[#e2d7c3] bg-[#faf7f1] px-2.5 py-1.5 font-mono text-xs text-[#0b0a08] focus:border-[#5c1220] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-medium text-[#7a7265]">
                          Payment Mode
                        </label>
                        <select
                          value={result.paymentMode}
                          onChange={(e) =>
                            setResult({
                              ...result,
                              paymentMode: e.target.value as PaymentMode,
                            })
                          }
                          className="mt-1 w-full rounded-md border border-[#e2d7c3] bg-[#faf7f1] px-2.5 py-1.5 text-xs text-[#0b0a08] focus:border-[#5c1220] focus:outline-none"
                        >
                          <option value="credit">Credit (Supplier Khata)</option>
                          <option value="bank">Bank Transfer</option>
                          <option value="upi">UPI</option>
                          <option value="cash">Cash</option>
                        </select>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-[#e2d7c3]">
                      <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#e2d7c3] bg-[#f2eadc]/70 text-[11px] font-semibold uppercase tracking-wide text-[#7a7265]">
                            <th className="px-2.5 py-2 w-8">Use</th>
                            <th className="px-2.5 py-2">Item Name</th>
                            <th className="px-2.5 py-2">Company</th>
                            <th className="px-2.5 py-2">Category</th>
                            <th className="px-2.5 py-2 text-right">Qty</th>
                            <th className="px-2.5 py-2">Unit</th>
                            <th className="px-2.5 py-2 text-right">Cost (₹)</th>
                            <th className="px-2.5 py-2 text-right">Sell (₹)</th>
                            <th className="px-2.5 py-2 w-8"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#e2d7c3]/70 bg-[#faf7f1]">
                          {result.items.map((item) => (
                            <tr key={item.id} className={!item.selected ? 'opacity-50' : ''}>
                              <td className="px-2.5 py-2">
                                <input
                                  type="checkbox"
                                  checked={item.selected}
                                  onChange={(e) =>
                                    updateItem(item.id, { selected: e.target.checked })
                                  }
                                  className="h-3.5 w-3.5 accent-[#5c1220]"
                                />
                              </td>
                              <td className="px-2.5 py-2">
                                <input
                                  type="text"
                                  value={item.name}
                                  onChange={(e) =>
                                    updateItem(item.id, { name: e.target.value })
                                  }
                                  className="w-40 rounded border border-transparent bg-transparent px-1 py-0.5 text-xs font-medium text-[#0b0a08] hover:border-[#e2d7c3] focus:border-[#5c1220] focus:bg-white focus:outline-none"
                                />
                              </td>
                              <td className="px-2.5 py-2">
                                <input
                                  type="text"
                                  value={item.company}
                                  placeholder="Mill / Brand"
                                  onChange={(e) =>
                                    updateItem(item.id, { company: e.target.value })
                                  }
                                  className="w-28 rounded border border-transparent bg-transparent px-1 py-0.5 text-xs text-[#4c453b] hover:border-[#e2d7c3] focus:border-[#5c1220] focus:bg-white focus:outline-none"
                                />
                              </td>
                              <td className="px-2.5 py-2">
                                <select
                                  value={item.category}
                                  onChange={(e) =>
                                    updateItem(item.id, {
                                      category: e.target.value as Exclude<
                                        StoreCategory,
                                        'personal' | 'shop_overhead' | 'savings'
                                      >,
                                    })
                                  }
                                  className="rounded border border-[#e2d7c3] bg-white px-1.5 py-1 text-[11px] text-[#0b0a08] focus:border-[#5c1220] focus:outline-none"
                                >
                                  {STORE_CATEGORIES.map((c) => (
                                    <option key={c} value={c}>
                                      {CATEGORY_LABELS[c]}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="px-2.5 py-2 text-right">
                                <input
                                  type="number"
                                  min={1}
                                  value={item.quantity}
                                  onChange={(e) =>
                                    updateItem(item.id, {
                                      quantity: Math.max(0.5, Number(e.target.value) || 0),
                                    })
                                  }
                                  className="w-16 rounded border border-[#e2d7c3] bg-white px-1.5 py-1 text-right font-mono text-xs text-[#0b0a08] focus:border-[#5c1220] focus:outline-none"
                                />
                              </td>
                              <td className="px-2.5 py-2">
                                <select
                                  value={item.unit}
                                  onChange={(e) =>
                                    updateItem(item.id, {
                                      unit: e.target.value as StockUnit,
                                    })
                                  }
                                  className="rounded border border-[#e2d7c3] bg-white px-1.5 py-1 text-[11px] text-[#0b0a08]"
                                >
                                  <option value="pcs">pcs</option>
                                  <option value="sets">sets</option>
                                  <option value="metres">metres</option>
                                </select>
                              </td>
                              <td className="px-2.5 py-2 text-right">
                                <input
                                  type="number"
                                  min={0}
                                  value={item.costPrice}
                                  onChange={(e) =>
                                    updateItem(item.id, {
                                      costPrice: Math.max(0, Number(e.target.value) || 0),
                                    })
                                  }
                                  className="w-20 rounded border border-[#e2d7c3] bg-white px-1.5 py-1 text-right font-mono text-xs text-[#0b0a08] focus:border-[#5c1220] focus:outline-none"
                                />
                              </td>
                              <td className="px-2.5 py-2 text-right">
                                <input
                                  type="number"
                                  min={0}
                                  value={item.sellingPrice}
                                  onChange={(e) =>
                                    updateItem(item.id, {
                                      sellingPrice: Math.max(0, Number(e.target.value) || 0),
                                    })
                                  }
                                  className="w-20 rounded border border-[#e2d7c3] bg-white px-1.5 py-1 text-right font-mono text-xs text-[#0b0a08] focus:border-[#5c1220] focus:outline-none"
                                />
                              </td>
                              <td className="px-2.5 py-2">
                                <button
                                  type="button"
                                  onClick={() => removeItem(item.id)}
                                  className="text-[#7a7265] hover:text-[#5c1220]"
                                  aria-label={`Remove ${item.name}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-[#b43c3c]/30 bg-[#b43c3c]/10 px-3.5 py-2.5 text-xs text-[#8f2424]">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e2d7c3] bg-[#f2eadc]/60 px-5 py-3.5">
          <div className="text-xs text-[#4c453b]">
            {result ? (
              <>
                <span className="font-semibold text-[#0b0a08]">{selectedCount}</span>{' '}
                item(s) selected · Purchase Total:{' '}
                <span className="font-mono font-semibold text-[#5c1220]">
                  {formatINR(computedTotal)}
                </span>
              </>
            ) : (
              'Supports JPG, PNG, WEBP, and mobile camera photos.'
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-lg border border-[#e2d7c3] bg-[#faf7f1] px-4 py-2 text-xs font-medium text-[#4c453b] hover:border-[#5c1220]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!result || selectedCount === 0}
              onClick={handleInstall}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#5c1220] px-4 py-2 text-xs font-medium text-[#faf7f1] hover:bg-[#470d18] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Check className="h-3.5 w-3.5" />
              Install All Stock &amp; Record Bill
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
