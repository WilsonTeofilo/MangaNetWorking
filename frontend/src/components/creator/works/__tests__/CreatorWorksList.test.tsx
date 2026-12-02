import React, { act } from 'react';
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { createRoot } from 'react-dom/client';
import { CreatorWorkSummaryDto } from '../../../../api/workApi';
import { CreatorWorksList, CreatorWorksListProps } from '../CreatorWorksList';

function makeWork(overrides: Partial<CreatorWorkSummaryDto> = {}): CreatorWorkSummaryDto {
  return {
    id: 'work-1',
    title: 'Obra Teste',
    slug: 'obra-teste',
    synopsis: 'Sinopse teste',
    genres: ['ACAO'],
    coverUrl: null,
    bannerUrl: null,
    status: 'ongoing',
    format: 'MANGA',
    publicationType: 'SERIALIZED',
    totalChapters: 0,
    totalViews: 0,
    totalLikes: 0,
    totalFavorites: 0,
    ...overrides,
  };
}

function renderList(overrides: Partial<CreatorWorksListProps> = {}) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);

  const defaultWork = makeWork();
  const props: CreatorWorksListProps = {
    works: [defaultWork],
    filteredWorks: [defaultWork],
    loading: false,
    query: '',
    onQueryChange: vi.fn(),
    onOpenCreateForm: vi.fn(),
    onEditWork: vi.fn(),
    onRemoveWork: vi.fn(),
    onManageChapters: vi.fn(),
    onGoToChapters: vi.fn(),
    updatingPublicationTypeId: null,
    onChangePublicationType: vi.fn(),
    ...overrides,
  };

  act(() => {
    root.render(React.createElement(CreatorWorksList, props));
  });

  return {
    container,
    props,
    cleanup: () => {
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  };
}

function findButtonByText(container: HTMLElement, text: string): HTMLButtonElement | undefined {
  return Array.from(container.querySelectorAll('button')).find(
    (btn) => btn.textContent?.trim() === text
  );
}

function findBadgeByText(container: HTMLElement, text: string): HTMLSpanElement | undefined {
  return Array.from(container.querySelectorAll('span')).find(
    (span) => span.textContent?.trim() === text
  );
}

describe('CreatorWorksList — publicationType toggle (TASK-MANGA-05)', () => {
  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  it('T1: exibe badge "SERIADO" e botão "MUDAR P/ ONE-SHOT" habilitado para MANGA SERIALIZED sem capítulos', () => {
    const work = makeWork({ format: 'MANGA', publicationType: 'SERIALIZED', totalChapters: 0 });
    const { container, cleanup } = renderList({ works: [work], filteredWorks: [work] });
    try {
      expect(findBadgeByText(container, 'SERIADO')).toBeDefined();
      const btn = findButtonByText(container, 'MUDAR P/ ONE-SHOT');
      expect(btn).toBeDefined();
      expect(btn?.disabled).toBe(false);
    } finally {
      cleanup();
    }
  });

  it('T2: chama onChangePublicationType(work, "ONE_SHOT") ao clicar em "MUDAR P/ ONE-SHOT"', () => {
    const work = makeWork({ format: 'MANGA', publicationType: 'SERIALIZED', totalChapters: 0 });
    const onChangePublicationType = vi.fn();
    const { container, cleanup } = renderList({
      works: [work],
      filteredWorks: [work],
      onChangePublicationType,
    });
    try {
      const btn = findButtonByText(container, 'MUDAR P/ ONE-SHOT');
      expect(btn).toBeDefined();

      act(() => {
        btn?.click();
      });

      expect(onChangePublicationType).toHaveBeenCalledTimes(1);
      expect(onChangePublicationType).toHaveBeenCalledWith(work, 'ONE_SHOT');
    } finally {
      cleanup();
    }
  });

  it('T3: exibe badge "ONE-SHOT" e botão "MUDAR P/ SERIADO" habilitado para MANGA ONE_SHOT sem capítulos', () => {
    const work = makeWork({ format: 'MANGA', publicationType: 'ONE_SHOT', totalChapters: 0 });
    const { container, cleanup } = renderList({ works: [work], filteredWorks: [work] });
    try {
      expect(findBadgeByText(container, 'ONE-SHOT')).toBeDefined();
      const btn = findButtonByText(container, 'MUDAR P/ SERIADO');
      expect(btn).toBeDefined();
      expect(btn?.disabled).toBe(false);
    } finally {
      cleanup();
    }
  });

  it('T4: desabilita botão com title explicativo quando totalChapters > 0', () => {
    const work = makeWork({ format: 'MANGA', publicationType: 'SERIALIZED', totalChapters: 2 });
    const onChangePublicationType = vi.fn();
    const { container, cleanup } = renderList({
      works: [work],
      filteredWorks: [work],
      onChangePublicationType,
    });
    try {
      const btn = findButtonByText(container, 'MUDAR P/ ONE-SHOT');
      expect(btn).toBeDefined();
      expect(btn?.disabled).toBe(true);
      expect(btn?.getAttribute('title')).toBe('Não é possível alterar após publicar capítulos');

      act(() => {
        btn?.click();
      });
      expect(onChangePublicationType).not.toHaveBeenCalled();
    } finally {
      cleanup();
    }
  });

  it('T5: NÃO exibe controle de alternância SERIALIZED/ONE-SHOT para obra LIGHT_NOVEL', () => {
    const work = makeWork({ format: 'LIGHT_NOVEL', publicationType: 'SERIALIZED', totalChapters: 0 });
    const { container, cleanup } = renderList({ works: [work], filteredWorks: [work] });
    try {
      expect(findBadgeByText(container, 'SERIADO')).toBeUndefined();
      expect(findBadgeByText(container, 'ONE-SHOT')).toBeUndefined();
      expect(findButtonByText(container, 'MUDAR P/ ONE-SHOT')).toBeUndefined();
      expect(findButtonByText(container, 'MUDAR P/ SERIADO')).toBeUndefined();
    } finally {
      cleanup();
    }
  });
});
