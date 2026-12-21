import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDeleteModalProps {
  open: boolean;
  title?: string;
  itemLabel: string;
  description?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDeleteModal({
  open,
  title = 'Are you sure about it?',
  itemLabel,
  description,
  onConfirm,
  onCancel,
}: ConfirmDeleteModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0a08]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-[#e2d7c3] bg-[#faf7f1] p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#9c1d18]/10 text-[#9c1d18]">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3
                id="confirm-delete-title"
                className="font-display text-[20px] font-semibold text-[#0b0a08] leading-snug"
              >
                {title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close confirmation dialog"
            onClick={onCancel}
            className="rounded-lg p-1 text-[#7a7265] hover:bg-[#e2d7c3]/40 hover:text-[#0b0a08] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3.5 text-[13.5px] leading-relaxed text-[#4c453b]">
          You are about to delete{' '}
          <strong className="font-semibold text-[#0b0a08]">&ldquo;{itemLabel}&rdquo;</strong>.
          {description ? ` ${description}` : ' This action cannot be undone.'}
        </p>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-[#d6c7ac] bg-white px-4 py-2 text-[13px] font-medium text-[#0b0a08] hover:border-[#5c1220] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-[#9c1d18] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#7d1511] transition-colors cursor-pointer"
          >
            Yes, Delete
          </button>
        </div>
      </div>
    </div>
  );
}
