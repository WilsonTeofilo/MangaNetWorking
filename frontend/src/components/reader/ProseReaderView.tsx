import { CSSProperties, useMemo, useState } from 'react';
import { Clock, Terminal } from 'lucide-react';
import { getSeparatorGlyph } from '../creator/novel/novelEditorTypes';
import { PROSE_THEME_STYLES, ProseBlock, ProseSettings } from './readerTypes';
import { AuthorNoteCard } from './AuthorNoteCard';
import { ChapterEndPanel } from './ChapterEndPanel';
import {
  ProseInlineRenderer,
  countProseWords,
  estimateReadingMinutes,
} from './ProseInlineRenderer';
import { ProseImageLightbox } from './ProseImageLightbox';

interface LightboxState {
  src: string;
  alt: string;
}

interface ProseReaderViewProps {
  chapterNumber: number;
  totalChapters: number;
  hasNextChapter?: boolean;
  nextChapterNumber?: number | null;
  proseBlocks: ProseBlock[];
  proseContent: string | null;
  authorNoteTop?: string | null;
  authorNoteBottom?: string | null;
  proseSettings: ProseSettings;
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
  workTitle: string;
  onNavigateChapter: (nextNumber: number) => void;
  onBack: () => void;
  onReplay: () => void;
  onToggleLike: () => void;
  onOpenDonate: (authorId: string, authorName: string, workTitle: string, workId: string) => void;
}

export function ProseReaderView({
  chapterNumber,
  totalChapters,
  hasNextChapter,
  nextChapterNumber,
  proseBlocks,
  proseContent,
  authorNoteTop,
  authorNoteBottom,
  proseSettings,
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
  workTitle,
  onNavigateChapter,
  onBack,
  onReplay,
  onToggleLike,
  onOpenDonate,
}: ProseReaderViewProps) {
  const [lightboxImage, setLightboxImage] = useState<LightboxState | null>(null);
  const palette = PROSE_THEME_STYLES[proseSettings.theme] ?? PROSE_THEME_STYLES.dark;

  const wordCount = useMemo(
    () => countProseWords(proseBlocks, proseContent),
    [proseBlocks, proseContent]
  );
  const readingMinutes = useMemo(() => estimateReadingMinutes(wordCount), [wordCount]);

  const themeVars = {
    '--prose-bg': palette.pageBg,
    '--prose-text': palette.text,
    '--prose-mute': palette.muted,
    backgroundColor: palette.pageBg,
    color: palette.text,
  } as CSSProperties;

  return (
    <div
      data-prose-reader="true"
      data-prose-theme={proseSettings.theme}
      style={themeVars}
      className="w-full flex flex-col items-center transition-colors duration-200"
    >
      <div
        style={{ maxWidth: `${proseSettings.maxWidth}px` }}
        className="w-full px-5 pt-6 sm:px-10 sm:pt-8"
      >
        {wordCount > 0 && (
          <div
            style={{ borderColor: palette.border, color: 'var(--prose-mute)' }}
            className="flex flex-wrap items-center justify-end gap-2 pb-4 mb-6 border-b font-pixel text-[11px] uppercase tabular-nums"
          >
            <Clock size={13} aria-hidden="true" />
            <span>
              {`${wordCount.toLocaleString('pt-BR')} palavras · ~${readingMinutes} min de leitura`}
            </span>
          </div>
        )}

        {authorNoteTop && authorNoteTop.trim().length > 0 && (
          <AuthorNoteCard
            label="Nota do autor (início)"
            text={authorNoteTop.trim()}
            palette={palette}
          />
        )}
      </div>

      <article
        lang="pt-BR"
        data-prose-article="true"
        aria-label={`Texto do capítulo ${chapterNumber}`}
        style={{
          fontSize: `${proseSettings.fontSize}px`,
          lineHeight: proseSettings.lineHeight,
          maxWidth: `${proseSettings.maxWidth}px`,
          fontFamily: proseSettings.serif ? 'Georgia, "Times New Roman", serif' : undefined,
          color: palette.text,
        }}
        className="w-full px-5 pb-8 sm:px-10 sm:pb-12 text-left font-body whitespace-pre-wrap select-text"
      >
        {proseBlocks.length > 0 ? (
          proseBlocks.map((block, idx) => (
            <div
              key={idx}
              data-prose-block={block.type === 'text' || block.type === 'system_box' ? 'true' : 'false'}
              className="mb-8"
            >
              {block.type === 'text' && block.content?.text && (
                <div className="prose-block-text">
                  <ProseInlineRenderer text={block.content.text} />
                </div>
              )}

              {block.type === 'system_box' && block.content?.text && (
                <div
                  role="region"
                  aria-label={block.content.title || 'Caixa de sistema'}
                  style={{
                    backgroundColor: palette.systemBoxBg,
                    borderColor: palette.systemBoxBorder,
                    color: palette.text,
                  }}
                  className="my-6 border-2 p-4 sm:p-5 shadow-[4px_4px_0_rgba(0,0,0,0.45)]"
                >
                  <div
                    style={{
                      borderColor: palette.border,
                      color: palette.systemBoxTitle,
                    }}
                    className="flex items-center gap-2 pb-2 mb-3 border-b font-pixel text-[12px] uppercase tracking-wider"
                  >
                    <Terminal size={14} aria-hidden="true" />
                    <span>{block.content.title || 'SISTEMA'}</span>
                  </div>
                  <div className="font-body leading-relaxed">
                    <ProseInlineRenderer text={block.content.text} />
                  </div>
                </div>
              )}

              {(block.type === 'illustration' || block.type === 'image') && (
                <ProseInlineRenderer
                  block={block}
                  onImageClick={(src, alt) => setLightboxImage({ src, alt })}
                />
              )}

              {block.type === 'separator' && (
                <div className="my-8 text-center font-display tracking-[0.4em] text-[var(--mn-yellow)]">
                  <span>{getSeparatorGlyph(block.content?.style)}</span>
                </div>
              )}
            </div>
          ))
        ) : proseContent ? (
          <div className="prose-block-text">
            <ProseInlineRenderer text={proseContent} />
          </div>
        ) : (
          'Carregando capítulo…'
        )}
      </article>

      {authorNoteBottom && authorNoteBottom.trim().length > 0 && (
        <div
          style={{ maxWidth: `${proseSettings.maxWidth}px` }}
          className="w-full px-5 sm:px-10"
        >
          <AuthorNoteCard
            label="Nota do autor (final)"
            text={authorNoteBottom.trim()}
            palette={palette}
          />
        </div>
      )}

      {chapterFinished && (
        <ChapterEndPanel
          chapterNumber={chapterNumber}
          totalChapters={totalChapters}
          hasNextChapter={hasNextChapter}
          nextChapterNumber={nextChapterNumber}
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
      )}

      {lightboxImage && (
        <ProseImageLightbox
          src={lightboxImage.src}
          alt={lightboxImage.alt}
          onClose={() => setLightboxImage(null)}
        />
      )}
    </div>
  );
}
