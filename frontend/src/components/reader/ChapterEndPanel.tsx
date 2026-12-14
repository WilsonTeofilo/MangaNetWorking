import { ChevronRight, Heart } from 'lucide-react';
import { Button } from '../ui/Button';

interface ChapterEndPanelProps {
  chapterNumber: number;
  totalChapters: number;
  hasNextChapter?: boolean;
  nextChapterNumber?: number | null;
  chapterLiked: boolean;
  chapterLikes: number;
  likePending: boolean;
  likeNotice: string | null;
  onNavigateChapter: (nextNumber: number) => void;
  onBack: () => void;
  onReplay: () => void;
  onToggleLike: () => void;
}

export function ChapterEndPanel({
  chapterNumber,
  totalChapters,
  hasNextChapter,
  nextChapterNumber,
  chapterLiked,
  chapterLikes,
  likePending,
  likeNotice,
  onNavigateChapter,
  onBack,
  onReplay,
  onToggleLike,
}: ChapterEndPanelProps) {
  const canAdvance =
    hasNextChapter !== undefined ? hasNextChapter : chapterNumber < totalChapters;
  const targetNextChapter = nextChapterNumber ?? chapterNumber + 1;

  return (
    <div className="w-full bg-[var(--mn-ink-2)] border-t-2 border-[var(--mn-line)] p-4 sm:p-8 text-center space-y-4 mt-4">
      <span className="font-pixel text-[12px] text-[var(--mn-yellow)] uppercase tracking-widest block">
        FIM DO CAPÍTULO
      </span>
      <h3 className="font-display text-2xl text-[var(--mn-paper)] uppercase">
        CAP. #{chapterNumber} CONCLUÍDO
      </h3>
      <p className="font-body text-sm text-[var(--mn-mute)]">
        {canAdvance
          ? 'Valeu por ler até o fim. O próximo capítulo te espera.'
          : 'Você chegou ao último capítulo disponível desta obra.'}
      </p>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {canAdvance ? (
          <Button
            type="button"
            variant="primary"
            onClick={() => onNavigateChapter(targetNextChapter)}
            className="!min-h-[40px] !text-sm"
          >
            PRÓXIMO CAP. <ChevronRight size={14} className="ml-1" />
          </Button>
        ) : (
          <>
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 font-display text-sm uppercase border-2 border-[var(--mn-ink)] bg-[var(--mn-yellow)] text-[var(--mn-ink)] font-bold opacity-40 cursor-not-allowed"
            >
              PRÓXIMO CAP. <ChevronRight size={14} className="ml-1" />
            </button>
            <Button
              type="button"
              variant="primary"
              onClick={onBack}
              className="!min-h-[40px] !text-sm"
            >
              VOLTAR À OBRA
            </Button>
          </>
        )}
        <Button
          type="button"
          variant="secondary"
          onClick={onReplay}
          className="!min-h-[40px] !text-sm"
        >
          RELER CAPÍTULO
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 border-t border-[var(--mn-line)] pt-4">
        <button
          type="button"
          onClick={onToggleLike}
          disabled={likePending}
          aria-pressed={chapterLiked}
          className={`inline-flex items-center gap-2 px-4 py-2 font-display text-sm uppercase border-2 transition-all disabled:opacity-60 ${
            chapterLiked
              ? 'bg-[var(--mn-paper)] text-[var(--mn-ink)] border-[var(--mn-ink)]'
              : 'bg-[var(--mn-ink)] text-[var(--mn-paper)] border-[var(--mn-line)] hover:border-[var(--mn-red)]'
          }`}
        >
          <Heart size={15} className={chapterLiked ? 'fill-[var(--mn-red)]' : ''} />
          <span>{chapterLiked ? 'CAPÍTULO CURTIDO' : 'CURTIR CAPÍTULO'}</span>
          <span className="tabular-nums opacity-80">{Number(chapterLikes).toLocaleString('pt-BR')}</span>
        </button>
      </div>

      {likeNotice && (
        <p role="status" className="font-body text-xs text-[var(--mn-yellow)]">
          {likeNotice}
        </p>
      )}
    </div>
  );
}
