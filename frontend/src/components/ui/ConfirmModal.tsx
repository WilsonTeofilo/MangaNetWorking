import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { Button } from './Button';

export interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'CONFIRMAR',
  cancelLabel = 'CANCELAR',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const isDanger = tone === 'danger';
  const borderClass = isDanger ? 'border-[var(--mn-red)]' : 'border-[var(--mn-yellow)]';
  const shadowClass = isDanger
    ? 'shadow-[6px_6px_0_var(--mn-red)]'
    : 'shadow-[6px_6px_0_var(--mn-yellow)]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) {
          onCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mn-confirm-modal-title"
        className={`w-full max-w-md border-2 ${borderClass} bg-[var(--mn-ink-2)] ${shadowClass} p-6 space-y-5`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle
              size={22}
              className={isDanger ? 'text-[var(--mn-red)] shrink-0' : 'text-[var(--mn-yellow)] shrink-0'}
              aria-hidden="true"
            />
            <h3
              id="mn-confirm-modal-title"
              className="font-display text-xl sm:text-2xl text-[var(--mn-paper)] uppercase tracking-wide leading-tight"
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Fechar confirmação"
            className="p-1 border border-[var(--mn-line)] text-[var(--mn-mute)] hover:text-[var(--mn-paper)] hover:border-white transition-colors disabled:opacity-50"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <p className="font-body text-sm text-[var(--mn-paper)]/90 leading-relaxed">
          {description}
        </p>

        <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-[var(--mn-line)]">
          <Button
            type="button"
            variant="secondary"
            onClick={onCancel}
            disabled={busy}
            className="!min-h-[40px] !text-xs"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={isDanger ? 'danger' : 'primary'}
            onClick={onConfirm}
            disabled={busy}
            className="!min-h-[40px] !text-xs"
          >
            {busy ? 'PROCESSANDO...' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
