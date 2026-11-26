import React, { act } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRoot, Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { ProseInlineRenderer, countWords } from '../ProseInlineRenderer';
import { ReaderProseSettingsBar } from '../ReaderProseSettingsBar';
import { ProseImageLightbox } from '../ProseImageLightbox';
import { ProseReaderView } from '../ProseReaderView';
import { DEFAULT_PROSE_SETTINGS, ProseBlock } from '../readerTypes';

describe('TASK-LN-07: Temas de leitura, Lightbox e Cabeçalho de ritmo', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    window.localStorage.clear();
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    container.remove();
    document.body.innerHTML = '';
  });

  function mount(node: React.ReactElement) {
    root = createRoot(container);
    act(() => {
      root!.render(node);
    });
  }

  it('T1: countWords com 3 parágrafos de 10 palavras cada retorna 30', () => {
    const tenWords = 'um dois tres quatro cinco seis sete oito nove dez';
    const blocks = [
      { type: 'paragraph', text: tenWords },
      { type: 'paragraph', text: tenWords },
      { type: 'paragraph', text: tenWords },
    ];
    expect(countWords(blocks)).toBe(30);
  });

  it("T2: countWords ignora blocos type='image' e type='separator'", () => {
    const blocks = [
      { type: 'paragraph', text: 'Cinco palavras exatamente aqui agora' },
      { type: 'image', text: 'texto ignorado' },
      { type: 'illustration', text: 'texto ignorado' },
      { type: 'separator', text: '***' },
      { type: 'text', content: { text: 'Mais tres palavras' } },
    ];
    expect(countWords(blocks)).toBe(8);
  });

  it("T3: ReaderProseSettingsBar com theme='sepia' marca botão Sépia com aria-pressed='true' e persiste mn:prose-theme", () => {
    const onUpdate = vi.fn();
    mount(
      <ReaderProseSettingsBar
        settings={{ ...DEFAULT_PROSE_SETTINGS, theme: 'sepia' }}
        onUpdate={onUpdate}
      />
    );

    const toggle = container.querySelector('button[aria-label="Configuração de leitura"]') as HTMLButtonElement;
    expect(toggle).toBeTruthy();

    act(() => {
      toggle.click();
    });

    const buttons = Array.from(container.querySelectorAll('button'));
    const sepiaBtn = buttons.find((b) => b.textContent?.includes('Sépia'));
    const amoledBtn = buttons.find((b) => b.textContent?.includes('AMOLED'));

    expect(sepiaBtn?.getAttribute('aria-pressed')).toBe('true');
    expect(amoledBtn?.getAttribute('aria-pressed')).toBe('false');

    act(() => {
      amoledBtn?.click();
    });

    expect(onUpdate).toHaveBeenCalledWith({ theme: 'amoled' });
    expect(window.localStorage.getItem('mn:prose-theme')).toBe('amoled');
  });

  it('T4: ProseImageLightbox exibe imagem e legenda e dispara onClose ao clicar no backdrop', () => {
    const onClose = vi.fn();
    mount(
      <ProseImageLightbox
        src="/api/storage/ilustra-01.png"
        alt="Batalha na ponte"
        onClose={onClose}
      />
    );

    const dialog = document.body.querySelector('[data-prose-lightbox="true"]') as HTMLElement;
    const img = document.body.querySelector('img[src="/api/storage/ilustra-01.png"]') as HTMLImageElement;
    expect(dialog).toBeTruthy();
    expect(img).toBeTruthy();
    expect(img.getAttribute('alt')).toBe('Batalha na ponte');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(document.body.textContent).toContain('Batalha na ponte');

    act(() => {
      img.click();
    });
    expect(onClose).not.toHaveBeenCalled();

    act(() => {
      dialog.click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('T5: ESC key em ProseImageLightbox dispara onClose', () => {
    const onClose = vi.fn();
    mount(
      <ProseImageLightbox
        src="/api/storage/ilustra-02.png"
        alt="Castelo flutuante"
        onClose={onClose}
      />
    );

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('T6: ProseReaderView com blocks de 50 palavras exibe "50 palavras · ~1 min" e aplica variáveis do tema', () => {
    const words50 = Array.from({ length: 50 }, (_, i) => `palavra${i + 1}`).join(' ');
    const blocks: ProseBlock[] = [{ type: 'text', content: { text: words50 } }];

    const html = renderToString(
      <ProseReaderView
        chapterId="c1"
        chapterNumber={1}
        totalChapters={1}
        proseBlocks={blocks}
        proseContent={null}
        proseSettings={{ ...DEFAULT_PROSE_SETTINGS, theme: 'amoled' }}
        chapterFinished={false}
        chapterLiked={false}
        chapterLikes={0}
        likePending={false}
        likeNotice={null}
        supportEnabled={false}
        membershipPriceBrl={null}
        authorId="a1"
        authorName="Autor"
        workId="w1"
        workTitle="Obra"
        onNavigateChapter={() => {}}
        onBack={() => {}}
        onReplay={() => {}}
        onToggleLike={() => {}}
        onOpenDonate={() => {}}
      />
    );

    expect(html).toContain('50 palavras · ~1 min');
    expect(html).toContain('data-prose-theme="amoled"');
    expect(html).toContain('--prose-bg:#000000');
  });

  it('Extra: ProseInlineRenderer com bloco type="image" dispara onImageClick ao clicar', () => {
    const onImageClick = vi.fn();
    mount(
      <ProseInlineRenderer
        block={{
          type: 'image',
          src: '/api/storage/cena.webp',
          altText: 'Cena épica',
        }}
        onImageClick={onImageClick}
      />
    );

    const btn = container.querySelector('button') as HTMLButtonElement;
    expect(btn).toBeTruthy();

    act(() => {
      btn.click();
    });

    expect(onImageClick).toHaveBeenCalledWith('/api/storage/cena.webp', 'Cena épica');
  });
});
