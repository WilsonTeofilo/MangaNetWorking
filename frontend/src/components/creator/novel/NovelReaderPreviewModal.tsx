import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, MessageSquare, Terminal, X } from 'lucide-react';
import { EditorBlock, getSeparatorGlyph } from './novelEditorTypes';
import { ProseImageLightbox } from '../../reader/ProseImageLightbox';
import { ProseInlineRenderer } from '../../reader/ProseInlineRenderer';
import { Button } from '../../ui/Button';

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
  const [mobile, setMobile] = useState(false);
  const [image, setImage] = useState<{ src: string; alt: string } | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const node = modal.current;
    const opener = document.activeElement;
    node?.showModal?.();
    return () => {
      node?.close?.();
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <dialog ref={modal} onCancel={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Prévia do leitor"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 w-full h-full m-0 max-w-none max-h-none text-[var(--mn-paper)] overscroll-contain bg-black/90 flex flex-col p-4 sm:p-6 overflow-y-auto cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-2xl mx-auto w-full bg-[var(--mn-ink)] border-2 border-[var(--mn-line)] p-5 sm:p-8 space-y-6 cursor-default shadow-[8px_8px_0_rgba(0,0,0,0.65)] my-auto"
      >
        <div className="sticky top-0 z-10 -mx-5 -mt-5 sm:-mx-8 sm:-mt-8 px-5 sm:px-8 py-3 bg-[var(--mn-ink)]/95 backdrop-blur border-b-2 border-[var(--mn-line)] flex items-center justify-between flex-wrap gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 !px-3 !py-1.5 text-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>VOLTAR AO EDITOR</span>
          </Button>
          <button type="button" aria-pressed={mobile} onClick={() => setMobile(!mobile)}
            className="hidden sm:block min-h-10 font-semibold text-[var(--mn-yellow)]">
            {mobile ? 'Largura normal' : 'Simular celular'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 border border-[var(--mn-line)] text-[var(--mn-mute)] hover:text-[var(--mn-yellow)] hover:border-[var(--mn-yellow)] transition-colors cursor-pointer"
            aria-label="Fechar prévia"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div style={{ maxWidth: mobile ? '343px' : undefined }} className="mx-auto break-words space-y-4 font-serif text-lg leading-relaxed text-[var(--mn-paper)]">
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
                <ProseInlineRenderer
                  block={{ type: 'illustration', src: b.previewUrl, altText: b.altText, content: { width: b.width } }}
                  onImageClick={(src, alt) => setImage({ src, alt })}
                />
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

        <div className="pt-4 border-t-2 border-[var(--mn-line)] flex justify-end">
          <Button
            type="button"
            variant="primary"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 !px-5 !py-2 text-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>VOLTAR AO EDITOR</span>
          </Button>
        </div>
      </div>
      {image && <ProseImageLightbox {...image} onClose={() => setImage(null)} />}
    </dialog>
  );
}
