import { useEffect, useState } from 'react';
import { X, ZoomIn, ZoomOut } from 'lucide-react';

export interface LightboxImage {
  src: string;
  alt: string;
}

interface ProseIllustrationLightboxProps {
  image: LightboxImage | null;
  onClose: () => void;
}

export function ProseIllustrationLightbox({ image, onClose }: ProseIllustrationLightboxProps) {
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    setZoomed(false);
  }, [image?.src]);

  useEffect(() => {
    if (!image) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [image, onClose]);

  if (!image) return null;

  return (
    <div
      data-prose-lightbox="true"
      role="dialog"
      aria-modal="true"
      aria-label={image.alt || 'Visualização de ilustração'}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-4 sm:p-6"
    >
      <div
        className="w-full max-w-6xl flex items-center justify-between gap-3 pb-3"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="font-body text-xs sm:text-sm text-[var(--mn-paper)]/80 truncate">
          {image.alt}
        </p>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            aria-pressed={zoomed}
            aria-label={zoomed ? 'Reduzir zoom para 1x' : 'Ampliar zoom para 1.5x'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[var(--mn-line)] bg-[var(--mn-ink-2)] text-[var(--mn-paper)] font-pixel text-[11px] uppercase hover:border-[var(--mn-yellow)] hover:text-[var(--mn-yellow)] transition-colors"
          >
            {zoomed ? <ZoomOut size={14} /> : <ZoomIn size={14} />}
            <span>{zoomed ? '1.5x' : '1x'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar ilustração"
            className="p-1.5 border border-[var(--mn-line)] bg-[var(--mn-ink-2)] text-[var(--mn-paper)] hover:border-[var(--mn-yellow)] hover:text-[var(--mn-yellow)] transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="flex-1 w-full flex items-center justify-center overflow-auto"
      >
        <img
          src={image.src}
          alt={image.alt}
          onClick={() => setZoomed((z) => !z)}
          className={`transition-transform duration-200 cursor-pointer border border-[var(--mn-line)] ${
            zoomed
              ? 'max-w-none w-[140%] sm:w-[150%] h-auto'
              : 'max-h-[85vh] max-w-[94vw] w-auto h-auto object-contain'
          }`}
        />
      </div>
    </div>
  );
}
