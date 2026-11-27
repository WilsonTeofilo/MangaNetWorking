import { useEffect } from 'react';
import { Work, Chapter } from '../types';
import { useAuth } from '../context/AuthContext';
import { useModals } from '../context/ModalContext';
import { AdOverlay } from '../components/ads/AdOverlay';
import { WorkCommentsPanel } from '../components/comments/WorkCommentsPanel';
import { ProseReaderView } from '../components/reader/ProseReaderView';
import { MangaReaderView } from '../components/reader/MangaReaderView';
import { useReaderTelemetry } from '../components/reader/useReaderTelemetry';
import { useReaderState } from '../components/reader/useReaderState';
import { ReaderHeader } from '../components/reader/ReaderHeader';
import { ReaderProgressBar } from '../components/reader/ReaderProgressBar';
import { ReaderNavigationFooter } from '../components/reader/ReaderNavigationFooter';
import { ReaderEarlyAccessLock } from '../components/reader/ReaderEarlyAccessLock';
import { PROSE_THEME_STYLES } from '../components/reader/readerTypes';
import { FEATURE_FLAGS } from '../config/featureFlags';

interface ReaderPageProps {
  work: Work;
  chapter: Chapter;
  initialPage?: number;
  onBack: () => void;
  onNavigateChapter: (nextNumber: number) => void;
  onRequireAuth?: () => void;
}

const AD_SECONDS = 15;

export function ReaderPage({
  work,
  chapter,
  initialPage,
  onBack,
  onNavigateChapter,
  onRequireAuth,
}: ReaderPageProps) {
  const { user, toggleFavorite } = useAuth();
  const { openReport } = useModals();
  const noopDonate = () => {};

  const state = useReaderState({
    work,
    chapter,
    initialPage,
    onRequireAuth,
  });

  // Hook isolado de telemetria e checkpoints
  useReaderTelemetry({
    workId: work.id,
    chapterId: chapter.id,
    chapterFormat: state.chapterFormat,
    currentPage: state.currentPage,
    totalPages: state.totalPages,
    proseBlocks: state.proseBlocks,
    chapterFinished: state.chapterFinished,
    firstPageRef: state.firstPageRef,
    onFinishChapter: state.finishChapter,
  });

  // Atalhos de teclado ← / → entre capítulos para prosa (cruzando volumes)
  useEffect(() => {
    if (state.chapterFormat !== 'PROSE') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (state.adSlot !== null) return;

      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
          return;
        }
      }

      if (document.querySelector('[data-prose-lightbox="true"]')) {
        return;
      }

      if (e.key === 'ArrowLeft' && state.prevChapterNumber !== null) {
        e.preventDefault();
        onNavigateChapter(state.prevChapterNumber);
      } else if (e.key === 'ArrowRight' && state.nextChapterNumber !== null) {
        e.preventDefault();
        onNavigateChapter(state.nextChapterNumber);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    state.chapterFormat,
    state.adSlot,
    state.prevChapterNumber,
    state.nextChapterNumber,
    onNavigateChapter,
  ]);

  const isFavorited = user.favorites.includes(work.id);
  const prosePalette =
    state.chapterFormat === 'PROSE'
      ? PROSE_THEME_STYLES[state.proseSettings.theme] ?? PROSE_THEME_STYLES.dark
      : null;

  return (
    <div
      style={
        prosePalette
          ? { backgroundColor: prosePalette.pageBg, color: prosePalette.text }
          : undefined
      }
      className="min-h-screen bg-[var(--mn-ink)] text-[var(--mn-paper)] flex flex-col select-none font-body transition-colors duration-200"
    >
      {/* 1. Header + Barra de Progresso agrupados em um único sticky para evitar recorte */}
      <div className="sticky top-0 z-40">
        <ReaderHeader
          work={work}
          chapter={chapter}
          chapterFormat={state.chapterFormat}
          currentPage={state.currentPage}
          totalPages={state.totalPages}
          readingMode={state.readingMode}
          proseSettings={state.proseSettings}
          supportEnabled={state.supportEnabled}
          onBack={onBack}
          onUpdateProseSettings={state.updateProseSettings}
          onChangeReadingMode={state.changeReadingMode}
          onOpenDonate={noopDonate}
          onOpenReport={openReport}
        />

        <ReaderProgressBar
          chapterFormat={state.chapterFormat}
          currentPage={state.currentPage}
          totalPages={state.totalPages}
        />
      </div>

      {/* 2. Área Principal do Leitor */}
      <main className="flex-1 max-w-[800px] mx-auto w-full py-4 px-2 flex flex-col items-center">
        {state.earlyAccessLocked ? (
          <ReaderEarlyAccessLock authorName={work.authorName} onBack={onBack} />
        ) : state.chapterFormat === 'PROSE' ? (
          <ProseReaderView
            chapterId={chapter.id}
            chapterNumber={chapter.number}
            totalChapters={work.totalChapters || chapter.number}
            hasNextChapter={state.hasNextChapter}
            nextChapterNumber={state.nextChapterNumber}
            proseBlocks={state.proseBlocks}
            proseContent={state.proseContent}
            authorNoteTop={state.authorNoteTop}
            authorNoteBottom={state.authorNoteBottom}
            proseSettings={state.proseSettings}
            chapterFinished={state.chapterFinished}
            chapterLiked={state.chapterLiked}
            chapterLikes={state.chapterLikes}
            likePending={state.likePending}
            likeNotice={state.likeNotice}
            supportEnabled={state.supportEnabled}
            membershipPriceBrl={state.membershipPriceBrl}
            authorId={work.authorId}
            authorName={work.authorName}
            workId={work.id}
            workTitle={work.title}
            onNavigateChapter={onNavigateChapter}
            onBack={onBack}
            onReplay={state.replayChapter}
            onToggleLike={state.handleToggleChapterLike}
            onOpenDonate={noopDonate}
          />
        ) : (
          <MangaReaderView
            readingMode={state.readingMode}
            direction={state.mangaDirection}
            fitMode={state.mangaFitMode}
            pages={state.pages}
            currentPage={state.currentPage}
            totalPages={state.totalPages}
            chapterNumber={chapter.number}
            totalChapters={work.totalChapters || chapter.number}
            workTitle={work.title}
            chapterFinished={state.chapterFinished}
            chapterLiked={state.chapterLiked}
            chapterLikes={state.chapterLikes}
            likePending={state.likePending}
            likeNotice={state.likeNotice}
            supportEnabled={state.supportEnabled}
            membershipPriceBrl={state.membershipPriceBrl}
            authorId={work.authorId}
            authorName={work.authorName}
            workId={work.id}
            adOpen={state.adSlot !== null}
            firstPageRef={state.firstPageRef}
            onPageChange={state.setCurrentPage}
            onChangeDirection={state.changeMangaDirection}
            onChangeFitMode={state.changeMangaFitMode}
            onFinishChapter={state.finishChapter}
            onNavigateChapter={onNavigateChapter}
            onBack={onBack}
            onReplay={state.replayChapter}
            onToggleLike={state.handleToggleChapterLike}
            onOpenDonate={noopDonate}
          />
        )}

        <div className="mt-8 w-full">
          <WorkCommentsPanel
            workId={work.id}
            chapterId={chapter.id}
            heading={`COMENTÁRIOS DO CAP. #${chapter.number}`}
            onRequireAuth={onRequireAuth}
          />
        </div>
      </main>

      {/* 3. Footer com Favoritar e Navegação */}
      <ReaderNavigationFooter
        work={work}
        chapter={chapter}
        isFavorited={isFavorited}
        hasPrevChapter={state.hasPrevChapter}
        prevChapterNumber={state.prevChapterNumber}
        hasNextChapter={state.hasNextChapter}
        nextChapterNumber={state.nextChapterNumber}
        onToggleFavorite={() => toggleFavorite(work.id)}
        onNavigateChapter={onNavigateChapter}
      />

      {/* 4. Anúncio em Overlay (desligado por FEATURE_FLAGS.adsEnabled até ativação real) */}
      {FEATURE_FLAGS.adsEnabled && (
        <AdOverlay
          open={state.adSlot !== null}
          slot={state.adSlot ?? 'start'}
          seconds={AD_SECONDS}
          workTitle={work.title}
          creatorName={work.authorName}
          onComplete={() => state.setAdSlot(null)}
        />
      )}
    </div>
  );
}

export default ReaderPage;
