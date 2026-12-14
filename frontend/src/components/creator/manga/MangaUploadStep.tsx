import { MAX_PAGE_FILE_SIZE_BYTES } from './mangaEditorTypes';
import { RefObject } from 'react';
import { Image as ImageIcon, Upload } from 'lucide-react';
import { Button } from '../../ui/Button';
import { PageItem } from './mangaEditorTypes';
import { MANGA_PAGE_LIMITS, MangaChapterType } from './useMangaChapterEditor';

interface MangaUploadStepProps {
  pages: PageItem[];
  dragging: boolean;
  setDragging: (dragging: boolean) => void;
  pagesInputRef: RefObject<HTMLInputElement | null>;
  addPages: (files: FileList | File[], advance?: boolean) => void;
  chapterType: MangaChapterType;
  pageCount: number;
}

export function MangaUploadStep({
  pages: _pages,
  dragging,
  setDragging,
  pagesInputRef,
  addPages,
  chapterType,
  pageCount,
}: MangaUploadStepProps) {
  const { min, max } = MANGA_PAGE_LIMITS[chapterType];

  return (
    <section className="border-2 border-[var(--mn-yellow)] bg-[var(--mn-ink-2)] p-5 space-y-4">
      <h3 className="font-display text-xl text-[var(--mn-paper)] uppercase">
        Envie as páginas do capítulo
      </h3>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          addPages(event.dataTransfer.files, true);
        }}
        className={`border-2 border-dashed p-3 sm:p-8 text-center transition-colors ${
          dragging ? 'border-[var(--mn-yellow)] bg-[var(--mn-ink)]' : 'border-[var(--mn-line)]'
        }`}
      >
        <ImageIcon size={28} className="mx-auto text-[var(--mn-mute)]" />
        <p className="font-display text-sm text-[var(--mn-paper)] uppercase mt-2">Arraste as páginas aqui</p>
        <p className="font-body text-sm text-[var(--mn-mute)]">
          JPG, PNG ou WebP · Mínimo {min} · Máximo {max} páginas por capítulo · até {MAX_PAGE_FILE_SIZE_BYTES / 1024 / 1024} MB por arquivo. Para revisão privada, basta uma página.
        </p>
        <Button type="button" variant="ghost" className="mt-3" onClick={() => pagesInputRef.current?.click()}>
          <Upload size={14} /> ESCOLHER PÁGINAS
        </Button>
        <input
          ref={pagesInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(event) => {
            if (event.target.files) addPages(event.target.files, true);
            event.target.value = '';
          }}
        />
      </div>
      {pageCount > 0 && (
        <p className="font-pixel text-sm uppercase text-[var(--mn-mute)]">
          {pageCount} de {max} página(s) selecionada(s)
        </p>
      )}
    </section>
  );
}
