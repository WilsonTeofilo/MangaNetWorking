import { act } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { CatalogHeaderSection } from '../CatalogHeaderSection';
import { DEFAULT_CATALOG_FILTERS } from '../../../utils/catalogFilters';

function findButton(container: HTMLElement, label: string): HTMLButtonElement | undefined {
  return Array.from(container.querySelectorAll('button')).find(
    (btn) => btn.textContent?.trim() === label
  );
}

describe('CatalogHeaderSection', () => {
  it('renderiza botões TODOS, SÉRIES e ONE-SHOTS com aria-pressed e chama onApply ao clicar', () => {
    const onApply = vi.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        <CatalogHeaderSection
          filters={{ ...DEFAULT_CATALOG_FILTERS, tipoPublicacao: 'all' }}
          data={null}
          onApply={onApply}
        />
      );
    });

    const btnTodos = findButton(container, 'TODOS');
    const btnSeries = findButton(container, 'SÉRIES');
    const btnOneShots = findButton(container, 'ONE-SHOTS');

    expect(btnTodos?.getAttribute('aria-pressed')).toBe('true');
    expect(btnSeries?.getAttribute('aria-pressed')).toBe('false');
    expect(btnOneShots?.getAttribute('aria-pressed')).toBe('false');

    act(() => {
      btnOneShots?.click();
    });
    expect(onApply).toHaveBeenCalledWith({ tipoPublicacao: 'ONE_SHOT', page: 0 });

    act(() => {
      btnSeries?.click();
    });
    expect(onApply).toHaveBeenCalledWith({ tipoPublicacao: 'SERIALIZED', page: 0 });

    act(() => {
      btnTodos?.click();
    });
    expect(onApply).toHaveBeenCalledWith({ tipoPublicacao: 'all', page: 0 });

    act(() => {
      root.unmount();
    });
    container.remove();
  });
});
