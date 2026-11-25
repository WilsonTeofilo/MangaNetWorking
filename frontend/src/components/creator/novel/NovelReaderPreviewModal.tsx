import { MessageSquare, Terminal, X } from 'lucide-react';
import { EditorBlock, getSeparatorGlyph } from './novelEditorTypes';
import { ProseInlineRenderer } from '../../reader/ProseInlineRenderer';

interface NovelReaderPreviewModalProps {
  isOpen: boolean;
  chapterTitle: string;
  blocks: EditorBlock[];
  authorNoteTop?: string;
  authorNoteBottom?: string;
  onClose: () => void;
}

export function NovelReaderPreviewModal({
  isOpen,
  chapterTitle,
  blocks,
  authorNoteTop,
  authorNoteBottom,
  onClose,
}: NovelReaderPreviewModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex flex-col p-4 sm:p-6 overflow-y-auto">
      <div className="max-w-2xl mx-auto w-full space-y-6">
        <div className="flex items-center justify-between border-b border-[var(--mn-line)] pb-3">
          <span className="font-pixel text-[12px] text-[var(--mn-yellow)] uppercase">
            PRÉVIA DO LEITOR
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 hover:text-[var(--mn-yellow)]"
            aria-label="Fechar prévia"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 font-serif text-lg leading-relaxed text-[var(--mn-paper)]">
          <h1 className="font-display text-3xl mb-6">{chapterTitle}</h1>

          {authorNoteTop && authorNoteTop.trim().length > 0 && (
            <aside className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-4 mb-6 font-body text-sm">
              <div className="flex items-center gap-2 font-pixel text-[11px] uppercase text-[var(--mn-mute)] pb-2 mb-2 border-b border-[var(--mn-line)]">
                <MessageSquare className="w-3.5 h-3.5 text-[var(--mn-yellow)]" />
                <span>Nota do autor (início)</span>
              </div>
              <div className="whitespace-pre-wrap">
                <ProseInlineRenderer text={authorNoteTop.trim()} />
              </div>
            </aside>
          )}

          {blocks.map((b) => (
            <div key={b.key}>
              {b.type === 'text' && (
                <div className="mb-4 whitespace-pre-wrap">
                  <ProseInlineRenderer text={b.text} />
                </div>
              )}

              {b.type === 'system_box' && (
                <div
                  role="region"
                  aria-label={b.title || 'Caixa de sistema'}
                  className="my-6 border-2 border-[var(--mn-yellow)] bg-[var(--mn-ink-2)] p-4 sm:p-5 shadow-[4px_4px_0_rgba(0,0,0,0.45)] font-body text-base"
                >
                  <div className="flex items-center gap-2 pb-2 mb-3 border-b border-[var(--mn-line)] font-pixel text-[12px] uppercase tracking-wider text-[var(--mn-yellow)]">
                    <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{b.title || 'SISTEMA'}</span>
                  </div>
                  <div className="whitespace-pre-wrap leading-relaxed">
                    <ProseInlineRenderer text={b.text} />
                  </div>
                </div>
              )}

              {b.type === 'illustration' && b.previewUrl && (
                <figure className="my-6 text-center">
                  <img
                    src={b.previewUrl}
                    alt={b.altText}
                    style={{ maxWidth: `${b.width}%` }}
                    className="mx-auto rounded-[2px] max-h-[70vh]"
                  />
                  {b.altText && (
                    <figcaption className="text-xs font-body text-[var(--mn-mute)] mt-2">
                      {b.altText}
                    </figcaption>
                  )}
                </figure>
              )}

              {b.type === 'separator' && (
                <div className="my-8 text-center text-[var(--mn-yellow)] tracking-[0.4em]">
                  {getSeparatorGlyph(b.style)}
                </div>
              )}
            </div>
          ))}

          {authorNoteBottom && authorNoteBottom.trim().length > 0 && (
            <aside className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-4 mt-6 font-body text-sm">
              <div className="flex items-center gap-2 font-pixel text-[11px] uppercase text-[var(--mn-mute)] pb-2 mb-2 border-b border-[var(--mn-line)]">
                <MessageSquare className="w-3.5 h-3.5 text-[var(--mn-yellow)]" />
                <span>Nota do autor (final)</span>
              </div>
              <div className="whitespace-pre-wrap">
                <ProseInlineRenderer text={authorNoteBottom.trim()} />
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
