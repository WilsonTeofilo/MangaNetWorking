import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../ui/Button';
import { MangaReadingDirection } from './readerTypes';

interface MangaReaderNavFooterProps {
  direction: MangaReadingDirection;
  currentPage: number;
  pageLabel: string;
  nextLabel: string;
  onPrevPage: () => void;
  onNextPage: () => void;
}

export function MangaReaderNavFooter({
  direction,
  currentPage,
  pageLabel,
  nextLabel,
  onPrevPage,
  onNextPage,
}: MangaReaderNavFooterProps) {
  const prevBtn = (
    <Button
      type="button"
      variant="secondary"
      onClick={onPrevPage}
      disabled={currentPage === 1}
      className="!min-h-[36px] !text-xs !px-3"
    >
      {direction === 'ltr' && <ChevronLeft size={14} className="mr-1" />}
      ANTERIOR
      {direction === 'rtl' && <ChevronRight size={14} className="ml-1" />}
    </Button>
  );

  const nextBtn = (
    <Button type="button" variant="primary" onClick={onNextPage} className="!min-h-[36px] !text-xs !px-3">
      {direction === 'rtl' && <ChevronLeft size={14} className="mr-1" />}
      {nextLabel}
      {direction === 'ltr' && <ChevronRight size={14} className="ml-1" />}
    </Button>
  );

  return (
    <div className="flex items-center justify-between w-full mt-3 bg-[var(--mn-ink-2)] border border-[var(--mn-line)] p-3">
      {direction === 'rtl' ? nextBtn : prevBtn}
      <span className="font-pixel text-[12px] text-[var(--mn-mute)] tabular-nums">{pageLabel}</span>
      {direction === 'rtl' ? prevBtn : nextBtn}
    </div>
  );
}
