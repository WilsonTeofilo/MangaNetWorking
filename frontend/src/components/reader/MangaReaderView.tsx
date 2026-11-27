import React, { useCallback, useEffect, useState } from 'react';
import { MangaFitMode, MangaReadingDirection, MangaSpreadMode, ReadingMode } from './readerTypes';
import { ChapterEndPanel } from './ChapterEndPanel';
import { MangaReaderControlsBar } from './MangaReaderControlsBar';
import { MangaReaderNavFooter } from './MangaReaderNavFooter';
import { MangaVerticalPages } from './MangaVerticalPages';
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
      if (currentPage + 1 < totalPages) onPageChange(Math.min(totalPages, currentPage + 2));
      else onFinishChapter();
      return;
    }
    if (currentPage < totalPages) onPageChange(currentPage + 1);
    else onFinishChapter();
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
        <MangaVerticalPages
          pages={pages}
          workTitle={workTitle}
          currentPage={currentPage}
          chapterFinished={chapterFinished}
          firstPageRef={firstPageRef}
          onPageChange={onPageChange}
          onFinishChapter={onFinishChapter}
        />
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

  const containerFitClasses = `relative w-full ${
    activeFitMode === 'original' ? 'overflow-auto max-h-[calc(100vh-220px)]' : 'overflow-hidden'
  } bg-[var(--mn-ink)] flex justify-center gap-1`;

  const imageFitClasses =
    activeFitMode === 'fit-width'
      ? `${hasSecondPage ? 'w-1/2' : 'w-full'} h-auto object-contain select-none`
      : activeFitMode === 'original'
      ? 'max-w-none w-auto h-auto select-none'
      : `max-h-[calc(100vh-220px)] w-auto ${hasSecondPage ? 'max-w-[49%]' : 'max-w-full mx-auto'} h-auto object-contain select-none`;

  const pageLabel = hasSecondPage ? `${currentPage}–${currentPage + 1} DE ${totalPages}` : `${currentPage} DE ${totalPages}`;
  const isAtEnd = activeSpreadMode === 'double' ? currentPage + 1 >= totalPages : currentPage === totalPages;
  const nextLabel = isAtEnd ? 'FINALIZAR' : 'PRÓXIMA';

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

      <MangaReaderNavFooter
        direction={activeDirection}
        currentPage={currentPage}
        pageLabel={pageLabel}
        nextLabel={nextLabel}
        onPrevPage={handlePrevPage}
        onNextPage={handleNextPage}
      />
    </>
  );
}
