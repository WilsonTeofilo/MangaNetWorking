import { useEffect, useMemo, useState } from 'react';
import { FileText, ChevronDown, Pencil, Trash2 } from 'lucide-react';
import {
  workApi,
  CreatorWorkSummaryDto,
  VolumeSummaryDto,
} from '../api/workApi';
import { ChapterType } from '../types';
import { ChapterPublishWizard, ChapterDraft } from '../components/creator/ChapterPublishWizard';
import { CreatorVolumesPanel } from '../components/creator/volumes/CreatorVolumesPanel';
import { CHAPTER_TYPE_LABEL } from '../components/creator/novel/novelEditorTypes';
import { Button } from '../components/ui/Button';

/**
 * "Capítulos" — publicar e editar capítulos de uma obra sua.
 *
 * <p>Responsabilidade única (como no MangaTeofilo: `CreatorChaptersPage`): primeiro você
 * <strong>escolhe a obra</strong> entre as suas; gerencia volumes, e depois publica/edita capítulos.</p>
 */
/** Extrai a lista de páginas do capítulo (o servidor entrega em JSON). */
function parsePages(read: { pages?: string[]; pagesJson?: string | null }): string[] {
  if (Array.isArray(read.pages)) return read.pages;
  if (!read.pagesJson) return [];
  try {
    const parsed = JSON.parse(read.pagesJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface ChapterRow {
  id: string;
  chapterNumber: number;
  title: string;
  coverUrl?: string | null;
  releaseDate?: string | null;
  format?: 'IMAGE_PAGES' | 'PROSE';
  chapterType?: ChapterType | null;
  volumeId?: string | null;
}

export function CreatorChaptersPage() {
  const [works, setWorks] = useState<CreatorWorkSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const urlWorkId = typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('obra') || ''
    : '';
  const [selectedWorkId, setSelectedWorkId] = useState<string>(urlWorkId);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [chapters, setChapters] = useState<ChapterRow[]>([]);
  const [chaptersLoading, setChaptersLoading] = useState(false);
  const [volumes, setVolumes] = useState<VolumeSummaryDto[]>([]);
  const [volumesLoading, setVolumesLoading] = useState(false);
  const [movingChapterId, setMovingChapterId] = useState<string | null>(null);
  const [loadingChapterNumber, setLoadingChapterNumber] = useState<number | null>(null);
  const [editing, setEditing] = useState<ChapterDraft | null>(null);
  /** Incrementa depois de publicar/editar para recarregar a lista de capítulos e volumes. */
  const [reloadToken, setReloadToken] = useState(0);

  const reloadWorks = () => {
    workApi
      .listMyWorks()
      .then((payload) => {
        setWorks(payload);
        setSelectedWorkId((current) => {
          if (current && payload.some((work) => work.id === current)) return current;
          if (urlWorkId && payload.some((work) => work.id === urlWorkId)) return urlWorkId;
          return payload[0]?.id || '';
        });
      })
      .catch(() => setError('Não foi possível carregar suas obras.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    reloadWorks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedWork = works.find((work) => work.id === selectedWorkId) || null;

  // Carrega os capítulos e volumes da obra selecionada
  useEffect(() => {
    if (!selectedWork) {
      setChapters([]);
      setVolumes([]);
      return;
    }
    let active = true;
    setChaptersLoading(true);
    setVolumesLoading(true);

    workApi
      .getWorkBySlug(selectedWork.slug)
      .then((work) => {
        if (!active) return;
        const rows: ChapterRow[] = (work.chapters ?? []).map((ch) => ({
          id: ch.id,
          chapterNumber: ch.chapterNumber,
          title: ch.title,
          coverUrl: ch.coverUrl,
          releaseDate: ch.publicReleaseAt ?? null,
          format: ch.format,
          chapterType: ch.chapterType ?? null,
          volumeId: ch.volumeId ?? null,
        }));
        setChapters(rows);
        if (Array.isArray(work.volumes)) {
          setVolumes(work.volumes);
        }
      })
      .catch(() => {
        if (active) setChapters([]);
      })
      .finally(() => {
        if (active) setChaptersLoading(false);
      });

    workApi
      .listVolumes(selectedWork.id)
      .then((vols) => {
        if (active) setVolumes(vols);
      })
      .catch(() => {
        // fallback mantém volumes recebidos em getWorkBySlug
      })
      .finally(() => {
        if (active) setVolumesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedWork, reloadToken]);

  const handleEditChapter = async (chapter: ChapterRow) => {
    if (!selectedWork) return;
    setLoadingChapterNumber(chapter.chapterNumber);
    setError(null);
    try {
      const read = await workApi.readChapter(selectedWork.slug, chapter.chapterNumber);
      setEditing({
        id: chapter.id,
        chapterNumber: chapter.chapterNumber,
        title: chapter.title,
        pages: parsePages(read),
        coverUrl: chapter.coverUrl ?? null,
        releaseDate: chapter.releaseDate ?? null,
        content: read?.content ?? null,
        blocksJson: read?.blocksJson ?? null,
        chapterType: read?.chapterType ?? chapter.chapterType ?? null,
        authorNoteTop: read?.authorNoteTop ?? null,
        authorNoteBottom: read?.authorNoteBottom ?? null,
        volumeId: chapter.volumeId ?? null,
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar os detalhes do capítulo para edição.'
      );
    } finally {
      setLoadingChapterNumber(null);
    }
  };

  const removeChapter = async (chapter: ChapterRow) => {
    if (!selectedWork) return;
    if (
      !window.confirm(
        `Excluir o capítulo #${chapter.chapterNumber}? As páginas dele saem do catálogo.`
      )
    )
      return;
    try {
      await workApi.deleteChapter(selectedWork.id, chapter.chapterNumber);
      setError(null);
      setChapters((current) =>
        current.filter((item) => item.chapterNumber !== chapter.chapterNumber)
      );
      setEditing(null);
      setReloadToken((t) => t + 1);
      reloadWorks();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Não foi possível excluir o capítulo.');
    }
  };

  const handleMoveChapterVolume = async (chapter: ChapterRow, targetVolumeId: string) => {
    if (!selectedWork || !targetVolumeId || targetVolumeId === chapter.volumeId) return;
    setMovingChapterId(chapter.id);
    setError(null);
    try {
      await workApi.moveChapterToVolume(selectedWork.id, chapter.id, targetVolumeId);
      setReloadToken((t) => t + 1);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível mover o capítulo de volume.'
      );
    } finally {
      setMovingChapterId(null);
    }
  };

  const volumeById = new Map(volumes.map((v) => [v.id, v]));

  // Consolida números de capítulo de TODOS os volumes + lista plana da obra (numeração contínua)
  const allExistingChapterNumbers = useMemo(() => {
    const nums = new Set<number>();
    for (const row of chapters) {
      if (Number.isFinite(row.chapterNumber)) nums.add(row.chapterNumber);
    }
    for (const vol of volumes) {
      for (const ch of vol.chapters ?? []) {
        if (Number.isFinite(ch.chapterNumber)) nums.add(ch.chapterNumber);
      }
    }
    return Array.from(nums).sort((a, b) => a - b);
  }, [chapters, volumes]);

  const suggestedNextChapterNumber = useMemo(
    () =>
      allExistingChapterNumbers.length === 0
        ? 1
        : Math.max(0, ...allExistingChapterNumbers) + 1,
    [allExistingChapterNumbers]
  );

  return (
    <section className="mn-container py-10 space-y-6">
      <header className="border-2 border-[var(--mn-yellow)] bg-[var(--mn-ink-2)] p-6 shadow-[6px_6px_0_var(--mn-yellow)]">
        <p className="font-pixel text-[11px] tracking-widest text-[var(--mn-mute)] uppercase">
          Criador
        </p>
        <h1 className="font-display text-3xl sm:text-4xl text-[var(--mn-paper)] uppercase mt-1 flex items-center gap-3">
          <FileText size={26} className="text-[var(--mn-yellow)]" /> Capítulos & Volumes
        </h1>
        <p className="mt-2 text-sm text-[var(--mn-mute)]">
          Escolha a obra, organize os volumes e publique capítulos. Mangá usa páginas ordenadas; light novel usa um editor
          de prosa com blocos tipados, caixas RPG, notas do autor e ilustrações intercaladas.
        </p>
      </header>

      {error && (
        <p
          role="alert"
          className="border-2 border-[var(--mn-red)] bg-[var(--mn-ink-2)] p-3 font-body text-sm text-[var(--mn-paper)]"
        >
          {error}
        </p>
      )}

      {/* Escolha da obra */}
      <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-4 space-y-3">
        <p className="font-pixel text-[11px] uppercase text-[var(--mn-mute)]">Obra do capítulo</p>
        {loading ? (
          <p className="font-pixel text-[11px] uppercase text-[var(--mn-mute)]">
            Carregando suas obras...
          </p>
        ) : works.length === 0 ? (
          <p className="font-body text-sm text-[var(--mn-mute)]">
            Você ainda não tem obra. Crie a obra em{' '}
            <strong className="text-[var(--mn-paper)]">Minhas obras</strong> antes de publicar um
            capítulo.
          </p>
        ) : (
          <div className="relative">
            <button
              type="button"
              onClick={() => setPickerOpen((open) => !open)}
              aria-expanded={pickerOpen}
              className="w-full flex items-center justify-between gap-3 border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] px-4 py-3 font-body text-sm text-[var(--mn-paper)] hover:border-[var(--mn-yellow)]"
            >
              <span className="flex items-center gap-3 min-w-0">
                {selectedWork && (
                  <img
                    src={selectedWork.coverUrl || '/avatar-placeholder.png'}
                    alt=""
                    className="w-8 h-11 object-cover border border-[var(--mn-line)]"
                  />
                )}
                <span className="truncate">
                  {selectedWork ? selectedWork.title : 'Escolha a obra'}
                </span>
              </span>
              <ChevronDown
                size={16}
                className={`text-[var(--mn-mute)] transition-transform ${pickerOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {pickerOpen && (
              <ul className="absolute z-20 mt-1 w-full border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] max-h-64 overflow-auto">
                {works.map((work) => (
                  <li key={work.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedWorkId(work.id);
                        setPickerOpen(false);
                        setEditing(null);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 text-left font-body text-sm text-[var(--mn-paper)] hover:bg-[var(--mn-ink-2)]"
                    >
                      <img
                        src={work.coverUrl || '/avatar-placeholder.png'}
                        alt=""
                        className="w-7 h-9 object-cover border border-[var(--mn-line)]"
                      />
                      <span className="truncate">{work.title}</span>
                      <span className="ml-auto font-pixel text-[10px] uppercase text-[var(--mn-mute)]">
                        {work.totalChapters} cap
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Gestão de Volumes da Obra */}
      {selectedWork && !editing && (
        <CreatorVolumesPanel
          workId={selectedWork.id}
          workFormat={selectedWork.format}
          volumes={volumes}
          loading={volumesLoading}
          onVolumesChanged={() => setReloadToken((token) => token + 1)}
        />
      )}

      {/* Capítulos publicados da obra */}
      {selectedWork && !editing && (
        <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="font-pixel text-[11px] uppercase text-[var(--mn-mute)]">
              Capítulos publicados ({chapters.length})
            </p>
            {chaptersLoading && (
              <span className="font-pixel text-[10px] uppercase text-[var(--mn-mute)]">
                carregando...
              </span>
            )}
          </div>
          {chapters.length === 0 && !chaptersLoading && (
            <p className="font-body text-sm text-[var(--mn-mute)]">
              Nenhum capítulo publicado nesta obra ainda.{' '}
              {selectedWork.format === 'LIGHT_NOVEL'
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
                    <span>{chapter.title}</span>
                    {selectedWork?.format === 'LIGHT_NOVEL' ? (
                      <span className="font-pixel text-[10px] uppercase text-[var(--mn-mute)]">
                        {chapter.chapterType
                          ? CHAPTER_TYPE_LABEL[chapter.chapterType]
                          : 'PROSA'}
                      </span>
                    ) : (
                      <span className="font-pixel text-[10px] uppercase text-[var(--mn-mute)]">
                        MANGÁ
                      </span>
                    )}
                    {currentVol && (
                      <span className="px-1.5 py-0.5 border border-[var(--mn-line)] font-pixel text-[10px] uppercase text-[var(--mn-mute)]">
                        VOL. #{currentVol.volumeNumber}
                      </span>
                    )}
                    {chapter.releaseDate && new Date(chapter.releaseDate).getTime() > Date.now() && (
                      <span className="font-pixel text-[10px] uppercase text-[var(--mn-ok)]">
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
                          onChange={(e) => void handleMoveChapterVolume(chapter, e.target.value)}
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
                      onClick={() => void handleEditChapter(chapter)}
                    >
                      <Pencil size={13} />{' '}
                      {loadingChapterNumber === chapter.chapterNumber ? 'CARREGANDO...' : 'EDITAR'}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => removeChapter(chapter)}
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
      )}

      {/* Fluxo do capítulo (4 etapas LN / 5 etapas Mangá) */}
      {selectedWork && (
        <>
          {editing && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-[var(--mn-ok)] bg-[var(--mn-ink-2)] px-4 py-3">
              <p className="font-pixel text-[11px] uppercase text-[var(--mn-ok)]">
                Editando o capítulo #{editing.chapterNumber} — “{editing.title}”
              </p>
              <Button variant="ghost" onClick={() => setEditing(null)}>
                CANCELAR EDIÇÃO
              </Button>
            </div>
          )}
          <ChapterPublishWizard
            // A chave remonta o wizard quando a obra ou o capitulo em edicao muda: sem isso o
            // estado inicial (paginas salvas, titulo, capa) ficaria do capitulo/obra anterior.
            key={editing ? `${selectedWork.id}-edicao-${editing.chapterNumber}` : `${selectedWork.id}-novo`}
            workId={selectedWork.id}
            workTitle={selectedWork.title}
            workFormat={selectedWork.format}
            nextChapterNumber={editing?.chapterNumber ?? suggestedNextChapterNumber}
            draft={editing}
            existingChapterNumbers={allExistingChapterNumbers}
            volumes={volumes}
            onPublished={() => {
              setReloadToken((token) => token + 1);
              reloadWorks();
            }}
          />
        </>
      )}
    </section>
  );
}
