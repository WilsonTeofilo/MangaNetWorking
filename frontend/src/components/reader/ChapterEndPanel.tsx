import { ChevronRight, Heart } from 'lucide-react';
import { Button } from '../ui/Button';
import { FEATURE_FLAGS } from '../../config/featureFlags';

interface ChapterEndPanelProps {
  chapterNumber: number;
  totalChapters: number;
  hasNextChapter?: boolean;
  nextChapterNumber?: number | null;
  chapterLiked: boolean;
  chapterLikes: number;
  likePending: boolean;
  likeNotice: string | null;
  supportEnabled: boolean;
  membershipPriceBrl: number | null;
  authorId: string;
  authorName: string;
  workId: string;
  workTitle: string;
  onNavigateChapter: (nextNumber: number) => void;
  onBack: () => void;
  onReplay: () => void;
  onToggleLike: () => void;
  onOpenDonate: (authorId: string, authorName: string, workTitle: string, workId: string) => void;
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
  supportEnabled,
  membershipPriceBrl,
  authorId,
  authorName,
  workId,
  workTitle,
  onNavigateChapter,
  onBack,
  onReplay,
  onToggleLike,
  onOpenDonate,
}: ChapterEndPanelProps) {
  const canAdvance =
    hasNextChapter !== undefined ? hasNextChapter : chapterNumber < totalChapters;
  const targetNextChapter = nextChapterNumber ?? chapterNumber + 1;

  return (
    <div className="w-full bg-[var(--mn-ink-2)] border-t-2 border-[var(--mn-line)] p-8 text-center space-y-4 mt-4">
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
              ? 'bg-[var(--mn-red)] text-[var(--mn-paper)] border-[var(--mn-ink)]'
              : 'bg-[var(--mn-ink)] text-[var(--mn-paper)] border-[var(--mn-line)] hover:border-[var(--mn-red)]'
          }`}
        >
          <Heart size={15} className={chapterLiked ? 'fill-[var(--mn-paper)]' : ''} />
          <span>{chapterLiked ? 'CAPÍTULO CURTIDO' : 'CURTIR CAPÍTULO'}</span>
          <span className="tabular-nums opacity-80">{Number(chapterLikes).toLocaleString('pt-BR')}</span>
        </button>
      </div>

      {likeNotice && (
        <p role="status" className="font-body text-xs text-[var(--mn-yellow)]">
          {likeNotice}
        </p>
      )}

      {FEATURE_FLAGS.creatorMonetization && supportEnabled && (
        <div className="w-full border border-[var(--mn-line)] bg-[var(--mn-ink-3)] p-5 text-center space-y-3">
          <p className="font-display text-lg text-[var(--mn-paper)] uppercase">
            GOSTOU DESTE CAPÍTULO? APOIE O AUTOR.
          </p>
          <p className="font-body text-sm text-[var(--mn-mute)]">
            {membershipPriceBrl
              ? `Doação direta ou clube de membros a partir de ${membershipPriceBrl.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} por mês.`
              : 'Apoio direto ao autor desta obra.'}{' '}
            O próximo capítulo continua disponível.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenDonate(authorId, authorName, workTitle, workId)}
              className="!min-h-[38px] !text-xs"
            >
              APOIAR COM DOAÇÃO
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={onBack}
              className="!min-h-[38px] !text-xs"
            >
              VER OPÇÕES NA OBRA
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
