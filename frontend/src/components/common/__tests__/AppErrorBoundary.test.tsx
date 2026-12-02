import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AppErrorBoundary } from '../AppErrorBoundary';

function ExplodingChild({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('Falha simulada de renderização');
  }
  return <p>Conteúdo saudável</p>;
}

describe('AppErrorBoundary', () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('renderiza fallback acessível quando um filho lança erro e permite recuperação via onResetHome', () => {
    const container = document.createElement('div');
    const root = createRoot(container);
    const onResetHome = vi.fn();

    act(() => {
      root.render(
        <AppErrorBoundary onResetHome={onResetHome}>
          <ExplodingChild shouldThrow={true} />
        </AppErrorBoundary>
      );
    });

    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    expect(container.textContent).toContain('ALGO SAIU DO RUMO NA PÁGINA');
    expect(container.textContent).toContain('VOLTAR AO INÍCIO');
    expect(container.textContent).toContain('RECARREGAR PÁGINA');

    const backButton = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('VOLTAR AO INÍCIO')
    );
    expect(backButton).toBeDefined();

    act(() => {
      root.render(
        <AppErrorBoundary onResetHome={onResetHome}>
          <ExplodingChild shouldThrow={false} />
        </AppErrorBoundary>
      );
      backButton?.click();
    });

    expect(onResetHome).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('Conteúdo saudável');

    act(() => {
      root.unmount();
    });
  });
});
