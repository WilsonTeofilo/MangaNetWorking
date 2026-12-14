import { useState, useMemo, useEffect } from 'react';
import { Work, Chapter, Creator, VolumeSummary } from '../../types';
import { workApi, AuthorSummaryDto } from '../../api/workApi';
import { userApi, ReadingProgressDto } from '../../api/authApi';
import { mapChapterSummary, mapVolumeSummary } from '../../utils/apiMappers';
import { useAuth } from '../../context/AuthContext';
import { offlineStorage } from '../../services/offlineStorage';
import { ApiError } from '../../api/client';

export interface UseWorkDetailDataProps {
  work: Work;
  onOpenChapter: (work: Work, chapter: Chapter, page?: number) => void;
  onRequireAuth?: () => void;
}

export function useWorkDetailData({
  work,
  onOpenChapter,
  onRequireAuth,
}: UseWorkDetailDataProps) {
  const { user, toggleFavorite, isAuthenticated } = useAuth();
  const accountId = isAuthenticated ? user.uid : null;

  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [readingProgress, setReadingProgress] = useState<ReadingProgressDto | null>(null);
  const [workLikes, setWorkLikes] = useState(Number(work.totalLikes ?? 0));
  const [favoritesCount, setFavoritesCount] = useState(Number(work.totalFavorites ?? 0));
  const [downloadingChapterId, setDownloadingChapterId] = useState<string | null>(null);
  const [offlinePendingRemoval, setOfflinePendingRemoval] = useState<Chapter | null>(null);
  const [removingOffline, setRemovingOffline] = useState(false);
  const [offlineError, setOfflineError] = useState<string | null>(null);
  const [offlineChapterIds, setOfflineChapterIds] = useState<Set<string>>(() =>
    new Set(offlineStorage.getOfflineChapters(accountId).map((c) => c.chapterId))
  );

  useEffect(() => {
    const handleUpdate = () => {
      setOfflineChapterIds(new Set(offlineStorage.getOfflineChapters(accountId).map((c) => c.chapterId)));
    };
    handleUpdate();
    window.addEventListener('offline-storage-updated', handleUpdate);
    return () => window.removeEventListener('offline-storage-updated', handleUpdate);
  }, [accountId]);

  const handleDownloadOffline = async (e: React.MouseEvent, chapter: Chapter) => {
    e.stopPropagation();
    if (!user?.isVip) {
      return;
    }
    setOfflineError(null);
    if (offlineChapterIds.has(chapter.id)) {
      setOfflinePendingRemoval(chapter);
      return;
    }
    try {
      setDownloadingChapterId(chapter.id);
      // O leitor é uma rota lazy. Carregue seu módulo enquanto ainda há conexão.
      await import('../../pages/ReaderPage');
      await offlineStorage.downloadChapterOffline(chapter.id, work.id, accountId);
    } catch (err: unknown) {
      setOfflineError(err instanceof Error ? err.message : 'Falha ao baixar capítulo para leitura offline.');
    } finally {
      setDownloadingChapterId(null);
    }
  };

  const cancelRemoveOffline = () => {
    if (!removingOffline) setOfflinePendingRemoval(null);
  };

  const confirmRemoveOffline = async () => {
    if (!offlinePendingRemoval) return;
    setRemovingOffline(true);
    try {
      await offlineStorage.removeOfflineChapter(offlinePendingRemoval.id, accountId);
      setOfflinePendingRemoval(null);
    } catch (err: unknown) {
      setOfflineError(err instanceof Error ? err.message : 'Falha ao remover capítulo offline.');
    } finally {
      setRemovingOffline(false);
    }
  };

  const [realChapters, setRealChapters] = useState<Chapter[] | null>(null);
  const [realVolumes, setRealVolumes] = useState<VolumeSummary[] | null>(null);
  const [chaptersError, setChaptersError] = useState(false);
  const [apiAuthor, setApiAuthor] = useState<AuthorSummaryDto | null>(null);

  useEffect(() => {
    let active = true;
    setRealChapters(null);
    setRealVolumes(null);
    setChaptersError(false);
    setApiAuthor(null);

    workApi
      .getWorkBySlug(work.slug)
      .then((dto) => {
        if (!active) return;
        setApiAuthor(dto.author ?? null);
        setRealChapters((dto.chapters ?? []).map((c) => mapChapterSummary(c, dto.id)));
        setRealVolumes(
          Array.isArray(dto.volumes) && dto.volumes.length > 0
            ? dto.volumes.map((v) => mapVolumeSummary(v, dto.id))
            : []
        );
        setWorkLikes(Number(dto.totalLikes ?? 0));
        setFavoritesCount(Number(dto.totalFavorites ?? 0));
      })
      .catch((error: unknown) => {
        if (!active) return;
        const saved = error instanceof ApiError ? [] : offlineStorage.getOfflineChapters(accountId);
        const available = work.chapters?.filter(chapter =>
          saved.some(item => item.workId === work.id && item.chapterId === chapter.id)
        ) ?? [];
        setChaptersError(true);
        setRealChapters(available);
        setRealVolumes([]);
      });

    return () => {
      active = false;
    };
  }, [work.slug, work.id, work.chapters, accountId]);

  const isFavorited = user.favorites.includes(work.id);

  useEffect(() => {
    setWorkLikes(Number(work.totalLikes ?? 0));
    setFavoritesCount(Number(work.totalFavorites ?? 0));
  }, [work.id, work.totalLikes, work.totalFavorites]);

  const handleToggleFavorite = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    const result = await toggleFavorite(work.id);
    if (result) {
      setFavoritesCount(result.totalFavorites);
    }
  };

  const creator: Creator | undefined = apiAuthor
    ? {
        id: apiAuthor.authorId,
        name: apiAuthor.authorName,
        handle: apiAuthor.authorHandle.replace(/^@/, ''),
        avatarUrl: apiAuthor.authorAvatarUrl ?? '',
        bio: '',
        pixKey: '',
        pixKeyType: 'aleatoria',
        documentCpf: '',
        membershipPriceBrl: Number(apiAuthor.membershipPriceBrl),
        monthlyMembersCount: 0,
        totalDonationsBrl: 0,
        walletBalanceBrl: 0,
        pendingPayoutsBrl: 0,
        worksCount: 0,
        verified: false,
        engagementBoostMul: 1,
        missions: [],
      }
    : undefined;

  const chapters = useMemo(() => {
    const source = realChapters !== null ? realChapters : [];
    const sorted = [...source];
    sorted.sort((a, b) => (sortOrder === 'asc' ? a.number - b.number : b.number - a.number));
    return sorted;
  }, [realChapters, sortOrder]);

  const volumes = useMemo<VolumeSummary[]>(() => {
    if (realVolumes && realVolumes.length > 0) {
      const sortedVols = [...realVolumes].map((vol) => ({
        ...vol,
        chapters: [...vol.chapters].sort((a, b) =>
          sortOrder === 'asc' ? a.number - b.number : b.number - a.number
        ),
      }));
      sortedVols.sort((a, b) =>
        sortOrder === 'asc' ? a.volumeNumber - b.volumeNumber : b.volumeNumber - a.volumeNumber
      );
      return sortedVols;
    }

    if (chapters.length > 0) {
      return [
        {
          id: 'volume-1-fallback',
          volumeNumber: 1,
          title: 'Volume 1',
          coverUrl: work.coverUrl || undefined,
          status: work.status === 'completed' ? 'COMPLETED' : 'IN_PROGRESS',
          illustrationCount: 0,
          maxIllustrations: 0,
          chapters,
        },
      ];
    }

    return [];
  }, [realVolumes, chapters, sortOrder, work.coverUrl, work.status]);

  const firstChapter = chapters[0];

  useEffect(() => {
    if (!user.uid || user.uid === 'guest') {
      setReadingProgress(null);
      return;
    }
    let active = true;
    userApi
      .getReadingProgress()
      .then((history) => {
        if (active) setReadingProgress(history.find((item) => item.workId === work.id) ?? null);
      })
      .catch(() => {
        if (active) setReadingProgress(null);
      });
    return () => {
      active = false;
    };
  }, [user.uid, work.id]);

  const resumeChapter = readingProgress?.chapterId
    ? chapters.find((chapter) => chapter.id === readingProgress.chapterId)
    : undefined;
  const resumePage = Math.max(1, readingProgress?.page ?? 1);
  const chapterFinished = Boolean(
    readingProgress?.page && readingProgress?.totalPages && readingProgress.page >= readingProgress.totalPages
  );

  const handleOpenWithProgress = (chapter: Chapter, page?: number) => {
    onOpenChapter(work, chapter, page);
  };

  const handleChapterClick = (chapter: Chapter) => handleOpenWithProgress(chapter);

  return {
    creator,
    chapters,
    volumes,
    firstChapter,
    chaptersError,
    sortOrder,
    setSortOrder,
    workLikes,
    favoritesCount,
    isFavorited,
    handleToggleFavorite,
    resumeChapter,
    resumePage,
    chapterFinished,
    readingProgress,
    handleOpenWithProgress,
    handleChapterClick,
    offlineChapterIds,
    downloadingChapterId,
    offlineError,
    offlinePendingRemoval,
    removingOffline,
    handleDownloadOffline,
    cancelRemoveOffline,
    confirmRemoveOffline,
  };
}
