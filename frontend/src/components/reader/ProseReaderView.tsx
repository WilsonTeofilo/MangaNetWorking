import { CSSProperties, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Clock, MessageSquare, Terminal, ZoomIn } from 'lucide-react';
import { getSeparatorGlyph, illustrationSrc } from '../creator/novel/novelEditorTypes';
import { PROSE_THEME_STYLES, ProseBlock, ProseSettings, ProseThemePalette } from './readerTypes';
import { ChapterEndPanel } from './ChapterEndPanel';
import {
  ProseInlineRenderer,
  ProseRenderableImageBlock,
  countProseWords,
  estimateReadingMinutes,
} from './ProseInlineRenderer';
import { ProseImageLightbox } from './ProseImageLightbox';

interface LightboxState {
  src: string;
  alt: string;
}

interface AuthorNoteCardProps {
  label: string;
  text: string;
  palette: ProseThemePalette;
}

function AuthorNoteCard({ label, text, palette }: AuthorNoteCardProps) {
  const [expanded, setExpanded] = useState(true);

  return (
    <aside
      aria-label={label}
      style={{
        backgroundColor: palette.surface,
        borderColor: palette.border,
        color: palette.text,
      }}
      className="w-full border-2 mb-8"
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        style={{ borderColor: palette.border }}
        className={`w-full flex items-center justify-between px-4 py-2.5 text-left ${
          expanded ? 'border-b' : ''
        }`}
      >
        <span
          style={{ color: palette.muted }}
          className="inline-flex items-center gap-2 font-pixel text-[11px] uppercase tracking-wider"
        >
          <MessageSquare size={13} aria-hidden="true" />
          <span>{label}</span>
        </span>
        <span style={{ color: palette.muted }}>
          {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </span>
      </button>

      {expanded && (
        <div className="px-4 py-3.5 font-body text-sm leading-relaxed whitespace-pre-wrap select-text">
          <ProseInlineRenderer text={text} />
        </div>
      )}
    </aside>
  );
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
              {block.type === 'text' && block.content.text && (
                <div className="prose-block-text">
                  <ProseInlineRenderer text={block.content.text} />
                </div>
              )}

              {block.type === 'system_box' && block.content.text && (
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

              {block.type === 'illustration' && block.content.fileId && (
                <div className="my-6 text-center">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxImage({
                        src: illustrationSrc(block.content.fileId!),
                        alt: block.content.altText || `Ilustração do capítulo ${chapterNumber}`,
                      })
                    }
                    title="Clique para ampliar a ilustração"
                    className="group relative inline-block mx-auto cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-[var(--mn-yellow)]"
                  >
                    <img
                      src={illustrationSrc(block.content.fileId)}
                      alt={block.content.altText || `Ilustração do capítulo ${chapterNumber}`}
                      style={{
                        maxWidth: `${block.content.width || 50}%`,
                        height: 'auto',
                        maxHeight: '50vh',
                        borderColor: palette.border,
                      }}
                      className="mx-auto border"
                      loading="lazy"
                    />
                    <span className="mt-1.5 inline-flex items-center gap-1 font-pixel text-[10px] uppercase opacity-70 group-hover:opacity-100">
                      <ZoomIn size={11} aria-hidden="true" />
                      <span>Ampliar</span>
                    </span>
                  </button>
                  {block.content.altText && (
                    <p
                      style={{ color: palette.muted }}
                      className="font-body text-xs mt-1 text-center"
                    >
                      {block.content.altText}
                    </p>
                  )}
                </div>
              )}

              {(block as unknown as ProseRenderableImageBlock).type === 'image' && (
                <ProseInlineRenderer
                  block={block as unknown as ProseRenderableImageBlock}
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
