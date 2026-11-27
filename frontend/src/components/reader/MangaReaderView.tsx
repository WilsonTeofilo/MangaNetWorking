import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../ui/Button';
import { MangaFitMode, MangaReadingDirection, MangaSpreadMode, ReadingMode } from './readerTypes';
import { ChapterEndPanel } from './ChapterEndPanel';
import { MangaReaderControlsBar } from './MangaReaderControlsBar';
import {
  loadMangaDirection,
  loadMangaFitMode,
  loadMangaSpreadMode,
  saveMangaDirection,
  saveMangaFitMode,
  saveMangaSpreadMode,
} from './mangaReaderSettingsStorage';

interface MangaReaderViewProps {
  readingMode: ReadingMode;
  direction?: MangaReadingDirection;
  fitMode?: MangaFitMode;
  spreadMode?: MangaSpreadMode;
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
  onChangeSpreadMode?: (spreadMode: MangaSpreadMode) => void;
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
  spreadMode,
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
  onChangeSpreadMode,
  onFinishChapter,
  onNavigateChapter,
  onBack,
  onReplay,
  onToggleLike,
  onOpenDonate,
}: MangaReaderViewProps) {
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const [localDirection, setLocalDirection] = useState<MangaReadingDirection>(loadMangaDirection);
  const [localFitMode, setLocalFitMode] = useState<MangaFitMode>(loadMangaFitMode);
  const [localSpreadMode, setLocalSpreadMode] = useState<MangaSpreadMode>(loadMangaSpreadMode);

  const activeDirection = direction ?? localDirection;
  const activeFitMode = fitMode ?? localFitMode;
  const activeSpreadMode = spreadMode ?? localSpreadMode;

  const handleDirectionChange = (next: MangaReadingDirection) => {
    setLocalDirection(next);
    saveMangaDirection(next);
    onChangeDirection?.(next);
  };

  const handleFitChange = (next: MangaFitMode) => {
    setLocalFitMode(next);
    saveMangaFitMode(next);
    onChangeFitMode?.(next);
  };

  const handleSpreadChange = (next: MangaSpreadMode) => {
    setLocalSpreadMode(next);
    saveMangaSpreadMode(next);
    onChangeSpreadMode?.(next);
  };

  const handleNextPage = useCallback(() => {
    if (activeSpreadMode === 'double') {
      if (currentPage + 1 < totalPages) {
        onPageChange(Math.min(totalPages, currentPage + 2));
      } else {
        onFinishChapter();
      }
      return;
    }
    if (currentPage < totalPages) {
      onPageChange(currentPage + 1);
    } else {
      onFinishChapter();
    }
  }, [activeSpreadMode, currentPage, totalPages, onPageChange, onFinishChapter]);

  const handlePrevPage = useCallback(() => {
    if (currentPage > 1) {
      onPageChange(activeSpreadMode === 'double' ? Math.max(1, currentPage - 2) : currentPage - 1);
    }
  }, [activeSpreadMode, currentPage, onPageChange]);

  // Preload das próximas páginas no modo paginado (single: +1, double: +2)
  useEffect(() => {
    if (readingMode !== 'paginated' || typeof Image === 'undefined') return;
    const indices = activeSpreadMode === 'double' ? [currentPage + 1, currentPage + 2] : [currentPage];
    indices.forEach((idx) => {
      const url = pages[idx];
      if (idx < totalPages && url) {
        const img = new Image();
        img.src = url;
      }
    });
  }, [readingMode, activeSpreadMode, currentPage, totalPages, pages]);

  // Atalhos de teclado no modo paginado respeitando RTL vs LTR
  useEffect(() => {
    if (readingMode !== 'paginated' || adOpen || chapterFinished) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        e.preventDefault();
        handleNextPage();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (activeDirection === 'rtl') handleNextPage();
        else handlePrevPage();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (activeDirection === 'rtl') handlePrevPage();
        else handleNextPage();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [readingMode, adOpen, chapterFinished, activeDirection, handleNextPage, handlePrevPage]);

  // Modo vertical: calcula a página mais visível
  useEffect(() => {
    if (readingMode !== 'vertical') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (visible.length === 0) return;
        const mostVisible = visible.reduce((best, entry) =>
          entry.intersectionRatio > best.intersectionRatio ? entry : best
        );
        const page = Number((mostVisible.target as HTMLElement).dataset.page);
        if (page > 0) onPageChange(page);
      },
      { threshold: 0, rootMargin: '-12% 0px -82% 0px' }
    );
    pageRefs.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, [readingMode, pages, onPageChange]);

  // Modo vertical: sentinela de fim (previne disparo prematuro com lazy-load)
  useEffect(() => {
    if (readingMode !== 'vertical' || chapterFinished || !sentinelRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        const reachedEnd =
          pages.length > 0 && (pages.length === 1 || currentPage >= Math.max(1, pages.length - 1));
        if (reachedEnd) onFinishChapter();
      },
      { threshold: 0.25 }
    );
    observer.observe(sentinelRef.current);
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

  if (chapterFinished) return endPanel;

  const hasSecondPage = activeSpreadMode === 'double' && currentPage + 1 <= totalPages && Boolean(pages[currentPage]);
  const orderedSpreadPages = hasSecondPage
    ? activeDirection === 'rtl'
      ? [currentPage + 1, currentPage]
      : [currentPage, currentPage + 1]
    : [currentPage];

  const containerFitClasses =
    activeFitMode === 'original'
      ? 'relative w-full overflow-auto max-h-[calc(100vh-220px)] bg-[var(--mn-ink)] flex justify-center gap-1'
      : 'relative w-full overflow-hidden bg-[var(--mn-ink)] flex justify-center gap-1';

  const imageFitClasses =
    activeFitMode === 'fit-width'
      ? hasSecondPage
        ? 'w-1/2 h-auto object-contain select-none'
        : 'w-full h-auto object-contain select-none'
      : activeFitMode === 'original'
      ? 'max-w-none w-auto h-auto select-none'
      : hasSecondPage
      ? 'max-h-[calc(100vh-220px)] w-auto max-w-[49%] h-auto object-contain select-none'
      : 'max-h-[calc(100vh-220px)] w-auto max-w-full h-auto object-contain select-none mx-auto';

  const pageLabel = hasSecondPage ? `${currentPage}–${currentPage + 1} DE ${totalPages}` : `${currentPage} DE ${totalPages}`;
  const isAtEnd = activeSpreadMode === 'double' ? currentPage + 1 >= totalPages : currentPage === totalPages;
  const nextLabel = isAtEnd ? 'FINALIZAR' : 'PRÓXIMA';

  const prevBtn = (
    <Button
      type="button"
      variant="secondary"
      onClick={handlePrevPage}
      disabled={currentPage === 1}
      className="!min-h-[36px] !text-xs !px-3"
    >
      {activeDirection === 'ltr' && <ChevronLeft size={14} className="mr-1" />}
      ANTERIOR
      {activeDirection === 'rtl' && <ChevronRight size={14} className="ml-1" />}
    </Button>
  );

  const nextBtn = (
    <Button type="button" variant="primary" onClick={handleNextPage} className="!min-h-[36px] !text-xs !px-3">
      {activeDirection === 'rtl' && <ChevronLeft size={14} className="mr-1" />}
      {nextLabel}
      {activeDirection === 'ltr' && <ChevronRight size={14} className="ml-1" />}
    </Button>
  );

  return (
    <>
      <MangaReaderControlsBar
        direction={activeDirection}
        fitMode={activeFitMode}
        spreadMode={activeSpreadMode}
        onChangeDirection={handleDirectionChange}
        onChangeFitMode={handleFitChange}
        onChangeSpreadMode={handleSpreadChange}
      />

      <div ref={firstPageRef} className={containerFitClasses}>
        <button
          type="button"
          onClick={activeDirection === 'rtl' ? handleNextPage : handlePrevPage}
          aria-label={activeDirection === 'rtl' ? 'Próxima página' : 'Página anterior'}
          className="absolute inset-y-0 left-0 w-1/3 z-10 cursor-pointer focus:outline-none bg-transparent"
        />
        {orderedSpreadPages.map((pageNum) => (
          <img
            key={pageNum}
            src={pages[pageNum - 1] || pages[0] || ''}
            alt={`Página ${pageNum} de ${workTitle}`}
            className={imageFitClasses}
          />
        ))}
        <button
          type="button"
          onClick={activeDirection === 'rtl' ? handlePrevPage : handleNextPage}
          aria-label={activeDirection === 'rtl' ? 'Página anterior' : 'Próxima página'}
          className="absolute inset-y-0 right-0 w-1/3 z-10 cursor-pointer focus:outline-none bg-transparent"
        />
      </div>

      <div className="flex items-center justify-between w-full mt-3 bg-[var(--mn-ink-2)] border border-[var(--mn-line)] p-3">
        {activeDirection === 'rtl' ? nextBtn : prevBtn}
        <span className="font-pixel text-[12px] text-[var(--mn-mute)] tabular-nums">{pageLabel}</span>
        {activeDirection === 'rtl' ? prevBtn : nextBtn}
      </div>
    </>
  );
}
