import { CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Clock, Terminal, Trash2, X } from 'lucide-react';
import { getSeparatorGlyph } from '../creator/novel/novelEditorTypes';
import { PROSE_THEME_STYLES, ProseBlock, ProseMark, ProseSettings } from './readerTypes';
import { AuthorNoteCard } from './AuthorNoteCard';
import { ChapterEndPanel } from './ChapterEndPanel';
import {
  ProseInlineRenderer,
  countProseWords,
  estimateReadingMinutes,
} from './ProseInlineRenderer';
import { ProseImageLightbox } from './ProseImageLightbox';
import { useAuth } from '../../context/AuthContext';
import {
  MAX_PROSE_MARKS,
  addProseMark,
  loadProseMarks,
  removeProseMark,
  saveProseMarks,
} from './proseMarksStorage';

interface LightboxState {
  src: string;
  alt: string;
}

interface ProseReaderViewProps {
  chapterId: string;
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
  onNavigateChapter: (nextNumber: number) => void;
  onBack: () => void;
  onReplay: () => void;
  onToggleLike: () => void;
}

export function ProseReaderView({
  chapterId,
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
  onNavigateChapter,
  onBack,
  onReplay,
  onToggleLike,
}: ProseReaderViewProps) {
  const { user, isAuthenticated } = useAuth();
  const accountId = isAuthenticated && user.uid !== 'guest' ? user.uid : null;
  const marksScope = JSON.stringify([accountId, chapterId]);
  const [lightboxImage, setLightboxImage] = useState<LightboxState | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [marksState, setMarksState] = useState<{ scope: string; marks: ProseMark[] }>({
    scope: marksScope, marks: [],
  });
  // Não expõe trechos da sessão anterior nem durante o render antes do efeito.
  const marks = marksState.scope === marksScope ? marksState.marks : [];
  const setMarks = (next: ProseMark[]) => setMarksState({ scope: marksScope, marks: next });
  const [marksOpen, setMarksOpen] = useState(false);
  const [marksNotice, setMarksNotice] = useState<string | null>(null);
  const markedIndexes = useMemo(() => new Set(marks.map((mark) => mark.blockIndex)), [marks]);
  const palette = PROSE_THEME_STYLES[proseSettings.theme] ?? PROSE_THEME_STYLES.dark;

  useEffect(() => {
    setMarksState({ scope: marksScope, marks: chapterId ? loadProseMarks(chapterId, accountId) : [] });
    setMarksOpen(false);
    setMarksNotice(null);
  }, [chapterId, accountId, marksScope]);

  const handleToggleMark = (blockIndex: number, text: string) => {
    if (!chapterId) {
      return;
    }
    const existing = marks.find((mark) => mark.blockIndex === blockIndex);
    if (existing) {
      setMarks(saveProseMarks(chapterId, removeProseMark(marks, existing.id), accountId));
      setMarksNotice(null);
      return;
    }
    const result = addProseMark(marks, blockIndex, text);
    if (result.reason === 'limit') {
      setMarksNotice(`Limite de ${MAX_PROSE_MARKS} marcações por capítulo.`);
      return;
    }
    if (result.reason === 'duplicate') {
      setMarksNotice('Este parágrafo já está marcado.');
      return;
    }
    setMarks(saveProseMarks(chapterId, result.marks, accountId));
    setMarksNotice(null);
  };

  const handleRemoveMark = (id: string) => {
    if (!chapterId) {
      return;
    }
    setMarks(saveProseMarks(chapterId, removeProseMark(marks, id), accountId));
    setMarksNotice(null);
  };

  const handleGoToMark = (blockIndex: number) => {
    const target = containerRef.current?.querySelector<HTMLElement>(
      `[data-prose-block-index="${blockIndex}"]`
    );
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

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
      ref={containerRef}
      data-prose-reader="true"
      data-prose-theme={proseSettings.theme}
      style={themeVars}
      className="w-full flex flex-col items-center transition-colors duration-200"
    >
      <div
        style={{ maxWidth: `${proseSettings.maxWidth}px` }}
        className="w-full px-5 pt-6 sm:px-10 sm:pt-8"
      >
        {(wordCount > 0 || proseBlocks.length > 0) && (
          <div
            style={{ borderColor: palette.border, color: 'var(--prose-mute)' }}
            className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-6 border-b font-pixel text-xs uppercase tabular-nums"
          >
            {proseBlocks.length > 0 ? (
              <button
                type="button"
                onClick={() => setMarksOpen((open) => !open)}
                aria-expanded={marksOpen}
                aria-controls="prose-marks-panel"
                style={{ borderColor: palette.border, color: palette.muted }}
                className="inline-flex items-center gap-1.5 border px-2 py-1 hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <Bookmark size={13} aria-hidden="true" />
                Marcadores ({marks.length})
              </button>
            ) : (
              <span aria-hidden="true" />
            )}
            {wordCount > 0 && (
              <span className="inline-flex items-center gap-2">
                <Clock size={13} aria-hidden="true" />
                {`${wordCount.toLocaleString('pt-BR')} palavras · ~${readingMinutes} min de leitura`}
              </span>
            )}
          </div>
        )}

        {marksNotice && (
          <p role="status" className="mb-4 font-body text-sm" style={{ color: palette.systemBoxTitle }}>
            {marksNotice}
          </p>
        )}

        {marksOpen && (
          <section
            id="prose-marks-panel"
            aria-label="Marcadores do capítulo"
            style={{ borderColor: palette.border, backgroundColor: palette.surface }}
            className="mb-6 border p-3 sm:p-4"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="font-pixel text-xs uppercase" style={{ color: palette.muted }}>
                {`Trechos salvos (${marks.length}/${MAX_PROSE_MARKS})`}
              </span>
              <button
                type="button"
                onClick={() => setMarksOpen(false)}
                aria-label="Fechar marcadores"
                style={{ color: palette.muted }}
                className="inline-flex items-center justify-center p-1 hover:opacity-80 focus-visible:outline focus-visible:outline-2"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
            <p className="mb-3 font-body text-sm" style={{ color: palette.muted }}>
              {accountId
                ? 'Trechos locais desta conta neste navegador. Remova os que não quiser guardar.'
                : 'Como visitante, seus trechos ficam apenas nesta leitura e não são salvos no navegador.'}
            </p>
            {marks.length === 0 ? (
              <p className="font-body text-sm" style={{ color: palette.muted }}>
                Nenhum trecho salvo neste capítulo. Use o botão “Marcar” ao lado de um parágrafo.
              </p>
            ) : (
              <ul className="space-y-2">
                {marks.map((mark) => (
                  <li key={mark.id} style={{ borderColor: palette.border }} className="border p-2.5">
                    <p className="font-body text-sm leading-relaxed" style={{ color: palette.text }}>
                      {mark.excerpt}
                    </p>
                    <div className="mt-2 flex items-center gap-3 font-pixel text-[10px] uppercase">
                      <button
                        type="button"
                        onClick={() => handleGoToMark(mark.blockIndex)}
                        className="underline underline-offset-4 hover:opacity-80 focus-visible:outline focus-visible:outline-2"
                        style={{ color: palette.muted }}
                      >
                        Ir para
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveMark(mark.id)}
                        className="inline-flex items-center gap-1 hover:opacity-80 focus-visible:outline focus-visible:outline-2"
                        style={{ color: palette.text }}
                      >
                        <Trash2 size={12} aria-hidden="true" />
                        Remover
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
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
              data-prose-block-index={idx}
              className="mb-8"
            >
              {block.type === 'text' && block.content?.text && (
                <div className="prose-block-text">
                  <ProseInlineRenderer text={block.content.text} />
                  <div className="mt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleToggleMark(idx, block.content?.text ?? '')}
                      aria-pressed={markedIndexes.has(idx)}
                      style={{
                        borderColor: palette.border,
                        color: markedIndexes.has(idx) ? palette.systemBoxTitle : palette.muted,
                      }}
                      className="inline-flex items-center gap-1 border px-1.5 py-0.5 font-pixel text-[10px] uppercase hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                      <Bookmark
                        size={12}
                        fill={markedIndexes.has(idx) ? 'currentColor' : 'none'}
                        aria-hidden="true"
                      />
                      {markedIndexes.has(idx) ? 'Marcado' : 'Marcar'}
                    </button>
                  </div>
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
                <div className="my-8 text-center font-display tracking-[0.4em]" style={{ color: palette.systemBoxTitle }}>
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
          onNavigateChapter={onNavigateChapter}
          onBack={onBack}
          onReplay={onReplay}
          onToggleLike={onToggleLike}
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
