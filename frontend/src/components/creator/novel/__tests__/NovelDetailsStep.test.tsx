import React, { act } from 'react';
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { createRoot } from 'react-dom/client';
import { NovelDetailsStep } from '../NovelDetailsStep';

describe('NovelDetailsStep (TASK-LN-04B)', () => {
  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  it('mostra aviso claro ao tentar escolher PROLOGUE quando capítulo 0 já existe na obra', () => {
    const setChapterType = vi.fn();
    const markDirty = vi.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    const baseProps = {
      chapterType: 'REGULAR' as const,
      setChapterType,
      chapterTitle: 'Capítulo 3',
      setChapterTitle: vi.fn(),
      releaseDate: '',
      setReleaseDate: vi.fn(),
      volumes: [],
      selectedVolumeId: '',
      setSelectedVolumeId: vi.fn(),
      coverPreview: null,
      coverInputRef: { current: null },
      onCoverFileSelected: vi.fn(),
      onOpenCrop: vi.fn(),
      onRemoveCover: vi.fn(),
      titleError: null,
      typeError: null,
      prologueTaken: true,
      editingNumber: null,
      nextChapterNumber: 3,
      markDirty,
    };

    act(() => {
      root.render(React.createElement(NovelDetailsStep, baseProps));
    });

    const prologueBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Prólogo')
    );
    expect(prologueBtn).toBeDefined();
    expect(prologueBtn?.textContent).toContain('Capítulo 0 já existe na obra');

    act(() => {
      prologueBtn?.click();
    });

    expect(setChapterType).toHaveBeenCalledWith('PROLOGUE');

    act(() => {
      root.render(
        React.createElement(NovelDetailsStep, {
          ...baseProps,
          chapterType: 'PROLOGUE',
        })
      );
    });

    const alert = container.querySelector('[role="alert"]');
    expect(alert).not.toBeNull();
    expect(alert?.textContent).toMatch(/capítulo 0/i);

    act(() => {
      root.unmount();
    });
    container.remove();
  });
});
