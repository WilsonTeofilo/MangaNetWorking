// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, vi } from 'vitest';
import { AwardsPage } from '../AwardsPage';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

describe('AwardsPage (Premiação Semestral)', () => {
  it('renderiza as categorias TOP 3 MANGÁS e TOP 3 LIGHT NOVELS e critérios anti-fraude', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    const onExploreCatalog = vi.fn();
    const onPublishWork = vi.fn();
    const onBackToFeed = vi.fn();

    act(() => {
      root.render(
        <AwardsPage
          onExploreCatalog={onExploreCatalog}
          onPublishWork={onPublishWork}
          onBackToFeed={onBackToFeed}
        />
      );
    });

    expect(container.textContent).toContain('PREMIAÇÃO SEMESTRAL MANGANETWORKING');
    expect(container.textContent).toContain('TOP 3 MANGÁS');
    expect(container.textContent).toContain('TOP 3 LIGHT NOVELS');
    expect(container.textContent).toContain('auditoria humana');

    const publishBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('PUBLICAR MINHA OBRA')
    );
    act(() => {
      publishBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onPublishWork).toHaveBeenCalledTimes(1);

    act(() => {
      root.unmount();
    });
    container.remove();
  });
});
