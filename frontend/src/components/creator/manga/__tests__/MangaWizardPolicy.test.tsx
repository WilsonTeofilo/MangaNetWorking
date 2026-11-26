import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import {
  availableChapterTypes,
  MANGA_PAGE_LIMITS,
  naturalSort,
  useMangaChapterEditor,
  UseMangaChapterEditorProps,
} from '../useMangaChapterEditor';
import { MangaUploadStep } from '../MangaUploadStep';
import { MangaReviewStep } from '../MangaReviewStep';

const mockAuthState = {
  user: {
    uid: 'user-manga-policy',
    name: 'Mangaká Policy',
    email: 'policy@test.com',
    username: 'policy',
    isCreator: true,
  },
  isAuthenticated: true,
};

vi.mock('../../../../context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

vi.mock('../../../../api/storageApi', () => ({
  storageApi: {
    uploadBatch: vi.fn(),
    uploadFile: vi.fn(),
  },
}));

vi.mock('../../../../api/workApi', () => ({
  workApi: {
    createChapter: vi.fn(),
    updateChapter: vi.fn(),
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

  function HookWrapper() {
    result.current = hook(initialProps);
    return null;
  }

  act(() => {
    root.render(React.createElement(HookWrapper));
  });

  return {
    result,
    unmount: () => {
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  };
}

function renderComponent(element: React.ReactElement) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);

  act(() => {
    root.render(element);
  });

  return {
    container,
    unmount: () => {
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  };
}

describe('MangaWizardPolicy (TASK-MANGA-03)', () => {
  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    if (typeof URL.createObjectURL === 'undefined') {
      URL.createObjectURL = vi.fn((file: Blob | File) => `blob:mock-${(file as File).name || 'file'}`);
    }
    if (typeof URL.revokeObjectURL === 'undefined') {
      URL.revokeObjectURL = vi.fn();
    }
  });

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('T1: availableChapterTypes("ONE_SHOT") retorna somente ["ONESHOT_CHAPTER"]', () => {
    expect(availableChapterTypes('ONE_SHOT')).toEqual(['ONESHOT_CHAPTER']);
  });

  it('T2: availableChapterTypes("SERIALIZED") contém REGULAR, DEBUT, SPECIAL e PROLOGUE', () => {
    const types = availableChapterTypes('SERIALIZED');
    expect(types).toContain('REGULAR');
    expect(types).toContain('DEBUT');
    expect(types).toContain('SPECIAL');
    expect(types).toContain('PROLOGUE');
    expect(types).not.toContain('ONESHOT_CHAPTER');
  });

  it('T3: MANGA_PAGE_LIMITS.DEBUT.max === 70', () => {
    expect(MANGA_PAGE_LIMITS.DEBUT.min).toBe(20);
    expect(MANGA_PAGE_LIMITS.DEBUT.max).toBe(70);
  });

  it('T4: MANGA_PAGE_LIMITS.ONESHOT_CHAPTER.max === 250', () => {
    expect(MANGA_PAGE_LIMITS.ONESHOT_CHAPTER.min).toBe(50);
    expect(MANGA_PAGE_LIMITS.ONESHOT_CHAPTER.max).toBe(250);
  });

  it('T5: naturalSort ordena ["pag_10.jpg", "pag_2.jpg", "pag_1.jpg"] em pag_1, pag_2, pag_10', () => {
    const files = [
      new File(['a'], 'pag_10.jpg', { type: 'image/jpeg' }),
      new File(['b'], 'pag_2.jpg', { type: 'image/jpeg' }),
      new File(['c'], 'pag_1.jpg', { type: 'image/jpeg' }),
    ];
    const sorted = naturalSort(files);
    expect(sorted.map((f) => f.name)).toEqual(['pag_1.jpg', 'pag_2.jpg', 'pag_10.jpg']);

    const props: UseMangaChapterEditorProps = {
      workId: 'work-sort',
      workTitle: 'Obra Sort',
      nextChapterNumber: 1,
    };
    const { result, unmount } = renderHook(useMangaChapterEditor, props);
    act(() => {
      result.current.addPages(files);
    });
    expect(result.current.pages.map((p) => p.file?.name)).toEqual([
      'pag_1.jpg',
      'pag_2.jpg',
      'pag_10.jpg',
    ]);
    unmount();
  });

  it('T6: render MangaUploadStep com chapterType="DEBUT" exibe limite máximo 70 e contador dinâmico', () => {
    const { container, unmount } = renderComponent(
      <MangaUploadStep
        pages={[]}
        dragging={false}
        setDragging={vi.fn()}
        pagesInputRef={{ current: null }}
        addPages={vi.fn()}
        chapterType="DEBUT"
        pageCount={12}
      />
    );

    expect(container.textContent).toContain('Mínimo 20');
    expect(container.textContent).toContain('Máximo 70 páginas por capítulo');
    expect(container.textContent).toContain('12 de 70');
    unmount();
  });

  it('T7: obra ONE_SHOT força ONESHOT_CHAPTER e bloqueia tipos inválidos', () => {
    const props: UseMangaChapterEditorProps = {
      workId: 'work-oneshot',
      workTitle: 'Obra One-Shot',
      nextChapterNumber: 1,
      publicationType: 'ONE_SHOT',
      draft: {
        chapterNumber: 1,
        title: 'Cap 1',
        chapterType: 'REGULAR',
        pages: [],
      },
    };
    const { result, unmount } = renderHook(useMangaChapterEditor, props);

    expect(result.current.chapterType).toBe('ONESHOT_CHAPTER');

    act(() => {
      result.current.setChapterType('REGULAR');
    });
    expect(result.current.chapterType).toBe('ONESHOT_CHAPTER');

    act(() => {
      result.current.setChapterType('DEBUT');
    });
    expect(result.current.chapterType).toBe('ONESHOT_CHAPTER');
    unmount();
  });

  it('T8: MangaReviewStep em ONE_SHOT oculta seletores SERIALIZED e exibe label One-Shot', () => {
    const { container, unmount } = renderComponent(
      <MangaReviewStep
        workTitle="Obra One-Shot"
        nextChapterNumber={1}
        chapterTitle="História Única"
        setChapterTitle={vi.fn()}
        chapterType="ONESHOT_CHAPTER"
        setChapterType={vi.fn()}
        publicationType="ONE_SHOT"
        prologueTaken={false}
        releaseDate=""
        setReleaseDate={vi.fn()}
        pages={[]}
        coverFile={null}
      />
    );

    expect(container.textContent).toContain('One-Shot');
    expect(container.textContent).not.toContain('Capítulo regular');
    expect(container.textContent).not.toContain('Estreia (Debut)');
    expect(container.textContent).not.toContain('Prólogo (capítulo 0)');
    expect(container.textContent).not.toContain('Conteúdo especial');
    unmount();
  });
});
