import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../ui/Button';
import { MangaFitMode, MangaReadingDirection, ReadingMode } from './readerTypes';
import { ChapterEndPanel } from './ChapterEndPanel';

const DIRECTION_STORAGE_KEY = 'mn:manga-direction';
const FIT_STORAGE_KEY = 'mn:manga-fit';

function loadInitialDirection(): MangaReadingDirection {
  try {
    return window.localStorage.getItem(DIRECTION_STORAGE_KEY) === 'ltr' ? 'ltr' : 'rtl';
  } catch {
    return 'rtl';
  }
}

function loadInitialFitMode(): MangaFitMode {
  try {
    const saved = window.localStorage.getItem(FIT_STORAGE_KEY);
    if (saved === 'fit-width' || saved === 'original') return saved;
    return 'fit-height';
  } catch {
    return 'fit-height';
  }
}

interface MangaReaderViewProps {
  readingMode: ReadingMode;
  direction?: MangaReadingDirection;
  fitMode?: MangaFitMode;
  pages: string[];
  currentPage: number;
  totalPages: number;
  chapterNumber: number;
  totalChapters: number;
  workTitle: string;
  chapterFinished: boolean;
  chapterLiked: boolean;
  chapterLikes: number;
  likePending: boolean;
  likeNotice: string | null;
  supportEnabled: boolean;
  membershipPriceBrl: number | null;
  authorId: string;
  authorName: string;
  workId: string;
  adOpen: boolean;
  firstPageRef: React.RefObject<HTMLDivElement | null>;
  onPageChange: (page: number) => void;
  onChangeDirection?: (direction: MangaReadingDirection) => void;
  onChangeFitMode?: (fitMode: MangaFitMode) => void;
  onFinishChapter: () => void;
  onNavigateChapter: (nextNumber: number) => void;
  onBack: () => void;
  onReplay: () => void;
  onToggleLike: () => void;
  onOpenDonate: (authorId: string, authorName: string, workTitle: string, workId: string) => void;
}

export function MangaReaderView({
  readingMode,
  direction,
  fitMode,
  pages,
  currentPage,
  totalPages,
  chapterNumber,
  totalChapters,
  workTitle,
  chapterFinished,
  chapterLiked,
  chapterLikes,
  likePending,
  likeNotice,
  supportEnabled,
  membershipPriceBrl,
  authorId,
  authorName,
  workId,
  adOpen,
  firstPageRef,
  onPageChange,
  onChangeDirection,
  onChangeFitMode,
  onFinishChapter,
  onNavigateChapter,
  onBack,
  onReplay,
  onToggleLike,
  onOpenDonate,
}: MangaReaderViewProps) {
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const [localDirection, setLocalDirection] = useState<MangaReadingDirection>(loadInitialDirection);
  const [localFitMode, setLocalFitMode] = useState<MangaFitMode>(loadInitialFitMode);

  const activeDirection = direction ?? localDirection;
  const activeFitMode = fitMode ?? localFitMode;

  const handleDirectionChange = (nextDirection: MangaReadingDirection) => {
    setLocalDirection(nextDirection);
    try {
      window.localStorage.setItem(DIRECTION_STORAGE_KEY, nextDirection);
    } catch {}
    onChangeDirection?.(nextDirection);
  };

  const handleFitChange = (nextFit: MangaFitMode) => {
    setLocalFitMode(nextFit);
    try {
      window.localStorage.setItem(FIT_STORAGE_KEY, nextFit);
    } catch {}
    onChangeFitMode?.(nextFit);
  };

  const handleNextPage = useCallback(() => {
    if (currentPage < totalPages) {
      onPageChange(currentPage + 1);
    } else {
      onFinishChapter();
    }
  }, [currentPage, totalPages, onPageChange, onFinishChapter]);

  const handlePrevPage = useCallback(() => {
    if (currentPage > 1) {
      onPageChange(currentPage - 1);
    }
  }, [currentPage, onPageChange]);

  // Preload da próxima página no modo paginado (currentPage é 1-based)
  useEffect(() => {
    if (readingMode !== 'paginated') return;
    if (currentPage >= totalPages) return;
    const nextUrl = pages[currentPage];
    if (!nextUrl || typeof Image === 'undefined') return;
    const img = new Image();
    img.src = nextUrl;
  }, [readingMode, currentPage, totalPages, pages]);

  // Atalhos de teclado no modo paginado respeitando RTL vs LTR
  useEffect(() => {
    if (readingMode !== 'paginated' || adOpen || chapterFinished) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        e.preventDefault();
        handleNextPage();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (activeDirection === 'rtl') {
          handleNextPage();
        } else {
          handlePrevPage();
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (activeDirection === 'rtl') {
          handlePrevPage();
        } else {
          handleNextPage();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [readingMode, adOpen, chapterFinished, activeDirection, handleNextPage, handlePrevPage]);

  // Modo vertical: calcula a página mais visível para atualizar o contador
  useEffect(() => {
    if (readingMode !== 'vertical') {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (visible.length === 0) return;
        const mostVisible = visible.reduce((best, entry) =>
          entry.intersectionRatio > best.intersectionRatio ? entry : best
        );
        const page = Number((mostVisible.target as HTMLElement).dataset.page);
        if (page > 0) {
          onPageChange(page);
        }
      },
      { threshold: 0, rootMargin: '-12% 0px -82% 0px' }
    );
    pageRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [readingMode, pages, onPageChange]);

  // Modo vertical: observador do sentinela de fim (previne disparo prematuro com lazy-load)
  useEffect(() => {
    if (readingMode !== 'vertical' || chapterFinished) {
      return;
    }
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        const reachedEnd =
          pages.length > 0 &&
          (pages.length === 1 || currentPage >= Math.max(1, pages.length - 1));
        if (reachedEnd) {
          onFinishChapter();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [readingMode, chapterFinished, pages, currentPage, onFinishChapter]);

  const endPanel = (
    <ChapterEndPanel
      chapterNumber={chapterNumber}
      totalChapters={totalChapters}
      chapterLiked={chapterLiked}
      chapterLikes={chapterLikes}
      likePending={likePending}
      likeNotice={likeNotice}
      supportEnabled={supportEnabled}
      membershipPriceBrl={membershipPriceBrl}
      authorId={authorId}
      authorName={authorName}
      workId={workId}
      workTitle={workTitle}
      onNavigateChapter={onNavigateChapter}
      onBack={onBack}
      onReplay={onReplay}
      onToggleLike={onToggleLike}
      onOpenDonate={onOpenDonate}
    />
  );

  if (readingMode === 'vertical') {
    return (
      <>
        <div className="w-full space-y-1">
          {pages.map((pageUrl, idx) => (
            <div
              key={idx}
              data-page={idx + 1}
              ref={(el) => {
                pageRefs.current[idx] = el;
                if (idx === 0 && firstPageRef) {
                  (firstPageRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
                }
              }}
              className="relative w-full bg-[var(--mn-ink)] min-h-[360px] sm:min-h-[520px] flex items-center justify-center"
            >
              <img
                src={pageUrl}
                alt={`Página ${idx + 1} de ${workTitle}`}
                className="w-full h-auto object-contain select-none"
                loading={idx < 2 ? 'eager' : 'lazy'}
              />
            </div>
          ))}
        </div>
        {pages.length === 0 && (
          <p role="status" className="p-8 text-[var(--mn-mute)]">
            Este capítulo ainda não tem páginas disponíveis.
          </p>
        )}

        <div ref={sentinelRef} aria-hidden="true" className="w-full h-12" />

        {chapterFinished && endPanel}
      </>
    );
  }

  // Modo Paginado
  if (chapterFinished) {
    return endPanel;
  }

  const containerFitClasses =
    activeFitMode === 'original'
      ? 'relative w-full overflow-auto max-h-[calc(100vh-220px)] bg-[var(--mn-ink)] flex justify-center'
      : 'relative w-full overflow-hidden bg-[var(--mn-ink)] flex justify-center';

  const imageFitClasses =
    activeFitMode === 'fit-width'
      ? 'w-full h-auto object-contain select-none'
      : activeFitMode === 'original'
      ? 'max-w-none w-auto h-auto select-none'
      : 'max-h-[calc(100vh-220px)] w-auto max-w-full h-auto object-contain select-none mx-auto';

  const leftTapLabel = activeDirection === 'rtl' ? 'Próxima página' : 'Página anterior';
  const rightTapLabel = activeDirection === 'rtl' ? 'Página anterior' : 'Próxima página';

  const nextLabel = currentPage === totalPages ? 'FINALIZAR' : 'PRÓXIMA';

  return (
    <>
      {/* Barra compacta de controles (Direção RTL/LTR + Ajuste de Tela) */}
      <div className="flex flex-wrap items-center justify-between gap-2 w-full mb-2 bg-[var(--mn-ink-2)] border border-[var(--mn-line)] px-3 py-1.5">
        <div
          className="flex items-center border border-[var(--mn-line)]"
          role="group"
          aria-label="Direção de leitura"
        >
          <button
            type="button"
            onClick={() => handleDirectionChange('rtl')}
            aria-pressed={activeDirection === 'rtl'}
            title="Direita para Esquerda (padrão mangá)"
            className={`px-2 py-1 font-pixel text-[11px] uppercase transition-colors ${
              activeDirection === 'rtl'
                ? 'bg-[var(--mn-yellow)] text-[var(--mn-ink)]'
                : 'bg-[var(--mn-ink)] text-[var(--mn-mute)] hover:text-[var(--mn-paper)]'
            }`}
          >
            RTL
          </button>
          <button
            type="button"
            onClick={() => handleDirectionChange('ltr')}
            aria-pressed={activeDirection === 'ltr'}
            title="Esquerda para Direita"
            className={`px-2 py-1 font-pixel text-[11px] uppercase transition-colors border-l border-[var(--mn-line)] ${
              activeDirection === 'ltr'
                ? 'bg-[var(--mn-yellow)] text-[var(--mn-ink)]'
                : 'bg-[var(--mn-ink)] text-[var(--mn-mute)] hover:text-[var(--mn-paper)]'
            }`}
          >
            LTR
          </button>
        </div>

        <div
          className="flex items-center border border-[var(--mn-line)]"
          role="group"
          aria-label="Ajuste de tela"
        >
          <button
            type="button"
            onClick={() => handleFitChange('fit-height')}
            aria-pressed={activeFitMode === 'fit-height'}
            title="Ajustar à altura da tela"
            className={`px-2 py-1 font-pixel text-[11px] uppercase transition-colors ${
              activeFitMode === 'fit-height'
                ? 'bg-[var(--mn-yellow)] text-[var(--mn-ink)]'
                : 'bg-[var(--mn-ink)] text-[var(--mn-mute)] hover:text-[var(--mn-paper)]'
            }`}
          >
            ALTURA
          </button>
          <button
            type="button"
            onClick={() => handleFitChange('fit-width')}
            aria-pressed={activeFitMode === 'fit-width'}
            title="Ajustar à largura da tela"
            className={`px-2 py-1 font-pixel text-[11px] uppercase transition-colors border-l border-[var(--mn-line)] ${
              activeFitMode === 'fit-width'
                ? 'bg-[var(--mn-yellow)] text-[var(--mn-ink)]'
                : 'bg-[var(--mn-ink)] text-[var(--mn-mute)] hover:text-[var(--mn-paper)]'
            }`}
          >
            LARGURA
          </button>
          <button
            type="button"
            onClick={() => handleFitChange('original')}
            aria-pressed={activeFitMode === 'original'}
            title="Tamanho original da imagem"
            className={`px-2 py-1 font-pixel text-[11px] uppercase transition-colors border-l border-[var(--mn-line)] ${
              activeFitMode === 'original'
                ? 'bg-[var(--mn-yellow)] text-[var(--mn-ink)]'
                : 'bg-[var(--mn-ink)] text-[var(--mn-mute)] hover:text-[var(--mn-paper)]'
            }`}
          >
            ORIGINAL
          </button>
        </div>
      </div>

      {/* Área da página com Tap Zones laterais */}
      <div ref={firstPageRef} className={containerFitClasses}>
        <button
          type="button"
          onClick={activeDirection === 'rtl' ? handleNextPage : handlePrevPage}
          aria-label={leftTapLabel}
          className="absolute inset-y-0 left-0 w-1/3 z-10 cursor-pointer focus:outline-none bg-transparent"
        />
        <img
          src={pages[currentPage - 1] || pages[0] || ''}
          alt={`Página ${currentPage} de ${workTitle}`}
          className={imageFitClasses}
        />
        <button
          type="button"
          onClick={activeDirection === 'rtl' ? handlePrevPage : handleNextPage}
          aria-label={rightTapLabel}
          className="absolute inset-y-0 right-0 w-1/3 z-10 cursor-pointer focus:outline-none bg-transparent"
        />
      </div>

      {/* Navegação Entre Páginas (respeita RTL vs LTR) */}
      <div className="flex items-center justify-between w-full mt-3 bg-[var(--mn-ink-2)] border border-[var(--mn-line)] p-3">
        {activeDirection === 'rtl' ? (
          <>
            <Button
              type="button"
              variant="primary"
              onClick={handleNextPage}
              className="!min-h-[36px] !text-xs !px-3"
            >
              <ChevronLeft size={14} className="mr-1" /> {nextLabel}
            </Button>

            <span className="font-pixel text-[12px] text-[var(--mn-mute)] tabular-nums">
              {currentPage} DE {totalPages}
            </span>

            <Button
              type="button"
              variant="secondary"
              onClick={handlePrevPage}
              disabled={currentPage === 1}
              className="!min-h-[36px] !text-xs !px-3"
            >
              ANTERIOR <ChevronRight size={14} className="ml-1" />
            </Button>
          </>
        ) : (
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={handlePrevPage}
              disabled={currentPage === 1}
              className="!min-h-[36px] !text-xs !px-3"
            >
              <ChevronLeft size={14} className="mr-1" /> ANTERIOR
            </Button>

            <span className="font-pixel text-[12px] text-[var(--mn-mute)] tabular-nums">
              {currentPage} DE {totalPages}
            </span>

            <Button
              type="button"
              variant="primary"
              onClick={handleNextPage}
              className="!min-h-[36px] !text-xs !px-3"
            >
              {nextLabel}
              <ChevronRight size={14} className="ml-1" />
            </Button>
          </>
        )}
      </div>
    </>
  );
}
