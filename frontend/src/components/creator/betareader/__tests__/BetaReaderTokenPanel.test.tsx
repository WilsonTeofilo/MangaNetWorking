import { act } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRoot, Root } from 'react-dom/client';
import { BetaReaderTokenPanel } from '../BetaReaderTokenPanel';
import { betaReaderApi } from '../../../../api/betaReaderApi';
import { ApiError } from '../../../../api/client';

vi.mock('../../../../api/betaReaderApi', () => ({
  betaReaderApi: {
    listTokens: vi.fn(),
    generateToken: vi.fn(),
    revokeToken: vi.fn(),
    readWithToken: vi.fn(),
  },
}));

const mockedApi = vi.mocked(betaReaderApi);

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('BetaReaderTokenPanel', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    vi.clearAllMocks();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  const cleanup = () => {
    act(() => {
      root.unmount();
    });
    container.remove();
  };

  it('lista tokens com badge EXPIRADO, gera novo link e copia para área de transferência', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    mockedApi.listTokens
      .mockResolvedValueOnce([
        {
          tokenId: 'tok-old',
          chapterNumber: 1,
          chapterTitle: 'Prólogo',
          expiresAt: '2026-11-20T10:00:00Z',
          expired: true,
        },
      ])
      .mockResolvedValueOnce([
        {
          tokenId: 'tok-old',
          chapterNumber: 1,
          chapterTitle: 'Prólogo',
          expiresAt: '2026-11-20T10:00:00Z',
          expired: true,
        },
        {
          tokenId: 'tok-new',
          chapterNumber: 2,
          chapterTitle: 'A Jornada',
          expiresAt: '2026-11-27T10:00:00Z',
          expired: false,
        },
      ]);

    mockedApi.generateToken.mockResolvedValue({
      tokenId: 'tok-new',
      chapterNumber: 2,
      readerUrl: '/read-beta/abc-123',
      expiresAt: '2026-11-27T10:00:00Z',
    });

    act(() => {
      root.render(
        <BetaReaderTokenPanel
          workId="work-1"
          chapters={[
            { chapterNumber: 1, title: 'Prólogo' },
            { chapterNumber: 2, title: 'A Jornada' },
          ]}
        />
      );
    });
    await flush();

    expect(container.textContent).toContain('#1 — Prólogo');
    expect(container.textContent).toContain('EXPIRADO');

    const select = container.querySelector('select') as HTMLSelectElement;
    act(() => {
      select.value = '2';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const generateBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('GERAR LINK BETA')
    );
    expect(generateBtn).toBeDefined();

    await act(async () => {
      generateBtn?.click();
      await Promise.resolve();
    });
    await flush();

    expect(mockedApi.generateToken).toHaveBeenCalledWith('work-1', 2);

    const urlInput = container.querySelector(
      'input[aria-label="Link completo do Beta Reader"]'
    ) as HTMLInputElement;
    expect(urlInput).not.toBeNull();
    expect(urlInput.value).toBe(`${window.location.origin}/read-beta/abc-123`);

    const copyBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('COPIAR LINK')
    );
    await act(async () => {
      copyBtn?.click();
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/read-beta/abc-123`);
    expect(container.textContent).toContain('LINK COPIADO');

    cleanup();
  });

  it('exibe erro retornado pela API e revoga token após confirmação inline', async () => {
    mockedApi.listTokens.mockResolvedValue([
      {
        tokenId: 'tok-1',
        chapterNumber: 1,
        chapterTitle: 'Prólogo',
        expiresAt: '2026-11-27T10:00:00Z',
        expired: false,
      },
    ]);
    mockedApi.generateToken.mockRejectedValue(
      new ApiError(422, 'Limite de 10 links ativos por obra atingido.')
    );
    mockedApi.revokeToken.mockResolvedValue(undefined);

    act(() => {
      root.render(
        <BetaReaderTokenPanel
          workId="work-1"
          chapters={[{ chapterNumber: 1, title: 'Prólogo' }]}
        />
      );
    });
    await flush();

    const generateBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('GERAR LINK BETA')
    );
    await act(async () => {
      generateBtn?.click();
      await Promise.resolve();
    });
    await flush();

    const alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Limite de 10 links ativos por obra atingido.');

    const revokeBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('REVOGAR')
    );
    act(() => {
      revokeBtn?.click();
    });

    const confirmBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('CONFIRMAR')
    );
    await act(async () => {
      confirmBtn?.click();
      await Promise.resolve();
    });
    await flush();

    expect(mockedApi.revokeToken).toHaveBeenCalledWith('work-1', 'tok-1');
    expect(container.textContent).toContain('Links emitidos (0)');
    expect(container.querySelector('ul')).toBeNull();

    cleanup();
  });
});
