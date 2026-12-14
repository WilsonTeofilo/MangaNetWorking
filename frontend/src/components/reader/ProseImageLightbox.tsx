import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ZoomIn, ZoomOut } from 'lucide-react';

export interface ProseImageLightboxProps {
  src: string;
  alt: string;
  onClose: () => void;
}

/**
 * Lightbox fullscreen via Portal para ilustrações de capítulos em prosa.
 * Suporta fechamento por ESC ou clique no backdrop, legenda abaixo e zoom 1x/1.5x.
 */
export function ProseImageLightbox({ src, alt, onClose }: ProseImageLightboxProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    const opener = document.activeElement;
    node?.showModal?.();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      node?.close?.();
      document.body.style.overflow = overflow;
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    setZoomed(false);
  }, [src]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const content = (
    <dialog ref={dialog}
      data-prose-lightbox="true"
      data-testid="prose-lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={alt || 'Visualização de ilustração'}
      onClick={onClose}
      className="fixed inset-0 w-full h-full max-w-none max-h-none m-0 z-50 bg-black/95 flex flex-col items-center justify-center p-4 sm:p-6"
    >
      <div
        className="w-full max-w-6xl flex items-center justify-end gap-2 pb-3"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setZoomed((z) => !z)}
          aria-pressed={zoomed}
          aria-label={zoomed ? 'Reduzir zoom para 1x' : 'Ampliar zoom para 1.5x'}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] text-[var(--mn-paper)] font-pixel text-sm uppercase hover:border-[var(--mn-yellow)] hover:text-[var(--mn-yellow)] transition-colors"
        >
          {zoomed ? <ZoomOut size={14} /> : <ZoomIn size={14} />}
          <span>{zoomed ? '1.5x' : '1x'}</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar ilustração"
          className="p-3 border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] text-[var(--mn-paper)] hover:border-[var(--mn-yellow)] hover:text-[var(--mn-yellow)] transition-colors"
        >
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 min-h-0 w-full overflow-auto overscroll-contain">
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onClick={(e) => {
            e.stopPropagation();
            setZoomed((z) => !z);
          }}
          className={`mx-auto cursor-pointer border border-[var(--mn-line)] ${
            zoomed
              ? 'max-w-none w-[140%] sm:w-[150%] h-auto'
              : 'max-h-[74dvh] max-w-[90vw] w-auto h-auto object-contain'
          }`}
        />
        {alt && (
          <p
            onClick={(e) => e.stopPropagation()}
            className="mx-auto mt-3 font-body text-xs sm:text-sm text-[var(--mn-paper)]/85 text-center max-w-2xl"
          >
            {alt}
          </p>
        )}
      </div>
    </dialog>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(content, document.body);
  }

  return content;
}
