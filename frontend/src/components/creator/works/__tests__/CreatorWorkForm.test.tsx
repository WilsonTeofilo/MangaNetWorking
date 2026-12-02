import React, { act } from 'react';
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { createRoot } from 'react-dom/client';
import { CreatorWorkForm, CreatorWorkFormProps } from '../CreatorWorkForm';

function renderForm(overrides: Partial<CreatorWorkFormProps> = {}) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);

  const props: CreatorWorkFormProps = {
    editingId: null,
    title: 'Minha Obra',
    onTitleChange: vi.fn(),
    synopsis: 'A'.repeat(120),
    onSynopsisChange: vi.fn(),
    genres: ['ACAO'],
    onToggleGenre: vi.fn(),
    format: 'MANGA',
    onFormatChange: vi.fn(),
    publicationType: 'SERIALIZED',
    onPublicationTypeChange: vi.fn(),
    status: 'ongoing',
    onStatusChange: vi.fn(),
    cover: null,
    banner: null,
    declared: false,
    onDeclaredChange: vi.fn(),
    saving: false,
    error: null,
    message: null,
    createdWorkId: null,
    onNavigateToChapters: vi.fn(),
    onSubmit: vi.fn(),
    onCancelEdit: vi.fn(),
    onClose: vi.fn(),
    onSelectCropFile: vi.fn(),
    onAdjustCrop: vi.fn(),
    ...overrides,
  };

  act(() => {
    root.render(React.createElement(CreatorWorkForm, props));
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

describe('CreatorWorkForm — publicationType selector (TASK-MANGA-04)', () => {
  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  it('T1: exibe botões "SERIADO" e "ONE-SHOT" quando format="MANGA"', () => {
    const { container, cleanup } = renderForm({ format: 'MANGA' });
    try {
      expect(container.textContent).toContain('TIPO DE PUBLICAÇÃO');
      expect(findButtonByText(container, 'SERIADO')).toBeDefined();
      expect(findButtonByText(container, 'ONE-SHOT')).toBeDefined();
    } finally {
      cleanup();
    }
  });

  it('T2: NÃO exibe seletor de publicationType quando format="LIGHT_NOVEL"', () => {
    const { container, cleanup } = renderForm({ format: 'LIGHT_NOVEL' });
    try {
      expect(container.textContent).not.toContain('TIPO DE PUBLICAÇÃO');
      expect(findButtonByText(container, 'SERIADO')).toBeUndefined();
      expect(findButtonByText(container, 'ONE-SHOT')).toBeUndefined();
    } finally {
      cleanup();
    }
  });

  it('T3: chama onPublicationTypeChange("ONE_SHOT") ao clicar em "ONE-SHOT"', () => {
    const onPublicationTypeChange = vi.fn();
    const { container, cleanup } = renderForm({
      format: 'MANGA',
      publicationType: 'SERIALIZED',
      onPublicationTypeChange,
    });
    try {
      const oneShotBtn = findButtonByText(container, 'ONE-SHOT');
      expect(oneShotBtn).toBeDefined();

      act(() => {
        oneShotBtn?.click();
      });

      expect(onPublicationTypeChange).toHaveBeenCalledTimes(1);
      expect(onPublicationTypeChange).toHaveBeenCalledWith('ONE_SHOT');
    } finally {
      cleanup();
    }
  });

  it('T4: botão ONE-SHOT tem aria-pressed="true" quando publicationType="ONE_SHOT"', () => {
    const { container, cleanup } = renderForm({
      format: 'MANGA',
      publicationType: 'ONE_SHOT',
    });
    try {
      const seriadoBtn = findButtonByText(container, 'SERIADO');
      const oneShotBtn = findButtonByText(container, 'ONE-SHOT');

      expect(oneShotBtn?.getAttribute('aria-pressed')).toBe('true');
      expect(seriadoBtn?.getAttribute('aria-pressed')).toBe('false');
    } finally {
      cleanup();
    }
  });

  it('T5: exibe seletor desabilitado com tooltip quando editingId !== null', () => {
    const onPublicationTypeChange = vi.fn();
    const { container, cleanup } = renderForm({
      editingId: 'work-123',
      format: 'MANGA',
      publicationType: 'SERIALIZED',
      onPublicationTypeChange,
    });
    try {
      const seriadoBtn = findButtonByText(container, 'SERIADO');
      const oneShotBtn = findButtonByText(container, 'ONE-SHOT');

      expect(seriadoBtn).toBeDefined();
      expect(oneShotBtn).toBeDefined();
      expect(seriadoBtn?.disabled).toBe(true);
      expect(oneShotBtn?.disabled).toBe(true);
      expect(oneShotBtn?.getAttribute('title')).toBe('Altere via painel da obra após salvar');

      act(() => {
        oneShotBtn?.click();
      });
      expect(onPublicationTypeChange).not.toHaveBeenCalled();
    } finally {
      cleanup();
    }
  });
});
