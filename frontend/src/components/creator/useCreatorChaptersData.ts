import { useEffect, useMemo, useRef, useState } from 'react';
import { workApi, CreatorWorkSummaryDto, VolumeSummaryDto } from '../../api/workApi';
import type { ChapterVisibility } from '../../types';
import { ChapterDraft } from './ChapterPublishWizard';
import { PublishedChapterRow } from './CreatorPublishedChaptersList';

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

export function useCreatorChaptersData() {
  const [works, setWorks] = useState<CreatorWorkSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const urlWorkId =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('obra') || ''
      : '';
  const [selectedWorkId, setSelectedWorkId] = useState<string>(urlWorkId);
  const editRequest = useRef(0);
  const [chapters, setChapters] = useState<PublishedChapterRow[]>([]);
  const [chaptersLoading, setChaptersLoading] = useState(false);
  const [volumes, setVolumes] = useState<VolumeSummaryDto[]>([]);
  const [volumesLoading, setVolumesLoading] = useState(false);
  const [movingChapterId, setMovingChapterId] = useState<string | null>(null);
  const [loadingChapterNumber, setLoadingChapterNumber] = useState<number | null>(null);
  const [editing, setEditing] = useState<ChapterDraft | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [togglingVisibilityId, setTogglingVisibilityId] = useState<string | null>(null);
  const [chapterPendingDelete, setChapterPendingDelete] = useState<PublishedChapterRow | null>(null);
  const [deletingChapter, setDeletingChapter] = useState(false);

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

  useEffect(() => {
    editRequest.current++;
    setLoadingChapterNumber(null);
    setChapterPendingDelete(null);
    if (!selectedWork) {
      setChapters([]);
      setVolumes([]);
      return;
    }
    let active = true;
    setChapters([]);
    setVolumes([]);
    setChaptersLoading(true);
    setVolumesLoading(true);

    workApi
      .getWorkBySlug(selectedWork.slug)
      .then((work) => {
        if (!active) return;
        const rows: PublishedChapterRow[] = (work.chapters ?? []).map((ch) => ({
          id: ch.id,
          chapterNumber: ch.chapterNumber,
          title: ch.title,
          coverUrl: ch.coverUrl,
          releaseDate: ch.publicReleaseAt ?? null,
          format: ch.format,
          chapterType: ch.chapterType ?? null,
          volumeId: ch.volumeId ?? null,
          visibility: ch.visibility ?? 'PRIVATE',
        }));
        setChapters(rows);
        if (Array.isArray(work.volumes)) setVolumes(work.volumes);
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
      .catch(() => {})
      .finally(() => {
        if (active) setVolumesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedWork, reloadToken]);

  const handleEditChapter = async (chapter: PublishedChapterRow) => {
    if (!selectedWork) return;
    const request = ++editRequest.current;
    setLoadingChapterNumber(chapter.chapterNumber);
    setError(null);
    try {
      const read = await workApi.readChapter(selectedWork.slug, chapter.chapterNumber);
      if (request !== editRequest.current) return;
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
        // A leitura atual prevalece sobre a listagem; ausência de informação nunca publica.
        visibility: read.visibility ?? chapter.visibility ?? 'PRIVATE',
      });
    } catch (err: unknown) {
      if (request !== editRequest.current) return;
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar os detalhes do capítulo para edição.'
      );
    } finally {
      if (request === editRequest.current) setLoadingChapterNumber(null);
    }
  };

  const requestDeleteChapter = (chapter: PublishedChapterRow) => {
    if (!selectedWork) return;
    setChapterPendingDelete(chapter);
  };

  const cancelDeleteChapter = () => {
    if (!deletingChapter) setChapterPendingDelete(null);
  };

  const confirmDeleteChapter = async () => {
    if (!selectedWork || !chapterPendingDelete) return;
    const chapter = chapterPendingDelete;
    setDeletingChapter(true);
    try {
      await workApi.deleteChapter(selectedWork.id, chapter.chapterNumber);
      setError(null);
      setChapters((current) =>
        current.filter((item) => item.chapterNumber !== chapter.chapterNumber)
      );
      setEditing(null);
      setChapterPendingDelete(null);
      setReloadToken((t) => t + 1);
      reloadWorks();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Não foi possível excluir o capítulo.');
    } finally {
      setDeletingChapter(false);
    }
  };

  const handleMoveChapterVolume = async (
    chapter: PublishedChapterRow,
    targetVolumeId: string
  ) => {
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

  const handleToggleVisibility = async (chapter: PublishedChapterRow) => {
    if (!selectedWorkId) return;
    const next: ChapterVisibility = chapter.visibility === 'PRIVATE' ? 'PUBLISHED' : 'PRIVATE';
    setTogglingVisibilityId(chapter.id);
    setError(null);
    try {
      await workApi.updateChapterVisibility(selectedWorkId, chapter.chapterNumber, next);
      setChapters((prev) =>
        prev.map((c) => (c.id === chapter.id ? { ...c, visibility: next } : c))
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao alterar visibilidade.');
    } finally {
      setTogglingVisibilityId(null);
    }
  };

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
      allExistingChapterNumbers.length === 0 ? 1 : Math.max(0, ...allExistingChapterNumbers) + 1,
    [allExistingChapterNumbers]
  );

  return {
    works,
    loading,
    error,
    selectedWork,
    setSelectedWorkId,
    chapters,
    chaptersLoading,
    volumes,
    volumesLoading,
    movingChapterId,
    loadingChapterNumber,
    editing,
    setEditing,
    triggerReload: () => setReloadToken((t) => t + 1),
    reloadWorks,
    handleEditChapter,
    chapterPendingDelete,
    deletingChapter,
    requestDeleteChapter,
    cancelDeleteChapter,
    confirmDeleteChapter,
    handleMoveChapterVolume,
    handleToggleVisibility,
    togglingVisibilityId,
    allExistingChapterNumbers,
    suggestedNextChapterNumber,
  };
}
