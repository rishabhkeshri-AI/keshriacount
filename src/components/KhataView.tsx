import { useMemo, useState, type FormEvent } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import type { KhataParty } from '../types/store';
import { formatDateShort, formatINR, todayISO } from '../utils/finance';

interface KhataViewProps {
  parties: KhataParty[];
  onSettleBalance: (partyId: string, amountPaid: number) => void;
  onAddParty: (party: KhataParty) => void;
  onRequestDeleteParty: (party: KhataParty) => void;
}

export function KhataView({
  parties,
  onSettleBalance,
  onAddParty,
  onRequestDeleteParty,
}: KhataViewProps) {
  const [roleTab, setRoleTab] = useState<'customer' | 'supplier'>('customer');
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [balance, setBalance] = useState('');
  const [notes, setNotes] = useState('');
  const [settleTarget, setSettleTarget] = useState<KhataParty | null>(null);
  const [settleAmount, setSettleAmount] = useState('');

  const customers = useMemo(
    () => parties.filter((p) => p.role === 'customer'),
    [parties]
  );
  const suppliers = useMemo(
    () => parties.filter((p) => p.role === 'supplier'),
    [parties]
  );

  const receivable = customers.reduce((s, p) => s + p.balance, 0);
  const payable = suppliers.reduce((s, p) => s + p.balance, 0);
  const activeList = roleTab === 'customer' ? customers : suppliers;

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddParty({
      id: `kh-${Date.now().toString(36)}`,
      name: name.trim(),
      role: roleTab,
      phone: phone.trim(),
      balance: Math.max(0, Math.round(Number(balance) || 0)),
      lastActivityDate: todayISO(),
      notes: notes.trim() || undefined,
    });
    setName('');
    setPhone('');
    setBalance('');
    setNotes('');
    setShowAdd(false);
  };

  const handleConfirmSettle = (e: FormEvent) => {
    e.preventDefault();
    if (!settleTarget) return;
    const amt = Math.round(Number(settleAmount) || 0);
    if (amt <= 0) return;
    onSettleBalance(settleTarget.id, amt);
    setSettleTarget(null);
    setSettleAmount('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] font-semibold text-[#0b0a08] leading-tight">
            Khata <span className="italic text-[#5c1220]">& Udhar Register</span>
          </h1>
          <p className="text-[14px] text-[#7a7265] mt-1">
            Track customer credit dues and wholesale supplier bills in one clean register.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#5c1220] text-[#faf7f1] text-[13px] font-medium hover:bg-[#430c17] cursor-pointer whitespace-nowrap self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Add {roleTab === 'customer' ? 'Customer' : 'Supplier'}</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 border border-[#e2d7c3] rounded-xl bg-[#faf7f1] divide-y sm:divide-y-0 sm:divide-x divide-[#e2d7c3]">
        <div className="p-5">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#7a7265]">
            To Receive (Customers)
          </div>
          <div className="font-mono-num text-[26px] font-semibold text-[#166534] mt-1">
            {formatINR(receivable)}
          </div>
        </div>
        <div className="p-5">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#7a7265]">
            To Pay (Suppliers)
          </div>
          <div className="font-mono-num text-[26px] font-semibold text-[#5c1220] mt-1">
            {formatINR(payable)}
          </div>
        </div>
        <div className="p-5">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#7a7265]">
            Net Khata Position
          </div>
          <div className="font-mono-num text-[26px] font-semibold text-[#0b0a08] mt-1">
            {formatINR(receivable - payable, true)}
          </div>
        </div>
      </div>

      {/* Segmented Role Tabs */}
      <div className="flex items-center gap-1.5 bg-[#f2eadc] p-1 rounded-lg border border-[#e2d7c3] w-fit">
        <button
          type="button"
          onClick={() => setRoleTab('customer')}
          className={`px-4 py-1.5 rounded-md text-[13px] font-medium cursor-pointer transition-colors ${
            roleTab === 'customer'
              ? 'bg-[#faf7f1] text-[#0b0a08]'
              : 'text-[#7a7265] hover:text-[#0b0a08]'
          }`}
        >
          Customers ({customers.length})
        </button>
        <button
          type="button"
          onClick={() => setRoleTab('supplier')}
          className={`px-4 py-1.5 rounded-md text-[13px] font-medium cursor-pointer transition-colors ${
            roleTab === 'supplier'
              ? 'bg-[#faf7f1] text-[#0b0a08]'
              : 'text-[#7a7265] hover:text-[#0b0a08]'
          }`}
        >
          Suppliers ({suppliers.length})
        </button>
      </div>

      <div className="bg-[#faf7f1] border border-[#e2d7c3] rounded-xl overflow-hidden">
        <div className="divide-y divide-[#ece3d2]">
          {activeList.length === 0 ? (
            <div className="py-12 text-center text-[13.5px] text-[#7a7265]">
              No {roleTab} accounts recorded yet.
            </div>
          ) : (
            activeList.map((party) => (
              <div
                key={party.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#f5efe3]/50"
              >
                <div className="min-w-0">
                  <div className="text-[15px] font-semibold text-[#0b0a08]">
                    {party.name}
                  </div>
                  <div className="text-[12.5px] text-[#7a7265] mt-0.5 flex flex-wrap items-center gap-2">
                    {party.phone && <span className="font-mono-num">{party.phone}</span>}
                    {party.phone && <span aria-hidden="true">·</span>}
                    <span>Updated {formatDateShort(party.lastActivityDate)}</span>
                    {party.notes && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{party.notes}</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <div
                      className={`font-mono-num text-[18px] font-semibold ${
                        party.balance === 0
                          ? 'text-[#7a7265]'
                          : party.role === 'customer'
                            ? 'text-[#166534]'
                            : 'text-[#5c1220]'
                      }`}
                    >
                      {formatINR(party.balance)}
                    </div>
                    <div className="text-[11px] text-[#7a7265]">
                      {party.balance === 0
                        ? 'Settled'
                        : party.role === 'customer'
                          ? 'Due from customer'
                          : 'Payable to supplier'}
                    </div>
                  </div>
                  {party.balance > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSettleTarget(party);
                        setSettleAmount(String(party.balance));
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#d6c7ac] bg-[#faf7f1] hover:border-[#5c1220] text-[12.5px] font-medium text-[#0b0a08] cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5 text-[#166534]" />
                      <span>Settle</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRequestDeleteParty(party)}
                    aria-label={`Delete ${party.name}`}
                    className="p-2 rounded-lg text-[#7a7265] hover:bg-[#991b1b]/10 hover:text-[#991b1b] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add Party Modal */}
      {showAdd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0a08]/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl bg-[#faf7f1] border border-[#d6c7ac] shadow-xl overflow-hidden">
            <div className="px-6 py-4 bg-[#f2eadc] border-b border-[#e2d7c3] flex items-center justify-between">
              <h2 className="font-display text-[20px] font-semibold">
                Add {roleTab === 'customer' ? 'Customer' : 'Supplier'} Khata
              </h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                aria-label="Close dialog"
                className="p-1 text-[#7a7265] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-3.5">
              <label className="block">
                <span className="text-[12px] font-medium text-[#4c453b]">Name</span>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-medium text-[#4c453b]">Phone</span>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91"
                  className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px] font-mono-num"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-medium text-[#4c453b]">Opening Balance (₹)</span>
                <input
                  type="number"
                  min="0"
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px] font-mono-num"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-medium text-[#4c453b]">Notes</span>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[13px]"
                />
              </label>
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
                  Save Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Settle Payment Modal */}
      {settleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0a08]/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-xl bg-[#faf7f1] border border-[#d6c7ac] shadow-xl overflow-hidden">
            <div className="px-6 py-4 bg-[#f2eadc] border-b border-[#e2d7c3] flex items-center justify-between">
              <h2 className="font-display text-[19px] font-semibold">
                Settle {settleTarget.name}
              </h2>
              <button
                type="button"
                onClick={() => setSettleTarget(null)}
                aria-label="Close dialog"
                className="p-1 text-[#7a7265] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmSettle} className="p-6 space-y-4">
              <p className="text-[13px] text-[#4c453b]">
                Current balance:{' '}
                <strong className="font-mono-num text-[#0b0a08]">
                  {formatINR(settleTarget.balance)}
                </strong>
              </p>
              <label className="block">
                <span className="text-[12px] font-medium text-[#4c453b]">Amount Paid (₹)</span>
                <input
                  required
                  type="number"
                  min="1"
                  max={settleTarget.balance}
                  value={settleAmount}
                  onChange={(e) => setSettleAmount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d6c7ac] bg-[#fffdf9] px-3 py-2 text-[14px] font-mono-num"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSettleTarget(null)}
                  className="px-4 py-2 rounded-lg border border-[#d6c7ac] text-[13px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#5c1220] text-[#faf7f1] text-[13px] font-medium cursor-pointer"
                >
                  Record Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
