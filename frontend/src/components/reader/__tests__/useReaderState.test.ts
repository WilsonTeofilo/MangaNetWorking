import React, { act } from 'react';
import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { createRoot } from 'react-dom/client';
import { useReaderState } from '../useReaderState';
import { workApi } from '../../../api/workApi';
import { Work, Chapter } from '../../../types';
import { offlineStorage, OfflineChapterMeta } from '../../../services/offlineStorage';
import { ApiError } from '../../../api/client';

const authState = vi.hoisted(() => ({ isAuthenticated: false, user: { uid: 'guest' } }));

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => authState,
}));

vi.mock('../../../services/offlineStorage', () => ({
  offlineStorage: {
    getOfflineChapters: vi.fn((): OfflineChapterMeta[] => []),
    getOfflinePageBlobUrl: vi.fn(async () => 'blob:private-page'),
  },
}));

vi.mock('../../../api/workApi', () => ({
  workApi: {
    readChapter: vi.fn().mockResolvedValue({
      locked: false,
      chapterId: 'ch-2',
      workTitle: 'Novel Teste',
      chapterNumber: 2,
      chapterTitle: 'Cap 2',
      pagesJson: null,
      format: 'PROSE',
      blocksJson: JSON.stringify({ version: 1, blocks: [{ type: 'text', content: { text: 'Olá' } }] }),
      likes: 0,
      likedByMe: false,
      authorHandle: '@autor',
    }),
    listVolumes: vi.fn(),
    getWorkBySlug: vi.fn(),
    toggleChapterLike: vi.fn(),
  },
}));

function renderHook<TProps, TResult>(
  hook: (props: TProps) => TResult,
  initialProps: TProps
) {
  const result = { current: undefined as unknown as TResult };
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  let currentProps = initialProps;

  function Wrapper() {
    result.current = hook(currentProps);
    return null;
  }

  act(() => {
    root.render(React.createElement(Wrapper));
  });

  return {
    result,
    rerender: (nextProps: TProps) => {
      currentProps = nextProps;
      act(() => {
        root.render(React.createElement(Wrapper));
      });
    },
    unmount: () => {
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  };
}

const baseChapter: Chapter = {
  id: 'ch-2',
  workId: 'w-1',
  number: 2,
  title: 'Capítulo 2',
  pages: [],
  createdAt: '2026-01-01T00:00:00Z',
  publicReleaseAt: '2026-01-01T00:00:00Z',
  views: 10,
  likes: 1,
  commentsCount: 0,
  format: 'PROSE',
};

const baseWorkEmpty: Work = {
  id: 'w-1',
  slug: 'novel-teste',
  title: 'Novel Teste',
  authorId: 'a-1',
  authorName: 'Autor',
  coverUrl: '',
  bannerUrl: '',
  synopsis: '',
  genres: ['Fantasia'],
  status: 'ongoing',
  format: 'LIGHT_NOVEL',
  totalChapters: 4,
  totalViews: 0,
  totalLikes: 0,
  totalComments: 0,
  rating: 0,
  updatedAt: '',
  volumes: [],
  chapters: [],
};

describe('useReaderState (TASK-LN-04B: fallback listVolumes)', () => {
  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    window.scrollTo = vi.fn();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    authState.isAuthenticated = false;
    authState.user.uid = 'guest';
    vi.mocked(offlineStorage.getOfflineChapters).mockReturnValue([]);
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  });

  it('offline: falha de conexão usa somente blob da conta atual; logout revoga a URL', async () => {
    authState.isAuthenticated = true;
    authState.user.uid = 'owner-a';
    vi.mocked(offlineStorage.getOfflineChapters).mockImplementation(owner => owner === 'owner-a' ? [{
      chapterId: baseChapter.id, workId: 'w-1', workTitle: 'Work', chapterTitle: 'Chapter', chapterNumber: 2,
      pages: ['/api/storage/one.jpg'], totalPages: 1, downloadedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    }] : []);
    vi.mocked(workApi.readChapter).mockRejectedValueOnce(new TypeError('offline'));
    const props = { work: { ...baseWorkEmpty, chapters: [baseChapter] }, chapter: baseChapter };
    const hook = renderHook(useReaderState, props);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(hook.result.current.pages).toEqual(['blob:private-page']);
    expect(offlineStorage.getOfflinePageBlobUrl).toHaveBeenCalledWith('/api/storage/one.jpg', 'owner-a');
    authState.isAuthenticated = false;
    authState.user.uid = 'guest';
    hook.rerender(props);
    expect(hook.result.current.pages).not.toContain('blob:private-page');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:private-page');
    await act(async () => { await Promise.resolve(); });
    hook.unmount();
  });

  it('mantém a cópia por 30 dias e revoga no instante de expiração', async () => {
    vi.useFakeTimers();
    const duration = 30 * 86_400_000;
    authState.isAuthenticated = true;
    authState.user.uid = 'owner-a';
    vi.mocked(offlineStorage.getOfflineChapters).mockReturnValue([{
      chapterId: baseChapter.id, workId: 'w-1', workTitle: 'Work', chapterTitle: 'Chapter', chapterNumber: 2,
      pages: ['/api/storage/one.jpg'], totalPages: 1, downloadedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + duration).toISOString(),
    }]);
    vi.mocked(workApi.readChapter).mockRejectedValueOnce(new TypeError('offline'));
    const hook = renderHook(useReaderState, { work: { ...baseWorkEmpty, chapters: [baseChapter] }, chapter: baseChapter });
    try {
      await act(async () => { await vi.advanceTimersByTimeAsync(duration - 1); });
      expect(hook.result.current.pages).toEqual(['blob:private-page']);
      await act(async () => { await vi.advanceTimersByTimeAsync(1); });
      expect(hook.result.current.pages).toEqual([]);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:private-page');
    } finally {
      hook.unmount();
      vi.useRealTimers();
    }
  });

  it('offline: 403 explícito do servidor não recupera cópia em cache', async () => {
    authState.isAuthenticated = true;
    authState.user.uid = 'owner-a';
    vi.mocked(offlineStorage.getOfflineChapters).mockReturnValue([{
      chapterId: baseChapter.id, workId: 'w-1', workTitle: 'Work', chapterTitle: 'Chapter', chapterNumber: 2,
      pages: ['/api/storage/one.jpg'], totalPages: 1, downloadedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    }]);
    vi.mocked(workApi.readChapter).mockRejectedValueOnce(new ApiError(403, 'Forbidden'));
    const hook = renderHook(useReaderState, { work: { ...baseWorkEmpty, chapters: [baseChapter] }, chapter: baseChapter });
    await act(async () => { await Promise.resolve(); });
    expect(hook.result.current.pages).toEqual([]);
    expect(offlineStorage.getOfflinePageBlobUrl).not.toHaveBeenCalled();
    hook.unmount();
  });

  it('busca workApi.listVolumes(work.id) quando work.volumes e work.chapters estão vazios e ordena por volumeNumber e chapterNumber', async () => {
    vi.mocked(workApi.listVolumes).mockResolvedValueOnce([
      {
        id: 'v-2',
        volumeNumber: 2,
        title: 'Volume 2',
        status: 'IN_PROGRESS',
        illustrationCount: 0,
        maxIllustrations: 18,
        chapters: [
          { id: 'c4', chapterNumber: 4, title: 'Cap 4', isEarlyAccess: false, views: 0, likes: 0 },
          { id: 'c3', chapterNumber: 3, title: 'Cap 3', isEarlyAccess: false, views: 0, likes: 0 },
        ],
      },
      {
        id: 'v-1',
        volumeNumber: 1,
        title: 'Volume 1',
        status: 'COMPLETED',
        illustrationCount: 0,
        maxIllustrations: 18,
        chapters: [
          { id: 'c2', chapterNumber: 2, title: 'Cap 2', isEarlyAccess: false, views: 0, likes: 0 },
          { id: 'c0', chapterNumber: 0, title: 'Prólogo', isEarlyAccess: false, views: 0, likes: 0 },
          { id: 'c1', chapterNumber: 1, title: 'Cap 1', isEarlyAccess: false, views: 0, likes: 0 },
        ],
      },
    ]);

    const { result, unmount } = renderHook(useReaderState, {
      work: baseWorkEmpty,
      chapter: baseChapter,
    });

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(vi.mocked(workApi.listVolumes)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(workApi.listVolumes)).toHaveBeenCalledWith('w-1');
    expect(result.current.prevChapterNumber).toBe(1);
    expect(result.current.nextChapterNumber).toBe(3);

    unmount();
  });

  it('respeita guard active quando desmontado antes de listVolumes resolver', async () => {
    let resolveVolumes!: (val: Awaited<ReturnType<typeof workApi.listVolumes>>) => void;
    vi.mocked(workApi.listVolumes).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveVolumes = resolve;
        })
    );

    const { unmount } = renderHook(useReaderState, {
      work: baseWorkEmpty,
      chapter: baseChapter,
    });

    unmount();

    await act(async () => {
      resolveVolumes([
        {
          id: 'v-1',
          volumeNumber: 1,
          title: 'Volume 1',
          status: 'IN_PROGRESS',
          illustrationCount: 0,
          maxIllustrations: 18,
          chapters: [{ id: 'c1', chapterNumber: 1, title: 'Cap 1', isEarlyAccess: false, views: 0, likes: 0 }],
        },
      ]);
      await Promise.resolve();
    });

    expect(vi.mocked(workApi.listVolumes)).toHaveBeenCalledTimes(1);
  });

  it('não chama listVolumes quando work.volumes já vem preenchido', async () => {
    const workWithVolumes: Work = {
      ...baseWorkEmpty,
      volumes: [
        {
          id: 'v-1',
          volumeNumber: 1,
          title: 'Volume 1',
          status: 'IN_PROGRESS',
          illustrationCount: 0,
          maxIllustrations: 18,
          chapters: [
            { ...baseChapter, id: 'c1', number: 1, title: 'Cap 1' },
            baseChapter,
            { ...baseChapter, id: 'c5', number: 5, title: 'Cap 5' },
          ],
        },
      ],
    };

    const { result, unmount } = renderHook(useReaderState, {
      work: workWithVolumes,
      chapter: baseChapter,
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(vi.mocked(workApi.listVolumes)).not.toHaveBeenCalled();
    expect(result.current.prevChapterNumber).toBe(1);
    expect(result.current.nextChapterNumber).toBe(5);

    unmount();
  });

  it('mantém adSlot nulo na abertura e conclusão enquanto FEATURE_FLAGS.adsEnabled for false', async () => {
    const { result, unmount } = renderHook(useReaderState, {
      work: {
        ...baseWorkEmpty,
        id: 'w-ads',
        slug: 'manga-ads-off',
        title: 'Manga Sem Ads',
        format: 'MANGA',
        chapters: [baseChapter],
      },
      chapter: { ...baseChapter, format: 'IMAGE_PAGES', pages: ['p1.jpg'] },
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.adSlot).toBeNull();

    act(() => {
      result.current.finishChapter();
    });

    expect(result.current.chapterFinished).toBe(true);
    expect(result.current.adSlot).toBeNull();

    unmount();
  });
});
