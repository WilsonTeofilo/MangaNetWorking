import { useState } from 'react';

export interface CoverProps {
  src?: string;
  title: string;
  alt?: string;
  className?: string;
  aspectRatio?: '2/3' | '3/4';
  dropShadow?: boolean;
  /** Define carregamento prioritário (eager + fetchPriority="high") para imagem LCP above-the-fold. */
  priority?: boolean;
}

export function Cover({
  src,
  title,
  alt = '',
  className = '',
  aspectRatio = '2/3',
  dropShadow = true,
  priority = false,
}: CoverProps) {
  const [hasError, setHasError] = useState(false);

  // Hash simples para determinar cor de fundo do fallback
  const getHashColor = (str: string) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const colors = [
      { bg: 'var(--mn-yellow)', text: 'var(--mn-ink)', pattern: 'var(--mn-ink)' },
      { bg: 'var(--mn-paper)', text: 'var(--mn-ink)', pattern: 'var(--mn-ink)' },
      { bg: 'var(--mn-red)', text: 'var(--mn-paper)', pattern: 'var(--mn-paper)' },
      { bg: 'var(--mn-ink-2)', text: 'var(--mn-yellow)', pattern: 'var(--mn-line)' },
    ];
    return colors[Math.abs(hash) % colors.length];
  };

  const palette = getHashColor(title);
  const aspectClass = aspectRatio === '3/4' ? 'aspect-[3/4]' : 'aspect-[2/3]';
  const shadowClass = dropShadow ? 'shadow-[4px_4px_0_var(--drop)]' : '';

  if (!src || hasError) {
    return (
      <div
        data-placeholder="true"
        className={`w-full ${aspectClass} border-2 border-[var(--edge)] ${shadowClass} relative overflow-hidden flex flex-col justify-between p-3 select-none ${className}`}
        style={{ backgroundColor: palette.bg, color: palette.text }}
      >
        <div className="absolute inset-0 mn-halftone pointer-events-none opacity-20" />
        <span className="font-pixel text-[12px] tracking-widest uppercase opacity-70 relative z-10">
          MANGA ORIGINAL
        </span>
        <div className="relative z-10 my-auto">
          <h4 className="font-display text-xl leading-tight uppercase line-clamp-3">
            {title}
          </h4>
        </div>
        <div className="pt-2 border-t border-current opacity-40 font-pixel text-[12px] relative z-10 flex justify-between">
          <span>VOL. 01</span>
          <span>MN</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`w-full ${aspectClass} border-2 border-[var(--edge)] ${shadowClass} bg-[var(--mn-ink-2)] overflow-hidden relative ${className}`}
    >
      <img
        src={src}
        alt={alt || title}
        onError={() => setHasError(true)}
        className="w-full h-full object-cover"
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
      />
    </div>
  );
}
