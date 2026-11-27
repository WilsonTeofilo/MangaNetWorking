// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MangaReaderView } from '../MangaReaderView';

// Necessário para React 19 + act em jsdom
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const BASE_PAGES = [
  'https://cdn.example.com/page-1.jpg',
  'https://cdn.example.com/page-2.jpg',
  'https://cdn.example.com/page-3.jpg',
];

function createBaseProps(overrides: Partial<React.ComponentProps<typeof MangaReaderView>> = {}) {
  return {
    readingMode: 'paginated' as const,
    pages: BASE_PAGES,
    currentPage: 2,
    totalPages: 3,
    chapterNumber: 1,
    totalChapters: 5,
    workTitle: 'Obra Teste',
    chapterFinished: false,
    chapterLiked: false,
    chapterLikes: 10,
    likePending: false,
    likeNotice: null,
    supportEnabled: false,
    membershipPriceBrl: null,
    authorId: 'author-1',
    authorName: 'Autor Teste',
    workId: 'work-1',
    adOpen: false,
    firstPageRef: { current: null },
    onPageChange: vi.fn(),
    onFinishChapter: vi.fn(),
    onNavigateChapter: vi.fn(),
    onBack: vi.fn(),
    onReplay: vi.fn(),
    onToggleLike: vi.fn(),
    onOpenDonate: vi.fn(),
    ...overrides,
  };
}

describe('MangaReaderView', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    window.localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it('1. usa RTL e fit-height por padrão no modo paginado e remove max-h-[85vh]', () => {
    const props = createBaseProps({ currentPage: 1 });
    act(() => {
      root.render(<MangaReaderView {...props} />);
    });

    const rtlBtn = container.querySelector('button[aria-pressed="true"]');
    expect(rtlBtn?.textContent?.trim()).toBe('RTL');

    const fitHeightBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'ALTURA'
    );
    expect(fitHeightBtn?.getAttribute('aria-pressed')).toBe('true');

    const img = container.querySelector('img');
    expect(img).not.toBeNull();
    expect(img?.className).toContain('max-h-[calc(100vh-220px)]');
    expect(img?.className).not.toContain('max-h-[85vh]');
  });

  it('2. tap zones laterais respeitam RTL e alternam ao mudar para LTR', () => {
    const onPageChange = vi.fn();
    const props = createBaseProps({ currentPage: 2, onPageChange });
    act(() => {
      root.render(<MangaReaderView {...props} />);
    });

    // Em RTL: esquerda avança, direita volta
    const leftTapRtl = container.querySelector('button[aria-label="Próxima página"]');
    const rightTapRtl = container.querySelector('button[aria-label="Página anterior"]');
    expect(leftTapRtl).not.toBeNull();
    expect(rightTapRtl).not.toBeNull();

    act(() => {
      leftTapRtl?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onPageChange).toHaveBeenCalledWith(3);

    act(() => {
      rightTapRtl?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onPageChange).toHaveBeenCalledWith(1);

    // Alterna para LTR
    const ltrBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'LTR'
    );
    act(() => {
      ltrBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(window.localStorage.getItem('mn:manga-direction')).toBe('ltr');

    onPageChange.mockClear();
    const tapButtons = Array.from(container.querySelectorAll('button')).filter(
      (b) =>
        b.getAttribute('aria-label') === 'Página anterior' ||
        b.getAttribute('aria-label') === 'Próxima página'
    );
    // Em LTR: primeiro botão (esquerda) é "Página anterior", segundo (direita) é "Próxima página"
    expect(tapButtons[0]?.getAttribute('aria-label')).toBe('Página anterior');
    expect(tapButtons[1]?.getAttribute('aria-label')).toBe('Próxima página');

    act(() => {
      tapButtons[0]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onPageChange).toHaveBeenCalledWith(1);

    act(() => {
      tapButtons[1]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  it('3. atalhos de teclado ArrowLeft e ArrowRight respeitam RTL vs LTR', () => {
    const onPageChange = vi.fn();
    const props = createBaseProps({ currentPage: 2, onPageChange });
    act(() => {
      root.render(<MangaReaderView {...props} />);
    });

    // RTL: ArrowLeft avança (2 -> 3), ArrowRight volta (2 -> 1)
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    });
    expect(onPageChange).toHaveBeenCalledWith(3);

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    });
    expect(onPageChange).toHaveBeenCalledWith(1);

    // Muda para LTR
    const ltrBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'LTR'
    );
    act(() => {
      ltrBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    onPageChange.mockClear();

    // LTR: ArrowRight avança (2 -> 3), ArrowLeft volta (2 -> 1)
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    });
    expect(onPageChange).toHaveBeenCalledWith(3);

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    });
    expect(onPageChange).toHaveBeenCalledWith(1);
  });

  it('4. alternância de fitMode aplica classes corretas e persiste em mn:manga-fit', () => {
    const props = createBaseProps({ currentPage: 1 });
    act(() => {
      root.render(<MangaReaderView {...props} />);
    });

    const widthBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'LARGURA'
    );
    act(() => {
      widthBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(window.localStorage.getItem('mn:manga-fit')).toBe('fit-width');
    let img = container.querySelector('img');
    expect(img?.className).toContain('w-full h-auto object-contain');

    const originalBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'ORIGINAL'
    );
    act(() => {
      originalBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(window.localStorage.getItem('mn:manga-fit')).toBe('original');
    img = container.querySelector('img');
    expect(img?.className).toContain('max-w-none w-auto h-auto');
    expect(img?.parentElement?.className).toContain('overflow-auto');
    expect(img?.parentElement?.className).toContain('max-h-[calc(100vh-220px)]');
  });

  it('5. preload cria Image com a URL da próxima página (currentPage + 1)', () => {
    const createdSrcs: string[] = [];
    const OriginalImage = globalThis.Image;
    class MockImage {
      private _src = '';
      set src(value: string) {
        this._src = value;
        createdSrcs.push(value);
      }
      get src() {
        return this._src;
      }
    }
    vi.stubGlobal('Image', MockImage);

    try {
      const props = createBaseProps({ currentPage: 1 });
      act(() => {
        root.render(<MangaReaderView {...props} />);
      });
      expect(createdSrcs).toContain(BASE_PAGES[1]);
    } finally {
      vi.stubGlobal('Image', OriginalImage);
    }
  });

  it('6. modo vertical não dispara onFinishChapter prematuramente quando currentPage === 1 e dispara no fim', () => {
    const callbacks: IntersectionObserverCallback[] = [];
    class MockIntersectionObserver {
      constructor(cb: IntersectionObserverCallback) {
        callbacks.push(cb);
      }
      observe() {}
      disconnect() {}
      unobserve() {}
      takeRecords() {
        return [];
      }
    }
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);

    const onFinishChapter = vi.fn();
    const propsPage1 = createBaseProps({
      readingMode: 'vertical',
      currentPage: 1,
      onFinishChapter,
    });

    act(() => {
      root.render(<MangaReaderView {...propsPage1} />);
    });

    // O último observer registrado é o do sentinelRef
    const sentinelCbInitial = callbacks[callbacks.length - 1];
    act(() => {
      sentinelCbInitial(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver
      );
    });
    expect(onFinishChapter).not.toHaveBeenCalled();

    // Avança para penúltima página (pages.length - 1 = 2)
    const propsNearEnd = createBaseProps({
      readingMode: 'vertical',
      currentPage: 2,
      onFinishChapter,
    });
    act(() => {
      root.render(<MangaReaderView {...propsNearEnd} />);
    });

    const sentinelCbEnd = callbacks[callbacks.length - 1];
    act(() => {
      sentinelCbEnd(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver
      );
    });
    expect(onFinishChapter).toHaveBeenCalledTimes(1);
  });

  it('7. toggle 1 PÁG / 2 PÁGS alterna e persiste em mn:manga-spread', () => {
    const props = createBaseProps({ currentPage: 1 });
    act(() => {
      root.render(<MangaReaderView {...props} />);
    });

    const singleBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === '1 PÁG'
    );
    const doubleBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === '2 PÁGS'
    );
    expect(singleBtn?.getAttribute('aria-pressed')).toBe('true');
    expect(doubleBtn?.getAttribute('aria-pressed')).toBe('false');

    act(() => {
      doubleBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(window.localStorage.getItem('mn:manga-spread')).toBe('double');
    expect(doubleBtn?.getAttribute('aria-pressed')).toBe('true');
  });

  it('8. em 2 PÁGS + RTL renderiza [página 2 (esq), página 1 (dir)]', () => {
    window.localStorage.setItem('mn:manga-spread', 'double');
    const props = createBaseProps({ currentPage: 1 });
    act(() => {
      root.render(<MangaReaderView {...props} />);
    });

    const imgs = Array.from(container.querySelectorAll('img'));
    expect(imgs).toHaveLength(2);
    expect(imgs[0]?.getAttribute('src')).toBe(BASE_PAGES[1]);
    expect(imgs[1]?.getAttribute('src')).toBe(BASE_PAGES[0]);
    expect(container.textContent).toContain('1–2 DE 3');
  });

  it('9. em 2 PÁGS + LTR renderiza [página 1 (esq), página 2 (dir)]', () => {
    window.localStorage.setItem('mn:manga-spread', 'double');
    window.localStorage.setItem('mn:manga-direction', 'ltr');
    const props = createBaseProps({ currentPage: 1 });
    act(() => {
      root.render(<MangaReaderView {...props} />);
    });

    const imgs = Array.from(container.querySelectorAll('img'));
    expect(imgs).toHaveLength(2);
    expect(imgs[0]?.getAttribute('src')).toBe(BASE_PAGES[0]);
    expect(imgs[1]?.getAttribute('src')).toBe(BASE_PAGES[1]);
  });

  it('10. avançar em 2 PÁGS pula de 1 para 3 e finaliza no último par', () => {
    window.localStorage.setItem('mn:manga-spread', 'double');
    const onPageChange = vi.fn();
    const onFinishChapter = vi.fn();

    const props1 = createBaseProps({
      pages: [...BASE_PAGES, 'https://cdn.example.com/page-4.jpg'],
      currentPage: 1,
      totalPages: 4,
      onPageChange,
      onFinishChapter,
    });
    act(() => {
      root.render(<MangaReaderView {...props1} />);
    });

    const nextBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('PRÓXIMA')
    );
    act(() => {
      nextBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onPageChange).toHaveBeenCalledWith(3);

    const propsLastPair = createBaseProps({
      pages: [...BASE_PAGES, 'https://cdn.example.com/page-4.jpg'],
      currentPage: 3,
      totalPages: 4,
      onPageChange,
      onFinishChapter,
    });
    act(() => {
      root.render(<MangaReaderView {...propsLastPair} />);
    });

    const finishBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('FINALIZAR')
    );
    expect(finishBtn).toBeDefined();
    act(() => {
      finishBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onFinishChapter).toHaveBeenCalledTimes(1);
  });
});
