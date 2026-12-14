import { useState, useEffect, useRef } from 'react';
import { Work, Chapter } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { workApi } from '../../api/workApi';
import { parsePagesJson } from '../../utils/apiMappers';
import { offlineStorage } from '../../services/offlineStorage';
import { ApiError } from '../../api/client';
import {
  MangaFitMode,
  MangaReadingDirection,
  ProseBlock,
  ProseSettings,
  ReadingMode,
} from './readerTypes';
import { loadProseSettings, saveProseSettings } from './proseSettingsStorage';
import {
  loadMangaDirection,
  loadMangaFitMode,
  saveMangaDirection,
  saveMangaFitMode,
} from './mangaReaderSettingsStorage';
import { AdSlot } from '../ads/AdOverlay';
import { FEATURE_FLAGS } from '../../config/featureFlags';

const AD_EVERY_PAGES = 30;

function extractOrderedChapterNumbers(work: Work): number[] {
  if (work.volumes && work.volumes.length > 0) {
    const sortedVols = [...work.volumes].sort((a, b) => a.volumeNumber - b.volumeNumber);
    const fromVols = sortedVols.flatMap((v) =>
      [...(v.chapters ?? [])].sort((a, b) => a.number - b.number).map((c) => c.number)
    );
    if (fromVols.length > 0) return fromVols;
  }
  if (work.chapters && work.chapters.length > 0) {
    return [...work.chapters].sort((a, b) => a.number - b.number).map((c) => c.number);
  }
  return [];
}

interface UseReaderStateProps {
  work: Work;
  chapter: Chapter;
  initialPage?: number;
  onRequireAuth?: () => void;
}

export function useReaderState({
  work,
  chapter,
  initialPage,
  onRequireAuth,
}: UseReaderStateProps) {
  const { user, isAuthenticated } = useAuth();
  const accountId = isAuthenticated ? user?.uid : null;
  const [pageAccount, setPageAccount] = useState(accountId);

  const [currentPage, setCurrentPage] = useState(1);
  const [cumulativePages, setCumulativePages] = useState(0);
  const [adSlot, setAdSlot] = useState<AdSlot | null>(null);
  const [chapterFinished, setChapterFinished] = useState(false);
  const [pages, setPages] = useState<string[]>(chapter.pages ?? []);
  const [chapterFormat, setChapterFormat] = useState<'IMAGE_PAGES' | 'PROSE'>(
    chapter.format ?? 'IMAGE_PAGES'
  );
  const [proseContent, setProseContent] = useState<string | null>(
    chapter.format === 'PROSE' ? chapter.content ?? null : null
  );
  const [proseBlocks, setProseBlocks] = useState<ProseBlock[]>([]);
  const [authorNoteTop, setAuthorNoteTop] = useState<string | null>(chapter.authorNoteTop ?? null);
  const [authorNoteBottom, setAuthorNoteBottom] = useState<string | null>(chapter.authorNoteBottom ?? null);
  const [orderedChapterNumbers, setOrderedChapterNumbers] = useState<number[]>(() =>
    extractOrderedChapterNumbers(work)
  );
  const [chapterLikes, setChapterLikes] = useState(Number(chapter.likes ?? 0));
  const [chapterLiked, setChapterLiked] = useState(Boolean(chapter.likedByMe));
  const [likePending, setLikePending] = useState(false);
  const [likeNotice, setLikeNotice] = useState<string | null>(null);

  const [readingMode, setReadingMode] = useState<ReadingMode>(() => {
    try {
      return window.localStorage.getItem('mn-reader-mode') === 'vertical' ? 'vertical' : 'paginated';
    } catch {
      return 'paginated';
    }
  });

  const [mangaDirection, setMangaDirection] = useState<MangaReadingDirection>(loadMangaDirection);

  const [mangaFitMode, setMangaFitMode] = useState<MangaFitMode>(loadMangaFitMode);

  const [proseSettings, setProseSettings] = useState<ProseSettings>(loadProseSettings);

  const updateProseSettings = (patch: Partial<ProseSettings>) => {
    setProseSettings((cur) => {
      const next = { ...cur, ...patch };
      saveProseSettings(next);
      return next;
    });
  };

  const changeReadingMode = (mode: ReadingMode) => {
    setReadingMode(mode);
    try {
      window.localStorage.setItem('mn-reader-mode', mode);
    } catch {}
    window.scrollTo({ top: 0 });
  };

  const changeMangaDirection = (direction: MangaReadingDirection) => {
    setMangaDirection(direction);
    saveMangaDirection(direction);
  };

  const changeMangaFitMode = (fit: MangaFitMode) => {
    setMangaFitMode(fit);
    saveMangaFitMode(fit);
  };

  const firstPageRef = useRef<HTMLDivElement | null>(null);
  const lastCountedPageRef = useRef(1);
  const endTriggeredRef = useRef(false);
  const initialPageAppliedRef = useRef<string | null>(null);

  const finishChapter = () => {
    if (endTriggeredRef.current) return;
    endTriggeredRef.current = true;
    setChapterFinished(true);
    if (FEATURE_FLAGS.adsEnabled) {
      setAdSlot('end');
    }
  };

  const replayChapter = () => {
    endTriggeredRef.current = false;
    lastCountedPageRef.current = 1;
    setCumulativePages(0);
    setChapterFinished(false);
    setCurrentPage(1);
    window.scrollTo({ top: 0 });
  };

  const handleToggleChapterLike = async () => {
    if (!isAuthenticated) {
      if (onRequireAuth) onRequireAuth();
      else setLikeNotice('Entre na sua conta para curtir este capítulo.');
      return;
    }
    if (likePending) return;

    const prevLiked = chapterLiked;
    const prevCount = chapterLikes;
    setChapterLiked(!prevLiked);
    setChapterLikes(Math.max(0, prevCount + (prevLiked ? -1 : 1)));
    setLikePending(true);

    try {
      const res = await workApi.toggleChapterLike(work.id, chapter.number);
      setChapterLiked(res.liked);
      setChapterLikes(res.totalLikes);
      setLikeNotice(null);
    } catch {
      setChapterLiked(prevLiked);
      setChapterLikes(prevCount);
      setLikeNotice('Não foi possível registrar a curtida. Tente novamente.');
    } finally {
      setLikePending(false);
    }
  };

  // Carregamento de páginas reais e metadados
  useEffect(() => {
    let active = true;
    setChapterFormat(chapter.format ?? 'IMAGE_PAGES');
    setProseContent(chapter.format === 'PROSE' ? chapter.content ?? null : null);
    setProseBlocks([]);
    setAuthorNoteTop(chapter.authorNoteTop ?? null);
    setAuthorNoteBottom(chapter.authorNoteBottom ?? null);
    setCurrentPage(initialPage && initialPage > 1 ? initialPage : 1);
    setChapterFinished(false);
    setCumulativePages(0);
    setChapterLikes(Number(chapter.likes ?? 0));
    setChapterLiked(Boolean(chapter.likedByMe));
    setLikeNotice(null);
    lastCountedPageRef.current = 1;
    endTriggeredRef.current = false;
    initialPageAppliedRef.current = null;
    setAdSlot(FEATURE_FLAGS.adsEnabled ? 'start' : null);

    setPageAccount(accountId);
    setPages(chapter.pages ?? []);
    const offlineMeta = offlineStorage.getOfflineChapters(accountId).find((c) => c.chapterId === chapter.id);
    const blobUrls: string[] = [];
    let expiryTimer: ReturnType<typeof setTimeout> | undefined;

    workApi
      .readChapter(work.slug, chapter.number)
      .then((resp) => {
        if (!active) return;
        setChapterLikes(Number(resp.likes ?? 0));
        setChapterLiked(Boolean(resp.likedByMe));

        if (resp.format === 'PROSE') {
          setChapterFormat('PROSE');
          setProseContent(resp.content ?? '');
          setAuthorNoteTop(resp.authorNoteTop ?? null);
          setAuthorNoteBottom(resp.authorNoteBottom ?? null);
          if (resp.blocksJson) {
            try {
              const blocksDto = JSON.parse(resp.blocksJson);
              setProseBlocks(blocksDto.blocks || []);
            } catch {
              setProseBlocks([]);
            }
          }
          setPages([]);
          return;
        }

        setChapterFormat('IMAGE_PAGES');
        setProseContent(null);
        setProseBlocks([]);
        const realPages = parsePagesJson(resp.pagesJson);
        setPages(realPages);
      })
      .catch(async (error: unknown) => {
        if (!active) return;
        // Recusa explícita do servidor não pode ser contornada pelo offline.
        if (error instanceof ApiError) { setPages([]); return; }
        if (offlineMeta) {
          for (const page of offlineMeta.pages) {
            const blob = await offlineStorage.getOfflinePageBlobUrl(page, accountId);
            if (blob) blobUrls.push(blob);
          }
          if (active && blobUrls.length === offlineMeta.pages.length && Date.parse(offlineMeta.expiresAt) > Date.now()) {
            setPages([...blobUrls]);
            const expiresAt = Date.parse(offlineMeta.expiresAt);
            const checkExpiry = () => {
              const remaining = expiresAt - Date.now();
              if (remaining > 0) {
                // Uma licença mensal pode ultrapassar o limite de 32 bits do setTimeout.
                expiryTimer = setTimeout(checkExpiry, Math.min(remaining, 2_147_483_647));
                return;
              }
              blobUrls.forEach(url => URL.revokeObjectURL(url));
              setPages([]);
            };
            checkExpiry();
          } else {
            blobUrls.forEach(url => URL.revokeObjectURL(url));
          }
        }
      });

    return () => {
      active = false;
      clearTimeout(expiryTimer);
      blobUrls.forEach(url => URL.revokeObjectURL(url));
    };
  }, [accountId, work.slug, chapter.id, chapter.number, chapter.pages, chapter.format, chapter.content, chapter.blocksJson]);

  // Retomada da página salva (Manga)
  useEffect(() => {
    if (!initialPage || initialPage < 1 || chapterFormat === 'PROSE') return;
    if (initialPageAppliedRef.current === chapter.id) return;
    const limit = pages.length || chapter.pages?.length || 0;
    if (limit <= 0) return;
    setCurrentPage(Math.min(initialPage, limit));
    initialPageAppliedRef.current = chapter.id;
  }, [initialPage, pages.length, chapter.id, chapter.pages, chapterFormat]);

  // Retomada da página salva (Prosa / Light Novel)
  useEffect(() => {
    if (chapterFormat !== 'PROSE' || !initialPage || initialPage <= 1) return;
    if (initialPageAppliedRef.current === chapter.id) return;
    if (proseBlocks.length === 0 && !proseContent) return;

    const timer = window.setTimeout(() => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll > 0) {
        const targetScroll = (maxScroll * Math.min(100, initialPage)) / 100;
        window.scrollTo({ top: targetScroll, behavior: 'auto' });
        initialPageAppliedRef.current = chapter.id;

        const topBar = document.getElementById('prose-progress-bar-top');
        const bottomBar = document.getElementById('prose-progress-bar');
        const pct = Math.min(100, Math.max(0, initialPage));
        if (topBar) topBar.style.width = `${pct}%`;
        if (bottomBar) bottomBar.style.width = `${pct}%`;
      }
    }, 50);

    return () => window.clearTimeout(timer);
  }, [chapterFormat, initialPage, proseBlocks.length, proseContent, chapter.id]);

  useEffect(() => {
    if (!initialPage || initialPage <= 1) {
      window.scrollTo({ top: 0 });
    }
  }, [work.slug, chapter.number, initialPage]);

  // Anúncio a cada 30 páginas lidas (apenas imagem, quando anúncios reais estiverem habilitados)
  useEffect(() => {
    if (!FEATURE_FLAGS.adsEnabled || chapterFormat === 'PROSE') return;
    if (currentPage <= lastCountedPageRef.current) return;
    const adv = currentPage - lastCountedPageRef.current;
    lastCountedPageRef.current = currentPage;
    const next = cumulativePages + adv;
    if (next >= AD_EVERY_PAGES) {
      setCumulativePages(0);
      setAdSlot('mid');
    } else {
      setCumulativePages(next);
    }
  }, [currentPage, cumulativePages, chapterFormat]);

  const workVolumesLen = work.volumes?.length ?? 0;
  const workChaptersLen = work.chapters?.length ?? 0;

  // Carrega ordem de capítulos entre volumes via listVolumes caso work.volumes e work.chapters estejam vazios
  useEffect(() => {
    const direct = extractOrderedChapterNumbers(work);
    if (direct.length > 0) {
      setOrderedChapterNumbers(direct);
      return;
    }

    if (workVolumesLen > 0 || workChaptersLen > 0) return;

    let active = true;

    const loadFallbackFromWork = () => {
      if (typeof workApi.getWorkBySlug !== 'function') return Promise.resolve();
      return workApi
        .getWorkBySlug(work.slug)
        .then((dto) => {
          if (!active) return;
          if (Array.isArray(dto.volumes) && dto.volumes.length > 0) {
            const sortedVols = [...dto.volumes].sort((a, b) => a.volumeNumber - b.volumeNumber);
            const nums = sortedVols.flatMap((v) =>
              [...(v.chapters ?? [])]
                .sort((a, b) => a.chapterNumber - b.chapterNumber)
                .map((c) => c.chapterNumber)
            );
            if (nums.length > 0) setOrderedChapterNumbers(nums);
          } else if (Array.isArray(dto.chapters) && dto.chapters.length > 0) {
            setOrderedChapterNumbers(
              [...dto.chapters]
                .sort((a, b) => a.chapterNumber - b.chapterNumber)
                .map((c) => c.chapterNumber)
            );
          }
        })
        .catch(() => {});
    };

    workApi
      .listVolumes(work.id)
      .then((volumes) => {
        if (!active) return;
        if (Array.isArray(volumes) && volumes.length > 0) {
          const sortedVols = [...volumes].sort((a, b) => a.volumeNumber - b.volumeNumber);
          const nums = sortedVols.flatMap((v) =>
            [...(v.chapters ?? [])]
              .sort((a, b) => a.chapterNumber - b.chapterNumber)
              .map((c) => c.chapterNumber)
          );
          if (nums.length > 0) {
            setOrderedChapterNumbers(nums);
            return;
          }
        }
        return loadFallbackFromWork();
      })
      .catch(() => loadFallbackFromWork());

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [work.id, work.slug, workVolumesLen, workChaptersLen]);

  const currentIdxInOrder = orderedChapterNumbers.indexOf(chapter.number);
  const prevChapterNumber =
    currentIdxInOrder > 0
      ? orderedChapterNumbers[currentIdxInOrder - 1]
      : orderedChapterNumbers.length === 0 && chapter.number > 1
      ? chapter.number - 1
      : null;
  const nextChapterNumber =
    currentIdxInOrder >= 0 && currentIdxInOrder < orderedChapterNumbers.length - 1
      ? orderedChapterNumbers[currentIdxInOrder + 1]
      : orderedChapterNumbers.length === 0 && chapter.number < (work.totalChapters || 10)
      ? chapter.number + 1
      : null;
  const hasPrevChapter = prevChapterNumber !== null;
  const hasNextChapter = nextChapterNumber !== null;

  const totalPages = pages.length || chapter.pages?.length || 24;

  return {
    currentPage,
    setCurrentPage,
    cumulativePages,
    adSlot,
    setAdSlot,
    chapterFinished,
    pages: pageAccount === accountId ? pages : [],
    chapterFormat,
    proseContent,
    proseBlocks,
    authorNoteTop,
    authorNoteBottom,
    prevChapterNumber,
    nextChapterNumber,
    hasPrevChapter,
    hasNextChapter,
    chapterLikes,
    chapterLiked,
    likePending,
    likeNotice,
    readingMode,
    changeReadingMode,
    mangaDirection,
    changeMangaDirection,
    mangaFitMode,
    changeMangaFitMode,
    proseSettings,
    updateProseSettings,
    firstPageRef,
    finishChapter,
    replayChapter,
    handleToggleChapterLike,
    totalPages,
  };
}
