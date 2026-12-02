import React, { act } from 'react';
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { createRoot, Root } from 'react-dom/client';
import { CreatorPublishedChaptersList, PublishedChapterRow } from '../CreatorPublishedChaptersList';
import { ChapterVisibilitySelector } from '../ChapterVisibilitySelector';

describe('ChapterVisibility (TASK-LN-06)', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
      true;
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root.unmount();
      });
    }
    if (container) {
      container.remove();
    }
  });

  function mount(element: React.ReactElement) {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root.render(element);
    });
  }

  describe('CreatorPublishedChaptersList', () => {
    const baseChapter: PublishedChapterRow = {
      id: 'chap-1',
      chapterNumber: 1,
      title: 'O Começo',
      visibility: 'PUBLISHED',
    };

    const baseProps = {
      workFormat: 'LIGHT_NOVEL' as const,
      chapters: [baseChapter],
      chaptersLoading: false,
      volumes: [],
      movingChapterId: null,
      loadingChapterNumber: null,
      onMoveChapterVolume: vi.fn(),
      onEditChapter: vi.fn(),
      onDeleteChapter: vi.fn(),
      onToggleVisibility: vi.fn(),
      togglingVisibilityId: null,
    };

    it('renderiza badge PRIVADO (BETA) e botão TORNAR PÚBLICO para capítulo PRIVATE', () => {
      const privateChapter: PublishedChapterRow = {
        ...baseChapter,
        visibility: 'PRIVATE',
      };

      mount(
        <CreatorPublishedChaptersList
          {...baseProps}
          chapters={[privateChapter]}
        />
      );

      expect(container.textContent).toContain('PRIVADO (BETA)');
      const toggleBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('TORNAR PÚBLICO')
      );
      expect(toggleBtn).toBeDefined();
      const privarBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('PRIVAR')
      );
      expect(privarBtn).toBeUndefined();
    });

    it('renderiza botão PRIVAR (sem badge PRIVADO (BETA)) para capítulo PUBLISHED', () => {
      mount(<CreatorPublishedChaptersList {...baseProps} />);

      expect(container.textContent).not.toContain('PRIVADO (BETA)');
      const privarBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('PRIVAR')
      );
      expect(privarBtn).toBeDefined();
    });

    it('chama onToggleVisibility(chapter) ao clicar em TORNAR PÚBLICO ou PRIVAR', () => {
      const onToggleVisibility = vi.fn();
      const privateChapter: PublishedChapterRow = {
        ...baseChapter,
        id: 'chap-priv',
        chapterNumber: 1,
        visibility: 'PRIVATE',
      };
      const publicChapter: PublishedChapterRow = {
        ...baseChapter,
        id: 'chap-pub',
        chapterNumber: 2,
        visibility: 'PUBLISHED',
      };

      mount(
        <CreatorPublishedChaptersList
          {...baseProps}
          chapters={[privateChapter, publicChapter]}
          onToggleVisibility={onToggleVisibility}
        />
      );

      const tornarPublicoBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('TORNAR PÚBLICO')
      );
      const privarBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('PRIVAR')
      );

      act(() => {
        tornarPublicoBtn?.click();
      });
      expect(onToggleVisibility).toHaveBeenCalledWith(privateChapter);

      act(() => {
        privarBtn?.click();
      });
      expect(onToggleVisibility).toHaveBeenCalledWith(publicChapter);
    });

    it('exibe AGUARDE... e desabilita o botão quando togglingVisibilityId === chapter.id', () => {
      mount(
        <CreatorPublishedChaptersList
          {...baseProps}
          togglingVisibilityId={baseChapter.id}
        />
      );

      const aguardeBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('AGUARDE...')
      );
      expect(aguardeBtn).toBeDefined();
      expect(aguardeBtn?.disabled).toBe(true);
    });
  });

  describe('ChapterVisibilitySelector', () => {
    it('renderiza opções Público e Privado (Beta Reader)', () => {
      mount(
        <ChapterVisibilitySelector value="PUBLISHED" onChange={vi.fn()} />
      );

      expect(container.textContent).toContain('Público');
      expect(container.textContent).toContain('Privado (Beta Reader)');
      const radios = container.querySelectorAll<HTMLInputElement>('input[type="radio"]');
      expect(radios).toHaveLength(2);
    });

    it("chama onChange('PRIVATE') ao selecionar Privado (Beta Reader)", () => {
      const onChange = vi.fn();
      mount(
        <ChapterVisibilitySelector value="PUBLISHED" onChange={onChange} />
      );

      const privateRadio = container.querySelector<HTMLInputElement>(
        'input[type="radio"][value="PRIVATE"]'
      );
      expect(privateRadio).not.toBeNull();

      act(() => {
        privateRadio?.click();
      });

      expect(onChange).toHaveBeenCalledWith('PRIVATE');
    });

    it('exibe aviso de trava flexibilizada quando value === PRIVATE e showProseRelaxedNotice=true, e oculta quando PUBLISHED', () => {
      mount(
        <ChapterVisibilitySelector
          value="PRIVATE"
          onChange={vi.fn()}
          showProseRelaxedNotice={true}
        />
      );

      const note = container.querySelector('[role="note"]');
      expect(note).not.toBeNull();
      expect(note?.textContent).toMatch(/trava de mínimo de caracteres fica\s+flexibilizada/i);

      act(() => {
        root.render(
          <ChapterVisibilitySelector
            value="PUBLISHED"
            onChange={vi.fn()}
            showProseRelaxedNotice={true}
          />
        );
      });

      expect(container.querySelector('[role="note"]')).toBeNull();
    });
  });
});
