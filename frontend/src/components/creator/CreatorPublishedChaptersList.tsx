import { Globe, Loader2, Lock, Pencil, Trash2 } from 'lucide-react';
import { VolumeSummaryDto } from '../../api/workApi';
import { ChapterType, ChapterVisibility } from '../../types';
import { CHAPTER_TYPE_LABEL } from './novel/novelEditorTypes';
import { Button } from '../ui/Button';

export interface PublishedChapterRow {
  id: string;
  chapterNumber: number;
  title: string;
  coverUrl?: string | null;
  releaseDate?: string | null;
  format?: 'IMAGE_PAGES' | 'PROSE';
  chapterType?: ChapterType | null;
  volumeId?: string | null;
  visibility?: ChapterVisibility;
}

interface CreatorPublishedChaptersListProps {
  workFormat?: 'MANGA' | 'LIGHT_NOVEL' | null;
  chapters: PublishedChapterRow[];
  chaptersLoading: boolean;
  volumes: VolumeSummaryDto[];
  movingChapterId: string | null;
  loadingChapterNumber: number | null;
  onMoveChapterVolume: (chapter: PublishedChapterRow, targetVolumeId: string) => void;
  onEditChapter: (chapter: PublishedChapterRow) => void;
  onDeleteChapter: (chapter: PublishedChapterRow) => void;
  onToggleVisibility: (chapter: PublishedChapterRow) => void;
  togglingVisibilityId: string | null;
}

export function CreatorPublishedChaptersList({
  workFormat,
  chapters,
  chaptersLoading,
  volumes,
  movingChapterId,
  loadingChapterNumber,
  onMoveChapterVolume,
  onEditChapter,
  onDeleteChapter,
  onToggleVisibility,
  togglingVisibilityId,
}: CreatorPublishedChaptersListProps) {
  const volumeById = new Map(volumes.map((v) => [v.id, v]));

  return (
    <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="font-pixel text-[11px] uppercase text-[var(--mn-mute)]">
          Capítulos ({chapters.length})
        </p>
        {chaptersLoading && (
          <span className="font-pixel text-xs uppercase text-[var(--mn-mute)]">
            carregando...
          </span>
        )}
      </div>

      {chapters.length === 0 && !chaptersLoading && (
        <p className="font-body text-sm text-[var(--mn-mute)]">
          Nenhum capítulo publicado nesta obra ainda.{' '}
          {workFormat === 'LIGHT_NOVEL'
            ? 'Publique o primeiro no fluxo abaixo (Detalhes → Escrever → Revisar → Publicar): o capítulo aparece aqui com o botão EDITAR.'
            : 'Publique o primeiro no fluxo abaixo (Upload → Organizar páginas → Capa → Revisar → Publicar): ele aparece aqui com o botão EDITAR.'}
        </p>
      )}

      <ul className="space-y-2">
        {chapters.map((chapter) => {
          const currentVol = chapter.volumeId ? volumeById.get(chapter.volumeId) : undefined;
          return (
            <li
              key={chapter.chapterNumber}
              className="flex flex-wrap items-center justify-between gap-3 border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] px-3 py-2"
            >
              <div className="font-body text-sm text-[var(--mn-paper)] flex flex-wrap items-center gap-2">
                <span className="font-pixel text-[11px] uppercase text-[var(--mn-yellow)]">
                  #{chapter.chapterNumber}
                </span>
                {chapter.visibility === 'PRIVATE' && (
                  <span className="border-2 border-[var(--mn-yellow)] text-[var(--mn-yellow)] font-pixel text-xs uppercase px-1.5 py-0.5">
                    PRIVADO (BETA)
                  </span>
                )}
                <span>{chapter.title}</span>
                {workFormat === 'LIGHT_NOVEL' ? (
                  <span className="font-pixel text-xs uppercase text-[var(--mn-mute)]">
                    {chapter.chapterType ? CHAPTER_TYPE_LABEL[chapter.chapterType] : 'PROSA'}
                  </span>
                ) : (
                  <span className="font-pixel text-xs uppercase text-[var(--mn-mute)]">
                    MANGÁ
                  </span>
                )}
                {currentVol && (
                  <span className="px-1.5 py-0.5 border border-[var(--mn-line)] font-pixel text-xs uppercase text-[var(--mn-mute)]">
                    VOL. #{currentVol.volumeNumber}
                  </span>
                )}
                {chapter.visibility !== 'PRIVATE' && chapter.releaseDate && new Date(chapter.releaseDate).getTime() > Date.now() && (
                  <span className="font-pixel text-xs uppercase text-[var(--mn-ok)]">
                    PROGRAMADO PARA {new Date(chapter.releaseDate).toLocaleDateString('pt-BR')}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {volumes.length > 0 && (
                  <label className="inline-flex items-center gap-1.5 text-xs font-body text-[var(--mn-mute)]">
                    <span className="sr-only">Mover capítulo para volume</span>
                    <select
                      aria-label={`Volume do capítulo ${chapter.chapterNumber}`}
                      value={chapter.volumeId ?? ''}
                      disabled={movingChapterId === chapter.id}
                      onChange={(e) => onMoveChapterVolume(chapter, e.target.value)}
                      className="bg-[var(--mn-ink-2)] border border-[var(--mn-line)] px-2 py-1 font-body text-xs text-[var(--mn-paper)] focus:outline-none focus:border-[var(--mn-yellow)]"
                    >
                      {!chapter.volumeId && <option value="">Sem volume</option>}
                      {volumes.map((v) => (
                        <option key={v.id} value={v.id}>
                          Vol. #{v.volumeNumber}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <Button
                  variant="ghost"
                  disabled={loadingChapterNumber === chapter.chapterNumber}
                  onClick={() => onEditChapter(chapter)}
                >
                  <Pencil size={13} />{' '}
                  {loadingChapterNumber === chapter.chapterNumber ? 'CARREGANDO...' : 'EDITAR'}
                </Button>

                {togglingVisibilityId === chapter.id ? (
                  <Button variant="ghost" disabled>
                    <Loader2 size={13} className="animate-spin" /> AGUARDE...
                  </Button>
                ) : chapter.visibility === 'PRIVATE' ? (
                  <Button
                    variant="ghost"
                    onClick={() => onToggleVisibility(chapter)}
                    title="Tornar este capítulo público"
                  >
                    <Globe size={13} /> TORNAR PÚBLICO
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    onClick={() => onToggleVisibility(chapter)}
                    title="Tornar este capítulo privado"
                  >
                    <Lock size={13} /> PRIVAR
                  </Button>
                )}

                <Button
                  variant="ghost"
                  onClick={() => onDeleteChapter(chapter)}
                  title="Excluir este capítulo (com as páginas)"
                >
                  <Trash2 size={13} /> EXCLUIR
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
