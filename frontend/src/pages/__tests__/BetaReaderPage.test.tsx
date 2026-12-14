import { act } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRoot, Root } from 'react-dom/client';
import { BetaReaderPage } from '../BetaReaderPage';
import { betaReaderApi } from '../../api/betaReaderApi';
import { ApiError } from '../../api/client';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { uid: 'guest' }, isAuthenticated: false }),
}));

vi.mock('../../api/betaReaderApi', () => ({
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

describe('BetaReaderPage', () => {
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

  it('200 PROSE: exibe selo LEITURA BETA PRIVADA, prosa e barra de configurações sem curtida/comentário/VIP', async () => {
    mockedApi.readWithToken.mockResolvedValue({
      locked: false,
      chapterId: 'ch-1',
      workTitle: 'Crônicas Beta',
      chapterNumber: 3,
      chapterTitle: 'O Despertar',
      pagesJson: null,
      format: 'PROSE',
      content: 'Texto de fallback.',
      blocksJson: JSON.stringify({
        version: 1,
        blocks: [
          { type: 'text', content: { text: 'Parágrafo beta exclusivo.' } },
          { type: 'system_box', content: { title: 'STATUS', text: 'Nível 5' } },
        ],
      }),
      authorNoteTop: 'Me digam se o ritmo está bom.',
      authorNoteBottom: 'Obrigado pela revisão!',
      likes: 10,
      authorHandle: 'autor',
      supportEnabled: true,
    });

    const onBackToHome = vi.fn();
    act(() => {
      root.render(<BetaReaderPage token="valid-token-123" onBackToHome={onBackToHome} />);
    });
    await flush();

    expect(mockedApi.readWithToken).toHaveBeenCalledWith('valid-token-123');
    expect(container.textContent).toContain('LEITURA BETA PRIVADA');
    expect(container.textContent).toContain('Crônicas Beta');
    expect(container.textContent).toContain('Cap. #3 — O Despertar');
    expect(container.textContent).toContain('Parágrafo beta exclusivo.');
    expect(container.textContent).toContain('STATUS');
    expect(container.textContent).toContain('Me digam se o ritmo está bom.');
    expect(container.textContent).toContain('Obrigado pela revisão!');

    // Controles de leitura presentes, sem curtida/comentário/doação/próximo capítulo
    expect(container.querySelector('button[aria-label="Configuração de leitura"]')).not.toBeNull();
    expect(container.textContent).not.toContain('PRÓXIMO CAP.');
    expect(container.textContent).not.toContain('Curtir');
    expect(container.textContent).not.toContain('Comentários');
    expect(container.textContent).not.toContain('Apoiar');

    const backBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Voltar ao início')
    );
    act(() => {
      backBtn?.click();
    });
    expect(onBackToHome).toHaveBeenCalledTimes(1);

    cleanup();
  });

  it('200 IMAGE_PAGES: renderiza páginas seguras e filtra URLs maliciosas', async () => {
    mockedApi.readWithToken.mockResolvedValue({
      locked: false,
      chapterId: 'ch-2',
      workTitle: 'Mangá Beta',
      chapterNumber: 1,
      chapterTitle: 'Piloto',
      pagesJson: JSON.stringify([
        '/api/storage/page-1.webp',
        'javascript:alert(1)',
        'https://cdn.example.com/page-2.webp',
      ]),
      format: 'IMAGE_PAGES',
      likes: 0,
      authorHandle: 'autor',
    });

    act(() => {
      root.render(<BetaReaderPage token="manga-token" onBackToHome={vi.fn()} />);
    });
    await flush();

    const imgs = Array.from(container.querySelectorAll('img'));
    expect(imgs).toHaveLength(2);
    expect(imgs[0].getAttribute('src')).toBe('/api/storage/page-1.webp');
    expect(imgs[1].getAttribute('src')).toBe('https://cdn.example.com/page-2.webp');

    cleanup();
  });

  it('404: exibe mensagem de link inválido ou revogado', async () => {
    mockedApi.readWithToken.mockRejectedValue(new ApiError(404, 'Not found'));

    act(() => {
      root.render(<BetaReaderPage token="missing-token" onBackToHome={vi.fn()} />);
    });
    await flush();

    const alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Link de leitura beta inválido ou revogado.');

    cleanup();
  });

  it('410: exibe mensagem de link expirado (48h)', async () => {
    mockedApi.readWithToken.mockRejectedValue(new ApiError(410, 'Gone'));

    act(() => {
      root.render(<BetaReaderPage token="expired-token" onBackToHome={vi.fn()} />);
    });
    await flush();

    const alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain(
      'Este link de Beta Reader expirou (prazo de 48h). Solicite um novo link ao autor.'
    );

    cleanup();
  });
});
