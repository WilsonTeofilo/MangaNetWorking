import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCreatorChaptersData } from '../useCreatorChaptersData';
import { useMangaChapterEditor } from '../manga/useMangaChapterEditor';
import { useLightNovelEditor } from '../novel/useLightNovelEditor';
import type { ChapterVisibility } from '../../../types';

const api = vi.hoisted(() => ({
  listMyWorks: vi.fn(), getWorkBySlug: vi.fn(), listVolumes: vi.fn(),
  readChapter: vi.fn(), updateChapter: vi.fn(), createChapter: vi.fn(),
}));

vi.mock('../../../api/workApi', () => ({ workApi: api }));
vi.mock('../../../api/storageApi', () => ({
  storageApi: { uploadBatch: vi.fn().mockResolvedValue([]), uploadFile: vi.fn() },
}));
vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({ user: { uid: 'privacy-test-author' }, isAuthenticated: true }),
}));

const roots: Root[] = [];
async function mountHook<T>(hook: () => T) {
  const result = { current: undefined as unknown as T };
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  roots.push(root);
  function Probe() { result.current = hook(); return null; }
  await act(async () => { root.render(React.createElement(Probe)); });
  return result;
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.clearAllMocks();
  localStorage.clear();
  api.listVolumes.mockResolvedValue([]);
  api.updateChapter.mockResolvedValue({});
});

afterEach(() => {
  act(() => { roots.splice(0).forEach((root) => root.unmount()); });
  document.body.replaceChildren();
  localStorage.clear();
});

const cases: {
  label: string;
  readVisibility?: ChapterVisibility;
  listVisibility?: ChapterVisibility;
  expected: ChapterVisibility;
  publishExplicitly?: boolean;
}[] = [
  { label: 'leitura privada prevalece sobre lista pública desatualizada',
    readVisibility: 'PRIVATE', listVisibility: 'PUBLISHED', expected: 'PRIVATE' },
  { label: 'lista privada é preservada quando leitura não informa visibilidade',
    listVisibility: 'PRIVATE', expected: 'PRIVATE' },
  { label: 'ausência de visibilidade nas duas respostas começa privada', expected: 'PRIVATE' },
  { label: 'capítulo público continua público',
    readVisibility: 'PUBLISHED', listVisibility: 'PUBLISHED', expected: 'PUBLISHED' },
  { label: 'autor pode escolher explicitamente publicar capítulo privado',
    readVisibility: 'PRIVATE', listVisibility: 'PRIVATE', expected: 'PRIVATE', publishExplicitly: true },
];

describe.each(['MANGA', 'LIGHT_NOVEL'] as const)('SEC-02: edição de %s', (format) => {
  it.each(cases)('$label', async ({ readVisibility, listVisibility, expected, publishExplicitly }) => {
    const work = {
      id: 'work-privacy', title: 'Obra de teste', slug: 'obra-privada', format,
      status: 'ONGOING', totalChapters: 1, totalViews: 0, totalLikes: 0,
    };
    api.listMyWorks.mockResolvedValue([work]);
    api.getWorkBySlug.mockResolvedValue({ ...work, chapters: [{
      id: 'chapter-privacy', chapterNumber: 1, title: 'Capítulo revisado',
      format: format === 'MANGA' ? 'IMAGE_PAGES' : 'PROSE', visibility: listVisibility,
    }] });
    api.readChapter.mockResolvedValue({
      visibility: readVisibility, chapterType: 'REGULAR',
      pagesJson: JSON.stringify(Array.from({ length: 14 }, (_, i) => '/api/storage/page-' + i + '.jpg')),
      blocksJson: JSON.stringify({ version: 1, blocks: [
        { type: 'text', content: { text: 'Uma história completa para revisão. '.repeat(45) } },
      ] }),
    });

    const data = await mountHook(useCreatorChaptersData);
    expect(data.current.chapters).toHaveLength(1);
    await act(async () => { await data.current.handleEditChapter(data.current.chapters[0]); });
    const draft = data.current.editing;
    expect(draft?.visibility).toBe(expected);

    if (format === 'MANGA') {
      const editor = await mountHook(() => useMangaChapterEditor({
        workId: work.id, workTitle: work.title, nextChapterNumber: 2, draft,
      }));
      expect(editor.current.visibility).toBe(expected);
      if (publishExplicitly) act(() => editor.current.setVisibility('PUBLISHED'));
      await act(async () => { await editor.current.publish(); });
      expect(editor.current.error).toBeNull();
    } else {
      const editor = await mountHook(() => useLightNovelEditor({
        workId: work.id, nextChapterNumber: 2, editingNumber: 1, draft,
      }));
      expect(editor.current.visibility).toBe(expected);
      if (publishExplicitly) act(() => editor.current.setVisibility('PUBLISHED'));
      await act(async () => { await editor.current.handlePublish(); });
      expect(editor.current.error).toBeNull();
    }

    expect(api.updateChapter).toHaveBeenCalledExactlyOnceWith(work.id, 1, expect.objectContaining({
      visibility: publishExplicitly ? 'PUBLISHED' : expected,
      format: format === 'MANGA' ? 'IMAGE_PAGES' : 'PROSE',
    }));
    expect(api.createChapter).not.toHaveBeenCalled();
  });
});
