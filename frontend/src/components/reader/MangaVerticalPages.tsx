import React, { useEffect, useRef } from 'react';

interface MangaVerticalPagesProps {
  pages: string[];
  workTitle: string;
  currentPage: number;
  chapterFinished: boolean;
  firstPageRef: React.RefObject<HTMLDivElement | null>;
  onPageChange: (page: number) => void;
  onFinishChapter: () => void;
}

export function MangaVerticalPages({
  pages,
  workTitle,
  currentPage,
  chapterFinished,
  firstPageRef,
  onPageChange,
  onFinishChapter,
}: MangaVerticalPagesProps) {
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Calcula a página mais visível no scroll vertical
  useEffect(() => {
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
  }, [pages, onPageChange]);

  // Sentinela de fim (previne disparo prematuro com lazy-load)
  useEffect(() => {
    if (chapterFinished || !sentinelRef.current) return;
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
  }, [chapterFinished, pages, currentPage, onFinishChapter]);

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
              decoding="async"
              fetchPriority={idx === 0 ? 'high' : 'auto'}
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
    </>
  );
}
